// =============================================================================
// TYPST TEMPLATE: ACADEMIC PROPOSAL / THESIS
// Project: Kairos: AI Optimized Class Scheduling System - A Hybrid Memetic Approach
// =============================================================================

#set page(
  paper: "a4",
  margin: (top: 2.5cm, bottom: 2.5cm, left: 3cm, right: 2.5cm),
  header: context {
    let page_number = counter(page).get().first()
    if page_number > 2 {
      align(right, text(size: 9pt, fill: luma(120), font: "Liberation Sans")[
        *Kairos:* AI Optimized Class Scheduling System
      ])
    }
  },
  footer: context {
    let page_number = counter(page).get().first()
    if page_number > 1 {
      align(center, text(size: 10pt, font: "Liberation Sans")[#page_number])
    }
  },
)

#set text(
  font: ("Liberation Serif", "Linux Libertine", "Times New Roman"),
  size: 12pt,
  lang: "en",
)

#set par(
  justify: true,
  leading: 0.8em,
  first-line-indent: 0.5in,
)

#set heading(numbering: (..nums) => {
  let pos = nums.pos()
  if pos.len() > 1 {
    numbering("1.1", ..pos)
  }
})

#show heading.where(level: 1): it => {
  pagebreak(weak: true)
  v(1cm)
  align(center)[
    #text(size: 14pt, weight: "bold")[#it.body]
  ]
  v(0.8cm)
}

#show heading.where(level: 2): it => {
  v(0.5cm)
  text(size: 12pt, weight: "bold")[#it]
  v(0.3cm)
}

#show heading.where(level: 3): it => {
  v(0.3cm)
  text(size: 12pt, weight: "bold")[#it]
  v(0.2cm)
}

// =============================================================================
// COVER PAGE
// =============================================================================

#page(header: none, footer: none)[
  #align(center)[
    #v(2cm)
    #text(size: 18pt, weight: "bold")[Kairos:] \
    #v(0.3cm)
    #text(size: 16pt, weight: "bold")[AI Optimized Class Scheduling System] \
    #v(0.2cm)
    #text(size: 13pt, style: "italic")[A Hybrid Memetic Approach]

    #v(1.5cm)
    #text(size: 12pt)[
      A Design Project Proposal \
      Presented To \
      The Faculty of the Information and Communications Technology Academy
    ]

    #v(2cm)
    #text(size: 12pt)[
      In Partial Fulfillment \
      Of the Requirements for the Degree of \
      *Bachelor of Science in Computer Science* \
      Major in Software Engineering
    ]

    #v(2cm)
    #text(size: 12pt)[
      By *Kouretes* \
      #v(0.5cm)
      Owen Garion A. Albano \
      Karel Mathieu L. Logro \
      Angel Ruby M. Rojas
    ]

    #v(2cm)
    #text(size: 12pt)[
      Jayson Viernes \
      _Faculty Adviser_
    ]

    #v(2cm)
    #text(size: 12pt)[February 2026]
  ]
]

// =============================================================================
// TABLE OF CONTENTS
// =============================================================================

#page[
  #align(center)[
    #text(size: 14pt, weight: "bold")[CONTENTS]
  ]

  #show outline.entry.where(level: 1): it => {
    strong(
      link(it.element.location(), it.indented(none, it.inner())),
    )
  }

  #outline(
    title: none,
    indent: auto,
  )
]

// =============================================================================
// PREFACE
// =============================================================================

= PREFACE

The administration of academic institutes heavily relies on four interdependent variables that must coordinate perfectly: faculty availability and expertise, room capacity and availability, student enrollment numbers, and course viability requirements. Scheduling is the essential connection that binds the four. However, as the institutions expand, the coordination becomes exponentially more complex. With specialized courses proliferating and diverse faculty availability increasingly fragmented, the traditional pen and paper or spreadsheet has become a bottleneck for the entire system.

Some schools in the present still utilize scheduling processes that are managed primarily through manual human effort. This process is not only time-consuming, but also fragile. A single miscalculation like a room’s capacity or a teacher’s prior commitment, can cause a domino effect that results in indeterminable conflicts that can invalidate an entire semester’s preparations. This shows that the inefficiency of the whole process has outgrown the cognitive limits of the average individual.

This study proposes the development of a Hybrid Memetic Class Scheduling System. Unlike traditional single or double algorithm systems, this system uses a three stage architecture. Constraint Programming (CP) for the initialization, ensuring validity of the schedule, Genetic Algorithm (GA) for the global optimization, ensuring assured utmost quality, and Simulated Annealing (SA) for local refinement, for polishing details of the output. This sequenced approach enforces hard constraints such as overlapping and limitations, while enhancing the soft constraints such as gap minimization and preferences within minutes.

