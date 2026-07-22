```mermaid
erDiagram

    %% ================================================
    %% ENTITIES
    %% ================================================

    terms {
        uuid id PK
        string name UK
        date start_date
        date end_date
    }

    timeslots {
        uuid id PK
        int day_of_week
        int slot_index
    }

    users {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string role
        boolean is_active
        boolean is_verified
        datetime created_at
        datetime updated_at
    }

    students {
        string id PK
        string email UK
        string first_name
        string middle_name
        string last_name
        string suffix
    }

    instructors {
        uuid id PK
        string email UK
        string employment_type
        int max_units
        string first_name
        string middle_name
        string last_name
        string suffix
    }

    modalities {
        uuid id PK
        string label UK
    }

    subjects {
        uuid id PK
        string code UK
        string description
        int units
        uuid modality_id FK
    }

    cohorts {
        uuid id PK
        string code UK
    }

    rooms {
        uuid id PK
    }

    timetable_solver_runs {
        uuid id PK
        string status
        json parameters
        json result
        float energy_score
        datetime started_at
        datetime completed_at
    }

    timetables {
        uuid id PK
        uuid term_id FK
        datetime created_at
        boolean is_active
        uuid solver_run_id FK
    }

    timetable_assignments {
        uuid id PK
        uuid timetable_id FK
        uuid cohort_id FK
        uuid subject_id FK
        uuid instructor_id FK
        uuid room_id FK
        uuid timeslot_id FK
        boolean is_pinned
    }

    timetable_preferences {
        uuid id PK
        string entity_type
        string entity_id
        uuid term_id FK
        json preferences
        datetime submitted_at
    }

    cohort_assignments {
        string student_id PK, FK
        uuid cohort_id PK, FK
        uuid term_id PK, FK
    }

    student_subject_adjustments {
        string student_id PK, FK
        uuid subject_id PK, FK
        uuid term_id PK, FK
        boolean is_addition
        string reason
    }

    cohort_subject_enrollments {
        uuid cohort_id PK, FK
        uuid subject_id PK, FK
        uuid term_id PK, FK
    }

    instructor_blocked_timeslots {
        uuid instructor_id PK, FK
        uuid timeslot_id PK, FK
        uuid term_id PK, FK
    }

    instructor_subject_assignments {
        uuid instructor_id PK, FK
        uuid subject_id PK, FK
    }

    %% ================================================
    %% RELATIONSHIPS
    %% ================================================

    %% Curriculum Domain
    modalities ||--o{ subjects : "modality_id"

    %% Timetabling Execution & Solver
    terms ||--o{ timetables : "term_id"
    timetable_solver_runs ||--o{ timetables : "solver_run_id"

    %% Schedule Assignments
    timetables ||--o{ timetable_assignments : "timetable_id"
    cohorts ||--o{ timetable_assignments : "cohort_id"
    subjects ||--o{ timetable_assignments : "subject_id"
    instructors ||--o{ timetable_assignments : "instructor_id"
    rooms ||--o{ timetable_assignments : "room_id"
    timeslots ||--o{ timetable_assignments : "timeslot_id"

    %% Preferences
    terms ||--o{ timetable_preferences : "term_id"

    %% Cohort & Student Junctions
    students ||--o{ cohort_assignments : "student_id"
    cohorts ||--o{ cohort_assignments : "cohort_id"
    terms ||--o{ cohort_assignments : "term_id"

    students ||--o{ student_subject_adjustments : "student_id"
    subjects ||--o{ student_subject_adjustments : "subject_id"
    terms ||--o{ student_subject_adjustments : "term_id"

    cohorts ||--o{ cohort_subject_enrollments : "cohort_id"
    subjects ||--o{ cohort_subject_enrollments : "subject_id"
    terms ||--o{ cohort_subject_enrollments : "term_id"

    %% Instructor Constraints & Qualifications
    instructors ||--o{ instructor_blocked_timeslots : "instructor_id"
    timeslots ||--o{ instructor_blocked_timeslots : "timeslot_id"
    terms ||--o{ instructor_blocked_timeslots : "term_id"

    instructors ||--o{ instructor_subject_assignments : "instructor_id"
    subjects ||--o{ instructor_subject_assignments : "subject_id"
```
