# Subsystem 2: UI Component Architecture & Design System Specification

## Overview & Subsystem Intent

The **UI Component Architecture & Design System Subsystem** defines the visual language, layout principles, component hierarchy, and role-tailored user experiences of Kairos.

### Core Architectural Intent

- **Design System Tokens**: Establish a cohesive design system utilizing CSS variables, Tailwind utility classes, curated color palettes, glassmorphic card overlays, and fluid micro-animations.
- **Atomic Component Hierarchy**: Partition UI components into reusable primitives (Radix UI primitives, Lucide icons), domain components (Section Cards, Instructor Matrices, Soft Weight Sliders), and page orchestration layouts.
- **Role-Based Experience Scoping**: Tailor workspace interfaces for **Administrators**, **Instructors**, and **Students** with distinct navigation boundaries, capability permissions, and action controls.
- **Accessibility & Responsive Resilience**: Guarantee WCAG AA compliance, dark/light theme seamless switching, keyboard navigation, and responsive scaling across mobile, tablet, and desktop viewports.

---

## 1. Design System Tokens & Aesthetics

### 1.1 Color Palette & Theme System

Kairos uses `#155DFC` (Electric Blue) as its core brand primary color, with a systematically derived dark mode palette tuned to hue 221° for cohesive visual contrast.

```css
/* Core Design System CSS Variables */
:root {
  /* Light Mode (Base Primary: #155DFC) */
  --background: 210 40% 98%;
  --foreground: 222 47% 11%;
  --primary: 221 97% 54%; /* #155DFC */
  --primary-foreground: 0 0% 100%;
  --card: 0 0% 100%;
  --card-foreground: 222 47% 11%;
  --border: 214 32% 91%;
  --muted: 210 40% 96.1%;
  --muted-foreground: 215.4 16.3% 46.9%;
  --pinned-gold: 45 93% 47%; /* #EAB308 */
  --radius: 0.75rem;
}

.dark {
  /* Derived Dark Mode (Navy Hue 221° + #3B82F6 Vibrant Primary) */
  --background: 222 47% 6%; /* #090D16 */
  --foreground: 210 40% 98%;
  --primary: 217 91% 60%; /* #3B82F6 (Derived for high Dark contrast) */
  --primary-foreground: 222 47% 6%;
  --card: 222 45% 11%; /* #111A2E (Glass Surface) */
  --card-foreground: 210 40% 98%;
  --border: 217 33% 20%; /* #1E2E4A */
  --muted: 217 33% 15%;
  --muted-foreground: 215 20.2% 65.1%;
  --pinned-gold: 45 93% 47%;
}
```

| Token Name            | Hex / Value           | Usage Context                                                               |
| :-------------------- | :-------------------- | :-------------------------------------------------------------------------- |
| **Primary Light**     | `#155DFC`             | Brand primary color, light mode buttons, active nav indicators              |
| **Primary Dark Glow** | `#3B82F6` / `#60A5FA` | Derived dark mode primary, glowing focal elements                           |
| **Dark Navy Surface** | `#090D16` / `#111A2E` | Deep midnight navy background & glass cards                                 |
| **Accent Cyan**       | `#38BDF8`             | Live solver progress bars, streaming telemetry indicators                   |
| **Pinned Gold**       | `#EAB308`             | Human-locked assignment pins (`is_pinned = True`), locked grid cell borders |
| **Violation Red**     | `#EF4444`             | Hard penalty alerts, room double-booking collision borders                  |

---

### 1.2 Brand Identity & Typographic Wordmark Logo

The Kairos logo is an ultra-minimalist typographic wordmark where the embedded **AI** sub-string is highlighted in primary Electric Blue (`#155DFC`):

```html
<!-- K-AI-ROS Typographic Wordmark Spec -->
<span class="font-black tracking-widest uppercase">
  <span class="text-slate-900 dark:text-slate-50">K</span
  ><span class="text-[#155DFC]">AI</span
  ><span class="text-slate-900 dark:text-slate-50">ROS</span>
</span>
```