#counter(heading).update(0)

// =============================================================================
// CHAPTER 1: INTRODUCTION
// =============================================================================

= CHAPTER 1: INTRODUCTION

== Overview of the Current State of Technology

Enrollment season across most Philippine schools spend weeks manually creating class schedules; Administrators coordinate faculty availability, room reservations, and student course loads that frequently result in long gaps between classes, scattered vacant periods, double-bookings and ignored preferences. A recent study from the University of the Philippines Manila (UPM) recorded manual scheduling various departmental constraints often result in inefficiencies, frequent conflicts, and delays (Pariñas, 2025). Similarly, College of Technology of Cebu Technological University documented faculty confusion and room shortages leading to incessant revisions (Abuloc et al., 2022).

While softwares using single algorithms such as Constraint Programming and Genetic Algorithms have emerged, every method has its incapacities. This paper focuses on solving most algorithm’s limitations by developing a Three-Sequenced Algorithm Hybrid Memetic Process: Constraint Programming (CP), Genetic Algorithm (GA), and Simulated Annealing (SA). By using the web based prototype of the AI-Optimized Class Scheduling System, we aim to produce conflict-free and user-preferred schedules within minutes.

== Project Objectives

=== General Objective

This project aims to *Eliminate Manual Inefficiencies*: to automate a complete schedule generation from faculty availability, room capacities, and student enrollments that reduce weeks of administrative labor to under minutes while eliminating human error across hundreds of constraint interactions.

=== Specific Objectives

1. To design a three-phase hybrid memetic architecture that combines Constraint Programming (CP), Genetic Algorithm (GA), and Simulated Annealing (SA) to leverage their respective strengths in domain reduction, global search, and local refinement.
2. To guarantee schedule feasibility by deploying CP as the first phase to pre-compute a valid domain for each class event, eliminating double-bookings, capacity violations, and instructor qualification mismatches before the evolutionary search begins.
3. To maximize schedule quality by minimizing a unified system energy function that balances hard constraint violations against soft preference penalties, enabling the GA and SA to optimize practical usability metrics such as student gaps, faculty workload balance, and room utilization.
4. To implement constraint-based initialization using CP to generate valid starting timetables, solving the "cold start" problem inherent in standard GAs that typically begin with random, often infeasible configurations.
5. To develop a targeted mutation operator that prioritizes reassigning the most problematic schedule entries rather than making random changes, thereby directing the search toward the highest-impact corrections.
6. To validate the performance of the hybrid system against standalone algorithms in terms of computation speed, validity rate, and user preference satisfaction.

== Scope and Limitation

=== Scope

The system aims to generate a weekly class schedule for a single academic department. Input variables include student enrollments, teacher assignments, room inventories, and time preferences. The expected output is conflict-free schedules optimized for the preferences of students and teachers. The system focuses on static scheduling; real-time dynamic rescheduling is outside the scope of this study. Historical data is unavailable; the system will be validated using synthetic datasets designed to mimic real-world complexity.

=== Limitation

The system relies on the assumption that the provided input data is fundamentally feasible. While the system is designed to enforce non-negotiable rules (hard constraints) and optimize for user preferences (soft constraints), it cannot automatically resolve inherent hardware or personnel deficits. Specifically, the system operates under the following boundaries:

- *Single-Session Scheduling:* Each subject enrolled by a cohort is modeled as a single, discrete class event per week. The system does not support splitting a subject into multiple recurring sessions (e.g., three separate 1-hour meetings for a 3-unit course).
- *Weekly Scheduling Horizon:* The system produces a single canonical week that is assumed to repeat uniformly across the academic term. Inter-week variations such as bi-weekly laboratories, examination periods, and holidays are outside the current scope.
- *Zero Transition Time:* The model assumes instantaneous movement between rooms. If a faculty member or cohort holds consecutive classes in physically distant locations, the system considers the timetable valid. Travel time constraints are addressed only through soft preference penalties.
- *Single-Block Scheduling:* Each class event occupies exactly one timeslot. The system does not natively support contiguous block allocations (e.g., a 3-hour laboratory spanning multiple consecutive slots).
- *Universal Capacity Feasibility:* The system assumes that for every cohort, there exists at least one room with sufficient physical capacity. The system will not generate schedules if student enrollments exceed total classroom capacities or if required teaching hours surpass the available faculty roster.
- *Administrative Scope Boundaries:* The system does not handle the administrative dissolution of courses caused by insufficient enrollment, nor is it able to autonomously substitute specialized room requirements (such as laboratories) with standard lecture rooms if resources are exhausted.
- *No Contiguous Load Limit:* No hard constraint enforces a maximum number of consecutive teaching or learning hours. Excessive consecutive scheduling is mitigated only through soft preference penalties.
- *Over-Constrained Scenarios:* The system distinguishes between complex scheduling puzzles and physical impossibilities. If the algorithm encounters a combinatorial dead-end (e.g., struggling to find a collision-free arrangement), it leverages internal strategies like backtracking to automatically bypass and resolve the conflict. However, the system will immediately halt and require manual administrative intervention if it encounters immutable physical violations—such as student enrollments exceeding the overall campus capacity or required teaching hours surpassing the available faculty roster.

