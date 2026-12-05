"""
Integration tests for GraphQL CRUD operations and constraint behaviors.

Covers:
  - Timetable create/clone/delete lifecycle
  - Cohort enrollment queries
  - Blocked timeslot idempotent set behavior
  - Cohort assignment replacement semantics
  - Preferences save and update (last-write-wins)
"""

import uuid
import pytest

from kairos.models import (
    Timetable,
    TimetableAssignment,
)


class TestTimetableCRUD:
    def test_timetable_crud_create_clone_delete(self, client, db_session, seeded_db):
        """Create timetable, add assignment, clone it, verify assignments copied, delete both."""
        seed = seeded_db

        # Create timetable via mutation
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createTimetable(termId: "{seed.term_id}", isActive: false) {{
                        id
                        termId
                        isActive
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        tt_id = res.json()["data"]["createTimetable"]["id"]
        assert res.json()["data"]["createTimetable"]["isActive"] is False

        # Add an assignment directly in DB
        asg = TimetableAssignment(
            timetable_id=uuid.UUID(tt_id),
            cohort_id=seed.cohorts_by_code["BSCS-1A"],
            subject_id=seed.subjects_by_code["CS101"],
            timeslot_id=seed.timeslots_by_day_slot[(0, 0)],
            room_id=seed.rooms_by_code["R101"],
            instructor_id=seed.instructor_ids[0],
            is_pinned=False,
        )
        db_session.add(asg)
        db_session.commit()

        # Clone timetable
        clone_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    cloneTimetable(id: "{tt_id}") {{
                        id
                        isActive
                    }}
                }}
            """
            },
        )
        assert clone_res.status_code == 200
        clone_id = clone_res.json()["data"]["cloneTimetable"]["id"]
        assert clone_id != tt_id
        assert clone_res.json()["data"]["cloneTimetable"]["isActive"] is False

        # Verify clone has assignments
        db_session.expire_all()
        clone_asgs = (
            db_session.query(TimetableAssignment)
            .filter_by(timetable_id=uuid.UUID(clone_id))
            .all()
        )
        assert len(clone_asgs) == 1
        assert clone_asgs[0].cohort_id == seed.cohorts_by_code["BSCS-1A"]

        # Delete both
        for tid in [tt_id, clone_id]:
            del_res = client.post(
                "/api/graphql",
                json={
                    "query": f"""
                    mutation {{
                        deleteTimetable(id: "{tid}")
                    }}
                """
                },
            )
            assert del_res.status_code == 200
            assert del_res.json()["data"]["deleteTimetable"] is True

        # Verify deleted
        db_session.expire_all()
        assert db_session.get(Timetable, uuid.UUID(tt_id)) is None
        assert db_session.get(Timetable, uuid.UUID(clone_id)) is None


class TestCohortEnrollmentQuery:
    def test_cohort_enrollment_query(self, client, db_session, seeded_db):
        """Seed enrollments, query cohortEnrollments, verify correct subject mapping."""
        seed = seeded_db

        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                query {{
                    cohortEnrollments(termId: "{seed.term_id}") {{
                        cohortId
                        subjectId
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        enrollments = res.json()["data"]["cohortEnrollments"]

        # Our seed has:
        # BSCS-1A & 1B: CS101, CS101L, PE101 (3 each = 6)
        # BSCS-2A & 2B: MATH201, PE101 (2 each = 4)
        # Total: 10
        assert len(enrollments) == 10

        # Verify BSCS-1A has 3 enrollments
        bscs1a_id = str(seed.cohorts_by_code["BSCS-1A"])
        bscs1a_enrollments = [e for e in enrollments if e["cohortId"] == bscs1a_id]
        assert len(bscs1a_enrollments) == 3


class TestBlockedTimeslotIdempotent:
    def test_blocked_timeslot_idempotent_set(self, client, db_session, seeded_db):
        """
        Call setInstructorBlockedTimeslots twice with different sets.
        The second call should replace (not append).
        """
        seed = seeded_db
        inst_id = str(seed.instructor_ids[0])
        ts1 = str(seed.timeslots_by_day_slot[(0, 0)])
        ts2 = str(seed.timeslots_by_day_slot[(0, 1)])
        ts3 = str(seed.timeslots_by_day_slot[(1, 0)])

        # First set: block ts1 and ts2
        res1 = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    setInstructorBlockedTimeslots(
                        termId: "{seed.term_id}",
                        instructorId: "{inst_id}",
                        timeslotIds: ["{ts1}", "{ts2}"]
                    ) {{
                        timeslotId
                    }}
                }}
            """
            },
        )
        assert res1.status_code == 200
        assert len(res1.json()["data"]["setInstructorBlockedTimeslots"]) == 2

        # Second set: block only ts3 (replaces, not appends)
        res2 = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    setInstructorBlockedTimeslots(
                        termId: "{seed.term_id}",
                        instructorId: "{inst_id}",
                        timeslotIds: ["{ts3}"]
                    ) {{
                        timeslotId
                    }}
                }}
            """
            },
        )
        assert res2.status_code == 200
        blocked = res2.json()["data"]["setInstructorBlockedTimeslots"]
        assert len(blocked) == 1
        assert blocked[0]["timeslotId"] == ts3

        # Query to verify only 1 blocked timeslot exists
        query_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                query {{
                    instructorBlockedTimeslots(
                        termId: "{seed.term_id}",
                        instructorId: "{inst_id}"
                    ) {{
                        timeslotId
                    }}
                }}
            """
            },
        )
        assert query_res.status_code == 200
        assert len(query_res.json()["data"]["instructorBlockedTimeslots"]) == 1


