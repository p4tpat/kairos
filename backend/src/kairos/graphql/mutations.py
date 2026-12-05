import re
import strawberry
import uuid
from collections import defaultdict
from datetime import datetime
from typing import Optional, List
from sqlalchemy import func
from .types import (
    TimeslotType,
    TimeslotSyncInput,
    SyncTimeslotsResult,
    RoomType,
    SubjectType,
    ModalityType,
    InstructorType,
    TermType,
    CohortType,
    StudentType,
    CohortAssignmentType,
    CohortSubjectEnrollmentType,
    InstructorBlockedTimeslotType,
    RoomBlockedTimeslotType,
    StudentSubjectAdjustmentType,
    TimetablePreferenceType,
    TimetableAssignmentType,
    TimetableType,
)
from kairos.models.people.user import UserRole
from kairos.models import (
    Timeslot,
    Room,
    Subject,
    Modality,
    Instructor,
    EmploymentType,
    Student,
    Cohort,
    CohortSubjectEnrollment,
    Term,
    InstructorSubjectAssignment,
    CohortAssignment,
    InstructorBlockedTimeslot,
    RoomBlockedTimeslot,
    StudentSubjectAdjustment,
    TimetablePreference,
    TimetableAssignment,
    Timetable,
    UserRole,
)
from kairos.onboarding import (
    deactivate_roster_user,
    dispatch_onboarding_invite,
    provision_roster_user,
    sync_roster_user_update,
)
from kairos.conflict_detector import (
    diagnose_assignment_swap,
    diagnose_candidate_placement,
    format_conflict_exception,
    full_slot_label,
)


def _dispatch_and_record_invite(
    info: strawberry.Info, user, raw_token: Optional[str]
) -> None:
    """Dispatch onboarding email after commit and store delivery status on context."""
    if user is None or raw_token is None:
        return
    delivery = dispatch_onboarding_invite(user=user, raw_token=raw_token)
    statuses = getattr(info.context, "_invite_email_statuses", None)
    if not isinstance(statuses, dict):
        statuses = {}
        setattr(info.context, "_invite_email_statuses", statuses)
    statuses[user.email.lower().strip()] = delivery.status

MAX_IRREGULAR_SUBJECTS = 8


def _ensure_irregular_cohort(db, student: Student, term_uuid: uuid.UUID) -> Cohort:
    cohort_code = f"IRR-{student.id}"[:16]
    cohort = db.query(Cohort).filter_by(code=cohort_code).first()
    if cohort is None:
        cohort = Cohort(code=cohort_code)
        db.add(cohort)
        db.flush()

    existing_ca = (
        db.query(CohortAssignment)
        .filter_by(student_id=student.id, term_id=term_uuid)
        .first()
    )
    if existing_ca is None:
        db.add(
            CohortAssignment(
                student_id=student.id, cohort_id=cohort.id, term_id=term_uuid
            )
        )
        db.flush()
    elif existing_ca.cohort_id != cohort.id:
        db.delete(existing_ca)
        db.flush()
        db.add(
            CohortAssignment(
                student_id=student.id, cohort_id=cohort.id, term_id=term_uuid
            )
        )
        db.flush()
    return cohort


def _cleanup_irregular_cohort_term(
    db, student_id: str, term_uuid: uuid.UUID
) -> None:
    """Remove per-term IRR-* placement and enrollments when converting an irregular student to regular."""
    cohort_code = f"IRR-{student_id}"[:16]
    irr_cohort = db.query(Cohort).filter_by(code=cohort_code).first()

    if irr_cohort is not None:
        has_tt_ref = (
            db.query(TimetableAssignment)
            .join(Timetable, TimetableAssignment.timetable_id == Timetable.id)
            .filter(
                Timetable.term_id == term_uuid,
                TimetableAssignment.cohort_id == irr_cohort.id,
            )
            .first()
            is not None
        )
        if has_tt_ref:
            raise Exception(
                "Cannot convert irregular student to regular while a timetable instance in this term "
                "references their irregular schedule. Clear or delete that timetable instance first."
            )
        db.query(CohortSubjectEnrollment).filter_by(
            cohort_id=irr_cohort.id, term_id=term_uuid
        ).delete()

    db.query(StudentSubjectAdjustment).filter_by(
        student_id=student_id, term_id=term_uuid
    ).delete()

    existing_cas = (
        db.query(CohortAssignment)
        .filter_by(student_id=student_id, term_id=term_uuid)
        .all()
    )
    for ca in existing_cas:
        c = db.get(Cohort, ca.cohort_id)
        if c is not None and c.code.startswith("IRR-"):
            db.delete(ca)
    db.flush()

    if irr_cohort is not None:
        still_used = (
            db.query(CohortAssignment).filter_by(cohort_id=irr_cohort.id).first()
            or db.query(CohortSubjectEnrollment).filter_by(cohort_id=irr_cohort.id).first()
            or db.query(TimetableAssignment).filter_by(cohort_id=irr_cohort.id).first()
        )
        if not still_used:
            db.delete(irr_cohort)
            db.flush()


def _set_regular_student_cohort(
    db, term_uuid: uuid.UUID, cohort_uuid: uuid.UUID, student_str: str
) -> CohortAssignment:
    """Validate and replace a regular student's cohort placement for a term."""
    if db.get(Term, term_uuid) is None:
        raise Exception("Academic term not found.")

    cohort = db.get(Cohort, cohort_uuid)
    if cohort is None:
        raise Exception("Cohort/section not found.")
    if cohort.code.startswith("IRR-"):
        raise Exception("Cannot assign students directly to an internal irregular cohort.")

    student = db.get(Student, student_str)
    if student is None:
        raise Exception(f"Student '{student_str}' not found.")
    if student.is_irregular:
        raise Exception(
            f"Cannot enroll irregular student '{student.full_name}' into section '{cohort.code}'. "
            "Switch the student to Regular status in Students first."
        )

    existing = (
        db.query(CohortAssignment)
        .filter_by(student_id=student_str, term_id=term_uuid)
        .first()
    )
    if existing:
        db.delete(existing)
        db.flush()

    assign = CohortAssignment(
        student_id=student_str, cohort_id=cohort_uuid, term_id=term_uuid
    )
    db.add(assign)
    db.flush()
    return assign


def _count_irregular_subjects(db, student_id: str, term_uuid: uuid.UUID) -> int:
    return (
        db.query(StudentSubjectAdjustment)
        .filter_by(student_id=student_id, term_id=term_uuid, is_addition=True)
        .count()
    )


def _find_assignment_by_id(db, id_str: str):
    if id_str.startswith("db-"):
        parts = id_str.split("-")
        if len(parts) >= 3:
            try:
                cohort_u = uuid.UUID(parts[1])
                subject_u = uuid.UUID(parts[2])
                if len(parts) >= 4:
                    try:
                        ts_u = uuid.UUID(parts[3])
                        asg = (
                            db.query(TimetableAssignment)
                            .filter_by(
                                cohort_id=cohort_u,
                                subject_id=subject_u,
                                timeslot_id=ts_u,
                            )
                            .first()
                        )
                        if asg:
                            return asg
                    except Exception:
                        pass
                asg = (
                    db.query(TimetableAssignment)
                    .filter_by(cohort_id=cohort_u, subject_id=subject_u)
                    .first()
                )
                if asg:
                    return asg
            except Exception:
                pass
    try:
        return db.get(TimetableAssignment, uuid.UUID(id_str))
    except Exception:
        return None


