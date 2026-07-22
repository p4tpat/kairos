# Subsystem 3: Interactive Timetable Canvas & Manual Override Engine Specification

## Overview & Subsystem Intent

The **Interactive Timetable Canvas & Manual Override Engine Subsystem** provides the core visual workspace where administrators review AI-generated timetables, execute manual overrides, lock critical assignments, and resolve schedule conflicts.

### Core Architectural Intent

- **60fps Gantt Grid Rendering**: Display complex academic timetables on a two-dimensional grid (Days/Timeslots vs. Cohorts, Rooms, or Instructors) using optimized React virtualization and CSS Grid layout.
- **Direct Drag-and-Drop Manipulation**: Enable intuitive drag-and-drop movement of class assignment cards across timeslots, rooms, and instructors.
- **Assignment Pinning & Locking (`is_pinned = True`)**: Allow schedule managers to lock specific class assignments. Pinned events display visual gold lock badges and are enforced as immutable domain bounds during subsequent backend solver runs.
- **Real-Time Conflict Diagnostics**: Immediately highlight hard collisions (instructor double-booking, room capacity mismatch, cohort overlap) directly on the canvas with diagnostic tooltips.

---

## 1. Gantt Grid Architecture & Coordinate System

```mermaid
flowchart TD
    subgraph CanvasControls ["Canvas Perspective Switcher"]
        ByCohort["View by Cohort Section"]
        ByRoom["View by Room Location"]
        ByInstructor["View by Instructor"]
    end

    subgraph GridGrid ["2D Schedule Grid Matrix"]
        DaysHeader["Days: Mon | Tue | Wed | Thu | Fri"]
        TimeRows["Timeslots: Morning (8-12) | Afternoon (1-5) | Evening (6-9)"]
        AssignmentCells["Interactive Grid Cells (Cell Drop Target)"]
    end

    subgraph AssignmentCard ["Class Assignment Component"]
        SubjectBadge["Subject Code & Name"]
        InstructorBadge["Instructor Assignment"]
        RoomBadge["Room & Modality"]
        PinToggle["Lock / Pin Toggle (is_pinned)"]
    end

    CanvasControls --> GridGrid
    GridGrid --> AssignmentCells
    AssignmentCells --> AssignmentCard
```

### 1.1 Spatial Coordinate Mapping

Each event rendered on the canvas maps directly to database entities:

$$\text{CanvasAssignment} = \langle \text{EventId}, \text{TimeslotId}, \text{RoomId}, \text{InstructorId}, \text{CohortId}, \text{IsPinned} \rangle$$

- **Time Coordinates**: Day of Week (0 = Monday .. 4 = Friday) $\times$ Slot Type (0 = Morning, 1 = Afternoon, 2 = Evening).
- **Resource Axis**: Filterable by Cohort ID, Room ID, or Instructor ID.

---

## 2. Drag-and-Drop Interaction Engine

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Schedule Manager
    participant Card as Assignment Card (DragSource)
    participant Engine as Canvas DND Engine
    participant Target as Grid Cell (DropTarget)
    participant Diagnostic as Local Conflict Checker

    Admin->>Card: Mouse Down & Drag Event Card
    Card->>Engine: Initiate Drag (payload: event_id, source_cell)
    Engine->>Target: Hover over target cell (timeslot_id, room_id)
    Target->>Diagnostic: Check Local Invariants (Modality, Overlap, Capacity)
    alt Valid Drop
        Diagnostic-->>Target: Return Valid (Render Green Border Overlay)
    else Collision / Modality Mismatch
        Diagnostic-->>Target: Return Conflict (Render Red Warning Overlay + Tooltip)
    end
    Admin->>Target: Drop Card on Cell
    Engine->>Target: Move Assignment & Update Local State
    Note over Engine: Card highlighted with unsaved modification badge until Rerun or Save
```

### 2.1 Drag-and-Drop Validation Invariants

Before confirming a drop operation, the client canvas executes instant client-side checks:

1. **Room Modality Verification**: Ensure the target room `modality_id` matches the subject requirement (e.g. prevent dropping a "Laboratory" course into a standard "Classroom").
2. **Instructor Overlap Check**: Verify the assigned instructor has no concurrent class assignment in the selected timeslot.
3. **Cohort Overlap Check**: Verify the cohort section has no concurrent class assignment in the selected timeslot.
4. **Room Capacity Check**: Verify target room capacity is greater than or equal to section enrollment size.

---

## 3. Assignment Pinning & Human Locking (`is_pinned`)

Assignment pinning represents the central mechanism of Human-in-the-Loop co-optimization.

```mermaid
flowchart LR
    UnpinnedState["Unpinned Assignment<br/>(AI-Chosen Coordinates)"] -->|User clicks Lock Button| PinMutation["GraphQL pinAssignment Mutation"]
    PinMutation --> PinnedState["Pinned Assignment (is_pinned = True)<br/>• Gold Lock Icon Badge<br/>• Gold Border Highlight<br/>• Immutable Bound in C++ Engine"]
    PinnedState -->|User clicks Unlock Button| UnpinnedState
```

### 3.1 Pinned Assignment Visual Indicators

- **Gold Lock Badge**: Displayed in the top-right corner of the assignment card (`lucide-react: Lock`).
- **Gold Border Accent**: Card container displays a distinct gold border (`border-amber-500/80 bg-amber-500/10`).
- **Tooltip Notification**: "Locked by user. AI solver will preserve this assignment during re-runs."

---

## 4. Conflict & Violation Diagnostics UI

When schedule conflicts occur (or when reviewing an unoptimized draft), the canvas displays visual diagnostic overlays:

```mermaid
flowchart TD
    ConflictDetected["Conflict Detected on Canvas Cell"] --> Highlight["Render Red Pulsing Border & Warning Icon"]
    Highlight --> Hover["User Hovers over Conflict Badge"]
    Hover --> Tooltip["Display Diagnostic Card:<br/>• Error Type (Instructor Double-Booking)<br/>• Affected Entities (Prof. Smith in Room 801 & Lab 1004)<br/>• Suggested Fix (Move to Tuesday Afternoon)"]
```

### 4.1 Diagnostic Categories & Visual Tokens

| Conflict Type          | Severity | Canvas Representation             | Diagnostic Message                                                    |
| :--------------------- | :------- | :-------------------------------- | :-------------------------------------------------------------------- |
| **Instructor Overlap** | Hard     | Red Solid Border + Warning Badge  | "Double-Booking: Instructor assigned to 2 sections in same timeslot." |
| **Room Overlap**       | Hard     | Red Solid Border + Warning Badge  | "Double-Booking: Room assigned to 2 classes in same timeslot."        |
| **Modality Mismatch**  | Hard     | Purple Dashed Border + Info Badge | "Modality Mismatch: Lab course assigned to standard Classroom."       |
| **Cohort Gap**         | Soft     | Yellow Dotted Border              | "Schedule Gap: Section has 3+ hour dead period between classes."      |