class TestCohortAssignmentReplacement:
    def test_unique_constraint_duplicate_enrollment(
        self, client, db_session, seeded_db
    ):
        """
        Assign same student to two cohorts in the same term.
        Second call should replace the first assignment (not error).
        """
        seed = seeded_db
        student_id = seed.student_ids[0]
        cohort1 = str(seed.cohort_ids[0])
        cohort2 = str(seed.cohort_ids[1])

        # First assignment (student 0 is already assigned to cohort 0 by seed)
        # Reassign to cohort 1
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    assignCohortStudent(
                        termId: "{seed.term_id}",
                        studentId: "{student_id}",
                        cohortId: "{cohort2}"
                    ) {{
                        studentId
                        cohortId
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        data = res.json()["data"]["assignCohortStudent"]
        assert data["cohortId"] == cohort2

        # Reassign back to cohort 0 — should also succeed (replacement)
        res2 = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    assignCohortStudent(
                        termId: "{seed.term_id}",
                        studentId: "{student_id}",
                        cohortId: "{cohort1}"
                    ) {{
                        studentId
                        cohortId
                    }}
                }}
            """
            },
        )
        assert res2.status_code == 200
        assert res2.json()["data"]["assignCohortStudent"]["cohortId"] == cohort1


class TestPreferencesSaveAndUpdate:
    def test_preferences_save_and_update(self, client, db_session, seeded_db):
        """Save preferences, update them, verify last-write-wins."""
        seed = seeded_db
        inst_id = str(seed.instructor_ids[0])

        # Save initial preferences
        res1 = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    savePreferences(
                        termId: "{seed.term_id}",
                        entityId: "{inst_id}",
                        entityType: "instructor",
                        dayRatings: [{{ day: 0, score: 10 }}, {{ day: 1, score: 5 }}],
                        slotRatings: [{{ slot_id: 0, score: 8 }}],
                        gapDesire: 7
                    ) {{
                        entityId
                        entityType
                        preferences
                    }}
                }}
            """
            },
        )
        assert res1.status_code == 200
        pref1 = res1.json()["data"]["savePreferences"]
        assert pref1["preferences"]["gap_minimization"] == 7

        # Update with different values (should overwrite)
        res2 = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    savePreferences(
                        termId: "{seed.term_id}",
                        entityId: "{inst_id}",
                        entityType: "instructor",
                        dayRatings: [{{ day: 0, score: 3 }}],
                        slotRatings: [{{ slot_id: 0, score: 2 }}],
                        gapDesire: 1
                    ) {{
                        entityId
                        preferences
                    }}
                }}
            """
            },
        )
        assert res2.status_code == 200
        pref2 = res2.json()["data"]["savePreferences"]
        assert pref2["preferences"]["gap_minimization"] == 1

        # Verify via query
        query_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                query {{
                    timetablePreferences(termId: "{seed.term_id}") {{
                        entityId
                        entityType
                        preferences
                    }}
                }}
            """
            },
        )
        assert query_res.status_code == 200
        prefs = query_res.json()["data"]["timetablePreferences"]
        instructor_prefs = [p for p in prefs if p["entityId"] == inst_id]
        assert len(instructor_prefs) == 1
        assert instructor_prefs[0]["preferences"]["gap_minimization"] == 1


