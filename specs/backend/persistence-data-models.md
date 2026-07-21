# Subsystem 2: Persistence & Data Models Specification

## Overview

The **Persistence & Data Model Subsystem** manages the database schema, entity relationships, validation triggers, and object-relational mapping via **SQLAlchemy**.

The system partitions data into two primary scopes:

1. **Persistent Master Data**: Long-term resources independent of active terms.
2. **Seasonal Term-Based Data**: Resources and overrides scoped to specific academic terms.

---

## 1. Persistent Master Data Models

```mermaid
erDiagram
    Modality ||--o{ Room : categorizes
    Modality ||--o{ Subject : specifies
    Subject ||--o{ InstructorSubjectAssignment : requires
    Instructor ||--o{ InstructorSubjectAssignment : qualified_for
```

### 1.1 Modality (`backend/src/kairos/models/curriculum/modality.py`)

- Defines instruction delivery types (e.g. `"Lecture"`, `"Laboratory"`).
- **Attributes:** `id` (Integer PK), `name` (String, unique).

### 1.2 Room (`backend/src/kairos/models/space/room.py`)

- Represents physical classrooms and laboratories.
- **Attributes:** `id` (Integer PK), `code` (String, unique), `capacity` (Integer), `modality_id` (FK to Modality).

### 1.3 Subject (`backend/src/kairos/models/curriculum/subject.py`)

- Represents academic courses.
- **Attributes:** `id` (Integer PK), `code` (String, unique), `name` (String), `units` (Integer), `modality_id` (FK to Modality).

### 1.4 Instructor (`backend/src/kairos/models/people/instructor.py`)

- Represents faculty personnel.
- **Attributes:** `id` (Integer PK), `name` (String), `email` (String, unique), `max_units` (Integer).

### 1.5 Timeslot (`backend/src/kairos/models/timeslot.py`)

- Static weekly reference grid coordinate.
- **Attributes:** `id` (Integer PK), `day_of_week` (Integer: 0=Mon..4=Fri), `slot_type` (Integer: 0=Morning, 1=Afternoon, 2=Evening), `start_time` (Time), `end_time` (Time).

### 1.6 InstructorSubjectAssignment (`backend/src/kairos/models/people/subject_assignment.py`)

- Join table mapping which subjects an instructor is qualified to teach.
- **Attributes:** `instructor_id` (FK), `subject_id` (FK).

---

## 2. Seasonal Term-Based Data Models

### 2.1 Term (`backend/src/kairos/models/term.py`)

- Scopes academic semesters/quarters.
- **Attributes:** `id` (UUID PK), `name` (String), `is_active` (Boolean).

### 2.2 Cohort (`backend/src/kairos/models/curriculum/cohort.py`)

- Student section/year groupings generated per term.
- **Attributes:** `id` (Integer PK), `term_id` (FK to Term), `name` (String).

### 2.3 InstructorBlockedTimeslot & RoomBlockedTimeslot

- Term-specific availability overrides blocking faculty or rooms from assignment.

### 2.4 Timetable & TimetableAssignment (`backend/src/kairos/models/timetabling/`)

- Persistent optimized schedules.
- `Timetable`: `id` (UUID PK), `term_id` (FK), `energy` (Float), `hard_total` (Float), `soft_total` (Float).
- `TimetableAssignment`: Stores mapped coordinates (`timeslot_id`, `room_id`, `instructor_id`), `is_pinned` lock status, and starting state coordinates for guided reruns.

### 2.5 TimetableSolverRun (`backend/src/kairos/models/timetabling/solver_run.py`)

- Tracks active and historic solver execution jobs in the database.
- **Attributes:** `id` (UUID PK), `term_id` (FK), `status` (Enum: `ready`, `running`, `paused`, `completed`, `failed`), `current_generation` (Integer), `best_energy` (Float), `error_message` (String).

---

## 3. Triggers & Invariants

1. **Role Exclusivity**: Enforces that an entity cannot concurrently act as both an instructor and a student section within the same timeslot.
2. **Timeslot Overlap Guards**: Prevents double-booking a single `RoomId` or `InstructorId` across overlapping timeslot boundaries.