== Methodology

#v(0.3cm)
#show table.cell.where(x: 0): set par(justify: false)
#table(
  columns: (3.5cm, 1fr),
  stroke: 0.5pt + luma(100),
  fill: (col, row) => if row == 0 or row == 4 or row == 8 {
    rgb("f0f0f0")
  } else { none },
  align: (left, left),
  table.header([*Technology*], [*Use*]),
  table.cell(colspan: 2)[*Algorithms*],
  [*Constraint Programming (CP)*],
  [Serves as the primary filter in Phase 1. The CP engine strictly enforces non-negotiable hard constraints (e.g., instructor qualification, room capacity, and preventing double-bookings). It drastically reduces the problem's complexity by mathematically eliminating all impossible schedule combinations before the main search begins.],
  [*Genetic Algorithm (GA)*],
  [Handles the global evolutionary search in Phase 2. The GA mimics natural selection by combining and mutating a population of candidate timetables across multiple generations. It evaluates each schedule based on how well it balances hard rules against soft user preferences (such as minimizing student gaps), iteratively improving the schedule's overall quality.],
  [*Simulated Annealing (SA)*],
  [Performs the final targeted refinement in Phase 3. By making small, surgical changes to the schedules produced by the GA, it addresses and corrects any remaining scheduling conflicts. It uses a probabilistic cooling mechanism that allows it to occasionally accept a temporary reduction in schedule quality to ensure the optimizer does not get trapped in suboptimal dead-ends before converging on the best possible result.],
  table.cell(colspan: 2)[*Libraries & Frameworks*],
  [*Pybind11 & C++23 Core*],
  [Custom high-performance optimization kernel bridging native C++ solver routines (CP domain reduction, GA operators, and SA refinement) with Python backend services.],
  [*FastAPI / Strawberry GraphQL*],
  [Asynchronous web framework and strongly-typed GraphQL API interface providing real-time execution subscriptions and administrative data endpoints.],
  [*React / Vite / TypeScript*],
  [The frontend web framework used to build the responsive user interface, rendering visual timetables and interactive administrative matrices.],
  table.cell(colspan: 2)[*Development Tools & Environment*],
  [*Python 3.10+ / C++23*],
  [Primary execution environment running backend API services, SQLAlchemy ORM models, and compiled C++ scheduler modules.],
  [*SQLite (SQLAlchemy 2.0)*],
  [Relational database engine used to persistently store and manage input variables: faculty rosters, classroom inventories, course requirements, and student enrollment data.],
  [*Git / GitHub / Nix (Devenv)*],
  [Version control and reproducible development environment tooling used to manage the system architecture during iterative testing.],
)

// =============================================================================
// CHAPTER 2: RELATED THEORIES
// =============================================================================

= CHAPTER 2: RELATED THEORIES

== Introduction

The administration of academic institutes heavily relies on four interdependent variables that must coordinate perfectly: faculty availability and expertise, room capacity and availability, student enrollment numbers, and course viability requirements. Scheduling is the essential connection that binds the four. However, as the institutions expand, the coordination becomes exponentially more complex. With specialized courses proliferating and diverse faculty availability increasingly fragmented, the traditional pen and paper or spreadsheet has shown that this process is not only time-consuming, but also fragile. A single miscalculation like a room’s capacity or a teacher’s prior commitment, can cause a domino effect that results in indeterminable conflicts that can invalidate an entire semester’s preparations. This shows that the inefficiency of the whole process has outgrown the cognitive limits of the average individual.

Although software utilizing single or dual algorithms such as Constraint Programming (CP) and Genetic Algorithms (GA) has been developed, each approach has its limitations. This study proposes the development of a Hybrid Memetic Class Scheduling System that uses a three stage architecture approach that enforces hard constraints such as overlapping and limitations, while enhancing the soft constraints such as gap minimization and preferences within minutes. Here are some studies that employ similar algorithms for school timetabling:

== Related Theories

=== Related System 1: Development and Implementation of an Automation Algorithm for Class Scheduling Process at Universities

#image("assets/image1.png")

This study addressed the challenge of manual university timetabling, where combinatorial complexity from hard constraints (no double-bookings, capacity limits) and soft constraints (minimize schedule gaps, balance workloads) renders exhaustive search inefficient. The study implemented Integer Programming Algorithms that strictly follows variable limitations to produce. However, it lacks the guarantee of optimal solutions from complex restrictions.

They then utilized Genetic Algorithm, a proven effective heuristic algorithm, known to yield feasible and close to optimal solutions. The study simplified the timetabling problem in 3 parts:

1. *Setting the task of Class Scheduling:* The researchers formulated the class scheduling task through three foundational steps: identifying input data, defining output format, and establishing constraints. Their input variables included classrooms characterized by capacity and equipment, teachers, disciplines, study groups, subgroups (lab/practical limits), weekdays, time slots, class types (lectures/practices/labs), and academic streams. The solution of class scheduling was reduced to find the set $R = (F, A, W, T)$. They specified 13 constraints categorized into five hard restrictions (no room/group/teacher conflicts, capacity compliance, room suitability) and eight soft restrictions (minimize schedule gaps/windows, $\le 8$-hour daily limits per group/teacher, avoid repeated lesson types, exclude specific days/times for military training or internships).

2. *Determination of the Adaptability Function:* The study establishes a methodology for evaluating schedule quality through an adaptability function (fitness function) quantifying hard and soft constraint fulfillment:
  $ f(a) = sum_(i=1)^n k_i h_i + sum_(j=1)^m k_j s_j -> max $
  where each constraint is evaluated as a value between 0 (unfulfilled) and 1 (fully fulfilled), with weight coefficients $k$ assigned based on expert judgment.

3. *Decision Algorithm on the basis of Genetic Algorithm:* Represents a schedule as a single chromosome where each gene consists of day, class time, and auditorium. It utilizes selection, crossover, and mutation operators governed by the adaptability function until identifying the optimal individual.

The software was deployed successfully as a C\# dynamic library integrated into the educational portal at East Kazakhstan State Technical University (.NET Framework, MS SQL Server 2017).

=== Related System 2: A Hybrid Algorithm for the University Course Timetabling Problem Using the Improved Parallel Genetic Algorithm and Local Search

#image("assets/image2.png")

The study of Rezaeipanah et al. (2020) addresses the University Course Timetabling Problem (an NP-hard problem) using IPGALS (Improved Parallel Genetic Algorithm and Local Search).

The whole algorithm has three key components for their methodology:
#list(
  indent: 3em,
  body-indent: 0.8em,
  [
    Parallelism divides the main population into several sub-populations that evolve independently on different processors, which maintains genetic diversity and prevents the system from getting trapped in local optima.
  ],
  [
    Local search, being the refinement for the initial algorithm, applies to the best individuals of each generation to perform the fine tuning. Improving the fitness value significantly by resolving minor soft constraint violations.
  ],
  [
    Constraint Management System handles the Hard Constraints, such as no room or lecturer overlaps, to ensure feasibility, and Soft Constraints, such as students' gap times or teacher preferences, to ensure quality in the automated schedule.
  ],
)