class TestFullEntityCRUD:
    def test_cohort_student_subject_instructor_and_timetable_crud(
        self, client, seeded_db
    ):
        seed = seeded_db

        # 1. Create, update, delete Cohort
        coh_res = client.post(
            "/api/graphql",
            json={
                "query": 'mutation { createCohort(code: "BSIT-2B") { id code } }'
            },
        )
        assert "errors" not in coh_res.json()
        coh_id = coh_res.json()["data"]["createCohort"]["id"]

        upd_coh = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ updateCohort(id: "{coh_id}", code: "BSIT-2C") {{ id code }} }}'
            },
        )
        assert upd_coh.json()["data"]["updateCohort"]["code"] == "BSIT-2C"

        # 2. Student create, update, adjust enrollment, delete
        stu_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createStudent(
                        id: "2026-9999",
                        firstName: "Ada",
                        lastName: "Lovelace",
                        email: "ada@kairos.edu",
                        termId: "{seed.term_id}",
                        cohortId: "{coh_id}"
                    ) {{ id firstName lastName }}
                }}
                """
            },
        )
        assert stu_res.json()["data"]["createStudent"]["id"] == "2026-9999"

        adj_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    adjustStudentEnrollment(
                        termId: "{seed.term_id}",
                        studentId: "2026-9999",
                        subjectId: "{seed.subject_ids[0]}",
                        isAddition: true,
                        reason: "Irregular elective"
                    ) {{ studentId isAddition }}
                }}
                """
            },
        )
        assert adj_res.json()["data"]["adjustStudentEnrollment"]["isAddition"] is True

        del_adj = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    deleteStudentSubjectAdjustment(
                        termId: "{seed.term_id}",
                        studentId: "2026-9999",
                        subjectId: "{seed.subject_ids[0]}"
                    )
                }}
                """
            },
        )
        assert del_adj.json()["data"]["deleteStudentSubjectAdjustment"] is True

        del_stu = client.post(
            "/api/graphql",
            json={"query": 'mutation { deleteStudent(id: "2026-9999") }'},
        )
        assert del_stu.json()["data"]["deleteStudent"] is True

        del_coh = client.post(
            "/api/graphql",
            json={"query": f'mutation {{ deleteCohort(id: "{coh_id}") }}'},
        )
        assert del_coh.json()["data"]["deleteCohort"] is True

        # 3. Modality guard when referenced vs unreferenced delete
        mod_res = client.post(
            "/api/graphql",
            json={
                "query": 'mutation { createModality(label: "Seminar Hall") { id label } }'
            },
        )
        mod_id = mod_res.json()["data"]["createModality"]["id"]
        del_mod = client.post(
            "/api/graphql",
            json={"query": f'mutation {{ deleteModality(id: "{mod_id}") }}'},
        )
        assert del_mod.json()["data"]["deleteModality"] is True

        # 4. Instructor update + unassign subject
        inst_id = seed.instructor_ids[0]
        upd_inst = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    updateInstructor(id: "{inst_id}", employmentType: "PART_TIME", maxUnits: 12) {{
                        id employmentType maxUnits
                    }}
                }}
                """
            },
        )
        assert upd_inst.json()["data"]["updateInstructor"]["maxUnits"] == 12

        # 5. Timetable manual assignment create, swap, delete, clear
        tt_res = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ createTimetable(termId: "{seed.term_id}") {{ id }} }}'
            },
        )
        tt_id = tt_res.json()["data"]["createTimetable"]["id"]

        a1 = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createTimetableAssignment(
                        timetableId: "{tt_id}",
                        cohortId: "{seed.cohort_ids[0]}",
                        subjectId: "{seed.subject_ids[0]}",
                        instructorId: "{seed.instructor_ids[0]}",
                        roomId: "{seed.room_ids[0]}",
                        dayOfWeek: 0,
                        slotIndex: 0
                    ) {{ id isPinned }}
                }}
                """
            },
        )
        id_a = a1.json()["data"]["createTimetableAssignment"]["id"]

        a2 = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createTimetableAssignment(
                        timetableId: "{tt_id}",
                        cohortId: "{seed.cohort_ids[0]}",
                        subjectId: "{seed.subject_ids[1]}",
                        instructorId: "{seed.instructor_ids[1]}",
                        roomId: "{seed.room_ids[1]}",
                        dayOfWeek: 0,
                        slotIndex: 1
                    ) {{ id isPinned }}
                }}
                """
            },
        )
        id_b = a2.json()["data"]["createTimetableAssignment"]["id"]

        swap_res = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ swapAssignmentTimeslots(idA: "{id_a}", idB: "{id_b}") }}'
            },
        )
        assert swap_res.json()["data"]["swapAssignmentTimeslots"] is True

        clear_res = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ clearTimetableAssignments(timetableId: "{tt_id}") }}'
            },
        )
        assert clear_res.json()["data"]["clearTimetableAssignments"] is True


