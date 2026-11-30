import os
import re
from datetime import date
from typing import Optional
from sqlalchemy.orm import Session
from kairos.database import engine, SessionLocal
from kairos.auth import hash_password
from kairos.iacademy_catalog import (
    IACADEMY_ROOMS,
    IACADEMY_SUBJECTS,
    MODALITIES,
    seed_cohort_curriculum,
)
from kairos.models import (
    Base,
    Timeslot,
    Modality,
    Room,
    Subject,
    Instructor,
    Student,
    Cohort,
    Term,
    User,
    UserRole,
    EmploymentType,
    CohortSubjectEnrollment,
    InstructorSubjectAssignment,
    CohortAssignment,
)
from kairos.models.triggers import register_triggers

# Register DDL triggers for database constraints
register_triggers()

used_emails = set()


def clean_email(name: str, domain: str = "kairos.edu") -> str:
    cleaned = name.lower().replace("'", "").replace(" ", ".")
    cleaned = re.sub(r"[^\w\.\-]", "", cleaned)
    candidate = f"{cleaned}@{domain}"
    counter = 1
    while candidate in used_emails:
        candidate = f"{cleaned}{counter}@{domain}"
        counter += 1
    used_emails.add(candidate)
    return candidate


def split_name(name: str):
    parts = name.strip().split(" ")
    if len(parts) == 1:
        return parts[0], ""
    return parts[0], " ".join(parts[1:])