The technical efficacy of IPGALS was empirically validated against benchmark datasets, achieving lower cost values and superior fitness results compared to standard metaheuristics.

== Summary

The administration of academic institutions relies on coordinating faculty, room capacity, student enrollment, and course requirements. As institutions grow, manual scheduling becomes fragile. Early research transitioned from manual methods to Integer Programming and Standard Genetic Algorithms (GA), representing schedules as chromosomes with weighted fitness functions.

To overcome single-algorithm limitations, recent research pivoted to hybrid memetic and parallel architectures like IPGALS (Rezaeipanah et al., 2020). Building upon these findings, the present study proposes a single-population memetic architecture where Constraint Programming pre-computes the feasible domain, the Genetic Algorithm explores global search space, and Simulated Annealing refines individual solutions. Unlike IPGALS, this approach channels all computational effort into a unified system energy function that dynamically escalates hard-constraint penalties across generations, preventing convergence on infeasible regions and maintaining localized penalty profiles for targeted mutation.

// =============================================================================
// CHAPTER 3: THE PROPOSED SYSTEM
// =============================================================================

= CHAPTER 3: THE PROPOSED SYSTEM

== The System

The AI-Optimized Class Scheduling System is an automated, web-based solution designed to generate optimized weekly timetables for a single academic department encompassing multiple courses and majors. The system operates by processing prerequisite data (room inventories, timeslots, subjects, faculty assignments). It strictly distinguishes Hard Constraints (non-negotiable logical rules like preventing overlaps) from Soft Constraints (optional student and faculty preferences).

=== Problem Representation

The system models each scheduling requirement as a *class event* $p_i$, representing a specific cohort $c_j$ that must attend a subject $s_j$. A class event is created if the subject appears in the cohort's enrollment:
$ bold(P) = { p_i mid s_j in E(c_j) } $

