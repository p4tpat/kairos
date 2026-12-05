from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, Iterable, List, Optional, Sequence, Set, Tuple
import uuid

from sqlalchemy.orm import Session, joinedload

from .models import (
    Cohort,
    Instructor,
    InstructorBlockedTimeslot,
    InstructorSubjectAssignment,
    Modality,
    Room,
    RoomBlockedTimeslot,
    Subject,
    Timeslot,
    Timetable,
    TimetableAssignment,
)

DAY_NAMES = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]


@dataclass
class ConflictDiagnostic:
    conflict_type: str
    title: str
    leg_label: str
    reason: str
    location_summary: str
    view_perspective: str
    target_filter: str
    day_of_week: int
    slot_index: int
    conflicting_assignment_id: Optional[str] = None
    affected_assignment_ids: List[str] = field(default_factory=list)


def day_name(day_of_week: int) -> str:
    if 0 <= day_of_week < len(DAY_NAMES):
        return DAY_NAMES[day_of_week]
    return f"Day {day_of_week}"


def timeslot_window(ts: Timeslot) -> str:
    if ts.start_time and ts.end_time:
        return f"{ts.start_time} - {ts.end_time}"
    return ts.start_time or ts.end_time or f"Slot {ts.slot_index + 1}"


def full_slot_label(ts: Timeslot) -> str:
    return f"{day_name(ts.day_of_week)} ({timeslot_window(ts)})"


def _assignment_location_summary(asg: TimetableAssignment, ts: Timeslot) -> str:
    coh_code = asg.cohort.code if asg.cohort else str(asg.cohort_id)
    subj_code = asg.subject.code if asg.subject else str(asg.subject_id)
    subj_desc = (
        f" ({asg.subject.description})"
        if asg.subject and asg.subject.description
        else ""
    )
    inst_name = asg.instructor.full_name if asg.instructor else str(asg.instructor_id)
    room_code = asg.room.code if asg.room else str(asg.room_id)
    return (
        f"Cohort {coh_code} · {subj_code}{subj_desc} · "
        f"Room {room_code} · {inst_name} · {day_name(ts.day_of_week)}, {timeslot_window(ts)}"
    )


def _load_timetable_assignments(
    db: Session, timetable_id: uuid.UUID
) -> List[TimetableAssignment]:
    return (
        db.query(TimetableAssignment)
        .options(
            joinedload(TimetableAssignment.cohort),
            joinedload(TimetableAssignment.subject),
            joinedload(TimetableAssignment.instructor),
            joinedload(TimetableAssignment.room),
            joinedload(TimetableAssignment.timeslot),
        )
        .filter(TimetableAssignment.timetable_id == timetable_id)
        .all()
    )


def _load_term_blackouts(
    db: Session, term_id: uuid.UUID
) -> Tuple[Set[Tuple[uuid.UUID, uuid.UUID]], Set[Tuple[uuid.UUID, uuid.UUID]]]:
    room_blocks = {
        (rb.room_id, rb.timeslot_id)
        for rb in db.query(RoomBlockedTimeslot).filter_by(term_id=term_id).all()
    }
    inst_blocks = {
        (ib.instructor_id, ib.timeslot_id)
        for ib in db.query(InstructorBlockedTimeslot).filter_by(term_id=term_id).all()
    }
    return room_blocks, inst_blocks


def _load_qualifications(db: Session) -> Set[Tuple[uuid.UUID, uuid.UUID]]:
    return {
        (q.instructor_id, q.subject_id)
        for q in db.query(InstructorSubjectAssignment).all()
    }