class TestSyncTimeslots:
    def test_sync_timeslots_rejects_unequal_days_and_syncs_tue_to_sat(
        self, client, db_session, seeded_db
    ):
        """
        syncTimeslots rejects uneven active day slots and atomically transitions
        from Mon-Fri to Tue-Sat while removing stale references cleanly.
        """
        seed = seeded_db
        from kairos.models import (
            Timetable,
            TimetableAssignment,
            RoomBlockedTimeslot,
        )

        # Create a draft timetable with 1 assignment on Monday (day=0, slot=0)
        # and 1 preserved assignment on Tuesday (day=1, slot=0)
        tt = Timetable(term_id=seed.term_id, is_active=False)
        db_session.add(tt)
        db_session.flush()
        mon_ts_id = seed.timeslots_by_day_slot[(0, 0)]
        tue_ts_id = seed.timeslots_by_day_slot[(1, 0)]
        db_session.add_all(
            [
                TimetableAssignment(
                    timetable_id=tt.id,
                    cohort_id=seed.cohort_ids[0],
                    subject_id=seed.subject_ids[0],
                    instructor_id=seed.instructor_ids[0],
                    room_id=seed.room_ids[0],
                    timeslot_id=mon_ts_id,
                    is_pinned=False,
                ),
                TimetableAssignment(
                    timetable_id=tt.id,
                    cohort_id=seed.cohort_ids[1],
                    subject_id=seed.subject_ids[1],
                    instructor_id=seed.instructor_ids[1],
                    room_id=seed.room_ids[1],
                    timeslot_id=tue_ts_id,
                    is_pinned=True,
                ),
                RoomBlockedTimeslot(
                    term_id=seed.term_id,
                    room_id=seed.room_ids[0],
                    timeslot_id=mon_ts_id,
                ),
            ]
        )
        db_session.commit()

        # 1. Unequal slots across active days should fail validation cleanly
        bad_slots = [
            {
                "dayOfWeek": 1,
                "slotIndex": 0,
                "startTime": "08:00 AM",
                "endTime": "11:00 AM",
            },
            {
                "dayOfWeek": 1,
                "slotIndex": 1,
                "startTime": "01:00 PM",
                "endTime": "04:00 PM",
            },
            {
                "dayOfWeek": 2,
                "slotIndex": 0,
                "startTime": "08:00 AM",
                "endTime": "11:00 AM",
            },
        ]
        bad_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation($slots: [TimeslotSyncInput!]!) {
                    syncTimeslots(slots: $slots) {
                        timeslots { id }
                    }
                }
                """,
                "variables": {"slots": bad_slots},
            },
        )
        assert bad_res.status_code == 200
        assert "errors" in bad_res.json()
        assert "Schedule mismatch" in bad_res.json()["errors"][0]["message"]

        # 2. Equal Tue-Sat (days 1..5) with Morning & Evening re-indexed to 0..1
        tue_sat_slots = []
        for d in range(1, 6):
            tue_sat_slots.append(
                {
                    "dayOfWeek": d,
                    "slotIndex": 0,
                    "startTime": "08:00 AM",
                    "endTime": "11:00 AM",
                }
            )
            tue_sat_slots.append(
                {
                    "dayOfWeek": d,
                    "slotIndex": 1,
                    "startTime": "05:00 PM",
                    "endTime": "08:00 PM",
                }
            )

        ok_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation($slots: [TimeslotSyncInput!]!) {
                    syncTimeslots(slots: $slots) {
                        removedAssignments
                        removedBlockedSlots
                        timeslots {
                            id
                            dayOfWeek
                            slotIndex
                            startTime
                            endTime
                        }
                    }
                }
                """,
                "variables": {"slots": tue_sat_slots},
            },
        )
        assert ok_res.status_code == 200
        payload = ok_res.json()["data"]["syncTimeslots"]
        assert payload["removedAssignments"] == 1
        assert payload["removedBlockedSlots"] == 1
        assert len(payload["timeslots"]) == 10
        assert sorted({t["dayOfWeek"] for t in payload["timeslots"]}) == [
            1,
            2,
            3,
            4,
            5,
        ]
        # Verify Tuesday assignment survived cleanly
        db_session.expire_all()
        remaining = (
            db_session.query(TimetableAssignment)
            .filter_by(timetable_id=tt.id)
            .all()
        )
        assert len(remaining) == 1
        assert remaining[0].timeslot_id == tue_ts_id