Every class event must be assigned a *state coordinate* $x_i$:
$ x_i = chevron.l t_i, r_i, f_i chevron.r $
where $t_i$ is the timeslot, $r_i$ is the room, and $f_i$ is the instructor. A complete *timetable* $omega$ is a total mapping:
$ omega : bold(P) -> bold(X) $

In genetic algorithm terminology, timetable $omega$ is the chromosome, and individual assignment $a_i = chevron.l p_i, x_i chevron.r$ is a gene.

=== Human-in-the-Loop Co-Optimization & Assignment Pinning

A critical feature of the system is guaranteeing administrative agency through human-in-the-loop co-optimization. While the AI optimization engine automatically generates conflict-free schedules, academic administrators retain authority to manually override, reassign, or lock specific class events on the interactive timetable interface.

When an administrator manually locks an assignment, the system sets $"is_pinned" = bold("true")$. During subsequent optimization passes (guided reruns):
1. *Domain Restriction:* The viable domain for a pinned class event $p_k$ is strictly restricted to its pinned coordinate: $D_("global")(p_k) = { x_k^("pinned") }$.
2. *Population Seeding:* Current schedule assignments are passed as a starting state ($"starting_state"$), seeding the initial population to preserve human edits across generations.
3. *Immutable Bound Enforcement:* Evolutionary operators (uniform crossover and targeted mutation) bypass pinned genes, ensuring the optimization kernel never alters human decisions while optimizing all unpinned events around human-enforced constraints.


=== Phase 1: Constraint-Based Domain Reduction

Phase 1 utilizes Constraint Programming (CP) domain precomposition logic to establish feasible boundaries by enforcing three hard constraint categories:
1. *Instructor Qualification:* Instructors only assigned to qualified subjects.
2. *Spatial Capability:* Room types match subject requirements (e.g., lab room for lab course).
3. *Non-Collision:* No two events share the same timeslot if they require the same room, instructor, or cohort.

The pre-computation produces the *global viable domain*:
$ D_("global")(p_i) = { x_i in bold(X) mid H_("int")(p_i, x_i) = 0 } $

Validating any proposed assignment inside the metaheuristic loop reduces to a constant-time check: $x_i in D_("global")(p_i)$.

=== Phase 2: Evolutionary Population Search

Phase 2 employs a Genetic Algorithm (GA) to evolve a candidate population evaluated by a *unified system energy function*:
$ U(omega, g) = lambda(g) dot H(omega) + sum k_n dot S_n(omega) $
where $H(omega)$ is the aggregate hard collision count, $S_n(omega)$ are soft constraint penalties (such as gap minimization and time biases) scaled by preference weights $k_n$, and $lambda(g)$ is the *dynamic penalty coefficient*:
$
  lambda(g) = lambda_("initial") + (lambda_("max") - lambda_("initial")) ( g / G_("max") )^theta
$
with default parameters $lambda_("initial") = 100.0$, $lambda_("max") = 10000.0$, and exponent $theta = 2.0$.

At individual gene levels, hard penalty $h(a_i, omega)$ and soft penalty $s(a_i, omega)$ combine into an *aggregate gene penalty* $P_("gene")(a_i, omega)$ used for targeted mutation ranking:
$
  P_("gene")(a_i, omega) = cases(
    1.0 + h(a_i, omega) / 10.0 & "if" h(a_i, omega) > 0,
    s(a_i, omega) & "otherwise"
  )
$

The *targeted mutation operator* sorts genes by aggregate penalty $P_("gene")$ descending and reassigns the top-$k$ worst non-pinned offenders exceeding threshold $tau_mu = 0.1$:
$
  k = floor(|bold(P)| dot r_("adaptive")), quad r_("adaptive") = cases(
    2 dot r_("base") & "if" H(omega) > 0,
    r_("base") & "otherwise"
  )
$
where $r_("base")$ is the base mutation rate ($0.05$). This dynamically doubles the mutation rate during hard-collision states to escape local minima aggressively.

=== Phase 3: Simulated Annealing Refinement