def _diagnose_against_loaded(
    *,
    timetable: Timetable,
    target_ts: Timeslot,
    cohort: Optional[Cohort],
    subject: Optional[Subject],
    instructor: Optional[Instructor],
    room: Optional[Room],
    cohort_id: uuid.UUID,
    subject_id: uuid.UUID,
    instructor_id: uuid.UUID,
    room_id: uuid.UUID,
    existing_assignments: Sequence[TimetableAssignment],
    room_blocks: Set[Tuple[uuid.UUID, uuid.UUID]],
    inst_blocks: Set[Tuple[uuid.UUID, uuid.UUID]],
    qualifications: Set[Tuple[uuid.UUID, uuid.UUID]],
    modalities_by_id: Dict[uuid.UUID, Modality],
    exclude_ids: Set[uuid.UUID],
    leg_label: str,
    check_capability_rules: bool = True,
    candidate_id: Optional[uuid.UUID] = None,
) -> List[ConflictDiagnostic]:
    diagnostics: List[ConflictDiagnostic] = []
    cohort_label = cohort.code if cohort else str(cohort_id)
    subject_label = subject.code if subject else str(subject_id)
    room_label = room.code if room else str(room_id)
    inst_label = instructor.full_name if instructor else str(instructor_id)
    slot_desc = full_slot_label(target_ts)

    def _affected(other: TimetableAssignment) -> List[str]:
        ids = [str(other.id)]
        if candidate_id is not None:
            ids.insert(0, str(candidate_id))
        return ids

    for other in existing_assignments:
        if other.id in exclude_ids:
            continue

        other_ts = other.timeslot or target_ts
        other_coh = other.cohort.code if other.cohort else str(other.cohort_id)
        other_subj = other.subject.code if other.subject else str(other.subject_id)

        if other.timeslot_id == target_ts.id:
            if other.room_id == room_id:
                diagnostics.append(
                    ConflictDiagnostic(
                        conflict_type="DOUBLE_ROOM",
                        title="Double-Booked Room",
                        leg_label=leg_label,
                        reason=(
                            f"Room {room_label} cannot host two classes at the same time "
                            f"on {slot_desc}."
                        ),
                        location_summary=_assignment_location_summary(other, other_ts),
                        view_perspective="cohort",
                        target_filter=other_coh,
                        day_of_week=other_ts.day_of_week,
                        slot_index=other_ts.slot_index,
                        conflicting_assignment_id=str(other.id),
                        affected_assignment_ids=_affected(other),
                    )
                )

            if other.instructor_id == instructor_id:
                diagnostics.append(
                    ConflictDiagnostic(
                        conflict_type="DOUBLE_INSTRUCTOR",
                        title="Double-Booked Instructor",
                        leg_label=leg_label,
                        reason=(
                            f"{inst_label} is already scheduled to teach {other_subj} "
                            f"for {other_coh} during {slot_desc}."
                        ),
                        location_summary=_assignment_location_summary(other, other_ts),
                        view_perspective="cohort",
                        target_filter=other_coh,
                        day_of_week=other_ts.day_of_week,
                        slot_index=other_ts.slot_index,
                        conflicting_assignment_id=str(other.id),
                        affected_assignment_ids=_affected(other),
                    )
                )

            if other.cohort_id == cohort_id:
                diagnostics.append(
                    ConflictDiagnostic(
                        conflict_type="DOUBLE_COHORT",
                        title="Double-Booked Student Cohort",
                        leg_label=leg_label,
                        reason=(
                            f"Cohort {cohort_label} already attends {other_subj} "
                            f"during {slot_desc}."
                        ),
                        location_summary=_assignment_location_summary(other, other_ts),
                        view_perspective="cohort",
                        target_filter=cohort_label,
                        day_of_week=other_ts.day_of_week,
                        slot_index=other_ts.slot_index,
                        conflicting_assignment_id=str(other.id),
                        affected_assignment_ids=_affected(other),
                    )
                )

        if other.cohort_id == cohort_id and other.subject_id == subject_id:
            diagnostics.append(
                ConflictDiagnostic(
                    conflict_type="DUPLICATE_SUBJECT",
                    title="Duplicate Subject in Cohort",
                    leg_label=leg_label,
                    reason=(
                        f"Cohort {cohort_label} already has {subject_label} scheduled "
                        f"in this timetable at {full_slot_label(other_ts)}."
                    ),
                    location_summary=_assignment_location_summary(other, other_ts),
                    view_perspective="cohort",
                    target_filter=cohort_label,
                    day_of_week=other_ts.day_of_week,
                    slot_index=other_ts.slot_index,
                    conflicting_assignment_id=str(other.id),
                    affected_assignment_ids=_affected(other),
                )
            )

    if (room_id, target_ts.id) in room_blocks:
        diagnostics.append(
            ConflictDiagnostic(
                conflict_type="ROOM_BLOCKED",
                title="Room Blocked / Unavailable",
                leg_label=leg_label,
                reason=(
                    f"Room {room_label} is marked unavailable on {slot_desc} "
                    f"in Stage 2 Room Blocked Slots."
                ),
                location_summary=f"Stage 2 · Room Blocked Slots · {room_label} · {day_name(target_ts.day_of_week)}, {timeslot_window(target_ts)}",
                view_perspective="room",
                target_filter=room_label,
                day_of_week=target_ts.day_of_week,
                slot_index=target_ts.slot_index,
                affected_assignment_ids=[str(candidate_id)] if candidate_id else [],
            )
        )

    if (instructor_id, target_ts.id) in inst_blocks:
        diagnostics.append(
            ConflictDiagnostic(
                conflict_type="INSTRUCTOR_BLOCKED",
                title="Instructor Blocked / Unavailable",
                leg_label=leg_label,
                reason=(
                    f"{inst_label} is marked unavailable on {slot_desc} "
                    f"in Stage 2 Instructor Availability."
                ),
                location_summary=f"Stage 2 · Instructor Availability · {inst_label} · {day_name(target_ts.day_of_week)}, {timeslot_window(target_ts)}",
                view_perspective="instructor",
                target_filter=inst_label,
                day_of_week=target_ts.day_of_week,
                slot_index=target_ts.slot_index,
                affected_assignment_ids=[str(candidate_id)] if candidate_id else [],
            )
        )

    if check_capability_rules:
        if room is not None and subject is not None and room.modality_id != subject.modality_id:
            room_mod = modalities_by_id.get(room.modality_id)
            subj_mod = modalities_by_id.get(subject.modality_id)
            room_mod_label = room_mod.label if room_mod else str(room.modality_id)
            subj_mod_label = subj_mod.label if subj_mod else str(subject.modality_id)
            diagnostics.append(
                ConflictDiagnostic(
                    conflict_type="MODALITY_MISMATCH",
                    title="Wrong Room Type (Modality Mismatch)",
                    leg_label=leg_label,
                    reason=(
                        f"{subject_label} requires a '{subj_mod_label}' space, "
                        f"but Room {room_label} is configured as '{room_mod_label}'."
                    ),
                    location_summary=f"Room {room_label} ({room_mod_label}) · Cohort {cohort_label} · {day_name(target_ts.day_of_week)}, {timeslot_window(target_ts)}",
                    view_perspective="room",
                    target_filter=room_label,
                    day_of_week=target_ts.day_of_week,
                    slot_index=target_ts.slot_index,
                    affected_assignment_ids=[str(candidate_id)] if candidate_id else [],
                )
            )

        if (instructor_id, subject_id) not in qualifications:
            diagnostics.append(
                ConflictDiagnostic(
                    conflict_type="UNQUALIFIED_INSTRUCTOR",
                    title="Unqualified Instructor",
                    leg_label=leg_label,
                    reason=(
                        f"{inst_label} is not assigned as qualified to teach {subject_label} "
                        f"in Stage 1 Instructors."
                    ),
                    location_summary=f"Instructor {inst_label} · {subject_label} · Cohort {cohort_label}",
                    view_perspective="instructor",
                    target_filter=inst_label,
                    day_of_week=target_ts.day_of_week,
                    slot_index=target_ts.slot_index,
                    affected_assignment_ids=[str(candidate_id)] if candidate_id else [],
                )
            )

    return diagnostics


