import strawberry
from datetime import date, datetime
from typing import List, Optional
import uuid


@strawberry.type
class TimeslotType:
    id: strawberry.ID
    day_of_week: int
    slot_index: int
    start_time: Optional[str] = None
    end_time: Optional[str] = None


@strawberry.type
class ModalityType:
    id: strawberry.ID
    label: str


@strawberry.type
class RoomType:
    id: strawberry.ID
    code: str
    modality_id: strawberry.ID

    @strawberry.field
    def modality(self, info: strawberry.Info) -> ModalityType:
        from kairos.models import Modality

        db = info.context.db
        mod_uuid = uuid.UUID(str(self.modality_id))
        mod = db.get(Modality, mod_uuid)
        return ModalityType(id=str(mod.id), label=mod.label)


@strawberry.type
class SubjectType:
    id: strawberry.ID
    code: str
    description: str
    units: int
    modality_id: strawberry.ID

    @strawberry.field
    def modality(self, info: strawberry.Info) -> ModalityType:
        from kairos.models import Modality

        db = info.context.db
        mod_uuid = uuid.UUID(str(self.modality_id))
        mod = db.get(Modality, mod_uuid)
        return ModalityType(id=str(mod.id), label=mod.label)


@strawberry.type
class InstructorType:
    id: strawberry.ID
    first_name: str
    middle_name: Optional[str]
    last_name: str
    suffix: Optional[str]
    email: Optional[str]
    employment_type: str
    max_units: int

    @strawberry.field
    def subject_ids(self, info: strawberry.Info) -> List[strawberry.ID]:
        from kairos.models import InstructorSubjectAssignment

        db = info.context.db
        try:
            inst_uuid = uuid.UUID(str(self.id))
            rows = (
                db.query(InstructorSubjectAssignment)
                .filter_by(instructor_id=inst_uuid)
                .all()
            )
            return [str(r.subject_id) for r in rows]
        except Exception:
            return []


@strawberry.type
class TermType:
    id: strawberry.ID
    name: str
    start_date: date
    end_date: date


@strawberry.type
class StudentType:
    id: strawberry.ID  # String institution-provided ID
    first_name: str
    middle_name: Optional[str]
    last_name: str
    suffix: Optional[str]
    email: Optional[str]


@strawberry.type
class CohortType:
    id: strawberry.ID
    code: str


@strawberry.type
class CohortAssignmentType:
    student_id: strawberry.ID
    cohort_id: strawberry.ID
    term_id: strawberry.ID


@strawberry.type
class InstructorBlockedTimeslotType:
    instructor_id: strawberry.ID
    timeslot_id: strawberry.ID
    term_id: strawberry.ID


@strawberry.type
class RoomBlockedTimeslotType:
    room_id: strawberry.ID
    timeslot_id: strawberry.ID
    term_id: strawberry.ID


@strawberry.type
class CohortSubjectEnrollmentType:
    cohort_id: strawberry.ID
    subject_id: strawberry.ID
    term_id: strawberry.ID


@strawberry.type
class StudentSubjectAdjustmentType:
    student_id: strawberry.ID
    subject_id: strawberry.ID
    term_id: strawberry.ID
    is_addition: bool
    reason: Optional[str]


@strawberry.type
class TimetablePreferenceType:
    id: strawberry.ID
    entity_type: str
    entity_id: strawberry.ID
    term_id: strawberry.ID
    preferences: strawberry.scalars.JSON
    submitted_at: Optional[datetime]


@strawberry.type
class TimetableType:
    id: strawberry.ID
    term_id: strawberry.ID
    created_at: datetime
    is_active: bool
    solver_run_id: Optional[strawberry.ID]

    @strawberry.field
    def assignments(self, info: strawberry.Info) -> List["TimetableAssignmentType"]:
        from kairos.models import TimetableAssignment

        db = info.context.db
        tt_uuid = uuid.UUID(str(self.id))
        rows = db.query(TimetableAssignment).filter_by(timetable_id=tt_uuid).all()
        return rows


@strawberry.type
class TimetableAssignmentType:
    id: strawberry.ID
    timetable_id: strawberry.ID
    cohort_id: strawberry.ID
    subject_id: strawberry.ID
    instructor_id: strawberry.ID
    room_id: strawberry.ID
    timeslot_id: strawberry.ID
    is_pinned: bool