Phase 3 performs micro-mutations on offspring using Simulated Annealing (SA). State transitions $omega arrow.r omega'$ are governed by the *Metropolis acceptance criterion*:
$
  P_("acc")(omega arrow.r omega', T) = cases(
    1 & "if" U(omega', g) < U(omega, g),
    e^(- Delta U / T(g)) & "otherwise"
  )
$
where $Delta U = U(omega', g) - U(omega, g)$. Temperature decays via a geometric cooling schedule:
$ T(g) = T_0 dot gamma^g, quad gamma in [0.95, 0.999] $

== Entity-Relationship Diagram (ERD)

#image("assets/image3.svg")

== Data Flow Diagram (DFD)

=== Data Flow Diagram Level 0
#image("assets/dfd-level0.svg")

=== Data Flow Diagram Level 1
#image("assets/dfd-level1.svg")


== Data Dictionary

- *User Account:* `User-info = id + email + password_hash + full_name + role + is_active + is_verified + created_at + updated_at`
- *Student:* `Student-info = id + email + first_name + [middle_name] + last_name + [suffix]`
- *Instructor:* `Instructor-info = id + [email] + employment_type + max_units + first_name + [middle_name] + last_name + [suffix]`
- *Academic Term:* `Term-info = id + name + start_date + end_date`
- *Timeslot:* `Timeslot-info = id + day_of_week + slot_index`
- *Instructional Modality:* `Modality-info = id + label`
- *Subject / Course:* `Subject-info = id + code + description + units + Modality-id`
- *Cohort:* `Cohort-info = id + code`
- *Room:* `Room-info = id + code + Modality-id`
- *Timetable Solver Run:* `SolverRun-info = id + status + parameters + [result] + [energy_score] + started_at + [completed_at]`
- *Generated Timetable:* `Timetable-info = id + Term-id + created_at + is_active + SolverRun-id + {Assignment-info}`
- *Timetable Event Assignment:* `Assignment-info = id + Timetable-id + Cohort-id + Subject-id + Instructor-id + Room-id + Timeslot-id + is_pinned`
- *Timetable Preference:* `Preference-info = id + entity_type + entity_id + Term-id + preferences + [submitted_at]`
- *Cohort Student Assignment:* `CohortAssignment-info = Student-id + Cohort-id + Term-id`
- *Student Subject Adjustment:* `StudentSubjectAdjustment-info = Student-id + Subject-id + Term-id + is_addition + [reason]`
- *Cohort Subject Enrollment:* `CohortSubjectEnrollment-info = Cohort-id + Subject-id + Term-id`
- *Instructor Blocked Timeslot:* `InstructorBlockedTimeslot-info = Instructor-id + Timeslot-id + Term-id`
- *Instructor Subject Qualification:* `InstructorSubjectAssignment-info = Instructor-id + Subject-id`


== Process Specification

=== Process 1.0: Constraint-Based Domain Reduction & Initialization
- *Input:* Raw Institutional Data (Faculty rosters, classroom inventories, course requirements, cohorts, and blocked timeslots).
- *Logic:*
  1. Instantiate class event $p_i$ for every cohort-subject pair across all year levels (1st–4th Year) in active term $T$.
  2. Apply CP-SAT unary constraint precomposition to prune invalid spatial coordinates $chevron.l t_i, r_i, f_i chevron.r$ based on room modalities, instructor qualifications, and availability blocks.
  3. Compute global viable domains $D_("global")(p_i)$. If any event has zero viable choices ($|D_("global")(p_i)| = 0$), throw `SolvabilityConflictError` immediately before memory allocation.
  4. Build the Zobrist hashing table for constant-time state tracking and seed the candidate timetable population over pre-computed domains.
- *Output:* Global viable domains $D_("global")$, seeded population, and initial Zobrist state table.

=== Process 2.0: Evolutionary Population Search (GA Operators)
- *Input:* Candidate population, global viable domains $D_("global")$, system energy function $U(omega, g)$.
- *Logic:*
  1. *Fitness Sharing:* Compute niche sharing distance ($sigma_("share")$) to adjust energy scores and maintain population diversity.
  2. *Selection:* Sample parent chromosomes via tournament selection biased by sharing-adjusted fitness.
  3. *Uniform Crossover:* Construct offspring by exchanging event assignments between parent pairs while strictly preserving pinned domain coordinates ($"is_pinned" = bold("true")$).
  4. *Vulnerability Identification:* Compute per-gene penalties $h(a_i, omega)$ and $s(a_i, omega)$ to isolate high-penalty bottlenecks for targeted mutation.
- *Output:* Intermediate offspring population with preserved pinned constraints.

=== Process 3.0: Parallel Memetic Refinement & SA Micro-iterations
- *Input:* Offspring population, system temperature $T(g)$, dynamic penalty weight $lambda(g)$, thread pool workers.
- *Logic:*
  1. *Conflict Repair (`repair_conflicts`):* Scan offspring for hard collisions resulting from crossover (e.g., room or instructor double-bookings) and sample alternative coordinates from $D_("global")$.
  2. *Targeted Mutation (`mutate_problematic_genes`):* Selectively reassign worst-offender genes ($a^*$) based on mutation vulnerability $V_(mu)(a_i, T)$.
  3. *SA Micro-iterations:* Perform micro-mutations on thread pool workers using lock-free thread-local RNG (`std::mt19937`). Evaluate Metropolis acceptance criterion:
    $
      P_("acc")(omega arrow.r omega', T) = cases(1 & "if" U(omega', g) < U(omega, g), e^(- Delta U / T(g)) & "otherwise")
    $
  4. *Cooling & Escalation:* Decay temperature $T(g) = T_0 dot gamma^g$ and escalate hard constraint penalty weight $lambda(g)$.
- *Output:* Refined offspring timetables with repaired hard collisions and minimized soft penalties.

=== Process 4.0: Survivor Selection, Elitism & Convergence Check
- *Input:* Refined offspring population, previous generation elitist pool.
- *Logic:*
  1. *Elitism:* Compare system energy $U(omega, g)$ between parent and offspring pools, preserving the global best candidate $omega^*$ across generations.
  2. *Survivor Selection:* Select the $K$ lowest-energy chromosomes to form the population for generation $g+1$.
  3. *Convergence Check:* Evaluate termination criteria: halt if average population energy change falls below target threshold $epsilon_("target")$, if solution stagnates for $n_("stag")$ consecutive generations, or if maximum budget $G_("max")$ is reached.
- *Output:* Final optimized, conflict-free timetable $omega^*$.

== Software Requirements

=== Hybrid Polyglot Architecture & System Context

To resolve the trade-off between computational search speed and web application development flexibility, the system employs a **Hybrid Polyglot Architecture**:
- *Python Web API Layer (FastAPI, SQLAlchemy, Strawberry GraphQL):* Controls client communication, relational data persistence, schema validation, and real-time GraphQL API subscriptions.
- *Native C++ Optimization Core (`kairos::Solver`):* Implements bare-metal mathematical optimization structures, vector-indexed constraint evaluations, Zobrist state tracking, and work-stealing thread parallelism.
- *Pybind11 FFI Surface:* Exposes C++ solver primitives to Python as a zero-copy Foreign Function Interface (FFI) module (`scheduler_core`), releasing Python's Global Interpreter Lock (GIL) during asynchronous, multi-threaded optimization runs.

=== Backend and Algorithmic Core
- *C++23 Engine (`kairos::Solver`):* Native high-performance optimization kernel implementing Phase 1 CP domain reduction, Phase 2 Genetic Algorithm operators, Phase 3 parallel Simulated Annealing micro-refinement, custom `ThreadPool` work-stealing, and thread-local RNG (`std::mt19937`).
- *Pybind11 & scikit-build-core:* C++/Python binding glue enabling zero-copy memory transfers between Python services and the native C++ solver engine.
- *Python 3.10+ & FastAPI / Uvicorn:* Asynchronous backend API web server handling application state and solver orchestration.
- *Strawberry GraphQL:* Strongly-typed GraphQL API interface for schema queries, mutations, and real-time execution subscriptions.

=== Frontend Web Interface
- *React 18 & TypeScript 5:* Component-based user interface architecture with full type safety.
- *Vite 6:* Next-generation frontend build system and hot-reloading development server.
- *Tailwind CSS v4 & Motion (Framer):* Design system utility classes, responsive layout engine, and fluid UI micro-animations.
- *Radix UI & MUI & Recharts:* Accessible UI primitives, administrative modal dialogs, interactive timetable matrix grids, and statistical preference charts.

=== Database and Data Persistence
- *SQLite:* Embedded relational database engine storing institutional rosters, classroom inventories, course requirements, student enrollments, and generated schedules.
- *SQLAlchemy 2.0 (ORM):* Modern Python SQL toolkit and Object-Relational Mapper using UUIDv7 primary keys and declarative models.

=== Development Tools & Build Environment
- *Nix & Devenv:* Declarative, reproducible development environment configuration.
- *CMake & Ninja / UV:* Native build system generator and high-speed Python package manager.
- *Git & GitHub:* Distributed version control system for repository management and collaboration.


== Architectural Decisions & Design Rationale

=== Polyglot Language Tiering Rationale (TypeScript, Python, C++23)

To optimize developer velocity, system maintainability, and execution speed, the architecture decouples responsibilities across three distinct programming languages:

1. *TypeScript (Frontend Web Tier):* Ensures strict compile-time type safety across complex client UI state trees, responsive timetable matrix rendering, and drag-and-drop schedule manipulation.
2. *Python 3.10+ (Application & Persistence Tier):* Delivers high development velocity for API endpoints, relational ORM data mapping (SQLAlchemy 2.0), schema validation, and real-time GraphQL resolution. Acts as the control plane for data management and solver execution orchestration.
3. *C++23 (Algorithmic Optimization Kernel):* Implements bare-metal numerical computation to bypass Python's Global Interpreter Lock (GIL) and runtime overhead during intensive metaheuristic search loops. Implements vector-indexed constraint evaluations, Zobrist state hashing, and work-stealing thread parallelism (`ThreadPool`), achieving sub-second execution speeds on multi-year dataset envelopes.

=== Dual-Protocol API Architecture (GraphQL & REST)

The backend provides two complementary API communication protocols tailored to distinct system requirements:

1. *GraphQL Interface (Strawberry GraphQL):* Serves all relational master data queries and mutations (e.g., retrieving nested section rosters, instructor availability matrices, and subject requirements in a single round-trip). It eliminates REST over-fetching and under-fetching while providing real-time progress subscriptions during optimization runs.
2. *RESTful Service Interface (FastAPI):* Reserved for stateless solver lifecycle execution controls (`POST /api/solvers/start`, `POST /api/solvers/pause`, `GET /api/solvers/progress`), file export generation (PDF/CSV timetable reports), and system health checks. Leverages standard HTTP status codes (`400 Bad Request`, `422 Solvability Conflict`, `409 Solver Running`) for deterministic solver error handling.



== Mockup Screens

The web application implementation provides comprehensive administrative management and timetable control flows:

=== Admin Dashboard & Optimization Control Canvas
#align(center)[
  #image("assets/mockups/dashboard_canvas.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.0: Admin Dashboard Overview & 3-Stage Optimization Control Canvas]
]

