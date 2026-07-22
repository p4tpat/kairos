"""
GraphQL endpoint integration tests — migrated to shared conftest.py fixtures.

Tests the full GraphQL mutation and query surface through the FastAPI TestClient.
"""

import uuid
import pytest
from sqlalchemy.orm import Session

from kairos.models import (
    Timeslot,
    Student,
    Cohort,
    Timetable,
    TimetableAssignment,
)


class TestGraphQLModality:
    def test_create_modality(self, client, db_session):
        res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createModality(label: "Lecture-GQL") {
                        id
                        label
                    }
                }
            """
            },
        )
        assert res.status_code == 200
        data = res.json()["data"]["createModality"]
        assert data["label"] == "Lecture-GQL"


class TestGraphQLRoomCRUD:
    def test_room_crud(self, client, db_session):
        # Create modality
        mod_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation { createModality(label: "Lecture-RoomTest") { id } }
            """
            },
        )
        mod_id = mod_res.json()["data"]["createModality"]["id"]

        # Create room
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createRoom(code: "R-GQL-101", modalityId: "{mod_id}") {{
                        id
                        code
                        modalityId
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        room = res.json()["data"]["createRoom"]
        room_id = room["id"]
        assert room["code"] == "R-GQL-101"

        # Query room
        res = client.post(
            "/api/graphql",
            json={
                "query": """
                query { rooms { id code modality { label } } }
            """
            },
        )
        assert res.status_code == 200
        rooms = res.json()["data"]["rooms"]
        assert any(r["code"] == "R-GQL-101" for r in rooms)

        # Update room
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    updateRoom(id: "{room_id}", code: "R-GQL-Updated") {{
                        id
                        code
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["updateRoom"]["code"] == "R-GQL-Updated"

        # Delete room
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{ deleteRoom(id: "{room_id}") }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["deleteRoom"] is True


class TestGraphQLSubjectCRUD:
    def test_subject_create_and_delete(self, client, db_session):
        # Create modality
        mod_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation { createModality(label: "Lecture-SubjTest") { id } }
            """
            },
        )
        mod_id = mod_res.json()["data"]["createModality"]["id"]

        # Create subject
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createSubject(
                        code: "GQL-CS101",
                        description: "GraphQL Test Subject",
                        units: 3,
                        modalityId: "{mod_id}"
                    ) {{
                        id
                        code
                        units
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        subj_id = res.json()["data"]["createSubject"]["id"]

        # Delete subject
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{ deleteSubject(id: "{subj_id}") }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["deleteSubject"] is True


class TestGraphQLInstructor:
    def test_instructor_create_assign_delete(self, client, db_session):
        # Create modality + subject
        mod_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation { createModality(label: "Lecture-InstTest") { id } }
            """
            },
        )
        mod_id = mod_res.json()["data"]["createModality"]["id"]

        subj_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createSubject(
                        code: "GQL-INST-SUBJ",
                        description: "Instructor Test",
                        units: 3,
                        modalityId: "{mod_id}"
                    ) {{ id }}
                }}
            """
            },
        )
        subj_id = subj_res.json()["data"]["createSubject"]["id"]

        # Create instructor
        res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createInstructor(
                        firstName: "GQL",
                        lastName: "TestInst",
                        employmentType: "full-time",
                        maxUnits: 12,
                        email: "gql.testinst@test.edu"
                    ) {
                        id
                        firstName
                        lastName
                        email
                    }
                }
            """
            },
        )
        assert res.status_code == 200
        inst_id = res.json()["data"]["createInstructor"]["id"]

        # Assign subject
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    assignInstructorSubject(
                        instructorId: "{inst_id}",
                        subjectId: "{subj_id}"
                    )
                }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["assignInstructorSubject"] is True

        # Delete instructor
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{ deleteInstructor(id: "{inst_id}") }}
            """
            },
        )
        assert res.status_code == 200
        assert res.json()["data"]["deleteInstructor"] is True


class TestGraphQLTermAndBlocked:
    def test_term_and_blocked_timeslots(self, client, db_session):
        # Create term
        res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createTerm(
                        name: "2026-Fall-GQL",
                        startDate: "2026-09-01",
                        endDate: "2026-12-15"
                    ) {
                        id
                        name
                    }
                }
            """
            },
        )
        assert res.status_code == 200
        term_id = res.json()["data"]["createTerm"]["id"]

        # Create timeslots
        ts1 = Timeslot(
            day_of_week=0, slot_index=0, start_time="08:00 AM", end_time="11:00 AM"
        )
        ts2 = Timeslot(
            day_of_week=0, slot_index=1, start_time="01:00 PM", end_time="04:00 PM"
        )
        db_session.add_all([ts1, ts2])
        db_session.flush()
        ts1_id = str(ts1.id)
        ts2_id = str(ts2.id)

        # Create instructor
        inst_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createInstructor(
                        firstName: "Blocked",
                        lastName: "Test",
                        employmentType: "full-time",
                        maxUnits: 12,
                        email: "blocked.test@test.edu"
                    ) { id }
                }
            """
            },
        )
        inst_id = inst_res.json()["data"]["createInstructor"]["id"]

        # Set blocked timeslots
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    setInstructorBlockedTimeslots(
                        termId: "{term_id}",
                        instructorId: "{inst_id}",
                        timeslotIds: ["{ts1_id}", "{ts2_id}"]
                    ) {{
                        timeslotId
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        assert len(res.json()["data"]["setInstructorBlockedTimeslots"]) == 2

        # Query blocked timeslots
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                query {{
                    instructorBlockedTimeslots(termId: "{term_id}") {{
                        timeslotId
                        instructorId
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        assert len(res.json()["data"]["instructorBlockedTimeslots"]) == 2


class TestGraphQLPinning:
    def test_pin_assignment(self, client, db_session):
        """Create timetable + assignment, pin it via mutation."""
        # Create dependencies
        mod_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation { createModality(label: "Lecture-PinTest") { id } }
            """
            },
        )
        mod_id = mod_res.json()["data"]["createModality"]["id"]

        term_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createTerm(name: "2026-Fall-Pin", startDate: "2026-09-01", endDate: "2026-12-15") { id }
                }
            """
            },
        )
        term_id = term_res.json()["data"]["createTerm"]["id"]

        # Create room, subject, instructor, cohort
        room_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{ createRoom(code: "PIN-R101", modalityId: "{mod_id}") {{ id }} }}
            """
            },
        )
        room_id = room_res.json()["data"]["createRoom"]["id"]

        subj_res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    createSubject(code: "PIN-CS", description: "Pin Test", units: 3, modalityId: "{mod_id}") {{ id }}
                }}
            """
            },
        )
        subj_id = subj_res.json()["data"]["createSubject"]["id"]

        inst_res = client.post(
            "/api/graphql",
            json={
                "query": """
                mutation {
                    createInstructor(firstName: "Pin", lastName: "Test", employmentType: "full-time", maxUnits: 12) { id }
                }
            """
            },
        )
        inst_id = inst_res.json()["data"]["createInstructor"]["id"]

        coh = Cohort(code="PIN-CS-2B")
        db_session.add(coh)
        db_session.flush()
        coh_id = str(coh.id)

        ts = Timeslot(
            day_of_week=2, slot_index=0, start_time="08:00 AM", end_time="11:00 AM"
        )
        ts2 = Timeslot(
            day_of_week=2, slot_index=1, start_time="01:00 PM", end_time="04:00 PM"
        )
        db_session.add_all([ts, ts2])
        db_session.flush()
        ts_id = str(ts.id)
        ts2_id = str(ts2.id)

        # Create timetable and assignment
        tt = Timetable(term_id=uuid.UUID(term_id), is_active=False)
        db_session.add(tt)
        db_session.flush()

        asg = TimetableAssignment(
            timetable_id=tt.id,
            cohort_id=uuid.UUID(coh_id),
            subject_id=uuid.UUID(subj_id),
            instructor_id=uuid.UUID(inst_id),
            room_id=uuid.UUID(room_id),
            timeslot_id=uuid.UUID(ts2_id),
            is_pinned=False,
        )
        db_session.add(asg)
        db_session.commit()
        asg_id = str(asg.id)

        # Pin it
        res = client.post(
            "/api/graphql",
            json={
                "query": f"""
                mutation {{
                    pinAssignment(
                        assignmentId: "{asg_id}",
                        timeslotId: "{ts_id}",
                        roomId: "{room_id}",
                        instructorId: "{inst_id}"
                    ) {{
                        id
                        timeslotId
                        isPinned
                    }}
                }}
            """
            },
        )
        assert res.status_code == 200
        pinned = res.json()["data"]["pinAssignment"]
        assert pinned["isPinned"] is True
        assert pinned["timeslotId"] == ts_id