- **Light Theme**: `K` (Slate 900 `#0F172A`), `AI` (Electric Blue `#155DFC`), `ROS` (Slate 900 `#0F172A`).
- **Dark Theme**: `K` (Slate 50 `#F8FAFC`), `AI` (Electric Blue `#155DFC`), `ROS` (Slate 50 `#F8FAFC`).

---

## 2. Atomic Component Hierarchy

```mermaid
flowchart TD
    subgraph Primitives ["Atomic Primitives (UI Library)"]
        Button["Button / IconButton"]
        Badge["Status Badge"]
        Slider["Soft Weight Slider"]
        Dialog["Modal / Dialog"]
        Dropdown["Dropdown Menu"]
        Tooltip["Info Tooltip"]
    end

    subgraph DomainComponents ["Domain-Specific Components"]
        InstructorCard["Instructor Matrix Card"]
        RoomCard["Room Capacity Badge"]
        PinnedBadge["Assignment Pin Lock"]
        EnergyChart["Solver Energy Convergence Line"]
        ProgressRing["Generation Telemetry Ring"]
    end

    subgraph ViewLayouts ["Page Views & Layout Orchestration"]
        AdminDashboard["Admin Workspace View"]
        CanvasView["Gantt Timetable Canvas"]
        InstructorDashboard["Instructor Preference Portal"]
        StudentDashboard["Student Schedule View"]
    end

    Primitives --> DomainComponents
    DomainComponents --> ViewLayouts
```

---

## 3. Role-Based User Experiences

The application accommodates 3 distinct user roles with specific access levels:

