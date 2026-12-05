import json
import os
import re
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from .env_config import get_config_value

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .auth_router import require_admin_user, require_authenticated_user
from .database import get_db
from .models import (
    Cohort,
    CohortAssignment,
    CohortSubjectEnrollment,
    Instructor,
    InstructorBlockedTimeslot,
    InstructorSubjectAssignment,
    Modality,
    Room,
    RoomBlockedTimeslot,
    Student,
    StudentSubjectAdjustment,
    Subject,
    Term,
    Timeslot,
    Timetable,
    TimetableAssignment,
    TimetablePreference,
    TimetableSolverRun,
)
from .models.people.user import User, UserRole

router = APIRouter()

REPO_ROOT = Path(__file__).resolve().parents[3]
DAY_NAMES = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]

# Complete top-to-bottom Admin Guide & Role Portal chunks for Kairos Helper
KAIROS_KNOWLEDGE_CHUNKS: List[Dict[str, str]] = [
    {
        "title": "Admin Guide Overview — Three Scopes from Top to Bottom",
        "text": (
            "The Admin workspace follows three scopes from top to bottom: "
            "1. Institutional Scope (Master setup across all semesters): Academic Terms, Rooms & Spaces, Curriculum & Subjects, "
            "Instructors, Students, Modalities, and Timeslots & Schedule. "
            "2. Per-Term Scope (Rules for the selected term, opened via Proceed to Term Operations): Creation Instances, "
            "Cohorts & Sections, Room Blocked Slots, Instructor Availability, Subject Adjustments, and Preference Analytics. "
            "3. Draft Timetable Scope (Generating, editing, and publishing a timetable): Timetable Canvas and Solver Telemetry."
        ),
    },
    {
        "title": "Institutional Scope 1 — Academic Terms",
        "text": (
            "On Academic Terms (the first page after Admin sign-in), admins create school terms with a term name, start date, and end date, "
            "view the active planning scope card and term history table, and click Proceed to Term Operations to enter Per-Term Scope."
        ),
    },
    {
        "title": "Institutional Scope 2 — Rooms & Spaces",
        "text": (
            "On Rooms & Spaces, admins add, edit, search, filter by modality, and delete campus rooms (such as lecture classrooms, "
            "computer/specialized laboratories, fashion studios, PE classrooms, and the gym). Each room is assigned a Modality so subjects "
            "are only scheduled into matching rooms."
        ),
    },
    {
        "title": "Institutional Scope 3 — Curriculum & Subjects",
        "text": (
            "On Curriculum & Subjects, admins manage the full course catalog—adding, editing, or deleting subjects with course codes, "
            "descriptions, credit units, and required room modality."
        ),
    },
    {
        "title": "Institutional Scope 4 — Instructors",
        "text": (
            "On Instructors, admins add or edit faculty members, set whether they are Full-Time or Part-Time and their maximum teaching units, "
            "and click + Assign Subject to link which courses each instructor is qualified to teach."
        ),
    },
    {
        "title": "Institutional Scope 5 — Students (Master Directory & Accounts)",
        "text": (
            "On Students in Institutional Scope, admins create, search, filter, edit, or delete master student profiles across terms, "
            "mark students as Regular or Irregular, provision student login accounts with one-time activation emails, "
            "check account activation status, and resend activation invites."
        ),
    },
    {
        "title": "Institutional Scope 6 — Modalities",
        "text": (
            "On Modalities, admins define space/delivery types such as Lecture, Laboratory, Fashion Studio, PE Classroom, and Gym. "
            "Matching subjects and rooms by modality guarantees lab classes never end up in regular lecture rooms."
        ),
    },
    {
        "title": "Institutional Scope 7 — Timeslots & Schedule",
        "text": (
            "On Timeslots & Schedule, admins define which days of the week are active and set the daily time blocks (or load Quick Grid Presets). "
            "A built-in Schedule Consistency Check alerts admins if active days have uneven time slots, offering a one-click Sync All Active Days "
            "button and a Discard or Apply & Save bar."
        ),
    },
    {
        "title": "Per-Term Scope 1 — Creation Instances",
        "text": (
            "Inside Per-Term Scope, Creation Instances lets admins create blank draft timetables, clone existing drafts, open Solver Telemetry "
            "or Timetable Canvas for a draft, delete drafts, or inspect which timetable is currently Published Active for students and instructors."
        ),
    },
    {
        "title": "Per-Term Scope 2 — Cohorts & Sections",
        "text": (
            "On Cohorts & Sections, admins manage per-term section placement across two tabs: Classrooms / Sections (create or edit block sections, "
            "use the searchable Enroll Student picker to assign existing master students from Students into a section, resend invites, "
            "or unassign students from a section without deleting their portal account) and Irregular Students "
            "(view all irregular students individually and add or drop up to 8 subjects per term)."
        ),
    },
    {
        "title": "Per-Term Scope 3 & 4 — Room Blocked Slots and Instructor Availability",
        "text": (
            "On Room Blocked Slots, admins click cells on a weekly grid (or Block Day) to mark when a room is closed for maintenance or reserved. "
            "On Instructor Availability, admins mark which days or periods an instructor cannot teach during that term. Blocked slots are strictly respected "
            "when generating schedules."
        ),
    },
    {
        "title": "Per-Term Scope 5 — Subject Adjustments",
        "text": (
            "On Subject Adjustments, admins enroll or unenroll subjects for each student cohort for the active term using the searchable subject picker, "
            "and record individual student add/drop subject adjustments."
        ),
    },
    {
        "title": "Per-Term Scope 6 — Preference Analytics",
        "text": (
            "On Preference Analytics, admins inspect instructor and student preference surveys before generating a schedule—viewing bar charts for "
            "preferred work days, time-of-day bias, and gap minimization, a Majority Consensus Summary, and individual student Preference Weight curves."
        ),
    },
    {
        "title": "Draft Timetable Scope 1 — Timetable Canvas",
        "text": (
            "On Timetable Canvas, admins inspect a generated schedule using Cohort View, Room View, or Instructor View. They can drag and drop "
            "classes onto open slots (with automatic conflict checking that blocks invalid moves), click the Lock icon on any class card to mark it as "
            "AI-Pinned so future Guided Reruns keep it in place, or click Publish Schedule to release the official timetable to students and instructors."
        ),
    },
    {
        "title": "Draft Timetable Scope 2 — Solver Telemetry",
        "text": (
            "On Solver Telemetry, admins pick a Target Timetable Instance (a new draft or an existing draft for a Guided Rerun that keeps AI-Pinned classes locked), "
            "adjust 5 priority sliders or presets (Balanced, Faculty Comfort, Compact Student, Room Stability), and click Start Solver. "
            "The live chart tracks progress until Hard Conflicts reach 0 and saves the schedule automatically. Admins can also click Diagnose with AI or Review with AI "
            "for plain-English suggestions."
        ),
    },
    {
        "title": "Irregular Student Self-Enrollment (Max 8 Subjects)",
        "text": (
            "When an irregular student logs into the Student Portal, Kairos detects their irregular status automatically and shows the "
            "Enroll Subjects tab alongside Preferences and My Schedule. On Enroll Subjects, irregular students can browse and search all subjects "
            "and enroll or drop themselves up to a maximum of 8 subjects per term (before the official schedule is published). Admins create student "
            "accounts under Students (marking them Regular or Irregular) and can manage each irregular student's subjects (same 8-subject maximum) "
            "from Cohorts & Sections under the Irregular Students tab. "
            "Once the admin publishes the schedule, My Schedule displays the irregular student's conflict-free weekly schedule."
        ),
    },
    {
        "title": "How Student & Instructor Preferences Work in Kairos",
        "text": (
            "Both Instructors and Students have a Preferences page in their portal where they rate preferred days of the week, morning/afternoon/evening "
            "time-of-day bias, and gap minimization (minimizing dead hours and dead days) from Low to High priority. When an admin generates a schedule, "
            "the scheduler treats hard rules (no double-booked rooms, teachers, or sections, and no teacher overload) as mandatory first, and then balances "
            "everyone's submitted preferences and priority sliders as closely as possible. Before an admin publishes the schedule, My Schedule shows Schedule Not Released Yet; "
            "once published, My Schedule unlocks the live weekly schedule."
        ),
    },
]

