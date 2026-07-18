from sqlalchemy import event, DDL
from .base import Base
from .people.student import Student
from .people.instructor import Instructor
from .timeslot import Timeslot

# --- Student Role Exclusivity Triggers ---
student_insert_trigger = DDL("""
CREATE TRIGGER IF NOT EXISTS check_student_role_exclusivity_insert
BEFORE INSERT ON students
FOR EACH ROW
WHEN NEW.email IS NOT NULL
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM instructors WHERE email = NEW.email)
        THEN RAISE(ABORT, 'Integrity Error: This email is already registered to an instructor.')
    END;
END;
""")

student_update_trigger = DDL("""
CREATE TRIGGER IF NOT EXISTS check_student_role_exclusivity_update
BEFORE UPDATE ON students
FOR EACH ROW
WHEN NEW.email IS NOT NULL
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM instructors WHERE email = NEW.email)
        THEN RAISE(ABORT, 'Integrity Error: This email is already registered to an instructor.')
    END;
END;
""")

# --- Instructor Role Exclusivity Triggers ---
instructor_insert_trigger = DDL("""
CREATE TRIGGER IF NOT EXISTS check_instructor_role_exclusivity_insert
BEFORE INSERT ON instructors
FOR EACH ROW
WHEN NEW.email IS NOT NULL
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM students WHERE email = NEW.email)
        THEN RAISE(ABORT, 'Integrity Error: This email is already registered to a student.')
    END;
END;
""")

instructor_update_trigger = DDL("""
CREATE TRIGGER IF NOT EXISTS check_instructor_role_exclusivity_update
BEFORE UPDATE ON instructors
FOR EACH ROW
WHEN NEW.email IS NOT NULL
BEGIN
    SELECT CASE
        WHEN EXISTS (SELECT 1 FROM students WHERE email = NEW.email)
        THEN RAISE(ABORT, 'Integrity Error: This email is already registered to a student.')
    END;
END;
""")

# --- Timeslot Non-Overlapping Triggers ---
timeslot_insert_trigger = DDL("""
CREATE TRIGGER IF NOT EXISTS check_timeslot_no_overlap_insert
BEFORE INSERT ON timeslots
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN EXISTS (
            SELECT 1 FROM timeslots
            WHERE day_of_week = NEW.day_of_week
              AND id != NEW.id
              AND slot_index = NEW.slot_index
        )
        THEN RAISE(ABORT, 'Integrity Error: Timeslot overlaps with an existing slot on the same day.')
    END;
END;
""")

timeslot_update_trigger = DDL("""
CREATE TRIGGER IF NOT EXISTS check_timeslot_no_overlap_update
BEFORE UPDATE ON timeslots
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN EXISTS (
            SELECT 1 FROM timeslots
            WHERE day_of_week = NEW.day_of_week
              AND id != NEW.id
              AND slot_index = NEW.slot_index
        )
        THEN RAISE(ABORT, 'Integrity Error: Timeslot overlaps with an existing slot on the same day.')
    END;
END;
""")


def register_triggers():
    event.listen(Student.__table__, "after_create", student_insert_trigger)
    event.listen(Student.__table__, "after_create", student_update_trigger)
    event.listen(Instructor.__table__, "after_create", instructor_insert_trigger)
    event.listen(Instructor.__table__, "after_create", instructor_update_trigger)
    event.listen(Timeslot.__table__, "after_create", timeslot_insert_trigger)
    event.listen(Timeslot.__table__, "after_create", timeslot_update_trigger)