class TestSelfServicePreferencesAndRBAC:
    def test_instructor_and_student_save_preferences_with_dead_days(
        self, unauth_client, db_session, seeded_db
    ):
        """
        Instructors and students can persist preferences (including dead_days_desire)
        via savePreferences under real JWT RBAC, while updateInstructor stays admin-only.
        """
        seed = seeded_db
        from kairos.models import TimetablePreference

        inst_login = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "jane.smith@kairos.edu",
                "password": "12345678",
                "role": "instructor",
            },
        )
        assert inst_login.status_code == 200
        inst_token = inst_login.json()["access_token"]

        pref_mutation = """
        mutation(
            $termId: ID!,
            $entityId: ID!,
            $entityType: String!,
            $dayRatings: JSON!,
            $slotRatings: JSON!,
            $gapDesire: Int!,
            $deadDaysDesire: Int
        ) {
            savePreferences(
                termId: $termId,
                entityId: $entityId,
                entityType: $entityType,
                dayRatings: $dayRatings,
                slotRatings: $slotRatings,
                gapDesire: $gapDesire,
                deadDaysDesire: $deadDaysDesire
            ) {
                id
                entityType
                preferences
            }
        }
        """
        res_inst = unauth_client.post(
            "/api/graphql",
            headers={"Authorization": f"Bearer {inst_token}"},
            json={
                "query": pref_mutation,
                "variables": {
                    "termId": str(seed.term_id),
                    "entityId": str(seed.instructor_ids[0]),
                    "entityType": "instructor",
                    "dayRatings": [
                        {"day": 1, "score": 10},
                        {"day": 2, "score": 0},
                    ],
                    "slotRatings": [
                        {"slot_id": 0, "score": 9},
                        {"slot_id": 1, "score": 0},
                    ],
                    "gapDesire": 8,
                    "deadDaysDesire": 9,
                },
            },
        )
        assert res_inst.status_code == 200
        saved = res_inst.json()["data"]["savePreferences"]["preferences"]
        assert saved["gap_minimization"] == 8
        assert saved["dead_days_minimization"] == 9

        # Admin-only profile update must remain guarded against non-admin tokens
        blocked_res = unauth_client.post(
            "/api/graphql",
            headers={"Authorization": f"Bearer {inst_token}"},
            json={
                "query": f'mutation {{ updateInstructor(id: "{seed.instructor_ids[0]}") {{ id }} }}'
            },
        )
        assert "errors" in blocked_res.json()
        assert "Administrator privileges required" in blocked_res.json()["errors"][0]["message"]

        # Student login + preference save
        stud_login = unauth_client.post(
            "/api/auth/login",
            json={
                "email": "student0@student.kairos.edu",
                "password": "12345678",
                "role": "student",
            },
        )
        assert stud_login.status_code == 200
        stud_token = stud_login.json()["access_token"]
        res_stud = unauth_client.post(
            "/api/graphql",
            headers={"Authorization": f"Bearer {stud_token}"},
            json={
                "query": pref_mutation,
                "variables": {
                    "termId": str(seed.term_id),
                    "entityId": str(seed.student_ids[0]),
                    "entityType": "student",
                    "dayRatings": [{"day": 1, "score": 10}],
                    "slotRatings": [{"slot_id": 0, "score": 8}],
                    "gapDesire": 10,
                    "deadDaysDesire": 7,
                },
            },
        )
        assert res_stud.status_code == 200
        db_session.expire_all()
        row = (
            db_session.query(TimetablePreference)
            .filter_by(
                entity_type="student",
                entity_id=str(seed.student_ids[0]),
                term_id=seed.term_id,
            )
            .first()
        )
        assert row is not None
        assert row.preferences["dead_days_minimization"] == 7


