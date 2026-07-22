import strawberry
import uuid
from datetime import datetime
from typing import Optional, List
from sqlalchemy import func
from .types import (
    TimeslotType,
    RoomType,
    SubjectType,
    ModalityType,
    InstructorType,
    TermType,
    CohortAssignmentType,
    InstructorBlockedTimeslotType,
    RoomBlockedTimeslotType,
    StudentSubjectAdjustmentType,
    TimetablePreferenceType,
    TimetableAssignmentType,
    TimetableType,
)
from kairos.models import (
    Timeslot,
    Room,
    Subject,
    Modality,
    Instructor,
    Term,
    InstructorSubjectAssignment,
    CohortAssignment,
    InstructorBlockedTimeslot,
    RoomBlockedTimeslot,
    StudentSubjectAdjustment,
    TimetablePreference,
    TimetableAssignment,
    Timetable,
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
            pass
        return False

    @strawberry.mutation
    def update_assignment_timeslot(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        day_of_week: int,
        slot_index: int,
    ) -> bool:
        from kairos.models import Timeslot

        db = info.context.db
        try:
            asg = _find_assignment_by_id(db, str(id))
            if asg:
                ts = (
                    db.query(Timeslot)
                    .filter_by(day_of_week=day_of_week, slot_index=slot_index)
                    .first()
                )
                if ts:
                    asg.timeslot_id = ts.id
                    db.commit()
                    return True
        except Exception:
            pass
        return False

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
        from kairos.models import Timeslot

        db = info.context.db
        try:
            asg = _find_assignment_by_id(db, str(id))
            if asg:
                if day_of_week is not None and slot_index is not None:
                    ts = (
                        db.query(Timeslot)
                        .filter_by(day_of_week=day_of_week, slot_index=slot_index)
                        .first()
                    )
                    if ts:
                        asg.timeslot_id = ts.id
                if room_id is not None:
                    asg.room_id = uuid.UUID(str(room_id))
                if instructor_id is not None:
                    asg.instructor_id = uuid.UUID(str(instructor_id))
                if is_pinned is not None:
                    asg.is_pinned = is_pinned
                db.commit()
                return True
        except Exception:
            pass
        return False

    # --- Modality Mutations ---
    @strawberry.mutation
    def create_modality(self, info: strawberry.Info, label: str) -> ModalityType:
        db = info.context.db
        mod = Modality(label=label)
        db.add(mod)
        db.commit()
        return ModalityType(id=str(mod.id), label=mod.label)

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
                db.delete(ts)
                db.commit()
                return True
        except Exception:
            pass
        return False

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
        room = db.get(Room, uuid.UUID(str(id)))
        if room is None:
            return False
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
    def delete_subject(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        subject = db.get(Subject, uuid.UUID(str(id)))
        if subject is None:
            return False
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
    ) -> InstructorType:
        from kairos.models import EmploymentType

        db = info.context.db
        instructor = Instructor(
            first_name=first_name,
            last_name=last_name,
            employment_type=EmploymentType(employment_type),
            max_units=max_units,
            middle_name=middle_name,
            suffix=suffix,
            email=email,
        )
        db.add(instructor)
        db.commit()
        return instructor

    @strawberry.mutation
    def delete_instructor(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        instructor = db.get(Instructor, uuid.UUID(str(id)))
        if instructor is None:
            return False
        db.delete(instructor)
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
        assign = InstructorSubjectAssignment(
            instructor_id=uuid.UUID(str(instructor_id)),
            subject_id=uuid.UUID(str(subject_id)),
        )
        db.add(assign)
        db.commit()
        return True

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

        # Enforce uniqueness constraint (one cohort assignment per student per term)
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
        db.commit()
        return assign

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

        # Check for existing adjustment
        adj = (
            db.query(StudentSubjectAdjustment)
            .filter_by(
                student_id=student_str, subject_id=subject_uuid, term_id=term_uuid
            )
            .first()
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
        db.commit()
        return adj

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
    ) -> TimetablePreferenceType:
        if entity_type not in ["instructor", "student"]:
            raise Exception("Invalid entity type")
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        entity_str = str(entity_id)
        preferences_json = {
            "day_preferences": day_ratings,
            "slot_preferences": slot_ratings,
            "gap_minimization": gap_desire,
        }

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