SIMPLE_GREETINGS = {
    "hi",
    "hello",
    "hey",
    "hiya",
    "yo",
    "good morning",
    "good afternoon",
    "good evening",
    "sup",
    "greetings",
}


def _humanize_error_message(raw_message: str) -> str:
    """Convert raw error text or JSON into clean plain English without numbers or brackets."""
    extracted = raw_message or "Service temporarily unavailable."
    try:
        parsed = json.loads(raw_message)
        if isinstance(parsed, dict) and isinstance(parsed.get("error"), dict):
            extracted = parsed["error"].get("message") or extracted
    except Exception:
        pass

    # If JSON is embedded after a prefix like "Gemini error: {...}"
    json_match = re.search(r'"message"\s*:\s*"([^"]+)"', raw_message)
    if json_match:
        extracted = json_match.group(1)

    # Remove parenthetical codes, square/curly brackets, and standalone status numbers
    cleaned = re.sub(r"[\(\)\[\]\{\}]", "", extracted)
    cleaned = re.sub(r"\b\d{3}\b", "", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip(" .:-")

    lower = cleaned.lower()
    if "high demand" in lower:
        reason = "The AI model is currently experiencing high demand"
    elif "rate limit" in lower or "quota" in lower or "too many" in lower:
        reason = "The AI service reached its temporary request limit"
    elif "not configured" in lower or "api key" in lower:
        reason = "The AI assistant key is not configured yet"
    elif "timed out" in lower or "timeout" in lower:
        reason = "The AI service took too long to respond"
    else:
        # Take the first crisp sentence without technical phrasing
        first_sentence = cleaned.split(".")[0].strip()
        reason = (
            first_sentence
            if first_sentence
            else "The AI service could not respond right now"
        )

    return f"Chatbot unavailable. Please try again. Reason: {reason}."


def _retrieve_relevant_chunks(query: str, top_k: int = 4) -> List[Dict[str, str]]:
    """Keyword-overlap RAG retriever over the structured Kairos guide chunks."""
    tokens = set(re.findall(r"[a-z0-9]+", query.lower()))
    stop_words = {
        "the",
        "is",
        "are",
        "a",
        "an",
        "to",
        "for",
        "of",
        "in",
        "on",
        "and",
        "or",
        "how",
        "do",
        "i",
        "my",
        "what",
        "why",
        "can",
        "it",
        "this",
        "with",
    }
    keywords = tokens - stop_words
    if not keywords:
        return KAIROS_KNOWLEDGE_CHUNKS[:top_k]

    scored = []
    for idx, chunk in enumerate(KAIROS_KNOWLEDGE_CHUNKS):
        haystack = f"{chunk['title']} {chunk['text']}".lower()
        score = sum(
            (2 if kw in chunk["title"].lower() else 1)
            for kw in keywords
            if kw in haystack
        )
        scored.append((score, -idx, chunk))

    scored.sort(reverse=True, key=lambda item: (item[0], item[1]))
    return [item[2] for item in scored[:top_k]]


def _get_gemini_config() -> tuple[str, str]:
    api_key = (get_config_value("GEMINI_API_KEY", "") or "").strip()
    model = (
        get_config_value("GEMINI_MODEL", "gemini-flash-lite-latest")
        or "gemini-flash-lite-latest"
    ).strip()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Chatbot unavailable. Please try again. Reason: The AI assistant key is not configured yet.",
        )
    return api_key, model


