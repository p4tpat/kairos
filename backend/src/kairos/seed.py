import os
import re
import csv
from datetime import date
from sqlalchemy.orm import Session
from kairos.database import engine, SessionLocal
from typing import Optional
from kairos.auth import hash_password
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
        modality_lecture = Modality(label="Lecture")
        modality_lab = Modality(label="Laboratory")
        modality_gym = Modality(label="Gym")
        db.add_all([modality_lecture, modality_lab, modality_gym])
        db.flush()
        modality_map = {
            "Lecture": modality_lecture.id,
            "Laboratory": modality_lab.id,
            "Gym": modality_gym.id,
        }
        print("Created modalities: Lecture, Laboratory, Gym.")

        # 5. Rooms
        rooms = [
            Room(code="R101", modality_id=modality_lecture.id),
            Room(code="R102", modality_id=modality_lecture.id),
            Room(code="R103", modality_id=modality_lecture.id),
            Room(code="R104", modality_id=modality_lecture.id),
            Room(code="R105", modality_id=modality_lecture.id),
            Room(code="LAB1", modality_id=modality_lab.id),
            Room(code="LAB2", modality_id=modality_lab.id),
            Room(code="GYM1", modality_id=modality_gym.id),
        ]
        db.add_all(rooms)
        db.flush()
        print(f"Created {len(rooms)} rooms.")

        # 6. Subjects from sample/subjects.csv
        subjects = []
        repo_root = os.path.abspath(
            os.path.join(os.path.dirname(__file__), "..", "..", "..")
        )
        subjects_path = os.path.join(repo_root, "sample", "subjects.csv")
        if not os.path.exists(subjects_path):
            subjects_path = "sample/subjects.csv"

        with open(subjects_path, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                code = row["course code"].strip()
                name = row["subject name"].strip()
                units = int(row["units"].strip())
                mod_str = row["modality"].strip()
                mod_id = modality_map.get(mod_str, modality_lecture.id)

                subj = Subject(
                    code=code,
                    description=name,
                    units=units,
                    modality_id=mod_id,
                )
                db.add(subj)
                subjects.append(subj)
        db.flush()
        print(f"Created {len(subjects)} subjects from sample/subjects.csv.")

        # 7. Names from sample/names.txt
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
        for i, subj in enumerate(subjects):
            primary_inst = instructors[i % num_instructors]
            secondary_inst = instructors[(i + 1) % num_instructors]

            assign1 = InstructorSubjectAssignment(
                instructor_id=primary_inst.id,
                subject_id=subj.id,
            )
            assign2 = InstructorSubjectAssignment(
                instructor_id=secondary_inst.id,
                subject_id=subj.id,
            )
            db.add_all([assign1, assign2])
            assignments.extend([assign1, assign2])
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
        cohort_curriculum = {
            "BSCS-1A": ["CS101", "CS101L", "MATH201", "ENG102", "PE101", "NSTP101"],
            "BSCS-1B": ["CS101", "CS101L", "MATH201", "ENG102", "PE101", "NSTP101"],
            "BSCS-2A": ["CS102", "MATH202", "PHYS201", "PHYS201L", "ETH101", "PE102"],
            "BSCS-2B": ["CS102", "MATH202", "PHYS201", "PHYS201L", "ETH101", "PE102"],
            "BSCS-3A": [
                "STAT201",
                "CHEM101",
                "CHEM101L",
                "HIST110",
                "COMM101",
                "NSTP102",
            ],
            "BSCS-3B": [
                "STAT201",
                "CHEM101",
                "CHEM101L",
                "HIST110",
                "COMM101",
                "NSTP102",
            ],
            "BSIT-1A": ["CS101", "MKTG201", "MGMT201", "PSYC101", "PE101", "SEM101"],
            "BSIT-1B": ["CS101", "MKTG201", "MGMT201", "PSYC101", "PE101", "SEM101"],
            "BSIT-2A": ["FIN201", "ECON101", "SOC101", "BIO101", "BIO101L", "ART101"],
            "BSIT-2B": ["FIN201", "ECON101", "SOC101", "BIO101", "BIO101L", "ART101"],
        }

        subject_by_code = {s.code: s for s in subjects}
        cohort_by_code = {c.code: c for c in cohorts}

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