class TestConflictDetectorMutations:
    def test_manual_mutations_and_diagnose_report_detailed_conflicts(
        self, client, db_session, seeded_db
    ):
        """
        Manual move, swap, add, edit, and diagnose query report exact conflict
        types, human explanations, and precise conflicting locations.
        """
        seed = seeded_db
        from kairos.models import (
            InstructorBlockedTimeslot,
            RoomBlockedTimeslot,
            TimetableAssignment,
        )

        # Create timetable draft
        tt_res = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ createTimetable(termId: "{seed.term_id}") {{ id }} }}'
            },
        )
        tt_id = tt_res.json()["data"]["createTimetable"]["id"]

        r101 = seed.rooms_by_code["R101"]
        r102 = seed.rooms_by_code["R102"]
        lab1 = seed.rooms_by_code["LAB1"]
        gym1 = seed.rooms_by_code["GYM1"]

        cs101 = seed.subjects_by_code["CS101"]
        math201 = seed.subjects_by_code["MATH201"]
        cs101l = seed.subjects_by_code["CS101L"]
        pe101 = seed.subjects_by_code["PE101"]

        jane = seed.instructors_by_name["Jane Smith"]
        john = seed.instructors_by_name["John Doe"]
        alice = seed.instructors_by_name["Alice Brown"]

        c1a = seed.cohorts_by_code["BSCS-1A"]
        c1b = seed.cohorts_by_code["BSCS-1B"]
        c2a = seed.cohorts_by_code["BSCS-2A"]
        c2b = seed.cohorts_by_code["BSCS-2B"]

        # Create valid assignments:
        # A1: BSCS-1A, CS101, Jane, R101, Mon(0) slot 0
        # A2: BSCS-1B, MATH201, John, R102, Tue(1) slot 0
        # A3: BSCS-2A, MATH201, Alice, R101, Wed(2) slot 0
        def create_asg(cohort_id, subject_id, instructor_id, room_id, day, slot):
            return client.post(
                "/api/graphql",
                json={
                    "query": f"""
                    mutation {{
                        createTimetableAssignment(
                            timetableId: "{tt_id}",
                            cohortId: "{cohort_id}",
                            subjectId: "{subject_id}",
                            instructorId: "{instructor_id}",
                            roomId: "{room_id}",
                            dayOfWeek: {day},
                            slotIndex: {slot}
                        ) {{ id }}
                    }}
                    """
                },
            ).json()

        r_a1 = create_asg(c1a, cs101, jane, r101, 0, 0)
        id_a1 = r_a1["data"]["createTimetableAssignment"]["id"]
        r_a2 = create_asg(c1b, math201, john, r102, 1, 0)
        id_a2 = r_a2["data"]["createTimetableAssignment"]["id"]
        r_a3 = create_asg(c2a, math201, alice, r101, 2, 0)
        id_a3 = r_a3["data"]["createTimetableAssignment"]["id"]

        # 1. Moving A3 (R101) to Mon slot 0 -> DOUBLE_ROOM with A1 (BSCS-1A, CS101, R101)
        move_room_err = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ updateAssignmentTimeslot(id: "{id_a3}", dayOfWeek: 0, slotIndex: 0) }}'
            },
        ).json()
        assert "errors" in move_room_err
        msg_room = move_room_err["errors"][0]["message"]
        assert "Double-Booked Room" in msg_room
        assert "R101" in msg_room
        assert "BSCS-1A" in msg_room
        assert "CS101" in msg_room

        # 2. Moving A2 (John Doe) vs DOUBLE_INSTRUCTOR check:
        # Create A4 for BSCS-2B PE101 (John Doe, GYM1) on Fri(4) slot 0 -> then move A4 to Tue(1) slot 0
        r_a4 = create_asg(c2b, pe101, john, gym1, 4, 0)
        id_a4 = r_a4["data"]["createTimetableAssignment"]["id"]
        move_inst_err = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ updateAssignmentTimeslot(id: "{id_a4}", dayOfWeek: 1, slotIndex: 0) }}'
            },
        ).json()
        assert "errors" in move_inst_err
        msg_inst = move_inst_err["errors"][0]["message"]
        assert "Double-Booked Instructor" in msg_inst
        assert "John Doe" in msg_inst
        assert "BSCS-1B" in msg_inst
        assert "MATH201" in msg_inst

        # 3. Swap conflict attribution (Leg 1 / Leg 2) + Valid swap
        # Swap A1 (Jane, R101, Mon 0) <-> A4 (John, GYM1, Fri 0):
        # Put A5 for BSCS-2A CS101 with Jane in R102 on Fri 0 -> swapping A1 <-> A4 fails on Leg 1 (Jane already busy on Fri 0)!
        create_asg(c2a, cs101, jane, r102, 4, 0)
        swap_err = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ swapAssignmentTimeslots(idA: "{id_a1}", idB: "{id_a4}") }}'
            },
        ).json()
        assert "errors" in swap_err
        msg_swap = swap_err["errors"][0]["message"]
        assert "Double-Booked Instructor" in msg_swap
        assert "Jane Smith" in msg_swap
        assert "BSCS-2A" in msg_swap

        # Valid same-resource swap: A1 (Mon 0) <-> A3 (Wed 0, same room R101, diff cohort/prof)
        swap_ok = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ swapAssignmentTimeslots(idA: "{id_a1}", idB: "{id_a3}") }}'
            },
        ).json()
        assert swap_ok["data"]["swapAssignmentTimeslots"] is True

        # 4. Stage 2 RoomBlockedTimeslot & InstructorBlockedTimeslot enforcement
        thu_slot0 = seed.timeslots_by_day_slot[(3, 0)]
        thu_slot1 = seed.timeslots_by_day_slot[(3, 1)]
        db_session.add(
            RoomBlockedTimeslot(term_id=seed.term_id, room_id=r101, timeslot_id=thu_slot0)
        )
        db_session.add(
            InstructorBlockedTimeslot(
                term_id=seed.term_id, instructor_id=alice, timeslot_id=thu_slot1
            )
        )
        db_session.commit()

        blocked_room_res = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ updateAssignmentTimeslot(id: "{id_a1}", dayOfWeek: 3, slotIndex: 0) }}'
            },
        ).json()
        assert "errors" in blocked_room_res
        assert "Room Blocked / Unavailable" in blocked_room_res["errors"][0]["message"]
        assert "R101" in blocked_room_res["errors"][0]["message"]

        blocked_inst_res = client.post(
            "/api/graphql",
            json={
                "query": f'mutation {{ updateAssignmentTimeslot(id: "{id_a3}", dayOfWeek: 3, slotIndex: 1) }}'
            },
        ).json()
        assert "errors" in blocked_inst_res
        assert (
            "Instructor Blocked / Unavailable"
            in blocked_inst_res["errors"][0]["message"]
        )
        assert "Alice Brown" in blocked_inst_res["errors"][0]["message"]

        # 5. Option 1 Strict Capability Checks on create and updateAssignmentDetails
        mod_err = create_asg(c1a, cs101l, jane, r102, 3, 2)
        assert "errors" in mod_err
        assert "Wrong Room Type (Modality Mismatch)" in mod_err["errors"][0]["message"]

        qual_err = create_asg(c1a, cs101, john, r102, 3, 2)
        assert "errors" in qual_err
        assert "Unqualified Instructor" in qual_err["errors"][0]["message"]

        edit_mod_err = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    updateAssignmentDetails(
                        id: "{id_a1}",
                        roomId: "{lab1}",
                        instructorId: "{jane}",
                        isPinned: true
                    )
                }}
                """
            },
        ).json()
        assert "errors" in edit_mod_err
        assert (
            "Wrong Room Type (Modality Mismatch)"
            in edit_mod_err["errors"][0]["message"]
        )

        # 6. diagnoseTimetableConflicts catches pre-existing blocked/capability rows
        import uuid as _uuid

        db_session.add(
            TimetableAssignment(
                timetable_id=_uuid.UUID(tt_id),
                cohort_id=c1b,
                subject_id=cs101l,
                instructor_id=jane,
                room_id=r101,  # wrong modality for CS101L AND blocked at thu_slot0!
                timeslot_id=thu_slot0,
                is_pinned=True,
            )
        )
        db_session.commit()

        diag_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                query {{
                    diagnoseTimetableConflicts(timetableId: "{tt_id}") {{
                        conflictType
                        title
                        reason
                        locationSummary
                        viewPerspective
                        targetFilter
                    }}
                }}
                """
            },
        ).json()
        diags = diag_res["data"]["diagnoseTimetableConflicts"]
        diag_types = {c["conflictType"] for c in diags}
        assert "ROOM_BLOCKED" in diag_types
        assert "MODALITY_MISMATCH" in diag_types
        assert all(c["reason"] and c["locationSummary"] for c in diags)