def diagnose_candidate_placement(
    db: Session,
    *,
    timetable: Timetable,
    target_ts: Timeslot,
    cohort_id: uuid.UUID,
    subject_id: uuid.UUID,
    instructor_id: uuid.UUID,
    room_id: uuid.UUID,
    exclude_ids: Iterable[uuid.UUID] = (),
    leg_label: str = "",
    check_capability_rules: bool = True,
    candidate_id: Optional[uuid.UUID] = None,
) -> List[ConflictDiagnostic]:
    existing_assignments = _load_timetable_assignments(db, timetable.id)
    room_blocks, inst_blocks = _load_term_blackouts(db, timetable.term_id)
    qualifications = _load_qualifications(db) if check_capability_rules else set()
    modalities_by_id = (
        {m.id: m for m in db.query(Modality).all()} if check_capability_rules else {}
    )

    cohort = db.get(Cohort, cohort_id)
    subject = db.get(Subject, subject_id)
    instructor = db.get(Instructor, instructor_id)
    room = db.get(Room, room_id)

    resolved_label = leg_label or (
        f"Placing {subject.code if subject else subject_id} "
        f"({cohort.code if cohort else cohort_id}) at {full_slot_label(target_ts)}"
    )

    return _diagnose_against_loaded(
        timetable=timetable,
        target_ts=target_ts,
        cohort=cohort,
        subject=subject,
        instructor=instructor,
        room=room,
        cohort_id=cohort_id,
        subject_id=subject_id,
        instructor_id=instructor_id,
        room_id=room_id,
        existing_assignments=existing_assignments,
        room_blocks=room_blocks,
        inst_blocks=inst_blocks,
        qualifications=qualifications,
        modalities_by_id=modalities_by_id,
        exclude_ids=set(exclude_ids),
        leg_label=resolved_label,
        check_capability_rules=check_capability_rules,
        candidate_id=candidate_id,
    )


