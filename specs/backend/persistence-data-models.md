# Subsystem 2: Persistence & Data Models Specification

## Overview & Subsystem Intent

The **Persistence & Data Model Subsystem** governs relational data schemas, ORM mappings via **SQLAlchemy**, and database-level constraint enforcement.

### Core Intent & Design Objectives

- **Structural Boundary Partitioning**: Partition data into two distinct scopes to isolate long-term physical/academic assets from term-specific schedule configurations.
  1. **Persistent Master Data**: Long-term resources independent of active academic terms.
  2. **Seasonal Term-Based Data**: Scoped configurations, availability blocks, cohorts, and generated timetable runs tied to specific academic terms.
- **Fail-Fast Boundary Invariants**: Enforce role exclusivity and timeslot overlap constraints directly at the database layer (via triggers and unique constraints) to reject invalid data states _before_ constructing solver input payloads.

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

## 3. Database Invariants & Validation Triggers

1. **Role Exclusivity**: Enforces that an entity cannot concurrently act as both an instructor and a student section within the same timeslot.
2. **Timeslot Overlap Guards**: Prevents double-booking a single `RoomId` or `InstructorId` across overlapping timeslot boundaries.
3. **Cascade Safeguards**: Restricts deletion of master entities (`Modality`, `Room`, `Subject`, `Instructor`) if active term timetable assignments reference them.
