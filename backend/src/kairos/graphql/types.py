from collections import defaultdict
from datetime import date, datetime
from typing import Dict, List, Optional
import uuid
import strawberry


def _is_query_operation(info: strawberry.Info) -> bool:
    op = getattr(getattr(info, "operation", None), "operation", None)
    return getattr(op, "value", None) == "query"


def _get_cached_user_status_map(info: strawberry.Info) -> Optional[Dict[str, str]]:
    if not _is_query_operation(info):
        return None
    cached = getattr(info.context, "_cached_user_status_map", None)
    if cached is not None:
        return cached
    from kairos.models.people.user import User
    from kairos.onboarding import get_account_status_label

    rows = info.context.db.query(User).all()
    mapping = {
        u.email.lower().strip(): get_account_status_label(u)
        for u in rows
        if u.email
    }
    try:
        setattr(info.context, "_cached_user_status_map", mapping)
    except Exception:
        pass
    return mapping


def _resolve_email_account_status(info: strawberry.Info, email: Optional[str]) -> str:
    if not email:
        return "none"
    normalized = email.lower().strip()
    status_map = _get_cached_user_status_map(info)
    if status_map is not None:
        return status_map.get(normalized, "none")

    from kairos.models.people.user import User
    from kairos.onboarding import get_account_status_label

    user = info.context.db.query(User).filter(User.email == normalized).first()
    return get_account_status_label(user)


def _get_cached_modality_map(
    info: strawberry.Info,
) -> Optional[Dict[str, "ModalityType"]]:
    if not _is_query_operation(info):
        return None
    cached = getattr(info.context, "_cached_modality_map", None)
    if cached is not None:
        return cached
    from kairos.models import Modality

    rows = info.context.db.query(Modality).all()
    mapping = {str(m.id): ModalityType(id=str(m.id), label=m.label) for m in rows}
    try:
        setattr(info.context, "_cached_modality_map", mapping)
    except Exception:
        pass
    return mapping


@strawberry.type
class TimeslotType:
    id: strawberry.ID
    day_of_week: int
    slot_index: int
    start_time: str
    end_time: str


@strawberry.input
class TimeslotSyncInput:
    day_of_week: int
    slot_index: int
    start_time: str
    end_time: str
    id: Optional[strawberry.ID] = None


@strawberry.type
class SyncTimeslotsResult:
    timeslots: List[TimeslotType]
    removed_assignments: int
    removed_blocked_slots: int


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
        modality_map = _get_cached_modality_map(info)
        if modality_map is not None:
            found = modality_map.get(str(self.modality_id))
            if found is not None:
                return found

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
        modality_map = _get_cached_modality_map(info)
        if modality_map is not None:
            found = modality_map.get(str(self.modality_id))
            if found is not None:
                return found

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
    def account_status(self, info: strawberry.Info) -> str:
        return _resolve_email_account_status(info, self.email)

    @strawberry.field
    def invite_email_status(self, info: strawberry.Info) -> Optional[str]:
        statuses = getattr(info.context, "_invite_email_statuses", None)
        if isinstance(statuses, dict) and self.email:
            return statuses.get(self.email.lower().strip())
        return getattr(self, "_invite_email_status", None)

    @strawberry.field
    def subject_ids(self, info: strawberry.Info) -> List[strawberry.ID]:
        from kairos.models import InstructorSubjectAssignment

        db = info.context.db
        try:
            if _is_query_operation(info):
                cached = getattr(info.context, "_cached_instructor_subjects", None)
                if cached is None:
                    grouped: Dict[str, List[strawberry.ID]] = defaultdict(list)
                    for row in db.query(InstructorSubjectAssignment).all():
                        grouped[str(row.instructor_id)].append(str(row.subject_id))
                    cached = dict(grouped)
                    try:
                        setattr(info.context, "_cached_instructor_subjects", cached)
                    except Exception:
                        pass
                return cached.get(str(self.id), [])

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
    is_irregular: bool = False

    @strawberry.field
    def account_status(self, info: strawberry.Info) -> str:
        return _resolve_email_account_status(info, self.email)

    @strawberry.field
    def invite_email_status(self, info: strawberry.Info) -> Optional[str]:
        statuses = getattr(info.context, "_invite_email_statuses", None)
        if isinstance(statuses, dict) and self.email:
            return statuses.get(self.email.lower().strip())
        return getattr(self, "_invite_email_status", None)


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

        if _is_query_operation(info):
            cached = getattr(info.context, "_cached_timetable_assignments", None)
            if isinstance(cached, dict) and str(self.id) in cached:
                return cached[str(self.id)]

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


@strawberry.type
class ScheduleConflictType:
    conflict_type: str
    title: str
    leg_label: str
    reason: str
    location_summary: str
    view_perspective: str
    target_filter: str
    day_of_week: int
    slot_index: int
    conflicting_assignment_id: Optional[strawberry.ID] = None
    affected_assignment_ids: List[strawberry.ID] = strawberry.field(
        default_factory=list
    )