class TestStudentDirectoryAndPlacementSeparation:
    def test_stage1_unassigned_student_bulk_assign_unassign_and_irregular_cleanup(
        self, client, db_session, seeded_db
    ):
        """
        Verify Stage 1 archival students can be created unassigned, placed into cohorts via
        bulkAssignCohortStudents, unassigned without losing their User account, and converted
        from irregular to regular with IRR-* cohort cleanup.
        """
        from kairos.models import (
            Cohort,
            CohortAssignment,
            CohortSubjectEnrollment,
            Student,
            StudentSubjectAdjustment,
            User,
        )

        seed = seeded_db
        cohort_id = str(seed.cohorts_by_code["BSCS-1A"])
        subj_id = str(seed.subjects_by_code["CS101"])

        # 1. Create unassigned Stage 1 regular student (no cohortId)
        c1 = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createStudent(
                        id: "2026-9101",
                        firstName: "Mia",
                        lastName: "Santos",
                        email: "mia.santos@student.kairos.edu",
                        provisionAccount: true,
                        isIrregular: false
                    ) {
                        id
                        email
                        accountStatus
                        isIrregular
                    }
                }
                """
            },
        ).json()
        assert "errors" not in c1
        assert c1["data"]["createStudent"]["id"] == "2026-9101"
        assert c1["data"]["createStudent"]["accountStatus"] == "pending"
        assert c1["data"]["createStudent"]["isIrregular"] is False

        # Duplicate ID rejected cleanly
        dup = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createStudent(
                        id: "2026-9101",
                        firstName: "Dup",
                        lastName: "Person",
                        email: "dup.person@student.kairos.edu"
                    ) { id }
                }
                """
            },
        ).json()
        assert "errors" in dup
        assert "already exists" in dup["errors"][0]["message"].lower()

        # Verify no CohortAssignment row was fabricated
        assert (
            db_session.query(CohortAssignment)
            .filter_by(student_id="2026-9101", term_id=seed.term_id)
            .first()
            is None
        )

        # 2. Bulk assign Stage 1 regular student into BSCS-1A
        bulk_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    bulkAssignCohortStudents(
                        termId: "{seed.term_id}",
                        cohortId: "{cohort_id}",
                        studentIds: ["2026-9101"]
                    ) {{
                        studentId
                        cohortId
                        termId
                    }}
                }}
                """
            },
        ).json()
        assert "errors" not in bulk_res
        assert len(bulk_res["data"]["bulkAssignCohortStudents"]) == 1
        assert (
            bulk_res["data"]["bulkAssignCohortStudents"][0]["cohortId"]
            == cohort_id
        )

        # 3. Unassign from section -> removes placement but preserves Student & User
        unassign_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    unassignCohortStudent(
                        termId: "{seed.term_id}",
                        studentId: "2026-9101"
                    )
                }}
                """
            },
        ).json()
        assert "errors" not in unassign_res
        assert unassign_res["data"]["unassignCohortStudent"] is True

        db_session.expire_all()
        assert (
            db_session.query(CohortAssignment)
            .filter_by(student_id="2026-9101", term_id=seed.term_id)
            .first()
            is None
        )
        assert db_session.get(Student, "2026-9101") is not None
        assert (
            db_session.query(User)
            .filter_by(email="mia.santos@student.kairos.edu")
            .first()
            is not None
        )

        # 4. Create Irregular student & enroll subject, verify blocked from regular section
        irreg_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createStudent(
                        id: "2026-9102",
                        firstName: "Leo",
                        lastName: "Cruz",
                        email: "leo.cruz@student.kairos.edu",
                        termId: "{seed.term_id}",
                        isIrregular: true
                    ) {{
                        id
                        isIrregular
                    }}
                }}
                """
            },
        ).json()
        assert "errors" not in irreg_res
        assert irreg_res["data"]["createStudent"]["isIrregular"] is True

        enr_irreg = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    enrollIrregularSubject(
                        termId: "{seed.term_id}",
                        studentId: "2026-9102",
                        subjectId: "{subj_id}",
                        enroll: true
                    )
                }}
                """
            },
        ).json()
        assert "errors" not in enr_irreg

        # Cannot enroll an irregular student into a regular classroom section
        blk_err = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    bulkAssignCohortStudents(
                        termId: "{seed.term_id}",
                        cohortId: "{cohort_id}",
                        studentIds: ["2026-9102"]
                    ) {{ studentId }}
                }}
                """
            },
        ).json()
        assert "errors" in blk_err
        assert "irregular student" in blk_err["errors"][0]["message"].lower()

        # Converting irregular -> regular without cohortId cleans up IRR-2026-9102 cleanly
        conv_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    updateStudent(
                        id: "2026-9102",
                        termId: "{seed.term_id}",
                        isIrregular: false
                    ) {{
                        id
                        isIrregular
                    }}
                }}
                """
            },
        ).json()
        assert "errors" not in conv_res
        assert conv_res["data"]["updateStudent"]["isIrregular"] is False

        db_session.expire_all()
        assert db_session.query(Cohort).filter_by(code="IRR-2026-9102").first() is None
        assert (
            db_session.query(StudentSubjectAdjustment)
            .filter_by(student_id="2026-9102", term_id=seed.term_id)
            .first()
            is None
        )
        assert (
            db_session.query(CohortAssignment)
            .filter_by(student_id="2026-9102", term_id=seed.term_id)
            .first()
            is None
        )
        # Existing BSCS-1A enrollments untouched; IRR-2026-9102 enrollments cleaned up
        assert (
            db_session.query(CohortSubjectEnrollment)
            .filter_by(cohort_id=seed.cohorts_by_code["BSCS-1A"])
            .count()
            == 3
        )
        assert (
            db_session.query(CohortSubjectEnrollment)
            .filter_by(term_id=seed.term_id)
            .count()
            == 10
        )

        # 5. Deleting an irregular student cleans up their IRR-* cohort
        irreg2_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createStudent(
                        id: "2026-9103",
                        firstName: "Nora",
                        lastName: "Diaz",
                        email: "nora.diaz@student.kairos.edu",
                        termId: "{seed.term_id}",
                        isIrregular: true
                    ) {{ id }}
                }}
                """
            },
        ).json()
        assert "errors" not in irreg2_res
        assert db_session.query(Cohort).filter_by(code="IRR-2026-9103").first() is not None

        del_irreg = client.post(
            "/api/graphql",
            json={"query": 'mutation { deleteStudent(id: "2026-9103") }'},
        ).json()
        assert del_irreg["data"]["deleteStudent"] is True
        db_session.expire_all()
        assert db_session.query(Cohort).filter_by(code="IRR-2026-9103").first() is None


