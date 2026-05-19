# 1. Master Data (Persistent Entities)

## Faculty
GET    /api/faculty
    Returns data about all faculty members
POST   /api/faculty
    Create a new faculty member
GET    /api/faculty/:faculty_id
    Returns data about the faculty member (id, name, subjects, availability)
PUT    /api/faculty/:faculty_id
    Update the faculty member's information (handles both full and partial updates)
DELETE /api/faculty/:faculty_id
    Remove the faculty member

## Categories (Room & Subject Types)
GET    /api/categories
    Returns the list of shared types (e.g., "Lecture", "Chemistry Lab", "Computer Lab")
POST   /api/categories
    Create a new category type
PUT    /api/categories/:id
    Update the category label
DELETE /api/categories/:id
    Remove the category type

## Rooms
GET    /api/rooms
    Returns data about all rooms
POST   /api/rooms
    Create a new room (requires id and category_id)
GET    /api/rooms/:room_id
    Returns data about the room (id, category_id) 
PUT    /api/rooms/:room_id
    Update the room's information (handles both full and partial updates)
DELETE /api/rooms/:room_id
    Remove the room

## Subjects
GET    /api/subjects
    Returns data about all subjects
POST   /api/subjects
    Create a new subject (requires code, description and category_id)
GET    /api/subjects/:subject_id
    Returns data about the subject (code, description, category_id) 
PUT    /api/subjects/:subject_id
    Update the subject's information (handles both full and partial updates)
DELETE /api/subjects/:subject_id
    Remove the subject

## Cohorts
GET    /api/sections
    Returns data about all sections
POST   /api/sections
    Create a new section (requires code)
GET    /api/sections/:section_id
    Returns data about the section (code) 
PUT    /api/sections/:section_id
    Update the section's information (handles both full and partial updates)
DELETE /api/sections/:section_id
    Remove the section

## Students
GET    /api/students
    Returns data about all students
POST   /api/students
    Create a new student
GET    /api/students/:student_id
    Returns data about the student (id, name, section_id, etc.)
PUT    /api/students/:student_id
    Update the student's information (handles both full and partial updates)
DELETE /api/students/:student_id
    Remove the student

# 2. Generation Engine

POST   /api/schedule/generate
    Kicks off the C++ Thread Pool. Accepts generation parameters (e.g., target sections, algorithm weights, max generations).
POST   /api/schedule/cancel
    Gracefully interrupts a running schedule generation task, setting an atomic cancel flag in the C++ thread pool.

# 3. Output & Results

GET    /api/schedule/status
    Polls the progress of the C++ algorithm in real-time (e.g., Generation 45/100, Status: Running, Energy: 0.85).

## Generated Timetables

All result endpoints return data derived from the denormalized `schedule_entries` table.

GET    /api/schedule/result/all
    Retrieves the complete optimized timetable matrix.
GET    /api/schedule/result/faculty/:faculty_id
    Retrieves the generated schedule specific to a faculty member.
GET    /api/schedule/result/student/:student_id
    Retrieves the generated schedule specific to a student.
GET    /api/schedule/result/room/:room_id
    Retrieves the generated schedule specific to a room.
GET    /api/schedule/result/section/:section_id
    Retrieves the generated schedule specific to a section/cohort.
DELETE /api/schedule/result
    Completely clears/wipes the active generated schedule (truncates the generated_schedules and schedule_entries tables).

> **Result Entry JSON Payload:**
> ```json
> [
>   {
>     "section_id": "BSCS-3A",
>     "subject_id": "CS101",
>     "faculty_id": 4,
>     "room_id": "R201",
>     "timeslot_id": 0,
>     "details": {
>       "subject_description": "Introduction to Computer Science",
>       "faculty_name": "Dr. John Doe",
>       "day_of_week": 0,
>       "start_time": "08:00:00",
>       "end_time": "11:00:00"
>     }
>   },
>   ...
> ]
> ```