def diagnose_assignment_swap(
    db: Session,
    *,
    asg_a: TimetableAssignment,
    asg_b: TimetableAssignment,
) -> List[ConflictDiagnostic]:
    timetable = db.get(Timetable, asg_a.timetable_id)
    if timetable is None:
        return []
    ts_a = asg_a.timeslot or db.get(Timeslot, asg_a.timeslot_id)
    ts_b = asg_b.timeslot or db.get(Timeslot, asg_b.timeslot_id)
    if ts_a is None or ts_b is None:
        return []

    existing_assignments = _load_timetable_assignments(db, timetable.id)
    room_blocks, inst_blocks = _load_term_blackouts(db, timetable.term_id)
    exclude_both = {asg_a.id, asg_b.id}

    coh_a = asg_a.cohort.code if asg_a.cohort else str(asg_a.cohort_id)
    sub_a = asg_a.subject.code if asg_a.subject else str(asg_a.subject_id)
    coh_b = asg_b.cohort.code if asg_b.cohort else str(asg_b.cohort_id)
    sub_b = asg_b.subject.code if asg_b.subject else str(asg_b.subject_id)

    leg1_label = f"Moving {sub_a} ({coh_a}) → {full_slot_label(ts_b)}"
    leg2_label = f"Swapping {sub_b} ({coh_b}) → {full_slot_label(ts_a)}"

    diagnostics: List[ConflictDiagnostic] = []
    diagnostics.extend(
        _diagnose_against_loaded(
            timetable=timetable,
            target_ts=ts_b,
            cohort=asg_a.cohort,
            subject=asg_a.subject,
            instructor=asg_a.instructor,
            room=asg_a.room,
            cohort_id=asg_a.cohort_id,
            subject_id=asg_a.subject_id,
            instructor_id=asg_a.instructor_id,
            room_id=asg_a.room_id,
            existing_assignments=existing_assignments,
            room_blocks=room_blocks,
            inst_blocks=inst_blocks,
            qualifications=set(),
            modalities_by_id={},
            exclude_ids=exclude_both,
            leg_label=leg1_label,
            check_capability_rules=False,
            candidate_id=asg_a.id,
        )
    )
    diagnostics.extend(
        _diagnose_against_loaded(
            timetable=timetable,
            target_ts=ts_a,
            cohort=asg_b.cohort,
            subject=asg_b.subject,
            instructor=asg_b.instructor,
            room=asg_b.room,
            cohort_id=asg_b.cohort_id,
            subject_id=asg_b.subject_id,
            instructor_id=asg_b.instructor_id,
            room_id=asg_b.room_id,
            existing_assignments=existing_assignments,
            room_blocks=room_blocks,
            inst_blocks=inst_blocks,
            qualifications=set(),
            modalities_by_id={},
            exclude_ids=exclude_both,
            leg_label=leg2_label,
            check_capability_rules=False,
            candidate_id=asg_b.id,
        )
    )

    # Check resource conflicts between asg_a and asg_b if swapping across *same* timeslot
    # (when different timeslots, they only collide if ts_a == ts_b, which cannot hold different slots unless same timeslot)
    if ts_a.id == ts_b.id:
        if asg_a.room_id == asg_b.room_id:
            diagnostics.append(
                ConflictDiagnostic(
                    conflict_type="DOUBLE_ROOM",
                    title="Double-Booked Room",
                    leg_label=leg1_label,
                    reason=f"Both classes use Room {asg_a.room.code if asg_a.room else asg_a.room_id} in the same timeslot.",
                    location_summary=_assignment_location_summary(asg_b, ts_b),
                    view_perspective="room",
                    target_filter=asg_a.room.code if asg_a.room else str(asg_a.room_id),
                    day_of_week=ts_b.day_of_week,
                    slot_index=ts_b.slot_index,
                    conflicting_assignment_id=str(asg_b.id),
                    affected_assignment_ids=[str(asg_a.id), str(asg_b.id)],
                )
            )
    return diagnostics


