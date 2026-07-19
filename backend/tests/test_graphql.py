import pytest
import uuid
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from kairos.main import app
from kairos.models import (
    Base,
    Modality,
    Room,
    Subject,
    Instructor,
    Term,
    Student,
    Cohort,
    Timeslot,
    Timetable,
    TimetableAssignment,
)
from kairos.database import engine


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


def test_graphql_endpoint_queries_and_mutations():
    client = TestClient(app)

    # 1. Test Modality Mutation & Query
    res = client.post(
        "/api/graphql",
        json={
            "query": """
        mutation {
          createModality(label: "Lecture") {
            id
            label
          }
        }
    """
        },
    )
    assert res.status_code == 200
    mod_id = res.json()["data"]["createModality"]["id"]

    # 2. Test Room CRUD
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          createRoom(code: "R101", modalityId: "{mod_id}") {{
            id
            code
            modalityId
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    room = res.json()["data"]["createRoom"]
    room_id = room["id"]
    assert room["code"] == "R101"

    # Query room
    res = client.post(
        "/api/graphql",
        json={
            "query": """
        query {
          rooms {
            id
            code
            modality {
              label
            }
          }
        }
    """
        },
    )
    assert res.status_code == 200
    rooms = res.json()["data"]["rooms"]
    assert len(rooms) == 1
    assert rooms[0]["code"] == "R101"
    assert rooms[0]["modality"]["label"] == "Lecture"

    # Update room
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          updateRoom(id: "{room_id}", code: "R101-Updated") {{
            id
            code
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    assert res.json()["data"]["updateRoom"]["code"] == "R101-Updated"

    # 3. Test Subject CRUD
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          createSubject(code: "CS101", description: "Intro to CS", units: 3, modalityId: "{mod_id}") {{
            id
            code
            units
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    subj_id = res.json()["data"]["createSubject"]["id"]

    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          deleteSubject(id: "{subj_id}")
        }}
    """
        },
    )
    assert res.status_code == 200
    assert res.json()["data"]["deleteSubject"] is True

    # 4. Test Instructor mutations
    res = client.post(
        "/api/graphql",
        json={
            "query": """
        mutation {
          createInstructor(firstName: "Jane", lastName: "Smith", employmentType: "full-time", maxUnits: 12, email: "jane.smith@example.com") {
            id
            firstName
            lastName
            email
          }
        }
    """
        },
    )
    assert res.status_code == 200
    inst_id = res.json()["data"]["createInstructor"]["id"]

    # Re-create subject for assignment
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          createSubject(code: "CS102", description: "Intro to Programming", units: 3, modalityId: "{mod_id}") {{
            id
          }}
        }}
    """
        },
    )
    subj_id = res.json()["data"]["createSubject"]["id"]

    # Assign Instructor Subject
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          assignInstructorSubject(instructorId: "{inst_id}", subjectId: "{subj_id}")
        }}
    """
        },
    )
    assert res.status_code == 200
    assert res.json()["data"]["assignInstructorSubject"] is True

    # 5. Test Term & Blocked Timeslots
    res = client.post(
        "/api/graphql",
        json={
            "query": """
        mutation {
          createTerm(name: "2026-Fall", startDate: "2026-09-01", endDate: "2026-12-15") {
            id
            name
          }
        }
    """
        },
    )
    assert res.status_code == 200
    term_id = res.json()["data"]["createTerm"]["id"]

    # Insert Timeslots directly to reference in blocked timeslots
    with Session(engine) as session:
        ts1 = Timeslot(day_of_week=0, slot_index=0)
        ts2 = Timeslot(day_of_week=0, slot_index=1)
        session.add_all([ts1, ts2])
        session.commit()
        ts1_id = str(ts1.id)
        ts2_id = str(ts2.id)

    # Set Instructor Blocked Timeslots
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          setInstructorBlockedTimeslots(termId: "{term_id}", instructorId: "{inst_id}", timeslotIds: ["{ts1_id}", "{ts2_id}"]) {{
            timeslotId
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    blocked_slots = res.json()["data"]["setInstructorBlockedTimeslots"]
    assert len(blocked_slots) == 2

    # Query blocked timeslots
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        query {{
          instructorBlockedTimeslots(termId: "{term_id}") {{
            timeslotId
            instructorId
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    assert len(res.json()["data"]["instructorBlockedTimeslots"]) == 2

    # Set Room Blocked Timeslots
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          setRoomBlockedTimeslots(termId: "{term_id}", roomId: "{room_id}", timeslotIds: ["{ts1_id}"]) {{
            roomId
            timeslotId
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    assert len(res.json()["data"]["setRoomBlockedTimeslots"]) == 1

    # 6. Test Cohort & Student Assignments
    # Insert Student and Cohort directly in DB to test assignment
    with Session(engine) as session:
        std = Student(
            id="2023-00001",
            first_name="Alice",
            last_name="Green",
            email="alice@example.com",
        )
        coh = Cohort(code="CS-2B")
        session.add_all([std, coh])
        session.commit()
        std_id = std.id
        coh_id = str(coh.id)

    # Assign Cohort Student
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          assignCohortStudent(termId: "{term_id}", studentId: "{std_id}", cohortId: "{coh_id}") {{
            studentId
            cohortId
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    assign = res.json()["data"]["assignCohortStudent"]
    assert assign["studentId"] == std_id
    assert assign["cohortId"] == coh_id

    # 7. Student Subject Adjustments
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          adjustStudentEnrollment(termId: "{term_id}", studentId: "{std_id}", subjectId: "{subj_id}", isAddition: true, reason: "Elective") {{
            studentId
            isAddition
            reason
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    adj = res.json()["data"]["adjustStudentEnrollment"]
    assert adj["isAddition"] is True
    assert adj["reason"] == "Elective"

    # 8. Save Timetable Preferences
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          savePreferences(
            termId: "{term_id}",
            entityId: "{inst_id}",
            entityType: "instructor",
            dayRatings: [{{ day: 0, score: 10 }}],
            slotRatings: [{{ slot_id: 0, score: 10 }}],
            gapDesire: 8
          ) {{
            entityId
            entityType
            preferences
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    pref = res.json()["data"]["savePreferences"]
    assert pref["entityId"] == inst_id
    assert pref["entityType"] == "instructor"
    assert pref["preferences"]["gap_minimization"] == 8

    # 9. Test Timetable Pinning
    # Create Timetable & Assignment in DB first
    with Session(engine) as session:
        t_table = Timetable(term_id=uuid.UUID(term_id), is_active=False)
        session.add(t_table)
        session.flush()
        t_assign = TimetableAssignment(
            timetable_id=t_table.id,
            cohort_id=uuid.UUID(coh_id),
            subject_id=uuid.UUID(subj_id),
            instructor_id=uuid.UUID(inst_id),
            room_id=uuid.UUID(room_id),
            timeslot_id=uuid.UUID(ts2_id),
            is_pinned=False,
        )
        session.add(t_assign)
        session.commit()
        t_assign_id = str(t_assign.id)

    # Pin Assignment
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          pinAssignment(
            assignmentId: "{t_assign_id}",
            timeslotId: "{ts1_id}",
            roomId: "{room_id}",
            instructorId: "{inst_id}"
          ) {{
            id
            timeslotId
            isPinned
          }}
        }}
    """
        },
    )
    assert res.status_code == 200
    pinned = res.json()["data"]["pinAssignment"]
    assert pinned["isPinned"] is True
    assert pinned["timeslotId"] == ts1_id

    # 10. Deletions
    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          deleteRoom(id: "{room_id}")
        }}
    """
        },
    )
    assert res.status_code == 200
    assert res.json()["data"]["deleteRoom"] is True

    res = client.post(
        "/api/graphql",
        json={
            "query": f"""
        mutation {{
          deleteInstructor(id: "{inst_id}")
        }}
    """
        },
    )
    assert res.status_code == 200
    assert res.json()["data"]["deleteInstructor"] is True