def _call_gemini(prompt_text: str, system_text: str, temperature: float = 0.35) -> str:
    api_key, primary_model = _get_gemini_config()
    candidates_to_try: List[str] = []
    for m in [
        primary_model,
        "gemini-flash-lite-latest",
        "gemini-3.5-flash-lite",
        "gemini-flash-latest",
    ]:
        if m and m not in candidates_to_try:
            candidates_to_try.append(m)

    payload = {
        "systemInstruction": {"parts": [{"text": system_text}]},
        "contents": [{"role": "user", "parts": [{"text": prompt_text}]}],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": 900,
        },
    }
    encoded_payload = json.dumps(payload).encode("utf-8")

    last_error: Optional[HTTPException] = None
    data: Optional[Dict[str, Any]] = None

    for model in candidates_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        req = urllib.request.Request(
            url,
            data=encoded_payload,
            headers={
                "Content-Type": "application/json",
                "X-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                break
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            human_detail = _humanize_error_message(err_body)
            if exc.code in (404, 429, 500, 503):
                last_error = HTTPException(
                    status_code=(
                        status.HTTP_429_TOO_MANY_REQUESTS
                        if exc.code == 429
                        else status.HTTP_502_BAD_GATEWAY
                    ),
                    detail=human_detail,
                )
                continue
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=human_detail,
            )
        except Exception as exc:
            last_error = HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=_humanize_error_message(str(exc)),
            )
            continue

    if data is None:
        raise last_error or HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Chatbot unavailable. Please try again. Reason: The AI service could not respond right now.",
        )

    candidates = data.get("candidates") or []
    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Chatbot unavailable. Please try again. Reason: No answer was returned by the AI service.",
        )
    parts = candidates[0].get("content", {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Chatbot unavailable. Please try again. Reason: The AI service returned an empty answer.",
        )
    return text


def _resolve_term(db: Session, term_id: Optional[str]) -> Optional[Term]:
    if term_id:
        try:
            term = db.get(Term, uuid.UUID(term_id))
            if term:
                return term
        except Exception:
            pass
    return db.query(Term).order_by(Term.start_date.desc()).first()


def _format_assignment_lines(
    db: Session, assignments: List[TimetableAssignment], limit: int = 25
) -> List[str]:
    if not assignments:
        return []
    ts_map = {t.id: t for t in db.query(Timeslot).all()}
    rm_map = {r.id: r for r in db.query(Room).all()}
    sub_map = {s.id: s for s in db.query(Subject).all()}
    inst_map = {i.id: i for i in db.query(Instructor).all()}
    coh_map = {c.id: c for c in db.query(Cohort).all()}

    lines: List[str] = []
    for a in assignments[:limit]:
        ts = ts_map.get(a.timeslot_id)
        rm = rm_map.get(a.room_id)
        sub = sub_map.get(a.subject_id)
        inst = inst_map.get(a.instructor_id)
        coh = coh_map.get(a.cohort_id)
        day_label = DAY_NAMES[ts.day_of_week] if ts and ts.day_of_week < 7 else "Day?"
        time_label = (
            f"{ts.start_time}-{ts.end_time}"
            if ts and ts.start_time and ts.end_time
            else f"Slot {ts.slot_index + 1 if ts else '?'}"
        )
        lines.append(
            f"- {coh.code if coh else '?'} | {sub.code if sub else '?'} ({sub.description if sub else ''}) | "
            f"{day_label} {time_label} | {rm.code if rm else '?'} | "
            f"{f'{inst.first_name} {inst.last_name}' if inst else '?'}"
        )
    return lines


def _build_term_diagnostic_context(db: Session, term: Optional[Term]) -> str:
    rooms_count = db.query(Room).count()
    subjects_count = db.query(Subject).count()
    instructors_count = db.query(Instructor).count()
    timeslots_count = db.query(Timeslot).count()
    cohorts_count = db.query(Cohort).count()
    modalities = [m.label for m in db.query(Modality).all()]

    if not term:
        return (
            f"Catalog: {rooms_count} rooms, {subjects_count} subjects, "
            f"{instructors_count} instructors, {timeslots_count} timeslots, {cohorts_count} cohorts. "
            "No active term found."
        )

    enrolled_count = (
        db.query(CohortSubjectEnrollment).filter_by(term_id=term.id).count()
    )
    room_blocks = db.query(RoomBlockedTimeslot).filter_by(term_id=term.id).count()
    inst_blocks = db.query(InstructorBlockedTimeslot).filter_by(term_id=term.id).count()
    inst_prefs = (
        db.query(TimetablePreference)
        .filter_by(term_id=term.id, entity_type="instructor")
        .count()
    )
    stud_prefs = (
        db.query(TimetablePreference)
        .filter_by(term_id=term.id, entity_type="student")
        .count()
    )
    timetables = db.query(Timetable).filter_by(term_id=term.id).all()
    published = [t for t in timetables if t.is_active]

    unqualified_subjects = (
        db.query(Subject)
        .outerjoin(
            InstructorSubjectAssignment,
            Subject.id == InstructorSubjectAssignment.subject_id,
        )
        .filter(InstructorSubjectAssignment.subject_id == None)
        .limit(8)
        .all()
    )
    unqual_list = ", ".join(s.code for s in unqualified_subjects) or "None"

    # Compute demanded teaching units vs active qualified instructor capacity
    ce_rows = db.query(CohortSubjectEnrollment).filter_by(term_id=term.id).all()
    adj_rows = (
        db.query(StudentSubjectAdjustment)
        .filter_by(term_id=term.id, is_addition=True)
        .all()
    )
    subj_map = {s.id: s for s in db.query(Subject).all()}
    coh_map = {c.id: c for c in db.query(Cohort).all()}

    cohort_event_counts: Dict[str, int] = {}
    demanded_pairs = {(r.cohort_id, r.subject_id) for r in ce_rows}
    for adj in adj_rows:
        # Irregular students map to their personal cohort if any
        ca = (
            db.query(CohortAssignment)
            .filter_by(student_id=adj.student_id, term_id=term.id)
            .first()
        )
        if ca:
            demanded_pairs.add((ca.cohort_id, adj.subject_id))

    total_demanded_units = 0
    enrolled_subject_ids = set()
    for cid, sid in demanded_pairs:
        s_obj = subj_map.get(sid)
        if s_obj:
            total_demanded_units += s_obj.units
            enrolled_subject_ids.add(sid)
        cname = coh_map[cid].code if cid in coh_map else str(cid)
        cohort_event_counts[cname] = cohort_event_counts.get(cname, 0) + 1

    overloaded_cohorts = [
        f"{cname} ({cnt} classes vs {timeslots_count} timeslots)"
        for cname, cnt in cohort_event_counts.items()
        if timeslots_count > 0 and cnt > timeslots_count
    ]

    all_insts = db.query(Instructor).all()
    inst_qual_counts: Dict[Any, int] = {}
    subj_qual_counts: Dict[Any, int] = {}
    for isa in db.query(InstructorSubjectAssignment).all():
        inst_qual_counts[isa.instructor_id] = (
            inst_qual_counts.get(isa.instructor_id, 0) + 1
        )
        subj_qual_counts[isa.subject_id] = subj_qual_counts.get(isa.subject_id, 0) + 1

    usable_inst_units = sum(
        inst.max_units for inst in all_insts if inst_qual_counts.get(inst.id, 0) > 0
    )
    idle_instructors = [
        f"{inst.first_name} {inst.last_name} ({inst.max_units} unused units)"
        for inst in all_insts
        if inst_qual_counts.get(inst.id, 0) == 0
    ]
    enrolled_unqualified = [
        subj_map[sid].code
        for sid in enrolled_subject_ids
        if sid in subj_map and subj_qual_counts.get(sid, 0) == 0
    ]

    latest_run = (
        db.query(TimetableSolverRun)
        .order_by(TimetableSolverRun.started_at.desc())
        .first()
    )
    run_conflict_notes = "None"
    if latest_run and isinstance(latest_run.result, dict):
        details = latest_run.result.get("hard_conflict_details") or []
        if details:
            run_conflict_notes = "; ".join(details)
        elif latest_run.result.get("persistence_warning"):
            run_conflict_notes = str(latest_run.result["persistence_warning"])
        elif latest_run.result.get("error"):
            run_conflict_notes = str(latest_run.result["error"])

    return (
        f"Active Term: {term.name} ({term.start_date} to {term.end_date})\n"
        f"Resources: {rooms_count} rooms across modalities ({', '.join(modalities)}), "
        f"{subjects_count} subjects, {instructors_count} instructors, {timeslots_count} weekly timeslots.\n"
        f"Term Demand & Constraints: {cohorts_count} cohorts, {len(demanded_pairs)} scheduled classes ({total_demanded_units} total demanded units), "
        f"Usable Instructor Capacity: {usable_inst_units} max units across qualified instructors, "
        f"{room_blocks} blocked room slots, {inst_blocks} blocked instructor slots.\n"
        f"Instructors with 0 Qualified Subjects: {', '.join(idle_instructors) or 'None'}.\n"
        f"Enrolled Subjects Missing a Qualified Instructor: {', '.join(enrolled_unqualified) or 'None'}.\n"
        f"Cohorts Exceeding Available Timeslots: {', '.join(overloaded_cohorts) or 'None'}.\n"
        f"Latest Run Specific Conflicts: {run_conflict_notes}.\n"
        f"Preferences Submitted: {inst_prefs} instructors, {stud_prefs} students.\n"
        f"Timetable Instances: {len(timetables)} total ({len(published)} published).\n"
        f"Sample Catalog Subjects Without Qualified Instructor: {unqual_list}."
    )


def _build_user_chat_context(
    db: Session, current_user: User, term: Optional[Term]
) -> str:
    lines = [
        f"Logged-in User: {current_user.full_name} ({current_user.email}), Role: {current_user.role.value}"
    ]

    if current_user.role == UserRole.ADMIN:
        lines.append(_build_term_diagnostic_context(db, term))
        return "\n".join(lines)

    if not term:
        lines.append("No active term is currently configured.")
        return "\n".join(lines)

    lines.append(f"Current Term: {term.name}")
    published_tt = (
        db.query(Timetable)
        .filter_by(term_id=term.id, is_active=True)
        .order_by(Timetable.created_at.desc())
        .first()
    )

    if current_user.role == UserRole.STUDENT:
        stud = db.query(Student).filter(Student.email == current_user.email).first()
        if stud:
            ca = (
                db.query(CohortAssignment)
                .filter_by(student_id=stud.id, term_id=term.id)
                .first()
            )
            cohort = db.get(Cohort, ca.cohort_id) if ca else None
            pref = (
                db.query(TimetablePreference)
                .filter_by(
                    term_id=term.id, entity_type="student", entity_id=str(stud.id)
                )
                .first()
            )
            lines.append(
                f"Student Type: {'Irregular (self-enrollment allowed, max 8 subjects)' if stud.is_irregular else 'Regular'}"
            )
            if stud.is_irregular:
                enrolled_subjs = (
                    db.query(Subject)
                    .join(
                        StudentSubjectAdjustment,
                        StudentSubjectAdjustment.subject_id == Subject.id,
                    )
                    .filter(
                        StudentSubjectAdjustment.student_id == stud.id,
                        StudentSubjectAdjustment.term_id == term.id,
                        StudentSubjectAdjustment.is_addition.is_(True),
                    )
                    .all()
                )
                enrolled_labels = (
                    ", ".join(s.code for s in enrolled_subjs) or "None yet"
                )
                lines.append(
                    f"Irregular Enrolled Subjects ({len(enrolled_subjs)} / 8): {enrolled_labels}"
                )
            else:
                lines.append(
                    f"Student Section: {cohort.code if cohort else 'Unassigned'}"
                )
            lines.append(f"Preferences Submitted: {'Yes' if pref else 'Not yet'}")
            if published_tt and cohort:
                asgs = (
                    db.query(TimetableAssignment)
                    .filter_by(timetable_id=published_tt.id, cohort_id=cohort.id)
                    .all()
                )
                lines.append("Published Schedule Status: Released Live")
                lines.extend(_format_assignment_lines(db, asgs, limit=15))
            else:
                lines.append(
                    "Published Schedule Status: Not released yet (pending admin publish)."
                )

    elif current_user.role == UserRole.INSTRUCTOR:
        inst = (
            db.query(Instructor).filter(Instructor.email == current_user.email).first()
        )
        if inst:
            qual_count = (
                db.query(InstructorSubjectAssignment)
                .filter_by(instructor_id=inst.id)
                .count()
            )
            pref = (
                db.query(TimetablePreference)
                .filter_by(
                    term_id=term.id, entity_type="instructor", entity_id=str(inst.id)
                )
                .first()
            )
            lines.append(
                f"Instructor Load Cap: {inst.max_units} units, Qualified Subjects: {qual_count}, "
                f"Preferences Submitted: {'Yes' if pref else 'Not yet'}"
            )
            if published_tt:
                asgs = (
                    db.query(TimetableAssignment)
                    .filter_by(timetable_id=published_tt.id, instructor_id=inst.id)
                    .all()
                )
                lines.append("Published Schedule Status: Released Live")
                lines.extend(_format_assignment_lines(db, asgs, limit=20))
            else:
                lines.append(
                    "Published Schedule Status: Not released yet (pending admin publish)."
                )

    return "\n".join(lines)


class DiagnoseRequest(BaseModel):
    term_id: Optional[str] = None
    error_message: Optional[str] = None
    generation: Optional[int] = None
    best_energy: Optional[float] = None
    hard_violations: Optional[int] = None
    stagnation: Optional[int] = None
    weights: Optional[Dict[str, float]] = None


class ChatTurn(BaseModel):
    role: str
    text: str


class ChatRequest(BaseModel):
    message: str
    term_id: Optional[str] = None
    history: List[ChatTurn] = []


@router.post("/diagnose")
def diagnose_solver(
    payload: DiagnoseRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin_user),
):
    """Rank 2: AI Conflict Diagnostician & Solver Result Reviewer."""
    term = _resolve_term(db, payload.term_id)
    db_context = _build_term_diagnostic_context(db, term)

    system_prompt = (
        "You are Kairos AI, a friendly scheduling advisor inside the Kairos web app. "
        "Speak in simple, clear, everyday English like talking to a school coordinator—NEVER use technical or programming jargon "
        "(never mention C++, Python, pybind, FFI, GraphQL, API, SQLite, database tables, algorithms, GA, SA, or CP). "
        "Focus only on what the admin sees on the screen and name the exact sidebar pages when recommending where to go: "
        "Academic Terms, Rooms & Spaces, Curriculum & Subjects, Instructors, Students, Modalities, Timeslots & Schedule, "
        "Creation Instances, Cohorts & Sections, Room Blocked Slots, Instructor Availability, Subject Adjustments, "
        "Preference Analytics, Timetable Canvas, and Solver Telemetry. "
        "Format your reply into 3 short conversational sections with **bold** headings: "
        "**What Happened**, **What Your Current Setup Shows**, and **Suggested Next Steps**."
    )

    telemetry_details = (
        f"Current Screen Summary:\n"
        f"- Conflict or Alert Shown: {payload.error_message or 'None'}\n"
        f"- Progress Cycle Reached: {payload.generation}\n"
        f"- Preference Penalty Score: {payload.best_energy}\n"
        f"- Hard Conflicts Remaining: {payload.hard_violations}\n"
        f"- Priority Slider Weights: {json.dumps(payload.weights or {})}"
    )

    user_prompt = (
        f"Current Term Overview:\n{db_context}\n\n"
        f"{telemetry_details}\n\n"
        "Pinpoint the exact cause of any hard conflicts (name the specific overloaded instructor, missing qualification, unit capacity shortage, "
        "blocked slot, or double-booking shown above) and give clear next steps inside the app."
    )

    analysis = _call_gemini(user_prompt, system_prompt, temperature=0.3)
    return {"analysis": analysis}