def diagnose_entire_timetable(
    db: Session, timetable_id: uuid.UUID
) -> List[ConflictDiagnostic]:
    timetable = db.get(Timetable, timetable_id)
    if timetable is None:
        return []
    assignments = _load_timetable_assignments(db, timetable.id)
    if not assignments:
        return []

    room_blocks, inst_blocks = _load_term_blackouts(db, timetable.term_id)
    qualifications = _load_qualifications(db)
    modalities_by_id = {m.id: m for m in db.query(Modality).all()}

    all_diags: List[ConflictDiagnostic] = []
    seen_pairs: Set[Tuple[str, Tuple[str, ...]]] = set()

    for asg in assignments:
        if asg.timeslot is None:
            continue
        coh = asg.cohort.code if asg.cohort else str(asg.cohort_id)
        subj = asg.subject.code if asg.subject else str(asg.subject_id)
        leg_label = f"{subj} ({coh}) at {full_slot_label(asg.timeslot)}"

        diags = _diagnose_against_loaded(
            timetable=timetable,
            target_ts=asg.timeslot,
            cohort=asg.cohort,
            subject=asg.subject,
            instructor=asg.instructor,
            room=asg.room,
            cohort_id=asg.cohort_id,
            subject_id=asg.subject_id,
            instructor_id=asg.instructor_id,
            room_id=asg.room_id,
            existing_assignments=assignments,
            room_blocks=room_blocks,
            inst_blocks=inst_blocks,
            qualifications=qualifications,
            modalities_by_id=modalities_by_id,
            exclude_ids={asg.id},
            leg_label=leg_label,
            check_capability_rules=True,
            candidate_id=asg.id,
        )
        for d in diags:
            key = (d.conflict_type, tuple(sorted(d.affected_assignment_ids)))
            if key in seen_pairs:
                continue
            seen_pairs.add(key)
            all_diags.append(d)

    return all_diags


def format_conflict_exception(
    header: str, conflicts: Sequence[ConflictDiagnostic]
) -> str:
    lines = [header]
    for item in conflicts:
        prefix = f"[{item.leg_label}] " if item.leg_label else ""
        lines.append(
            f"• {item.title}: {prefix}{item.reason} Location: {item.location_summary}"
        )
    return "\n".join(lines)