def _parse_employment_type(value: str) -> EmploymentType:
    normalized = value.strip().lower().replace("_", "-")
    return EmploymentType(normalized)


def _ensure_no_timetable_refs(db, entity_label: str, **filter_kw) -> None:
    """Prevent deleting catalog rows referenced by persisted timetable assignments."""
    if db.query(TimetableAssignment).filter_by(**filter_kw).first() is not None:
        raise Exception(
            f"Cannot delete {entity_label} while timetable assignments reference it. "
            "Clear or delete the timetable instance first."
        )


_CLOCK_RE = re.compile(r"^\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*$", re.IGNORECASE)
_DAY_LABELS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]


def _parse_clock_minutes(value: str) -> int:
    """Parse 12-hour ('08:00 AM') or 24-hour ('13:00') clock strings into minutes."""
    match = _CLOCK_RE.match(value or "")
    if not match:
        raise Exception(
            f"Invalid time format '{value}'. Use HH:MM AM/PM (e.g. '08:00 AM')."
        )
    hour = int(match.group(1))
    minute = int(match.group(2))
    meridiem = match.group(3)
    if minute < 0 or minute > 59:
        raise Exception(f"Invalid minutes in time '{value}'.")
    if meridiem:
        if hour < 1 or hour > 12:
            raise Exception(f"Invalid 12-hour clock value in '{value}'.")
        upper = meridiem.upper()
        if upper == "AM":
            hour = 0 if hour == 12 else hour
        else:
            hour = 12 if hour == 12 else hour + 12
    elif hour < 0 or hour > 23:
        raise Exception(f"Invalid 24-hour clock value in '{value}'.")
    return hour * 60 + minute


def _validate_sync_timeslots(slots: List[TimeslotSyncInput]) -> None:
    """Validate bounds, intra-day overlaps, sequential slot indices, and weekly uniformity."""
    if not slots:
        raise Exception("At least one operating day and timeslot must remain active.")

    by_day: dict[int, list[tuple[TimeslotSyncInput, int, int]]] = defaultdict(list)
    for item in slots:
        if not (0 <= item.day_of_week <= 6):
            raise Exception(f"Day of week must be 0..6, got {item.day_of_week}.")
        if item.slot_index < 0:
            raise Exception(f"Slot index must be non-negative, got {item.slot_index}.")
        start_min = _parse_clock_minutes(item.start_time)
        end_min = _parse_clock_minutes(item.end_time)
        if start_min >= end_min:
            day_name = _DAY_LABELS[item.day_of_week]
            raise Exception(
                f"{day_name} slot '{item.start_time} - {item.end_time}' must end after it starts."
            )
        by_day[item.day_of_week].append((item, start_min, end_min))

    canonical_pattern: Optional[tuple[tuple[int, int, int], ...]] = None
    canonical_day: Optional[str] = None

    for day in sorted(by_day.keys()):
        day_name = _DAY_LABELS[day]
        day_entries = sorted(by_day[day], key=lambda entry: entry[0].slot_index)
        seen_indices: set[int] = set()
        prev_end = -1
        day_sig: list[tuple[int, int, int]] = []

        for expected_idx, (item, start_min, end_min) in enumerate(day_entries):
            if item.slot_index in seen_indices:
                raise Exception(
                    f"Duplicate slot index {item.slot_index} on {day_name}."
                )
            seen_indices.add(item.slot_index)
            if item.slot_index != expected_idx:
                raise Exception(
                    f"{day_name} slot indices must be contiguous (0..{len(day_entries) - 1})."
                )
            if start_min < prev_end:
                raise Exception(
                    f"Overlapping time windows on {day_name} ({item.start_time} - {item.end_time})."
                )
            prev_end = end_min
            day_sig.append((item.slot_index, start_min, end_min))

        sig_tuple = tuple(day_sig)
        if canonical_pattern is None:
            canonical_pattern = sig_tuple
            canonical_day = day_name
        elif sig_tuple != canonical_pattern:
            raise Exception(
                f"Schedule mismatch: {day_name} does not match {canonical_day}. "
                "All active operating days must share identical time slots."
            )


def _cleanup_timeslot_references(
    db, target_ids: set[uuid.UUID], valid_ids: set[uuid.UUID]
) -> tuple[int, int]:
    """Delete assignments and blocked slots referencing deleted or orphaned timeslots."""
    stale_assign_filter = (
        TimetableAssignment.timeslot_id.in_(target_ids)
        | ~TimetableAssignment.timeslot_id.in_(valid_ids)
        if valid_ids
        else True
    )
    removed_assignments = (
        db.query(TimetableAssignment)
        .filter(stale_assign_filter)
        .delete(synchronize_session=False)
    )

    removed_blocks = 0
    for model in (RoomBlockedTimeslot, InstructorBlockedTimeslot):
        stale_block_filter = (
            model.timeslot_id.in_(target_ids) | ~model.timeslot_id.in_(valid_ids)
            if valid_ids
            else True
        )
        removed_blocks += (
            db.query(model).filter(stale_block_filter).delete(synchronize_session=False)
        )

    return int(removed_assignments or 0), int(removed_blocks or 0)