@router.post("/chat")
def chat_helper(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_authenticated_user),
):
    """Rank 4: Conversational Kairos Helper Chatbot."""
    question = payload.message.strip()
    if not question:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a message first.",
        )

    normalized = re.sub(r"[^\w\s]", "", question.lower()).strip()
    if normalized in SIMPLE_GREETINGS:
        return {
            "reply": "Hello! How can I help you with your scheduling process today?",
        }

    term = _resolve_term(db, payload.term_id)
    retrieved_docs = _retrieve_relevant_chunks(question, top_k=4)
    user_context = _build_user_chat_context(db, current_user, term)

    docs_block = "\n\n".join(f"[{c['title']}]\n{c['text']}" for c in retrieved_docs)
    history_block = "\n".join(
        f"{'User' if turn.role == 'user' else 'Kairos AI'}: {turn.text}"
        for turn in payload.history[-6:]
    )

    role_rules = (
        "The user is an ADMIN: answer all questions across the Admin side (Institutional Scope, Per-Term Scope, and Draft Timetable Scope), "
        "Instructor portal, and Student portal."
        if current_user.role == UserRole.ADMIN
        else (
            f"The user is a {current_user.role.value.upper()}: "
            "If they ask how to use, edit, or view an Admin-only feature (like Academic Terms, Rooms & Spaces, Curriculum & Subjects, "
            "Instructors, Students, Modalities, Timeslots & Schedule, Creation Instances, Cohorts & Sections, Room Blocked Slots, Instructor Availability, "
            "Subject Adjustments, Preference Analytics, Timetable Canvas, or Solver Telemetry), politely tell them that feature is for the Admin side only "
            "and only admins can view or edit it. "
            "HOWEVER, if they ask how student/teacher preferences work, whether the scheduler takes their preferences into account, or how schedules are solved, "
            "answer them warmly and clearly in plain language!"
        )
    )

    system_prompt = (
        "You are Kairos AI Helper, a warm, conversational in-app guide for the Kairos class scheduling app.\n"
        "STRICT RULES:\n"
        "1. Use simple, everyday, human language—focus ONLY on what users see on the screen. NEVER mention technical jargon like C++, Python, pybind, FFI, GraphQL, FastAPI, SQLite, API, database, JSON, UUID, or algorithm internals.\n"
        "2. Be natural and conversational, not robotic.\n"
        f"3. {role_rules}\n"
        "4. When mentioning a page or screen in Kairos, write its exact name cleanly (for example: Academic Terms, Rooms & Spaces, Curriculum & Subjects, Instructors, Students, Modalities, Timeslots & Schedule, Creation Instances, Cohorts & Sections, Room Blocked Slots, Instructor Availability, Subject Adjustments, Preference Analytics, Timetable Canvas, Solver Telemetry, Dashboard, Preferences, or My Schedule) so the app can make it clickable.\n"
        "5. Do NOT include any 'Sources:' section at the bottom of your reply.\n"
        '6. If the user asks something completely unrelated to Kairos or scheduling (for example personal advice, jokes, homework, or crush questions), politely and playfully explain you can only help with Kairos and scheduling, and end with this exact sentence: "If you have any questions about KAIROS or how to use the scheduler, just let me know!"\n'
        "7. Base factual answers on the Kairos Guide and Live Context below."
    )

    user_prompt = (
        f"--- KAIROS GUIDE CONTEXT ---\n{docs_block}\n\n"
        f"--- LIVE USER CONTEXT ---\n{user_context}\n\n"
        + (f"--- RECENT CHAT ---\n{history_block}\n\n" if history_block else "")
        + f"User Question: {question}"
    )

    reply = _call_gemini(user_prompt, system_prompt, temperature=0.45)
    return {"reply": reply}