def seed_database(recreate_tables: bool = True, db: Optional[Session] = None):
    used_emails.clear()

    if recreate_tables:
        print("Recreating database tables...")
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)

    should_close_db = False
    if db is None:
        db = SessionLocal()
        should_close_db = True

    try:
        # Prevent re-seeding if term already exists
        if db.query(Term).first() is not None:
            print("Database already contains sample term data.")
            return

        print("Seeding database sample data...")
        default_pwd_hash = hash_password("12345678")

        # 1. Admin User
        admin_email = clean_email("admin", "kairos.edu")
        admin_user = User(
            email=admin_email,
            password_hash=default_pwd_hash,
            full_name="System Administrator",
            role=UserRole.ADMIN,
            is_active=True,
            is_verified=True,
        )
        db.add(admin_user)

        # 2. Academic Term
        term = Term(
            name="2026-Fall",
            start_date=date(2026, 8, 15),
            end_date=date(2026, 12, 15),
        )
        db.add(term)
        db.flush()

        # 3. Timeslots (Mon-Fri, 3 slots per day)
        slot_times = {
            0: ("08:00 AM", "11:00 AM"),
            1: ("01:00 PM", "04:00 PM"),
            2: ("05:00 PM", "08:00 PM"),
        }
        timeslots = []
        for day in range(5):  # 0=Mon..4=Fri
            for slot_idx in range(3):
                st, et = slot_times.get(slot_idx, ("08:00 AM", "11:00 AM"))
                ts = Timeslot(
                    day_of_week=day,
                    slot_index=slot_idx,
                    start_time=st,
                    end_time=et,
                )
                db.add(ts)
                timeslots.append(ts)
        db.flush()
        print(f"Created {len(timeslots)} timeslots.")

        # 4. Modalities
        modality_map = {}
        for label in MODALITIES:
            mod = Modality(label=label)
            db.add(mod)
            db.flush()
            modality_map[label] = mod.id
        print(f"Created modalities: {', '.join(MODALITIES)}.")

        # 5. Rooms (iACADEMY Campus Rooms)
        rooms = [
            Room(code=room_spec.code, modality_id=modality_map[room_spec.modality])
            for room_spec in IACADEMY_ROOMS
        ]
        db.add_all(rooms)
        db.flush()
        print(f"Created {len(rooms)} iACADEMY rooms.")

        # 6. Subjects (Canonical deduplicated iACADEMY Catalog)
        subjects = []
        for subj_spec in IACADEMY_SUBJECTS:
            subj = Subject(
                code=subj_spec.code,
                description=subj_spec.description,
                units=subj_spec.units,
                modality_id=modality_map[subj_spec.modality],
            )
            db.add(subj)
            subjects.append(subj)
        db.flush()
        print(f"Created {len(subjects)} iACADEMY subjects.")

        # 7. Names from sample/names.txt
        repo_root = os.path.abspath(
            os.path.join(os.path.dirname(__file__), "..", "..", "..")
        )
        names_path = os.path.join(repo_root, "sample", "names.txt")
        if not os.path.exists(names_path):
            names_path = "sample/names.txt"

        with open(names_path, "r", encoding="utf-8") as f:
            all_names = [line.strip() for line in f if line.strip()]

        instructor_names = all_names[:10]
        student_names = all_names[10:310]

        # 8. Instructors & Instructor Users
        instructors = []
        for name in instructor_names:
            first_name, last_name = split_name(name)
            email = clean_email(name, "kairos.edu")
            inst = Instructor(
                first_name=first_name,
                last_name=last_name,
                email=email,
                employment_type=EmploymentType.FULL_TIME,
                max_units=18,
            )
            db.add(inst)
            instructors.append(inst)

            inst_user = User(
                email=email,
                password_hash=default_pwd_hash,
                full_name=name,
                role=UserRole.INSTRUCTOR,
                is_active=True,
                is_verified=True,
            )
            db.add(inst_user)

        db.flush()
        print(f"Created {len(instructors)} instructors and user accounts.")

        # 9. Instructor Subject Qualifications
        assignments = []
        num_instructors = len(instructors)
        quals_per_subject = min(3, num_instructors)
        for i, subj in enumerate(subjects):
            seen_inst = set()
            for offset in range(quals_per_subject):
                inst = instructors[(i * 3 + offset) % num_instructors]
                if inst.id in seen_inst:
                    continue
                seen_inst.add(inst.id)
                assign = InstructorSubjectAssignment(
                    instructor_id=inst.id,
                    subject_id=subj.id,
                )
                db.add(assign)
                assignments.append(assign)
        db.flush()
        print(f"Created {len(assignments)} instructor subject assignments.")

        # 10. Cohorts & Students
        cohort_codes = [
            "BSCS-1A",
            "BSCS-1B",
            "BSCS-2A",
            "BSCS-2B",
            "BSCS-3A",
            "BSCS-3B",
            "BSIT-1A",
            "BSIT-1B",
            "BSIT-2A",
            "BSIT-2B",
        ]
        cohorts = []
        for code in cohort_codes:
            cohort = Cohort(code=code)
            db.add(cohort)
            cohorts.append(cohort)
        db.flush()

        students = []
        for i, name in enumerate(student_names):
            stud_id = f"2026-{1000 + i}"
            first_name, last_name = split_name(name)
            email = clean_email(name, "student.kairos.edu")
            student = Student(
                id=stud_id,
                first_name=first_name,
                last_name=last_name,
                email=email,
            )
            db.add(student)
            students.append(student)

            stud_user = User(
                email=email,
                password_hash=default_pwd_hash,
                full_name=name,
                role=UserRole.STUDENT,
                is_active=True,
                is_verified=True,
            )
            db.add(stud_user)

            # Assign student to cohort for the active term
            cohort = cohorts[i % len(cohorts)]
            ca = CohortAssignment(
                student_id=student.id,
                cohort_id=cohort.id,
                term_id=term.id,
            )
            db.add(ca)

        db.flush()
        print(
            f"Created {len(cohorts)} cohorts, {len(students)} students, user accounts, and cohort assignments."
        )

        # 11. Cohort Subject Enrollments
        subject_by_code = {s.code: s for s in subjects}
        cohort_by_code = {c.code: c for c in cohorts}
        cohort_curriculum = seed_cohort_curriculum(
            cohort_codes, set(subject_by_code.keys())
        )

        enrollments = []
        for cohort_code, subj_codes in cohort_curriculum.items():
            ch = cohort_by_code[cohort_code]
            for scode in subj_codes:
                if scode in subject_by_code:
                    s = subject_by_code[scode]
                    enr = CohortSubjectEnrollment(
                        cohort_id=ch.id,
                        subject_id=s.id,
                        term_id=term.id,
                    )
                    db.add(enr)
                    enrollments.append(enr)

        db.flush()
        db.commit()
        print(
            f"Successfully seeded database with {len(enrollments)} cohort-subject enrollments!"
        )

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise
    finally:
        if should_close_db:
            db.close()


if __name__ == "__main__":
    seed_database()
