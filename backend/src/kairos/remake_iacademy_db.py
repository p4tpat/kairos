"""Remake rooms and subjects in kairos.db with canonical iACADEMY data while preserving users, instructors, students, cohorts, terms, timeslots, and preferences."""

import os
import shutil
from datetime import datetime
from typing import Dict, Optional

from sqlalchemy.orm import Session

from kairos.database import SessionLocal, engine
from kairos.iacademy_catalog import (
    IACADEMY_ROOMS,
    IACADEMY_SUBJECTS,
    MODALITIES,
    seed_cohort_curriculum,
)
from kairos.models import (
    Base,
    Cohort,
    CohortSubjectEnrollment,
    Instructor,
    InstructorSubjectAssignment,
    Modality,
    Room,
    RoomBlockedTimeslot,
    StudentSubjectAdjustment,
    Subject,
    Term,
    Timetable,
    TimetableAssignment,
    TimetableSolverRun,
)
from kairos.models.triggers import register_triggers

register_triggers()


def backup_sqlite_db() -> Optional[str]:
    url = str(engine.url)
    if not url.startswith("sqlite:///"):
        return None
    db_path = url.replace("sqlite:///", "", 1)
    if not os.path.exists(db_path):
        return None
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_path = f"{db_path}.bak.{stamp}"
    shutil.copy2(db_path, backup_path)
    return backup_path


def remake_iacademy_database(
    db: Optional[Session] = None, create_backup: bool = True
) -> Dict[str, int]:
    """Replace sample rooms and subjects with iACADEMY catalog without removing instructors or students."""
    Base.metadata.create_all(bind=engine)
    backup_path = backup_sqlite_db() if (create_backup and db is None) else None
    if backup_path:
        print(f"Created SQLite safety backup: {backup_path}")

    should_close_db = False
    if db is None:
        db = SessionLocal()
        should_close_db = True

    try:
        # 1. Clear stale records that reference old rooms/subjects via FKs
        deleted_assignments = db.query(TimetableAssignment).delete(
            synchronize_session=False
        )
        deleted_runs = db.query(TimetableSolverRun).delete(synchronize_session=False)
        deleted_room_blocks = db.query(RoomBlockedTimeslot).delete(
            synchronize_session=False
        )
        deleted_adjustments = db.query(StudentSubjectAdjustment).delete(
            synchronize_session=False
        )
        deleted_enrollments = db.query(CohortSubjectEnrollment).delete(
            synchronize_session=False
        )
        deleted_inst_subjects = db.query(InstructorSubjectAssignment).delete(
            synchronize_session=False
        )

        # Reset old timetable snapshots to one clean editable draft for active term(s)
        terms = db.query(Term).order_by(Term.start_date.asc()).all()
        db.query(Timetable).delete(synchronize_session=False)
        db.flush()

        # 2. Delete old mock rooms and subjects cleanly
        deleted_rooms = db.query(Room).delete(synchronize_session=False)
        deleted_subjects = db.query(Subject).delete(synchronize_session=False)
        db.flush()

        # 3. Ensure all required modalities exist
        existing_modalities = {m.label: m for m in db.query(Modality).all()}
        modality_by_label: Dict[str, Modality] = {}
        for label in MODALITIES:
            mod = existing_modalities.get(label)
            if mod is None:
                mod = Modality(label=label)
                db.add(mod)
                db.flush()
            modality_by_label[label] = mod

        # 4. Insert all canonical iACADEMY campus rooms
        inserted_rooms = []
        for room_spec in IACADEMY_ROOMS:
            mod = modality_by_label[room_spec.modality]
            r = Room(code=room_spec.code, modality_id=mod.id)
            db.add(r)
            inserted_rooms.append(r)
        db.flush()

        # 5. Insert canonical iACADEMY subjects (160 deduplicated courses)
        inserted_subjects = []
        subject_by_code: Dict[str, Subject] = {}
        for subj_spec in IACADEMY_SUBJECTS:
            mod = modality_by_label[subj_spec.modality]
            s = Subject(
                code=subj_spec.code,
                description=subj_spec.description,
                units=subj_spec.units,
                modality_id=mod.id,
            )
            db.add(s)
            inserted_subjects.append(s)
            subject_by_code[subj_spec.code] = s
        db.flush()

        # 6. Qualify existing preserved instructors across all 160 iACADEMY subjects
        instructors = (
            db.query(Instructor)
            .order_by(Instructor.last_name.asc(), Instructor.first_name.asc())
            .all()
        )
        qualified_links = 0
        if instructors:
            n_inst = len(instructors)
            # Assign 3 distinct instructors per subject when >=3 instructors exist (or min(3, n_inst))
            # offsetting step cleanly so load spreads evenly across all preserved faculty.
            quals_per_subject = min(3, n_inst)
            for idx, subj in enumerate(inserted_subjects):
                seen_inst = set()
                for offset in range(quals_per_subject):
                    inst = instructors[(idx * 3 + offset) % n_inst]
                    if inst.id in seen_inst:
                        continue
                    seen_inst.add(inst.id)
                    db.add(
                        InstructorSubjectAssignment(
                            instructor_id=inst.id,
                            subject_id=subj.id,
                        )
                    )
                    qualified_links += 1
        db.flush()

        # 7. Enroll preserved cohorts into balanced iACADEMY curricula for existing term(s)
        cohorts = db.query(Cohort).order_by(Cohort.code.asc()).all()
        cohort_by_code = {c.code: c for c in cohorts}
        enrolled_count = 0
        if terms and cohorts:
            curriculum = seed_cohort_curriculum(
                [c.code for c in cohorts], set(subject_by_code.keys())
            )
            active_term = terms[-1]
            # Create one clean blank editable draft timetable for active term
            db.add(Timetable(term_id=active_term.id, is_active=False))
            for cohort_code, subj_codes in curriculum.items():
                ch = cohort_by_code[cohort_code]
                for scode in subj_codes:
                    subj = subject_by_code.get(scode)
                    if subj is not None:
                        db.add(
                            CohortSubjectEnrollment(
                                cohort_id=ch.id,
                                subject_id=subj.id,
                                term_id=active_term.id,
                            )
                        )
                        enrolled_count += 1
        db.commit()

        summary = {
            "deleted_rooms": deleted_rooms,
            "deleted_subjects": deleted_subjects,
            "deleted_assignments": deleted_assignments,
            "deleted_runs": deleted_runs,
            "deleted_room_blocks": deleted_room_blocks,
            "deleted_adjustments": deleted_adjustments,
            "deleted_enrollments": deleted_enrollments,
            "deleted_inst_subjects": deleted_inst_subjects,
            "modalities": len(modality_by_label),
            "rooms": len(inserted_rooms),
            "subjects": len(inserted_subjects),
            "instructors_preserved": len(instructors),
            "cohorts_preserved": len(cohorts),
            "instructor_subject_assignments": qualified_links,
            "cohort_subject_enrollments": enrolled_count,
        }
        print(f"iACADEMY DB remake complete: {summary}")
        return summary
    except Exception:
        db.rollback()
        raise
    finally:
        if should_close_db:
            db.close()


if __name__ == "__main__":
    remake_iacademy_database()