```mermaid
flowchart LR
    UserRole{"User Role"}
    UserRole -->|Admin| AdminFlow["Admin Dashboard<br/>• Master & Term CRUD<br/>• Solver Controls & Telemetry<br/>• Drag-and-Drop Canvas & Pinning"]
    UserRole -->|Instructor| InstructorFlow["Instructor Portal<br/>• Workday & Slot Availability<br/>• Preference Weightings<br/>• Personal Assigned Timetable"]
### 3.1 Application Route Entrypoints & Routing Map

- **Authentication Routes (`/auth/login`, `/auth/forgot-password`)**: Primary application entrypoints providing JWT/Session auth. Account provisioning is managed by Administrators.
- **Authenticated Workspace Routes (`/dashboard?tab=terms|rooms|subjects|instructors|modalities|sections|settings`)**: Protected single-page workspace environment serving view tabs via URL query parameters.

### 3.2 Administrator Workspace (`/dashboard`, `/sections`, `/subjects`, `/instructors`, `/rooms`)

The Administrator Dashboard is structured around 3 core operational screens matching database relational scopes:

> [!NOTE]
> **Term Scope & Multi-Year Level Inclusiveness**
> In Kairos, an Academic Term (`terms` table e.g. `2026-Fall`) represents a single unified calendar semester. A term is **inclusive across all student year levels** (1st Year `BSCS-1A`, 2nd Year `BSCS-2A`, 3rd Year `BSCS-3A`, 4th Year `BSCS-4A`) because all year levels operate concurrently during the semester and contend for the same shared institutional resources (instructors, rooms, and timeslots). The solver resolves room, faculty, and cohort conflicts across all year levels simultaneously for that active term.

#### Database Relational Tiering & UX Stage Isolation:

1. **Screen 1: Academic Terms Management (Institutional Master Level — No `term_id`)** ([admin-dashboard-screen1-terms-institutional.svg](file:///home/tsukuyomi/dev/school/kairos/docs/specs/frontend/admin-dashboard-screen1-terms-institutional.svg))
   - **Database Scope**: Master static entity tables (`terms`, `rooms`, `subjects`, `instructors`, `modalities`, `instructor_subject_assignments`).
   - **Sidebar**: Vertical navigation listing Master entity screens (`Academic Terms`, `Rooms & Spaces`, `Curriculum & Subjects`, `Instructors`, `Modalities`), with `Settings` anchored at the very bottom.
   - **Main Workspace Dashboard**: Dedicated single-pane Academic Terms Management view showing active term banner (`is_active = True`), creation run counts, term date ranges, and recorded semester history table. Master screens hide term-specific timeslot availability/blackout grids.
2. **Screen 2: Term Data & Cohorts Management (Per-Term Operational Level — Enforces `term_id`)** ([admin-dashboard-screen2-instances-termdata.svg](file:///home/tsukuyomi/dev/school/kairos/docs/specs/frontend/admin-dashboard-screen2-instances-termdata.svg))
   - **Database Scope**: Term-specific junction tables (`cohort_assignments`, `cohort_subject_enrollments`, `instructor_blocked_timeslots`, `room_blocked_timeslots`, `student_subject_adjustments`).
   - **Sidebar**: Vertical navigation listing Per-Term Data screens (`Creation Instances`, `Cohorts & Students`, `Room Blocked Slots`, `Instructor Availability`, `Subject Adjustments`), with `Settings` anchored at the very bottom.
   - **Main Workspace Dashboard**: Dedicated single-pane Cohorts & Enrolled Students Management view showing section cohorts (`BSCS 1A`, `BSCS 2A`, `BSIT 3A`), degree programs, enrolled student counts, and term-specific availability matrix overrides.
3. **Screen 3: Timetable Canvas & Solver Settings (Active Timetable Instance — Enforces `instanceId`)** ([admin-dashboard-screen3-timetable-solver.svg](file:///home/tsukuyomi/dev/school/kairos/docs/specs/frontend/admin-dashboard-screen3-timetable-solver.svg))
   - **Database Scope**: Solver run output and decision tables (`timetables`, `timetable_assignments`).
   - **Sidebar**: Vertical navigation listing Solver workspace items exclusively (`Timetable Canvas`, `Solver Telemetry`, `Soft Weight Settings`, `Guided Rerun Control`), with `Settings` anchored at the very bottom.
   - **Main Workspace**: Left panel displaying solver soft weight sliders and live energy convergence chart, right panel displaying 2D Gantt Timetable Grid with gold lock pinning badges (`is_pinned = True`).

### 3.3 Instructor Portal (`/preferences`, `/schedule-preview`)

- **Availability Matrix Grid**: Interactive weekly grid to mark unavailable timeslots (stored as `InstructorBlockedTimeslot`).
- **Preference Sliders**: Submit preferences for preferred teaching hours (Morning vs. Afternoon vs. Evening) and preferred work days.
- **Assigned Schedule Inspector**: Read-only view of confirmed class assignments with room locations and section cohorts.

### 3.4 Student Portal (`/schedule-preview`)

- **Section Timetable View**: Filter schedules by course/cohort section (e.g. BSCS 1A, BSIT 3A).
- **Preference Poll**: Submit student-level schedule preference feedback (e.g. gap minimization).
- **Export Capabilities**: One-click download of personal weekly timetables formatted as PDF or `.ics` calendar files.

---

## 4. Accessibility & Responsive Standards

- **Semantic Layout Structure**: Enforce single `<h1>` headings per page, standard `<header>`, `<main>`, `<aside>`, and `<footer>` layout tags.
- **Keyboard Navigation**: Full keyboard tab-stops for all interactive controls (buttons, modal dialogs, schedule grid cells, dropdown menus).
- **Aria Roles & Labels**: Custom interactive widgets (Gantt grid cells, pinned assignment badges, progress bars) include explicit `aria-label`, `aria-selected`, and `role="gridcell"` attributes.
- **Dark/Light Theme Switching**: Persisted theme preferences toggling root CSS classes (`.dark`) with automatic contrast ratio verification (minimum 4.5:1 ratio).

---

## 5. Visual Auth Pages Mockup (FHD 1920x1080)

A vector SVG mockup of the Kairos Authentication Interface (`/login`, `/register`, `/forgot-password`) is available at:
- [auth-pages-mockup.svg](file:///home/tsukuyomi/dev/school/kairos/docs/specs/frontend/auth-pages-mockup.svg)


```