=== Authentication & Access Control
#align(center)[
  #image("assets/mockups/login.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.1: User Authentication & Quick Auto-fill Login Screen]
]

=== Cohort & Student Section Management
#align(center)[
  #image("assets/mockups/sections.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.2: Cohorts Roster & Student Section Management View]
]

=== Curriculum & Subject Management
#align(center)[
  #image("assets/mockups/subjects.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.3: Curriculum & Subject Unit Allocation Interface]
]

=== Faculty & Instructor Management
#align(center)[
  #image("assets/mockups/faculty.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.4: Faculty Directory & Instructor Teaching Load Interface]
]

=== Room & Space Inventory
#align(center)[
  #image("assets/mockups/rooms.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.5: Room Inventory & Instructional Space Availability Grid]
]

=== Academic Terms Management
#align(center)[
  #image("assets/mockups/terms.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.6: Recorded Academic Terms Management Interface]
]

=== System Settings & Account Management
#align(center)[
  #image("assets/mockups/settings.png", width: 90%)
  #v(0.2cm)
  #text(
    size: 10pt,
    style: "italic",
  )[Figure 3.7: System Settings, Appearance Theme, and Account Management]
]



// =============================================================================
// REFERENCES
// =============================================================================

#pagebreak()

= REFERENCES

#set par(first-line-indent: 0pt, hanging-indent: 0.5in)

