import strawberry
from typing import List, Optional
import uuid
from .types import (
    TimeslotType,
    ModalityType,
    RoomType,
    SubjectType,
    InstructorType,
    TermType,
    StudentType,
    CohortType,
    CohortAssignmentType,
    InstructorBlockedTimeslotType,
    RoomBlockedTimeslotType,
    CohortSubjectEnrollmentType,
    StudentSubjectAdjustmentType,
    TimetablePreferenceType,
    TimetableType,
    ScheduleConflictType,
)
from kairos.conflict_detector import diagnose_entire_timetable
from kairos.models import (
    Timeslot,
    Modality,
    Room,
    Subject,
    Instructor,
    Term,
    Student,
    Cohort,
    CohortAssignment,
    InstructorBlockedTimeslot,
    RoomBlockedTimeslot,
    CohortSubjectEnrollment,
    StudentSubjectAdjustment,
    TimetablePreference,
    Timetable,
)


@strawberry.type
class Query:
    @strawberry.field
    def timeslots(self, info: strawberry.Info) -> List[TimeslotType]:
        db = info.context.db
        rows = (
            db.query(Timeslot)
            .order_by(
                Timeslot.day_of_week.asc(),
                Timeslot.slot_index.asc(),
                Timeslot.created_at.asc(),
            )
            .all()
        )
        return rows

    @strawberry.field
    def modalities(self, info: strawberry.Info) -> List[ModalityType]:
        db = info.context.db
        rows = db.query(Modality).all()
        return [ModalityType(id=str(r.id), label=r.label) for r in rows]

    @strawberry.field
    def rooms(self, info: strawberry.Info) -> List[RoomType]:
        db = info.context.db
        rows = db.query(Room).all()
        return rows

    @strawberry.field
    def subjects(self, info: strawberry.Info) -> List[SubjectType]:
        db = info.context.db
        rows = db.query(Subject).all()
        return rows

    @strawberry.field
    def instructors(self, info: strawberry.Info) -> List[InstructorType]:
        db = info.context.db
        rows = db.query(Instructor).all()
        return rows

    @strawberry.field
    def terms(self, info: strawberry.Info) -> List[TermType]:
        db = info.context.db
        rows = db.query(Term).all()
        return rows

    @strawberry.field
    def students(
        self, info: strawberry.Info, term_id: Optional[strawberry.ID] = None
    ) -> List[StudentType]:
        db = info.context.db
        if term_id:
            try:
                term_uuid = uuid.UUID(str(term_id))
                rows = (
                    db.query(Student)
                    .join(CohortAssignment)
                    .filter(CohortAssignment.term_id == term_uuid)
                    .all()
                )
                if rows:
                    return rows
            except Exception:
                pass
        return db.query(Student).all()

    @strawberry.field
    def cohorts(
        self, info: strawberry.Info, term_id: Optional[strawberry.ID] = None
    ) -> List[CohortType]:
        db = info.context.db
        if term_id:
            try:
                term_uuid = uuid.UUID(str(term_id))
                cohorts_from_assign = (
                    db.query(Cohort)
                    .join(CohortAssignment)
                    .filter(CohortAssignment.term_id == term_uuid)
                )
                cohorts_from_enroll = (
                    db.query(Cohort)
                    .join(CohortSubjectEnrollment)
                    .filter(CohortSubjectEnrollment.term_id == term_uuid)
                )
                rows = cohorts_from_assign.union(cohorts_from_enroll).all()
                if rows:
                    return rows
            except Exception:
                pass
        return db.query(Cohort).all()

    @strawberry.field
    def cohort_assignments(
        self, info: strawberry.Info, term_id: strawberry.ID
    ) -> List[CohortAssignmentType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        rows = (
            db.query(CohortAssignment)
            .filter(CohortAssignment.term_id == term_uuid)
            .all()
        )
        return rows

    @strawberry.field
    def instructor_blocked_timeslots(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        instructor_id: Optional[strawberry.ID] = None,
    ) -> List[InstructorBlockedTimeslotType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        q = db.query(InstructorBlockedTimeslot).filter(
            InstructorBlockedTimeslot.term_id == term_uuid
        )
        if instructor_id:
            q = q.filter(
                InstructorBlockedTimeslot.instructor_id == uuid.UUID(str(instructor_id))
            )
        return q.all()

    @strawberry.field
    def room_blocked_timeslots(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        room_id: Optional[strawberry.ID] = None,
    ) -> List[RoomBlockedTimeslotType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        q = db.query(RoomBlockedTimeslot).filter(
            RoomBlockedTimeslot.term_id == term_uuid
        )
        if room_id:
            q = q.filter(RoomBlockedTimeslot.room_id == uuid.UUID(str(room_id)))
        return q.all()

    @strawberry.field
    def cohort_enrollments(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        cohort_id: Optional[strawberry.ID] = None,
    ) -> List[CohortSubjectEnrollmentType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        q = db.query(CohortSubjectEnrollment).filter(
            CohortSubjectEnrollment.term_id == term_uuid
        )
        if cohort_id:
            q = q.filter(CohortSubjectEnrollment.cohort_id == uuid.UUID(str(cohort_id)))
        return q.all()

    @strawberry.field
    def student_subject_adjustments(
        self,
        info: strawberry.Info,
        term_id: strawberry.ID,
        student_id: Optional[strawberry.ID] = None,
    ) -> List[StudentSubjectAdjustmentType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        q = db.query(StudentSubjectAdjustment).filter(
            StudentSubjectAdjustment.term_id == term_uuid
        )
        if student_id:
            q = q.filter(StudentSubjectAdjustment.student_id == str(student_id))
        return q.all()

    @strawberry.field
    def timetable_preferences(
        self, info: strawberry.Info, term_id: strawberry.ID
    ) -> List[TimetablePreferenceType]:
        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        rows = (
            db.query(TimetablePreference)
            .filter(TimetablePreference.term_id == term_uuid)
            .all()
        )
        return rows

    @strawberry.field
    def timetables(
        self, info: strawberry.Info, term_id: strawberry.ID
    ) -> List[TimetableType]:
        from collections import defaultdict
        from kairos.models import TimetableAssignment

        db = info.context.db
        term_uuid = uuid.UUID(str(term_id))
        rows = db.query(Timetable).filter(Timetable.term_id == term_uuid).all()
        if rows:
            tt_ids = [r.id for r in rows]
            grouped = defaultdict(list)
            for asg in (
                db.query(TimetableAssignment)
                .filter(TimetableAssignment.timetable_id.in_(tt_ids))
                .all()
            ):
                grouped[str(asg.timetable_id)].append(asg)
            cache = {str(r.id): grouped.get(str(r.id), []) for r in rows}
            try:
                setattr(info.context, "_cached_timetable_assignments", cache)
            except Exception:
                pass
        return rows

    @strawberry.field
    def timetable(
        self, info: strawberry.Info, id: strawberry.ID
    ) -> Optional[TimetableType]:
        db = info.context.db
        row = db.get(Timetable, uuid.UUID(str(id)))
        return row

    @strawberry.field
    def diagnose_timetable_conflicts(
        self, info: strawberry.Info, timetable_id: strawberry.ID
    ) -> List[ScheduleConflictType]:
        db = info.context.db
        tt_uuid = uuid.UUID(str(timetable_id))
        diagnostics = diagnose_entire_timetable(db, tt_uuid)
        return [
            ScheduleConflictType(
                conflict_type=d.conflict_type,
                title=d.title,
                leg_label=d.leg_label,
                reason=d.reason,
                location_summary=d.location_summary,
                view_perspective=d.view_perspective,
                target_filter=d.target_filter,
                day_of_week=d.day_of_week,
                slot_index=d.slot_index,
                conflicting_assignment_id=d.conflicting_assignment_id,
                affected_assignment_ids=d.affected_assignment_ids,
            )
            for d in diagnostics
        ]