@strawberry.type
class Mutation:
    # --- Timetable Mutations ---
    @strawberry.mutation
    def create_timetable(
        self, info: strawberry.Info, term_id: strawberry.ID, is_active: bool = False
    ) -> TimetableType:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        tt = Timetable(term_id=term_uuid, is_active=is_active)
        db.add(tt)
        db.commit()
        return tt

    @strawberry.mutation
    def clone_timetable(
        self, info: strawberry.Info, id: strawberry.ID
    ) -> TimetableType:
        db = info.context.db
        source_uuid = uuid.UUID(str(id))
        source_tt = db.get(Timetable, source_uuid)
        if source_tt is None:
            raise Exception(f"Timetable with ID {id} not found")

        # Create cloned Timetable record
        cloned_tt = Timetable(
            term_id=source_tt.term_id,
            is_active=False,
            solver_run_id=source_tt.solver_run_id,
        )
        db.add(cloned_tt)
        db.flush()

        # Copy all assignments
        source_asgs = (
            db.query(TimetableAssignment).filter_by(timetable_id=source_uuid).all()
        )
        for asg in source_asgs:
            cloned_asg = TimetableAssignment(
                timetable_id=cloned_tt.id,
                cohort_id=asg.cohort_id,
                subject_id=asg.subject_id,
                instructor_id=asg.instructor_id,
                room_id=asg.room_id,
                timeslot_id=asg.timeslot_id,
                is_pinned=asg.is_pinned,
            )
            db.add(cloned_asg)

        db.commit()
        return cloned_tt

    @strawberry.mutation
    def delete_timetable(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        try:
            tt_uuid = uuid.UUID(str(id))
            tt = db.get(Timetable, tt_uuid)
            if tt is None:
                return False
            db.query(TimetableAssignment).filter_by(timetable_id=tt_uuid).delete()
            db.delete(tt)
            db.commit()
            return True
        except Exception:
            return False

    @strawberry.mutation
    def publish_timetable(
        self, info: strawberry.Info, id: strawberry.ID
    ) -> TimetableType:
        db = info.context.db
        tt_uuid = uuid.UUID(str(id))
        tt = db.get(Timetable, tt_uuid)
        if tt is None:
            raise Exception(f"Timetable with ID {id} not found")

        # Deactivate all other timetables for the same term
        db.query(Timetable).filter_by(term_id=tt.term_id).update({"is_active": False})
        tt.is_active = True
        db.commit()
        return tt

    @strawberry.mutation
    def unpublish_timetable(
        self, info: strawberry.Info, id: strawberry.ID
    ) -> TimetableType:
        db = info.context.db
        tt_uuid = uuid.UUID(str(id))
        tt = db.get(Timetable, tt_uuid)
        if tt is None:
            raise Exception(f"Timetable with ID {id} not found")

        tt.is_active = False
        db.commit()
        return tt

    @strawberry.mutation
    def toggle_assignment_pin(
        self, info: strawberry.Info, id: strawberry.ID, is_pinned: bool
    ) -> bool:
        db = info.context.db
        try:
            asg = _find_assignment_by_id(db, str(id))
            if asg:
                asg.is_pinned = is_pinned
                db.commit()
                return True
        except Exception:
            db.rollback()
        return False

    @strawberry.mutation
    def update_assignment_timeslot(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        day_of_week: int,
        slot_index: int,
    ) -> bool:
        db = info.context.db
        asg = _find_assignment_by_id(db, str(id))
        if not asg:
            raise Exception("Schedule assignment not found.")

        ts = (
            db.query(Timeslot)
            .filter_by(day_of_week=day_of_week, slot_index=slot_index)
            .first()
        )
        if not ts:
            raise Exception(
                f"Timeslot not found for day={day_of_week}, slot={slot_index}."
            )

        tt = db.get(Timetable, asg.timetable_id)
        if tt is not None:
            conflicts = diagnose_candidate_placement(
                db,
                timetable=tt,
                target_ts=ts,
                cohort_id=asg.cohort_id,
                subject_id=asg.subject_id,
                instructor_id=asg.instructor_id,
                room_id=asg.room_id,
                exclude_ids={asg.id},
                check_capability_rules=False,
                candidate_id=asg.id,
            )
            if conflicts:
                subj_code = asg.subject.code if asg.subject else str(asg.subject_id)
                coh_code = asg.cohort.code if asg.cohort else str(asg.cohort_id)
                raise Exception(
                    format_conflict_exception(
                        f"Cannot move {subj_code} ({coh_code}) to {full_slot_label(ts)}",
                        conflicts,
                    )
                )

        try:
            asg.timeslot_id = ts.id
            db.commit()
            return True
        except Exception as e:
            db.rollback()
            raise Exception(f"Failed to move assignment: {e}")

    @strawberry.mutation
    def update_assignment_details(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        day_of_week: Optional[int] = None,
        slot_index: Optional[int] = None,
        room_id: Optional[strawberry.ID] = None,
        instructor_id: Optional[strawberry.ID] = None,
        is_pinned: Optional[bool] = None,
    ) -> bool:
        db = info.context.db
        asg = _find_assignment_by_id(db, str(id))
        if not asg:
            raise Exception("Schedule assignment not found.")

        target_ts = asg.timeslot
        if day_of_week is not None and slot_index is not None:
            target_ts = (
                db.query(Timeslot)
                .filter_by(day_of_week=day_of_week, slot_index=slot_index)
                .first()
            )
            if target_ts is None:
                raise Exception(
                    f"Timeslot not found for day={day_of_week}, slot={slot_index}."
                )

        next_room_id = uuid.UUID(str(room_id)) if room_id is not None else asg.room_id
        next_inst_id = (
            uuid.UUID(str(instructor_id))
            if instructor_id is not None
            else asg.instructor_id
        )

        # Only enforce placement & capability rules when changing time, room, or instructor
        changing_placement = (
            day_of_week is not None
            or slot_index is not None
            or room_id is not None
            or instructor_id is not None
        )
        tt = db.get(Timetable, asg.timetable_id)
        if changing_placement and tt is not None and target_ts is not None:
            conflicts = diagnose_candidate_placement(
                db,
                timetable=tt,
                target_ts=target_ts,
                cohort_id=asg.cohort_id,
                subject_id=asg.subject_id,
                instructor_id=next_inst_id,
                room_id=next_room_id,
                exclude_ids={asg.id},
                check_capability_rules=True,
                candidate_id=asg.id,
            )
            if conflicts:
                subj_code = asg.subject.code if asg.subject else str(asg.subject_id)
                coh_code = asg.cohort.code if asg.cohort else str(asg.cohort_id)
                raise Exception(
                    format_conflict_exception(
                        f"Cannot update {subj_code} ({coh_code}) at {full_slot_label(target_ts)}",
                        conflicts,
                    )
                )

        try:
            if target_ts is not None and (
                day_of_week is not None and slot_index is not None
            ):
                asg.timeslot_id = target_ts.id
            if room_id is not None:
                asg.room_id = next_room_id
            if instructor_id is not None:
                asg.instructor_id = next_inst_id
            if is_pinned is not None:
                asg.is_pinned = is_pinned
            db.commit()
            return True
        except Exception as e:
            db.rollback()
            raise Exception(f"Failed to update assignment details: {e}")

    @strawberry.mutation
    def create_timetable_assignment(
        self,
        info: strawberry.Info,
        timetable_id: strawberry.ID,
        cohort_id: strawberry.ID,
        subject_id: strawberry.ID,
        instructor_id: strawberry.ID,
        room_id: strawberry.ID,
        day_of_week: int,
        slot_index: int,
        is_pinned: bool = True,
    ) -> TimetableAssignmentType:
        db = info.context.db
        ts = (
            db.query(Timeslot)
            .filter_by(day_of_week=day_of_week, slot_index=slot_index)
            .first()
        )
        if ts is None:
            raise Exception(
                f"Timeslot not found for day={day_of_week}, slot={slot_index}"
            )
        tt_uuid = uuid.UUID(str(timetable_id))
        coh_uuid = uuid.UUID(str(cohort_id))
        sub_uuid = uuid.UUID(str(subject_id))
        inst_uuid = uuid.UUID(str(instructor_id))
        rm_uuid = uuid.UUID(str(room_id))

        existing = (
            db.query(TimetableAssignment)
            .filter_by(timetable_id=tt_uuid, cohort_id=coh_uuid, subject_id=sub_uuid)
            .first()
        )
        exclude_ids = {existing.id} if existing is not None else set()

        tt = db.get(Timetable, tt_uuid)
        if tt is not None:
            conflicts = diagnose_candidate_placement(
                db,
                timetable=tt,
                target_ts=ts,
                cohort_id=coh_uuid,
                subject_id=sub_uuid,
                instructor_id=inst_uuid,
                room_id=rm_uuid,
                exclude_ids=exclude_ids,
                check_capability_rules=True,
                candidate_id=existing.id if existing is not None else None,
            )
            if conflicts:
                raise Exception(
                    format_conflict_exception(
                        f"Cannot assign slot at {full_slot_label(ts)}",
                        conflicts,
                    )
                )

        if existing:
            existing.instructor_id = inst_uuid
            existing.room_id = rm_uuid
            existing.timeslot_id = ts.id
            existing.is_pinned = is_pinned
            asg = existing
        else:
            asg = TimetableAssignment(
                timetable_id=tt_uuid,
                cohort_id=coh_uuid,
                subject_id=sub_uuid,
                instructor_id=inst_uuid,
                room_id=rm_uuid,
                timeslot_id=ts.id,
                is_pinned=is_pinned,
            )
            db.add(asg)
        try:
            db.commit()
            db.refresh(asg)
        except Exception as e:
            db.rollback()
            raise Exception(
                f"Conflict saving assignment (cohort, room, or instructor already booked in this slot): {e}"
            )
        return asg

    @strawberry.mutation
    def swap_assignment_timeslots(
        self,
        info: strawberry.Info,
        id_a: strawberry.ID,
        id_b: strawberry.ID,
    ) -> bool:
        db = info.context.db
        asg_a = _find_assignment_by_id(db, str(id_a))
        asg_b = _find_assignment_by_id(db, str(id_b))
        if not asg_a or not asg_b:
            raise Exception("One or both schedule assignments were not found.")
        if asg_a.id == asg_b.id:
            return True

        swap_conflicts = diagnose_assignment_swap(db, asg_a=asg_a, asg_b=asg_b)
        if swap_conflicts:
            raise Exception(
                format_conflict_exception("Cannot swap classes", swap_conflicts)
            )

        snap_a = {
            "id": asg_a.id,
            "timetable_id": asg_a.timetable_id,
            "cohort_id": asg_a.cohort_id,
            "subject_id": asg_a.subject_id,
            "instructor_id": asg_a.instructor_id,
            "room_id": asg_a.room_id,
            "timeslot_id": asg_b.timeslot_id,
            "is_pinned": asg_a.is_pinned,
        }
        snap_b = {
            "id": asg_b.id,
            "timetable_id": asg_b.timetable_id,
            "cohort_id": asg_b.cohort_id,
            "subject_id": asg_b.subject_id,
            "instructor_id": asg_b.instructor_id,
            "room_id": asg_b.room_id,
            "timeslot_id": asg_a.timeslot_id,
            "is_pinned": asg_b.is_pinned,
        }
        try:
            db.delete(asg_a)
            db.delete(asg_b)
            db.flush()
            db.add(TimetableAssignment(**snap_a))
            db.add(TimetableAssignment(**snap_b))
            db.commit()
            return True
        except Exception as e:
            db.rollback()
            raise Exception(f"Cannot swap assignments due to schedule conflict: {e}")

    @strawberry.mutation
    def delete_timetable_assignment(
        self, info: strawberry.Info, id: strawberry.ID
    ) -> bool:
        db = info.context.db
        asg = _find_assignment_by_id(db, str(id))
        if asg is None:
            return False
        db.delete(asg)
        db.commit()
        return True

    @strawberry.mutation
    def clear_timetable_assignments(
        self, info: strawberry.Info, timetable_id: strawberry.ID
    ) -> bool:
        db = info.context.db
        tt_uuid = uuid.UUID(str(timetable_id))
        db.query(TimetableAssignment).filter_by(timetable_id=tt_uuid).delete()
        db.commit()
        return True

    # --- Modality Mutations ---
    @strawberry.mutation
    def create_modality(self, info: strawberry.Info, label: str) -> ModalityType:
        db = info.context.db
        mod = Modality(label=label)
        db.add(mod)
        db.commit()
        return ModalityType(id=str(mod.id), label=mod.label)

    @strawberry.mutation
    def delete_modality(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        mod_uuid = uuid.UUID(str(id))
        mod = db.get(Modality, mod_uuid)
        if mod is None:
            return False
        if (
            db.query(Room).filter_by(modality_id=mod_uuid).first() is not None
            or db.query(Subject).filter_by(modality_id=mod_uuid).first() is not None
        ):
            raise Exception(
                "Cannot delete modality while rooms or subjects still reference it."
            )
        db.delete(mod)
        db.commit()
        return True

    # --- Timeslot Mutations ---
    @strawberry.mutation
    def create_timeslot(
        self,
        info: strawberry.Info,
        day_of_week: int,
        slot_index: Optional[int] = None,
        start_time: Optional[str] = None,
        end_time: Optional[str] = None,
    ) -> TimeslotType:
        db = info.context.db
        if slot_index is None:
            max_slot = (
                db.query(func.max(Timeslot.slot_index))
                .filter_by(day_of_week=day_of_week)
                .scalar()
            )
            slot_index = (max_slot + 1) if max_slot is not None else 0

        default_slot_times = {
            0: ("08:00 AM", "11:00 AM"),
            1: ("01:00 PM", "04:00 PM"),
            2: ("05:00 PM", "08:00 PM"),
        }
        fallback_st, fallback_et = default_slot_times.get(
            slot_index, ("08:00 AM", "11:00 AM")
        )
        final_st = start_time or fallback_st
        final_et = end_time or fallback_et

        existing = (
            db.query(Timeslot)
            .filter_by(day_of_week=day_of_week, slot_index=slot_index)
            .first()
        )
        if existing:
            if start_time is not None:
                existing.start_time = start_time
            if end_time is not None:
                existing.end_time = end_time
            db.commit()
            return existing
        ts = Timeslot(
            day_of_week=day_of_week,
            slot_index=slot_index,
            start_time=final_st,
            end_time=final_et,
        )
        db.add(ts)
        db.commit()
        return ts

    @strawberry.mutation
    def update_timeslot(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        day_of_week: Optional[int] = None,
        slot_index: Optional[int] = None,
        start_time: Optional[str] = None,
        end_time: Optional[str] = None,
    ) -> TimeslotType:
        db = info.context.db
        ts = db.get(Timeslot, uuid.UUID(str(id)))
        if ts is None:
            raise Exception("Timeslot not found")
        if day_of_week is not None:
            ts.day_of_week = day_of_week
        if slot_index is not None:
            ts.slot_index = slot_index
        if start_time is not None:
            ts.start_time = start_time
        if end_time is not None:
            ts.end_time = end_time
        db.commit()
        return ts

    @strawberry.mutation
    def delete_timeslot(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        try:
            ts_uuid = uuid.UUID(str(id))
            ts = db.get(Timeslot, ts_uuid)
            if ts:
                all_ids = {r.id for r in db.query(Timeslot.id).all()}
                _cleanup_timeslot_references(db, {ts_uuid}, all_ids)
                db.delete(ts)
                db.commit()
                return True
        except Exception:
            db.rollback()
        return False

    @strawberry.mutation
    def sync_timeslots(
        self,
        info: strawberry.Info,
        slots: List[TimeslotSyncInput],
    ) -> SyncTimeslotsResult:
        """Atomically replace/update the weekly timeslot grid while pruning stale references."""
        db = info.context.db
        _validate_sync_timeslots(slots)

        existing_rows = db.query(Timeslot).all()
        all_existing_ids = {row.id for row in existing_rows}
        by_id = {row.id: row for row in existing_rows}
        by_day_time = {
            (
                row.day_of_week,
                row.start_time.strip().upper(),
                row.end_time.strip().upper(),
            ): row
            for row in existing_rows
        }
        by_day_slot = {(row.day_of_week, row.slot_index): row for row in existing_rows}

        matched_ids: set[uuid.UUID] = set()
        kept_updates: list[tuple[Timeslot, TimeslotSyncInput]] = []
        new_items: list[TimeslotSyncInput] = []

        for item in slots:
            candidate: Optional[Timeslot] = None
            if item.id:
                try:
                    item_uuid = uuid.UUID(str(item.id))
                    cand = by_id.get(item_uuid)
                    if (
                        cand is not None
                        and cand.id not in matched_ids
                        and cand.day_of_week == item.day_of_week
                    ):
                        candidate = cand
                except Exception:
                    pass

            if candidate is None:
                cand = by_day_time.get(
                    (
                        item.day_of_week,
                        item.start_time.strip().upper(),
                        item.end_time.strip().upper(),
                    )
                )
                if cand is not None and cand.id not in matched_ids:
                    candidate = cand

            if candidate is None:
                cand = by_day_slot.get((item.day_of_week, item.slot_index))
                if cand is not None and cand.id not in matched_ids:
                    candidate = cand

            if candidate is not None:
                matched_ids.add(candidate.id)
                kept_updates.append((candidate, item))
            else:
                new_items.append(item)

        removed_ids = all_existing_ids - matched_ids

        try:
            removed_assignments, removed_blocked_slots = _cleanup_timeslot_references(
                db, removed_ids, all_existing_ids
            )
            if removed_ids:
                db.query(Timeslot).filter(Timeslot.id.in_(removed_ids)).delete(
                    synchronize_session=False
                )
                db.flush()

            # Temporarily offset any re-indexed kept rows so SQLite uniqueness/triggers don't collide mid-update
            for idx, (row, item) in enumerate(kept_updates):
                if row.slot_index != item.slot_index:
                    row.slot_index = 10000 + idx
            if kept_updates:
                db.flush()

            for row, item in kept_updates:
                row.day_of_week = item.day_of_week
                row.slot_index = item.slot_index
                row.start_time = item.start_time.strip()
                row.end_time = item.end_time.strip()

            for item in new_items:
                db.add(
                    Timeslot(
                        day_of_week=item.day_of_week,
                        slot_index=item.slot_index,
                        start_time=item.start_time.strip(),
                        end_time=item.end_time.strip(),
                    )
                )

            db.commit()

            refreshed = (
                db.query(Timeslot)
                .order_by(
                    Timeslot.day_of_week.asc(),
                    Timeslot.slot_index.asc(),
                    Timeslot.created_at.asc(),
                )
                .all()
            )
            return SyncTimeslotsResult(
                timeslots=refreshed,
                removed_assignments=removed_assignments,
                removed_blocked_slots=removed_blocked_slots,
            )
        except Exception:
            db.rollback()
            raise

    # --- Room Mutations ---
    @strawberry.mutation
    def create_room(
        self, info: strawberry.Info, code: str, modality_id: strawberry.ID
    ) -> RoomType:
        db = info.context.db
        room = Room(code=code, modality_id=uuid.UUID(str(modality_id)))
        db.add(room)
        db.commit()
        return room

    @strawberry.mutation
    def update_room(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        code: Optional[str] = None,
        modality_id: Optional[strawberry.ID] = None,
    ) -> RoomType:
        db = info.context.db
        room = db.get(Room, uuid.UUID(str(id)))
        if room is None:
            raise Exception("Room not found")
        if code is not None:
            room.code = code
        if modality_id is not None:
            room.modality_id = uuid.UUID(str(modality_id))
        db.commit()
        return room

    @strawberry.mutation
    def delete_room(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        room_uuid = uuid.UUID(str(id))
        room = db.get(Room, room_uuid)
        if room is None:
            return False
        _ensure_no_timetable_refs(db, "room", room_id=room_uuid)
        db.query(RoomBlockedTimeslot).filter_by(room_id=room_uuid).delete()
        db.delete(room)
        db.commit()
        return True

    # --- Subject Mutations ---
    @strawberry.mutation
    def create_subject(
        self,
        info: strawberry.Info,
        code: str,
        description: str,
        units: int,
        modality_id: strawberry.ID,
    ) -> SubjectType:
        db = info.context.db
        subject = Subject(
            code=code,
            description=description,
            units=units,
            modality_id=uuid.UUID(str(modality_id)),
        )
        db.add(subject)
        db.commit()
        return subject

    @strawberry.mutation
    def update_subject(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        code: Optional[str] = None,
        description: Optional[str] = None,
        units: Optional[int] = None,
        modality_id: Optional[strawberry.ID] = None,
    ) -> SubjectType:
        db = info.context.db
        subject = db.get(Subject, uuid.UUID(str(id)))
        if subject is None:
            raise Exception("Subject not found")
        if code is not None:
            subject.code = code
        if description is not None:
            subject.description = description
        if units is not None:
            subject.units = units
        if modality_id is not None:
            subject.modality_id = uuid.UUID(str(modality_id))
        db.commit()
        return subject

    @strawberry.mutation
    def delete_subject(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        subj_uuid = uuid.UUID(str(id))
        subject = db.get(Subject, subj_uuid)
        if subject is None:
            return False
        _ensure_no_timetable_refs(db, "subject", subject_id=subj_uuid)
        db.query(InstructorSubjectAssignment).filter_by(subject_id=subj_uuid).delete()
        db.query(CohortSubjectEnrollment).filter_by(subject_id=subj_uuid).delete()
        db.query(StudentSubjectAdjustment).filter_by(subject_id=subj_uuid).delete()
        db.delete(subject)
        db.commit()
        return True

    # --- Instructor Mutations ---
    @strawberry.mutation
    def create_instructor(
        self,
        info: strawberry.Info,
        first_name: str,
        last_name: str,
        employment_type: str,
        max_units: int,
        middle_name: Optional[str] = None,
        suffix: Optional[str] = None,
        email: Optional[str] = None,
        provision_account: bool = True,
    ) -> InstructorType:
        db = info.context.db
        instructor = Instructor(
            first_name=first_name,
            last_name=last_name,
            employment_type=_parse_employment_type(employment_type),
            max_units=max_units,
            middle_name=middle_name,
            suffix=suffix,
            email=email,
        )
        db.add(instructor)
        try:
            db.flush()
            user, raw_token = (
                provision_roster_user(
                    db,
                    email=instructor.email,
                    full_name=instructor.full_name,
                    role=UserRole.INSTRUCTOR,
                )
                if provision_account and instructor.email
                else (None, None)
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        _dispatch_and_record_invite(info, user, raw_token)
        return instructor

    @strawberry.mutation
    def update_instructor(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        first_name: Optional[str] = None,
        last_name: Optional[str] = None,
        middle_name: Optional[str] = None,
        suffix: Optional[str] = None,
        email: Optional[str] = None,
        employment_type: Optional[str] = None,
        max_units: Optional[int] = None,
    ) -> InstructorType:
        db = info.context.db
        instructor = db.get(Instructor, uuid.UUID(str(id)))
        if instructor is None:
            raise Exception("Instructor not found")
        old_email = instructor.email
        if first_name is not None:
            instructor.first_name = first_name
        if last_name is not None:
            instructor.last_name = last_name
        if middle_name is not None:
            instructor.middle_name = middle_name
        if suffix is not None:
            instructor.suffix = suffix
        if email is not None:
            instructor.email = email
        if employment_type is not None:
            instructor.employment_type = _parse_employment_type(employment_type)
        if max_units is not None:
            instructor.max_units = max_units

        try:
            db.flush()
            user, raw_token = sync_roster_user_update(
                db,
                old_email=old_email,
                new_email=instructor.email,
                full_name=instructor.full_name,
                role=UserRole.INSTRUCTOR,
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        _dispatch_and_record_invite(info, user, raw_token)
        return instructor

    @strawberry.mutation
    def delete_instructor(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        inst_uuid = uuid.UUID(str(id))
        instructor = db.get(Instructor, inst_uuid)
        if instructor is None:
            return False
        _ensure_no_timetable_refs(db, "instructor", instructor_id=inst_uuid)
        inst_email = instructor.email
        db.query(InstructorSubjectAssignment).filter_by(
            instructor_id=inst_uuid
        ).delete()
        db.query(InstructorBlockedTimeslot).filter_by(instructor_id=inst_uuid).delete()
        db.delete(instructor)
        deactivate_roster_user(db, email=inst_email, role=UserRole.INSTRUCTOR)
        db.commit()
        return True

    @strawberry.mutation
    def assign_instructor_subject(
        self,
        info: strawberry.Info,
        instructor_id: strawberry.ID,
        subject_id: strawberry.ID,
    ) -> bool:
        db = info.context.db
        inst_uuid = uuid.UUID(str(instructor_id))
        subj_uuid = uuid.UUID(str(subject_id))
        existing = (
            db.query(InstructorSubjectAssignment)
            .filter_by(instructor_id=inst_uuid, subject_id=subj_uuid)
            .first()
        )
        if existing:
            return True
        assign = InstructorSubjectAssignment(
            instructor_id=inst_uuid,
            subject_id=subj_uuid,
        )
        db.add(assign)
        db.commit()
        return True

    @strawberry.mutation
    def unassign_instructor_subject(
        self,
        info: strawberry.Info,
        instructor_id: strawberry.ID,
        subject_id: strawberry.ID,
    ) -> bool:
        db = info.context.db
        inst_uuid = uuid.UUID(str(instructor_id))
        subj_uuid = uuid.UUID(str(subject_id))
        existing = (
            db.query(InstructorSubjectAssignment)
            .filter_by(instructor_id=inst_uuid, subject_id=subj_uuid)
            .first()
        )
        if existing is None:
            return False
        db.delete(existing)
        db.commit()
        return True

    # --- Cohort & Student Mutations ---
    @strawberry.mutation
    def create_cohort(self, info: strawberry.Info, code: str) -> CohortType:
        db = info.context.db
        cohort = Cohort(code=code.strip())
        db.add(cohort)
        db.commit()
        return cohort

    @strawberry.mutation
    def update_cohort(
        self, info: strawberry.Info, id: strawberry.ID, code: str
    ) -> CohortType:
        db = info.context.db
        cohort = db.get(Cohort, uuid.UUID(str(id)))
        if cohort is None:
            raise Exception("Cohort not found")
        cohort.code = code.strip()
        db.commit()
        return cohort

    @strawberry.mutation
    def delete_cohort(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        coh_uuid = uuid.UUID(str(id))
        cohort = db.get(Cohort, coh_uuid)
        if cohort is None:
            return False
        _ensure_no_timetable_refs(db, "cohort", cohort_id=coh_uuid)
        db.query(CohortAssignment).filter_by(cohort_id=coh_uuid).delete()
        db.query(CohortSubjectEnrollment).filter_by(cohort_id=coh_uuid).delete()
        db.delete(cohort)
        db.commit()
        return True

    @strawberry.mutation
    def create_student(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        first_name: str,
        last_name: str,
        email: Optional[str] = None,
        middle_name: Optional[str] = None,
        suffix: Optional[str] = None,
        term_id: Optional[strawberry.ID] = None,
        cohort_id: Optional[strawberry.ID] = None,
        provision_account: bool = True,
        is_irregular: bool = False,
    ) -> StudentType:
        db = info.context.db
        student_id = str(id).strip()
        if not student_id or len(student_id) > 16:
            raise Exception("Student ID must be between 1 and 16 characters.")
        if db.get(Student, student_id) is not None:
            raise Exception(f"Student ID '{student_id}' already exists.")

        student = Student(
            id=student_id,
            first_name=first_name.strip(),
            last_name=last_name.strip(),
            email=email,
            middle_name=middle_name.strip() if middle_name else None,
            suffix=suffix.strip() if suffix else None,
            is_irregular=is_irregular,
        )
        db.add(student)
        try:
            db.flush()
            if term_id is not None:
                term_uuid = uuid.UUID(str(term_id))
                if is_irregular:
                    _ensure_irregular_cohort(db, student, term_uuid)
                elif cohort_id is not None:
                    _set_regular_student_cohort(
                        db, term_uuid, uuid.UUID(str(cohort_id)), student.id
                    )
            user, raw_token = (
                provision_roster_user(
                    db,
                    email=student.email,
                    full_name=student.full_name,
                    role=UserRole.STUDENT,
                )
                if provision_account and student.email
                else (None, None)
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        _dispatch_and_record_invite(info, user, raw_token)
        return student

    @strawberry.mutation
    def update_student(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        first_name: Optional[str] = None,
        last_name: Optional[str] = None,
        email: Optional[str] = None,
        middle_name: Optional[str] = None,
        suffix: Optional[str] = None,
        is_irregular: Optional[bool] = None,
        term_id: Optional[strawberry.ID] = None,
        cohort_id: Optional[strawberry.ID] = None,
    ) -> StudentType:
        db = info.context.db
        student = db.get(Student, str(id))
        if student is None:
            raise Exception("Student not found")
        old_email = student.email
        was_irregular = student.is_irregular
        if first_name is not None:
            student.first_name = first_name.strip()
        if last_name is not None:
            student.last_name = last_name.strip()
        if email is not None:
            student.email = email
        if middle_name is not None:
            student.middle_name = middle_name.strip() if middle_name else None
        if suffix is not None:
            student.suffix = suffix.strip() if suffix else None
        try:
            if is_irregular is not None:
                student.is_irregular = is_irregular
            if term_id is not None:
                term_uuid = uuid.UUID(str(term_id))
                if student.is_irregular:
                    _ensure_irregular_cohort(db, student, term_uuid)
                else:
                    if was_irregular:
                        _cleanup_irregular_cohort_term(db, student.id, term_uuid)
                    if cohort_id is not None:
                        _set_regular_student_cohort(
                            db, term_uuid, uuid.UUID(str(cohort_id)), student.id
                        )
            db.flush()
            user, raw_token = sync_roster_user_update(
                db,
                old_email=old_email,
                new_email=student.email,
                full_name=student.full_name,
                role=UserRole.STUDENT,
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        _dispatch_and_record_invite(info, user, raw_token)
        return student

    @strawberry.mutation
    def delete_student(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        student_str = str(id)
        student = db.get(Student, student_str)
        if student is None:
            return False

        irr_cohort = (
            db.query(Cohort).filter_by(code=f"IRR-{student_str}"[:16]).first()
        )
        if irr_cohort is not None:
            _ensure_no_timetable_refs(
                db, "irregular student schedule", cohort_id=irr_cohort.id
            )

        stud_email = student.email
        db.query(CohortAssignment).filter_by(student_id=student_str).delete()
        db.query(StudentSubjectAdjustment).filter_by(student_id=student_str).delete()
        if irr_cohort is not None:
            db.query(CohortSubjectEnrollment).filter_by(cohort_id=irr_cohort.id).delete()
            db.query(CohortAssignment).filter_by(cohort_id=irr_cohort.id).delete()
            db.delete(irr_cohort)
        db.delete(student)
        deactivate_roster_user(db, email=stud_email, role=UserRole.STUDENT)
        db.commit()
        return True

    @strawberry.mutation
    def enroll_cohort_subject(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        cohort_id: strawberry.ID,
        subject_id: strawberry.ID,
    ) -> CohortSubjectEnrollmentType:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        coh_uuid = uuid.UUID(str(cohort_id))
        subj_uuid = uuid.UUID(str(subject_id))
        existing = (
            db.query(CohortSubjectEnrollment)
            .filter_by(cohort_id=coh_uuid, subject_id=subj_uuid, term_id=term_uuid)
            .first()
        )
        if existing:
            return existing
        enr = CohortSubjectEnrollment(
            cohort_id=coh_uuid, subject_id=subj_uuid, term_id=term_uuid
        )
        db.add(enr)
        db.commit()
        return enr

    @strawberry.mutation
    def unenroll_cohort_subject(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        cohort_id: strawberry.ID,
        subject_id: strawberry.ID,
    ) -> bool:
        db = info.context.db
        deleted = (
            db.query(CohortSubjectEnrollment)
            .filter_by(
                cohort_id=uuid.UUID(str(cohort_id)),
                subject_id=uuid.UUID(str(subject_id)),
                term_id=uuid.UUID(str(term_id)),
            )
            .delete()
        )
        db.commit()
        return deleted > 0

    # --- Term Mutations ---
    @strawberry.mutation
    def create_term(
        self, info: strawberry.Info, name: str, start_date: str, end_date: str
    ) -> TermType:
        from datetime import date

        db = info.context.db
        term = Term(
            name=name,
            start_date=date.fromisoformat(start_date),
            end_date=date.fromisoformat(end_date),
        )
        db.add(term)
        db.commit()
        return term

    # --- Seasonal Assignments ---
    @strawberry.mutation
    def assign_cohort_student(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        student_id: strawberry.ID,
        cohort_id: strawberry.ID,
    ) -> CohortAssignmentType:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        cohort_uuid = uuid.UUID(str(cohort_id))
        student_str = str(student_id)
        assign = _set_regular_student_cohort(db, term_uuid, cohort_uuid, student_str)
        db.commit()
        return assign

    @strawberry.mutation
    def bulk_assign_cohort_students(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        cohort_id: strawberry.ID,
        student_ids: List[strawberry.ID],
    ) -> List[CohortAssignmentType]:
        """Assign or move multiple regular Stage 1 students into a cohort section for a term."""
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        cohort_uuid = uuid.UUID(str(cohort_id))
        seen: set[str] = set()
        results: List[CohortAssignment] = []
        try:
            for sid in student_ids:
                s_str = str(sid).strip()
                if not s_str or s_str in seen:
                    continue
                seen.add(s_str)
                results.append(
                    _set_regular_student_cohort(db, term_uuid, cohort_uuid, s_str)
                )
            db.commit()
        except Exception:
            db.rollback()
            raise
        return results

    @strawberry.mutation
    def unassign_cohort_student(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        student_id: strawberry.ID,
    ) -> bool:
        """Remove a regular student's cohort placement for a term while preserving their master profile and account."""
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        student_str = str(student_id).strip()
        student = db.get(Student, student_str)
        if student is not None and student.is_irregular:
            raise Exception(
                "Cannot unassign an irregular student's internal cohort here. "
                "Switch them to Regular status in Students instead."
            )
        deleted = (
            db.query(CohortAssignment)
            .filter_by(student_id=student_str, term_id=term_uuid)
            .delete()
        )
        db.commit()
        return deleted > 0

    # --- Blocked Timeslots ---
    @strawberry.mutation
    def set_instructor_blocked_timeslots(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        instructor_id: strawberry.ID,
        timeslot_ids: List[strawberry.ID],
    ) -> List[InstructorBlockedTimeslotType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        instructor_uuid = uuid.UUID(str(instructor_id))

        # Clear existing
        db.query(InstructorBlockedTimeslot).filter_by(
            term_id=term_uuid, instructor_id=instructor_uuid
        ).delete()
        db.flush()

        # Insert new
        records = []
        for ts_id in timeslot_ids:
            rec = InstructorBlockedTimeslot(
                term_id=term_uuid,
                instructor_id=instructor_uuid,
                timeslot_id=uuid.UUID(str(ts_id)),
            )
            db.add(rec)
            records.append(rec)
        db.commit()
        return records

    @strawberry.mutation
    def set_room_blocked_timeslots(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        room_id: strawberry.ID,
        timeslot_ids: List[strawberry.ID],
    ) -> List[RoomBlockedTimeslotType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        room_uuid = uuid.UUID(str(room_id))

        # Clear existing
        db.query(RoomBlockedTimeslot).filter_by(
            term_id=term_uuid, room_id=room_uuid
        ).delete()
        db.flush()

        # Insert new
        records = []
        for ts_id in timeslot_ids:
            rec = RoomBlockedTimeslot(
                term_id=term_uuid, room_id=room_uuid, timeslot_id=uuid.UUID(str(ts_id))
            )
            db.add(rec)
            records.append(rec)
        db.commit()
        return records

    # --- Student Subject Adjustments ---
    @strawberry.mutation
    def adjust_student_enrollment(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        student_id: strawberry.ID,
        subject_id: strawberry.ID,
        is_addition: bool,
        reason: Optional[str] = None,
    ) -> StudentSubjectAdjustmentType:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        subject_uuid = uuid.UUID(str(subject_id))
        student_str = str(student_id)
        student = db.get(Student, student_str)

        # Check for existing adjustment
        adj = (
            db.query(StudentSubjectAdjustment)
            .filter_by(
                student_id=student_str, subject_id=subject_uuid, term_id=term_uuid
            )
            .first()
        )

        if student and student.is_irregular and is_addition:
            if not (adj and adj.is_addition):
                current_count = _count_irregular_subjects(db, student_str, term_uuid)
                if current_count >= MAX_IRREGULAR_SUBJECTS:
                    raise Exception(
                        f"Irregular students can enroll in at most {MAX_IRREGULAR_SUBJECTS} subjects per term."
                    )
            irreg_cohort = _ensure_irregular_cohort(db, student, term_uuid)
            existing_ce = (
                db.query(CohortSubjectEnrollment)
                .filter_by(
                    cohort_id=irreg_cohort.id,
                    subject_id=subject_uuid,
                    term_id=term_uuid,
                )
                .first()
            )
            if not existing_ce:
                db.add(
                    CohortSubjectEnrollment(
                        cohort_id=irreg_cohort.id,
                        subject_id=subject_uuid,
                        term_id=term_uuid,
                    )
                )

        if adj:
            adj.is_addition = is_addition
            adj.reason = reason
        else:
            adj = StudentSubjectAdjustment(
                student_id=student_str,
                subject_id=subject_uuid,
                term_id=term_uuid,
                is_addition=is_addition,
                reason=reason,
            )
            db.add(adj)

        if student and student.is_irregular and not is_addition:
            irreg_cohort = _ensure_irregular_cohort(db, student, term_uuid)
            db.query(CohortSubjectEnrollment).filter_by(
                cohort_id=irreg_cohort.id, subject_id=subject_uuid, term_id=term_uuid
            ).delete()

        db.commit()
        return adj

    @strawberry.mutation
    def delete_student_subject_adjustment(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        student_id: strawberry.ID,
        subject_id: strawberry.ID,
    ) -> bool:
        db = info.context.db
        student_str = str(student_id)
        subj_uuid = uuid.UUID(str(subject_id))
        term_uuid = uuid.UUID(str(term_id))
        deleted = (
            db.query(StudentSubjectAdjustment)
            .filter_by(
                student_id=student_str,
                subject_id=subj_uuid,
                term_id=term_uuid,
            )
            .delete()
        )
        student = db.get(Student, student_str)
        if student and student.is_irregular:
            ca = (
                db.query(CohortAssignment)
                .filter_by(student_id=student_str, term_id=term_uuid)
                .first()
            )
            if ca:
                db.query(CohortSubjectEnrollment).filter_by(
                    cohort_id=ca.cohort_id, subject_id=subj_uuid, term_id=term_uuid
                ).delete()
        db.commit()
        return deleted > 0

    @strawberry.mutation
    def enroll_irregular_subject(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        student_id: strawberry.ID,
        subject_id: strawberry.ID,
        enroll: bool = True,
    ) -> bool:
        db = info.context.db
        current_user = getattr(info.context, "current_user", None)
        if current_user is None:
            raise PermissionError("Authentication required.")

        term_uuid = uuid.UUID(str(term_id))
        subj_uuid = uuid.UUID(str(subject_id))
        student_str = str(student_id)

        student = db.get(Student, student_str)
        if student is None:
            raise Exception("Student not found.")
        if not student.is_irregular:
            raise Exception("Self-enrollment is only available for irregular students.")

        if current_user.role != UserRole.ADMIN:
            if (student.email or "").lower() != (current_user.email or "").lower():
                raise PermissionError(
                    "You can only manage your own subject enrollment."
                )
            published = (
                db.query(Timetable).filter_by(term_id=term_uuid, is_active=True).first()
            )
            if published is not None:
                raise Exception(
                    "Official schedule is already published. Contact an administrator to change subjects."
                )

        irreg_cohort = _ensure_irregular_cohort(db, student, term_uuid)

        if enroll:
            existing_adj = (
                db.query(StudentSubjectAdjustment)
                .filter_by(
                    student_id=student_str, subject_id=subj_uuid, term_id=term_uuid
                )
                .first()
            )
            if not (existing_adj and existing_adj.is_addition):
                if (
                    _count_irregular_subjects(db, student_str, term_uuid)
                    >= MAX_IRREGULAR_SUBJECTS
                ):
                    raise Exception(
                        f"Maximum limit of {MAX_IRREGULAR_SUBJECTS} subjects per term reached."
                    )
            if existing_adj:
                existing_adj.is_addition = True
                existing_adj.reason = "Irregular self-enrollment"
            else:
                db.add(
                    StudentSubjectAdjustment(
                        student_id=student_str,
                        subject_id=subj_uuid,
                        term_id=term_uuid,
                        is_addition=True,
                        reason="Irregular self-enrollment",
                    )
                )
            existing_ce = (
                db.query(CohortSubjectEnrollment)
                .filter_by(
                    cohort_id=irreg_cohort.id,
                    subject_id=subj_uuid,
                    term_id=term_uuid,
                )
                .first()
            )
            if not existing_ce:
                db.add(
                    CohortSubjectEnrollment(
                        cohort_id=irreg_cohort.id,
                        subject_id=subj_uuid,
                        term_id=term_uuid,
                    )
                )
        else:
            db.query(StudentSubjectAdjustment).filter_by(
                student_id=student_str, subject_id=subj_uuid, term_id=term_uuid
            ).delete()
            db.query(CohortSubjectEnrollment).filter_by(
                cohort_id=irreg_cohort.id, subject_id=subj_uuid, term_id=term_uuid
            ).delete()

        db.commit()
        return True

    # --- Soft Preferences ---
    @strawberry.mutation
    def save_preferences(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        entity_id: strawberry.ID,
        entity_type: str,
        day_ratings: strawberry.scalars.JSON,
        slot_ratings: strawberry.scalars.JSON,
        gap_desire: int,
        dead_days_desire: Optional[int] = None,
    ) -> TimetablePreferenceType:
        if entity_type not in ["instructor", "student"]:
            raise Exception("Invalid entity type")
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        entity_str = str(entity_id)
        preferences_json = {
            "day_preferences": day_ratings,
            "slot_preferences": slot_ratings,
            "gap_minimization": max(0, min(10, int(gap_desire))),
        }
        if dead_days_desire is not None:
            preferences_json["dead_days_minimization"] = max(
                0, min(10, int(dead_days_desire))
            )

        # Check for existing preference
        pref = (
            db.query(TimetablePreference)
            .filter_by(entity_type=entity_type, entity_id=entity_str, term_id=term_uuid)
            .first()
        )

        if pref:
            pref.preferences = preferences_json
            pref.submitted_at = datetime.now()
        else:
            pref = TimetablePreference(
                entity_type=entity_type,
                entity_id=entity_str,
                term_id=term_uuid,
                preferences=preferences_json,
                submitted_at=datetime.now(),
            )
            db.add(pref)
        db.commit()
        return pref

    # --- Pin Assignment Override ---
    @strawberry.mutation
    def pin_assignment(
        self,
        info: strawberry.Info,
        assignment_id: strawberry.ID,
        timeslot_id: strawberry.ID,
        room_id: strawberry.ID,
        instructor_id: strawberry.ID,
    ) -> TimetableAssignmentType:
        db = info.context.db
        assign = _find_assignment_by_id(db, str(assignment_id))
        if assign is None:
            raise Exception("Timetable assignment not found")
        assign.timeslot_id = uuid.UUID(str(timeslot_id))
        assign.room_id = uuid.UUID(str(room_id))
        assign.instructor_id = uuid.UUID(str(instructor_id))
        assign.is_pinned = True
        db.commit()
        return assign