Bermejo, C. M., Ermac, J. J., Mahinay, K. J., & Abuloc, K. A. (2022). *Impacts on class scheduling management system on students and instructors of College of Technology of CTU Danao Campus*. Scribd. \
#link(
  "https://www.scribd.com/document/632167164/Impacts-on-Class-Scheduling-Management-System-on-Students-and-Instructors-of-College-of-Technology-of-CTU-Danao-Campus-1-docx",
)

Even, S., Itai, A., & Shamir, A. (1976). On the Complexity of Timetable and Multicommodity Flow Problems. *SIAM Journal on Computing*, 5(4), 691–703. \
#link("https://doi.org/10.1137/0205048")

Kirkpatrick, S., Gelatt, C. D., Jr., & Vecchi, M. P. (1983). Optimization by Simulated Annealing. *Science*, 220(4598), 671–680. \
#link("https://doi.org/10.1126/science.220.4598.671")

Kumargazhanova, S., Suleimenova, L., Fedkin, Y., & Urkumbaeva, A. (2019). Development and Implementation of an Automation Algorithm for Class Scheduling Process at Universities. *2019 International Multi-Conference on Engineering, Computer and Information Sciences (SIBIRCON)*, 0020–0025. \
#link("https://doi.org/10.1109/SIBIRCON48586.2019.8958249")

Pariñas, C. E. B. (2025). *Optimizing academic scheduling: An automated timetabling system for the University of the Philippines Manila* [Undergraduate thesis, University of the Philippines Manila]. CAS DSpace Repository. \
#link("http://cas.upm.edu.ph:8080/xmlui/handle/123456789/3137")

Rezaeipanah, A., Matoori, S. S., & Ahmadi, G. (2020). A hybrid algorithm for the university course timetabling problem using the improved parallel genetic algorithm and local search. *Applied Intelligence*, 50, 4239–4258. \
#link("https://doi.org/10.1007/s10489-020-01833-x")
