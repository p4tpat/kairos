# **AI Optimized Class Scheduling System:**

**A Hybrid Memetic Approach**

A Design Project Proposal  
Presented To

The Faculty of the Information and Communications Technology Academy

In Partial Fulfillment  
Of the Requirements for the Degree of  
Bachelor of Science in Computer Science  
Major in Software Engineering

By Kouretes

Owen Garion A. Albano  
Karel Mathieu L. Logro  
Angel Ruby M. Rojas

Jayson Viernes  
Faculty Adviser

February 2026  
CONTENTS

[**PREFACE 3**](#preface)

[**CHAPTER 1: INTRODUCTION 4**](#chapter-1:-introduction)

[1.1 Overview of the Current State of Technology 4](#1.1-overview-of-the-current-state-of-technology)

[1.2 Project Objectives 5](#1.2-project-objectives)

[1.2.1 General Objective 5](#1.2.1-general-objective)

[1.2.2 Specific Objectives 5](#1.2.2-specific-objectives)

[1.3 Scope and Limitation 6](#1.3-scope-and-limitation)

[1.3.1 Scope 6](#1.3.1-scope)

[1.3.2 Limitation 6](#1.3.2-limitation)

[1.4 Methodology 8](#1.4-methodology)

[**CHAPTER 2: RELATED THEORIES 11**](#chapter-2:-related-theories)

[2.1 Introduction 11](#2.1-introduction)

[2.2 Related Theories 12](#2.2-related-theories)

[2.2.1 Related System 1: Development and Implementation of an Automation Algorithm for Class Scheduling Process at Universities 12](#2.2.1-related-system-1:-development-and-implementation-of-an-automation-algorithm-for-class-scheduling-process-at-universities)

[2.2.2 Related System 2: A Hybrid Algorithm for the University Course Timetabling Problem Using the Improved Parallel Genetic Algorithm and Local Search 15](#2.2.2-related-system-2:-a-hybrid-algorithm-for-the-university-course-timetabling-problem-using-the-improved-parallel-genetic-algorithm-and-local-search)

[2.3 Summary 17](#2.3-summary)

[**CHAPTER 3: THE PROPOSED SYSTEM 19**](#chapter-3:-the-proposed-system)

[3.1 The System 19](#3.1-the-system)

[3.1.1 Problem Representation 20](#3.1.1-problem-representation)

[3.1.2 Phase 1: Constraint-Based Domain Reduction 20](#3.1.2-phase-1:-constraint-based-domain-reduction)

[3.1.3 Phase 2: Evolutionary Population Search 21](#3.1.3-phase-2:-evolutionary-population-search)

[3.1.4 Phase 3: Simulated Annealing Refinement 23](#3.1.4-phase-3:-simulated-annealing-refinement)

[3.2 Entity-Relationship Diagram (ERD) 25](<#3.2-entity-relationship-diagram-(erd)>)

[3.3 Data Flow Diagram (DFD) 25](<#3.3-data-flow-diagram-(dfd)>)

[3.4 Data Dictionary 26](#3.4-data-dictionary)

[3.5 Process Specification 28](#process-1.0:-constraint-based-domain-reduction)

[Process 1.0: Constraint-Based Domain Reduction 28](#process-1.0:-constraint-based-domain-reduction)

[Process 2.0: Evolutionary Population Search (GA) 28](<#process-2.0:-evolutionary-population-search-(ga)>)

[Process 3.0: Simulated Annealing Refinement 29](#process-3.0:-simulated-annealing-refinement)

[Process 4.0: Survivor Selection & Convergence Check 29](#process-4.0:-survivor-selection-&-convergence-check)

[3.6 Software Requirements 30](#3.6-software-requirements)

[3.6.1 Backend and Algorithmic Core 30](#3.6.1-backend-and-algorithmic-core)

[3.6.2 Frontend Web Interface 31](#3.6.2-frontend-web-interface)

[3.6.3 Database and Data Persistence 31](#3.6.3-database-and-data-persistence)

[3.6.4 Development Tools 31](#3.6.4-development-tools)

[3.7 Mockup Screen 31](#3.7-mockup-screen)

[**REFERENCES 50**](#references)

# PREFACE {#preface}

The administration of academic institutes heavily relies on four interdependent variables that must coordinate perfectly: faculty availability and expertise, room capacity and availability, student enrollment numbers, and course viability requirements. Scheduling is the essential connection that binds the four. However, as the institutions expand, the coordination becomes exponentially more complex. With specialized courses proliferating and diverse faculty availability increasingly fragmented, the traditional pen and paper or spreadsheet has become a bottleneck for the entire system.

Some schools in the present still utilize scheduling processes that are managed primarily through manual human effort. This process is not only time-consuming, but also fragile. A single miscalculation like a room’s capacity or a teacher’s prior commitment, can cause a domino effect that results in indeterminable conflicts that can invalidate an entire semester’s preparations. This shows that the inefficiency of the whole process has outgrown the cognitive limits of the average individual.

This study proposes the development of a Hybrid Memetic Class Scheduling System. Unlike traditional single or double algorithm systems, this system uses a three stage architecture. Constraint Programming (CP) for the initialization, ensuring validity of the schedule, Genetic Algorithm (GA) for the global optimization, ensuring assured utmost quality, and Simulated Annealing (SA) for local refinement, for polishing details of the output. This sequenced approach enforces hard constraints such as overlapping and limitations, while enhancing the soft constraints such as gap minimization and preferences within minutes.

# CHAPTER 1: INTRODUCTION {#chapter-1:-introduction}

## 1.1 Overview of the Current State of Technology {#1.1-overview-of-the-current-state-of-technology}

Enrollment season across most Philippine schools spend weeks manually creating class schedules; Administrators coordinate faculty availability, room reservations, and student course loads that frequently result in long gaps between classes, scattered vacant periods, double-bookings and ignored preferences. A recent study from the University of the Philippines Manila (UPM) recorded manual scheduling various departmental constraints often result in inefficiencies, frequent conflicts, and delays. (Pariñas, 2025\) Similarly, College of Technology of Cebu Technological University documented faculty confusion and room shortages leading to incessant revisions. (Abuloc et al., 2022\)

    While softwares using single algorithms such as Constraint Programming and Genetic Algorithms have emerged, every method has its incapacities. This paper focuses on solving most algorithm’s limitations by developing a Three-Sequenced Algorithm Hybrid Memetic Process: Constraint Programming (CP), Genetic Algorithm (GA), and Simulated Annealing (SA). By using the web based prototype of the AI-Optimized Class Scheduling System, we aim to produce conflict-free and user-preferred schedules within minutes.

##

## 1.2 Project Objectives {#1.2-project-objectives}

### 1.2.1 General Objective {#1.2.1-general-objective}

This project aims to **Eliminate Manual Inefficiencies**: to automate a complete schedule generation from faculty availability, room capacities, and student enrollments that reduce weeks of administrative labor to under minutes while eliminating human error across hundreds of constraint interactions.

### 1.2.2 Specific Objectives {#1.2.2-specific-objectives}

1. To design a three-phase hybrid memetic architecture that combines Constraint Programming (CP), Genetic Algorithm (GA), and Simulated Annealing (SA) to leverage their respective strengths in domain reduction, global search, and local refinement.
2. To guarantee schedule feasibility by deploying CP as the first phase to pre-compute a valid domain for each class event, eliminating double-bookings, capacity violations, and instructor qualification mismatches before the evolutionary search begins.
3. To maximize schedule quality by minimizing a unified system energy function that balances hard constraint violations against soft preference penalties, enabling the GA and SA to optimize practical usability metrics such as student gaps, faculty workload balance, and room utilization.
4. To implement constraint-based initialization using CP to generate valid starting timetables, solving the "cold start" problem inherent in standard GAs that typically begin with random, often infeasible configurations.
5. To develop a targeted mutation operator that prioritizes reassigning the most problematic schedule entries rather than making random changes, thereby directing the search toward the highest-impact corrections.
6. To validate the performance of the hybrid system against standalone algorithms in terms of computation speed, validity rate, and user preference satisfaction.

## 1.3 Scope and Limitation {#1.3-scope-and-limitation}

### 1.3.1 Scope {#1.3.1-scope}

The system aims to generate a weekly class schedule for a single academic department. Input variables include student enrollments, teacher assignments, room inventories, and time preferences. The expected output is conflict-free schedules optimized for the preferences of students and teachers. The system focuses on static scheduling; real-time dynamic rescheduling is outside the scope of this study. Historical data is unavailable; the system will be validated using synthetic datasets designed to mimic real-world complexity.

### 1.3.2 Limitation {#1.3.2-limitation}

The system relies on the assumption that the provided input data is fundamentally feasible. While the system is designed to enforce non-negotiable rules (hard constraints) and optimize for user preferences (soft constraints), it cannot automatically resolve inherent hardware or personnel deficits. Specifically, the system operates under the following boundaries:

- **Single-Session Scheduling:** Each subject enrolled by a cohort is modeled as a single, discrete class event per week. The system does not support splitting a subject into multiple recurring sessions (e.g., three separate 1-hour meetings for a 3-unit course).
- **Weekly Scheduling Horizon:** The system produces a single canonical week that is assumed to repeat uniformly across the academic term. Inter-week variations such as bi-weekly laboratories, examination periods, and holidays are outside the current scope.
- **Zero Transition Time:** The model assumes instantaneous movement between rooms. If a faculty member or cohort holds consecutive classes in physically distant locations, the system considers the timetable valid. Travel time constraints are addressed only through soft preference penalties.
- **Single-Block Scheduling:** Each class event occupies exactly one timeslot. The system does not natively support contiguous block allocations (e.g., a 3-hour laboratory spanning multiple consecutive slots).
- **Universal Capacity Feasibility:** The system assumes that for every cohort, there exists at least one room with sufficient physical capacity. The system will not generate schedules if student enrollments exceed total classroom capacities or if required teaching hours surpass the available faculty roster.
- **Administrative Scope Boundaries:** The system does not handle the administrative dissolution of courses caused by insufficient enrollment, nor is it able to autonomously substitute specialized room requirements (such as laboratories) with standard lecture rooms if resources are exhausted.
- **No Contiguous Load Limit:** No hard constraint enforces a maximum number of consecutive teaching or learning hours. Excessive consecutive scheduling is mitigated only through soft preference penalties.
- **Over-Constrained Scenarios:** The system distinguishes between complex scheduling puzzles and physical impossibilities. If the algorithm encounters a combinatorial dead-end (e.g., struggling to find a collision-free arrangement), it leverages internal strategies like backtracking to automatically bypass and resolve the conflict. However, the system will immediately halt and require manual administrative intervention if it encounters immutable physical violations—such as student enrollments exceeding the overall campus capacity or required teaching hours surpassing the available faculty roster.

## 1.4 Methodology {#1.4-methodology}

| Technology                          | Use                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Algorithms**                      |                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Constraint Programming (CP)**     | Serves as the primary filter in Phase 1\. The CP engine strictly enforces non-negotiable hard constraints (e.g., instructor qualification, room capacity, and preventing double-bookings). It drastically reduces the problem's complexity by mathematically eliminating all impossible schedule combinations before the main search begins.                                                                                           |
| **Genetic Algorithm (GA)**          | Handles the global evolutionary search in Phase 2\. The GA mimics natural selection by combining and mutating a population of candidate timetables across multiple generations. It evaluates each schedule based on how well it balances hard rules against soft user preferences (such as minimizing student gaps), iteratively improving the schedule's overall quality.                                                             |
| **Simulated Annealing (SA)**        | Performs the final targeted refinement in Phase 3\. By making small, surgical changes to the schedules produced by the GA, it addresses and corrects any remaining scheduling conflicts. It uses a probabilistic cooling mechanism that allows it to occasionally accept a temporary reduction in schedule quality to ensure the optimizer does not get trapped in suboptimal dead-ends before converging on the best possible result. |
| **Libraries & Frameworks**          |                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **OR-Tools (CP-SAT)**               | Google's open-source mathematical optimization solver. It is utilized globally to rapidly evaluate scheduling variables and efficiently enforce the strict hard constraint requirements for the initial schedules.                                                                                                                                                                                                                     |
| **DEAP**                            | (Distributed Evolutionary Algorithms in Python) A specialized framework that provides the core data structures for the genetic algorithm. It handles population generation, parental selection, and executes the crossover and mutation loops across generations.                                                                                                                                                                      |
| **React/HTML**                      | The frontend web framework used to build the user interface. It translates the raw output data from the backend algorithms into an interactive, human-readable visual timetable for administrative review.                                                                                                                                                                                                                             |
| **Development Tools & Environment** |                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **C++(Backend)**                    | The primary programming language used to execute the computational workload, serving as the bridge between OR-Tools, DEAP, and the custom Simulated Annealing local search scripts.                                                                                                                                                                                                                                                    |
| **PostgreSQL / SQLite**             | Relational database system used to persistently store and manage the input variables: faculty rosters, classroom inventories, course requirements, and student enrollment data.                                                                                                                                                                                                                                                        |
| **Git / GitHub**                    | Version control system used to track changes to the system architecture during iterative testing and to facilitate team collaboration.                                                                                                                                                                                                                                                                                                 |

# CHAPTER 2: RELATED THEORIES {#chapter-2:-related-theories}

## 2.1 Introduction {#2.1-introduction}

The administration of academic institutes heavily relies on four interdependent variables that must coordinate perfectly: faculty availability and expertise, room capacity and availability, student enrollment numbers, and course viability requirements. Scheduling is the essential connection that binds the four. However, as the institutions expand, the coordination becomes exponentially more complex. With specialized courses proliferating and diverse faculty availability increasingly fragmented, the traditional pen and paper or spreadsheet has shown that this process is not only time-consuming, but also fragile. A single miscalculation like a room’s capacity or a teacher’s prior commitment, can cause a domino effect that results in indeterminable conflicts that can invalidate an entire semester’s preparations. This shows that the inefficiency of the whole process has outgrown the cognitive limits of the average individual.

Although software utilizing single or dual algorithms such as Constraint Programming (CP) and Genetic Algorithms (GA) has been developed, each approach has its limitations. ​This study proposes the development of a Hybrid Memetic Class Scheduling System that uses a three stage architecture approach that enforces hard constraints such as overlapping and limitations, while enhancing the soft constraints such as gap minimization and preferences within minutes. Here are some studies that employ similar algorithms for school timetabling:

## 2.2 Related Theories {#2.2-related-theories}

### 2.2.1 Related System 1: Development and Implementation of an Automation Algorithm for Class Scheduling Process at Universities {#2.2.1-related-system-1:-development-and-implementation-of-an-automation-algorithm-for-class-scheduling-process-at-universities}

**![][image1]**

This study addressed the challenge of manual university timetabling, where combinatorial complexity from hard constraints (no double-bookings, capacity limits) and soft constraints (minimize schedule gaps, balance workloads) renders exhaustive search inefficient. The study implemented Integer Programming Algorithms that strictly follows variable limitations to produce. However, it lacks the guarantee of optimal solutions from complex restrictions.

They then utilized Genetic Algorithm, a proven effective heuristic algorithm, known to yield feasible and close to optimal solutions.

The study then simplified the timetabling problem in 3 parts:

1. Setting the task of Class Scheduling

   The researchers formulated the class scheduling task through three foundational steps: identifying input data, defining output format, and establishing constraints. Their input variables, detailed in Table I, included classrooms characterized by capacity and equipment, teachers, disciplines, study groups, subgroups (lab/practical limits), weekdays, time slots, class types (lectures/practices/labs), and academic streams. The solution of class scheduling was then reduced to find the following set:

   R \= (F,A,W,T)

   They specified 13 constraints categorized into five hard restrictions (no room/group/teacher conflicts, capacity compliance, room suitability) and eight soft restrictions (minimize schedule gaps/windows, ≤8-hour daily limits per group/teacher, avoid repeated lesson types, exclude specific days/times for military training or internships), noting these requirements sufficiently covered practical scheduling needs.

2. Determination of the Adaptability Function

   The study establishes a methodology for evaluating schedule quality through the use of an adaptability function (or fitness function) that quantifies the fulfillment of both hard and soft constraints. The research defines a mathematical model where each constraint is evaluated as a fractional value between 0 (unfulfilled) and 1 (fully fulfilled), with specific weight coefficients (k) assigned based on expert judgment or experimental analysis. The goal is the maximization of this function, structured to prioritize the satisfaction of non-negotiable hard restrictions before optimizing for soft preferences.

![][image2]

3. Decision Algorithm on the basis of Genetic Algorithm  
    The proposed model represents a schedule as a single chromosome, where each gene consists of three specific variables: the day, class time, and auditorium. The study introduces a modified GA methodology that defines clear behaviors for each evolutionary stage, including the generation of the initial population and the application of mutation and crossover operators.

   Furthermore, the selection process and the formation of subsequent populations are governed by the previously defined adaptability function, which utilizes weighted constraints to evaluate individual quality. The execution terminates once the algorithm identifies the "best" individual based on the maximum value of the objective function.

The Software was deployed successfully as a dynamic library at East Kazakhstan State Technical University and integrated into their educational portal using C\# dynamic library in Microsoft Visual Studio 2017 (.NET Framework), paired with Microsoft SQL Server 2017 for data storage and accessed via Embarcadero CodeGear Delphi 2009 interface software. Although this paper only utilizes one of the three algorithms we will be using, the software produced effective schedules and was successfully implemented in the university's educational system.

### 2.2.2 Related System 2: **A Hybrid Algorithm for the University Course Timetabling Problem Using the Improved Parallel Genetic Algorithm and Local Search** {#2.2.2-related-system-2:-a-hybrid-algorithm-for-the-university-course-timetabling-problem-using-the-improved-parallel-genetic-algorithm-and-local-search}

![][image3]  
 The study of Razaeipanah, et al. (2020), addresses the University Course Timetabling Problem, which is categorized as an NP-hard problem due to its vast search space and complicated constraints. The proposed methodology of the researchers was titled as IPGALS, combining the Improved Parallel Genetic Algorithm with a Local Search Mechanism to enhance both the speed and quality of the generated schedules.

    The whole algorithm has three key components for their methodology:

- Parallelism divides the main population into several sub-populations that evolve independently on different processors, which maintains genetic diversity and prevents the system from getting trapped in local optima.
- Local search, being the refinement for the initial algorithm, applies to the best individuals of each generation to perform the fine tuning. Improving the fitness value significantly by resolving minor soft constraint violations.
- Constraint Management System handles the Hard Constraints, such as no room or lecturer overlaps, to ensure feasibility, and Soft Constraints, such as students’ gap times or teacher preferences, to ensure quality in the automated schedule.

  The figure shown above outlines the research procedure for the automated course timetabling system of Razaeipanah, et al. Having a three stage workflow, it is designed to transform raw institutional data into an optimized schedule. Starting with the Input Stage, the process begins by collecting and entering the variables required for a schedule. Such variables include:

- **Entities:** List of lecturers, classrooms, and specific courses.
- **Parameters:** Available time slots and the specific constraints, both hard and soft, that the system must comply with.

The second stage is where the Memetic Algorithm processes the input, optimizing the whole entire operation. Following a cycle of generating chromosomes, where the system creates an initial population of potential solutions, where each chromosome represents a set of scheduled courses. Followed by an evaluation phase where it calculates the fitness value for each individual by checking against established constraints, noting each violation that had been done. The next phase sees the system performing a Selection, Crossover, and Mutation. Creating new, and potentially better generations of schedules. Lastly, the memetic step, identifying individuals with the highest penalties and fixing them to improve the quality of the solution. Finally, the algorithm reaches an optimal solution where all constraints are met and soft constraints minimized, outputting the final completed course timetable.

The technical Efficacy of IPGALS, is empirically valid, shown through its performance against the international benchmark datasets. It consistently achieved lower cost values and superior fitness results, compared to the standard metaheuristics. Its performance demonstrates a high level of consistency and robustness, proving that the integration of local search effectively stabilizes the optimization process and ensures reliable timetables across multiple iterations.

## 2.3 Summary {#2.3-summary}

    The administration of academic institutions relies on the coordination of faculty availability, room capacity, student enrollment, and course viability. The combinatorial complexity of these factors grows as institutions expand, eventually exceeding the cognitive limits of an individual and making manual scheduling through spreadsheets fragile. Early research addressed this by transitioning into automated systems such as Integer Programming,  and Standard Genetic Algorithms (GA). These models are categorized by constraints into non-negotiable hard constraints, such as the avoidance of double booking, and soft restrictions aimed to improve the quality, such as minimizing schedule gaps. By representing a schedule as a single chromosome and applying a weighted fitness function, these systems proved that software could generate feasible solutions, but often struggled to achieve optimality in high density datasets.

    To overcome the limitations of single-algorithm models, recent research pivoted to hybrid memetic and parallel architectures. A primary example is the study by Rezaeipanah, et al.(2020), which improved upon the framework by introducing the Improved Parallel Genetic Algorithm and Local Search (IPGALS) framework. Utilizing parallelism to maintain genetic diversity across sub-populations and incorporating a local search refinement to optimize individual schedules. By resolving minor soft constraint violations that global searches often overlook, the hybrid approach consistently achieves lower cost value and high robustness. Suggesting that the synergy between evolutionary global exploration and intensive local refinement is an effective strategy for producing academic timetables that are both valid logically and optimized well for human preferences.

Building upon these findings, the present study proposes a single-population memetic architecture where Constraint Programming pre-computes the feasible domain, the Genetic Algorithm explores the global search space, and Simulated Annealing refines individual solutions. Unlike IPGALS, which uses parallel sub-populations, this approach channels all computational effort into a unified system energy function that dynamically escalates hard-constraint penalties across generations. This mechanism prevents the evolutionary search from settling in comfortable but infeasible regions, a limitation observed in both the static fitness functions of early GA-based schedulers and the fixed-penalty schemes of hybrid approaches. Additionally, the system maintains a localized penalty profile for each schedule entry rather than a single aggregate score, enabling the mutation operator to surgically target the most problematic entries rather than applying random perturbations.

# CHAPTER 3: THE PROPOSED SYSTEM {#chapter-3:-the-proposed-system}

## 3.1 The System {#3.1-the-system}

    The AI-Optimized Class Scheduling System is an automated, web-based solution designed to generate optimized weekly timetables for a single academic department encompassing multiple courses and majors. The system operates by processing essential prerequisite data, including room inventories, available timeslots, course subjects, and faculty assignments. A critical distinction is made between Hard Constraints, which are non-negotiable logical requirements such as preventing faculty double-bookings or room overlaps, and Soft Constraints, which involve optional student and faculty preferences regarding specific days, time patterns, and schedules. By categorizing these variables, the system ensures that while basic operational integrity is maintained, it also strives to achieve high user satisfaction through preference alignment.

    The scheduling process follows a structured, three-phase algorithmic pipeline where the administrator maintains control over the depth of optimization.

### 3.1.1 Problem Representation {#3.1.1-problem-representation}

The system models each scheduling requirement as a **class event** [![][image4]](https://saxarona.github.io/mathjax-viewer/?input=p_i#2), which represents a specific cohort [![][image5]](https://saxarona.github.io/mathjax-viewer/?input=c_j#2) that must attend a specific subject [![][image6]](https://saxarona.github.io/mathjax-viewer/?input=s_j#2). A class event is only created if the subject appears in the cohort's enrollment:

[![][image7]](<https://saxarona.github.io/mathjax-viewer/?input=%5Cmathbf%7BP%7D%20%3D%20%5C%7Bp_i%20%5Cmid%20s_j%20%5Cin%20E(c_j)%5C%7D#0>)  
To solve the timetable, every class event must be assigned a **state coordinate** [![][image8]](https://saxarona.github.io/mathjax-viewer/?input=x_i#2) that specifies when, where, and by whom the class is taught:  
[![][image9]](https://saxarona.github.io/mathjax-viewer/?input=x_i%20%3D%20%5Clangle%20t_i%2C%20r_i%2C%20f_i%20%5Crangle#0)  
where [![][image10]](https://saxarona.github.io/mathjax-viewer/?input=t_i#2) is the timeslot, [![][image11]](https://saxarona.github.io/mathjax-viewer/?input=r_i#2) is the room, and [![][image12]](https://saxarona.github.io/mathjax-viewer/?input=f_i#2) is the instructor. A complete **timetable** [![][image13]](https://saxarona.github.io/mathjax-viewer/?input=%5Comega#2) is a total mapping that assigns every class event to exactly one state coordinate:  
[![][image14]](https://saxarona.github.io/mathjax-viewer/?input=%5Comega%3A%20%5Cmathbf%7BP%7D%20%5Crightarrow%20%5Cmathbf%7BX%7D#0)  
In genetic algorithm terminology, the timetable [![][image15]](https://saxarona.github.io/mathjax-viewer/?input=%5Comega#2) serves as the chromosome, and each individual assignment [![][image16]](https://saxarona.github.io/mathjax-viewer/?input=a_i%20%3D%20%5Clangle%20p_i%2C%20x_i%20%5Crangle#2) serves as a gene.

### 3.1.2 Phase 1: Constraint-Based Domain Reduction {#3.1.2-phase-1:-constraint-based-domain-reduction}

In Phase 1, the system utilizes Constraint Programming (CP) to establish the feasible boundaries of the problem. Rather than searching for a complete solution, the CP engine pre-computes the set of valid placements for each class event by enforcing three hard constraint categories:

1. **Instructor Qualification:** An instructor may only be assigned to subjects they are qualified to teach.
2. **Spatial Capability:** The room type must match the pedagogical requirements of the subject (e.g., a laboratory course requires a laboratory room).
3. **Non-Collision:** No two class events may share the same timeslot if they require the same room, the same instructor, or involve the same cohort.

   The result of this pre-computation is the **global viable domain** — the set of all valid state coordinates for a given class event:

[![][image17]](<https://saxarona.github.io/mathjax-viewer/?input=D_%7B%5Ctext%7Bglobal%7D%7D(p_i)%20%3D%20%5C%7Bx_i%20%5Cin%20%5Cmathbf%7BX%7D%20%5Cmid%20H_%7B%5Ctext%7Bint%7D%7D(p_i%2C%20x_i)%20%3D%200%5C%7D#0>)

    where [![][image18]](https://saxarona.github.io/mathjax-viewer/?input=H_%7B%5Ctext%7Bint%7D%7D#2) represents intrinsic hard constraint violations. Any assignment outside this domain is physically or logically impossible and is permanently excluded. During the subsequent evolutionary search, validating any proposed assignment reduces to a constant-time domain membership check (![][image19]). This establishes a rigorous loop invariant: no offspring can ever inherit an intrinsically invalid state, thereby avoiding the computational cost of re-evaluating the entire constraint network inside the metaheuristic loop.

### 3.1.3 Phase 2: Evolutionary Population Search {#3.1.3-phase-2:-evolutionary-population-search}

Upon successful domain reduction, the system proceeds to Phase 2, which employs a Genetic Algorithm (GA) to evolve a population of candidate timetables. Unlike traditional fitness functions that produce a single aggregate score, the system evaluates schedule quality through a **unified system energy function** [![][image20]](<https://saxarona.github.io/mathjax-viewer/?input=U(%5Comega%2C%20g)#2>) that both the GA and SA phases share as their optimization objective:

[![][image21]](<https://saxarona.github.io/mathjax-viewer/?input=U(%5Comega%2C%20g)%20%3D%20%5Clambda(g)%20%5Ccdot%20H(%5Comega)%20%2B%20%5Csum%20k_n%20%5Ccdot%20S_n(%5Comega)#0>)

The system energy has two components. The first term, [![][image22]](<https://saxarona.github.io/mathjax-viewer/?input=H(%5Comega)#2>), is the **aggregate hard penalty** — a normalized count of remaining collision violations across the entire timetable. The second term, [![][image23]](<https://saxarona.github.io/mathjax-viewer/?input=%5Csum%20k_n%20%5Ccdot%20S_n(%5Comega)#2>), is the **weighted sum of soft penalties**, where each soft constraint [![][image24]](https://saxarona.github.io/mathjax-viewer/?input=S_n#2) (such as minimizing student gaps, balancing faculty workloads, or reducing idle days) is scaled by a stiffness coefficient [![][image25]](https://saxarona.github.io/mathjax-viewer/?input=k_n#2) that reflects its relative importance.

The **dynamic penalty coefficient** [![][image26]](<https://saxarona.github.io/mathjax-viewer/?input=%5Clambda(g)#2>) controls the relative weight of hard violations and increases across generations:

[![][image27]](<https://saxarona.github.io/mathjax-viewer/?input=%5Clambda(g)%20%3D%20M_0%20%2B%20(M_%7B%5Ctext%7Bmax%7D%7D%20-%20M_0)%20%5Cleft(%5Cfrac%7Bg%7D%7BG_%7B%5Ctext%7Bmax%7D%7D%7D%5Cright)%5E%5Ctheta#0>)

At early generations ([![][image28]](https://saxarona.github.io/mathjax-viewer/?input=g%20%5Capprox%200#2)), [![][image29]](https://saxarona.github.io/mathjax-viewer/?input=%5Clambda#2) is low ([![][image30]](https://saxarona.github.io/mathjax-viewer/?input=%5Capprox%20M_0#2)), allowing the population to temporarily explore infeasible regions of the search space and use them as evolutionary stepping stones. As the optimization progresses toward the generation budget [![][image31]](https://saxarona.github.io/mathjax-viewer/?input=G_%7B%5Ctext%7Bmax%7D%7D#2), [![][image32]](https://saxarona.github.io/mathjax-viewer/?input=%5Clambda#2) escalates toward [![][image33]](https://saxarona.github.io/mathjax-viewer/?input=M_%7B%5Ctext%7Bmax%7D%7D#2), making hard violations increasingly costly and forcing the population to converge on feasible schedules. This dynamic escalation prevents the optimizer from settling in comfortable but physically impossible configurations.

At the individual gene level, the system computes a **hard penalty** for each assignment:

[![][image34]](<https://saxarona.github.io/mathjax-viewer/?input=h(a_i%2C%20%5Comega)%20%3D%20%5Cfrac%7B1%7D%7B2%7D%5Cleft(P_%7B%5Ctext%7Bnogood%7D%7D(a_i)%20%2B%20%5Cfrac%7B1%7D%7B%7C%5Cmathbf%7BP%7D%7C%20-%201%7D%5Csum_%7Bj%20%5Cneq%20i%7D%20P_%7B%5Ctext%7Bcol%7D%7D(a_i%2C%20a_j)%5Cright)#0>)

where [![][image35]](https://saxarona.github.io/mathjax-viewer/?input=P_%7B%5Ctext%7Bnogood%7D%7D#2) penalizes assignments historically associated with dead-end configurations and [![][image36]](https://saxarona.github.io/mathjax-viewer/?input=P_%7B%5Ctext%7Bcol%7D%7D#2) is a binary collision indicator. Similarly, the **soft penalty** per gene is:

[![][image37]](<https://saxarona.github.io/mathjax-viewer/?input=s(a_i%2C%20%5Comega)%20%3D%20%5Csum%20k_n%20%5Ccdot%20S_n(a_i%2C%20%5Comega)#0>)

Rather than mutating random genes, the system uses the per-gene penalty values to identify the most problematic entries. The **mutation vulnerability** function determines which genes are selected for mutation:

![][image38]

where [![][image39]](https://saxarona.github.io/mathjax-viewer/?input=a%5E*#2) is the worst offender (the gene with the highest penalty), [![][image40]](https://saxarona.github.io/mathjax-viewer/?input=%20%20T%20#2) is the current system temperature, and [![][image41]](https://saxarona.github.io/mathjax-viewer/?input=%5Ctau_%5Cmu#2) is the mutation activation threshold. At early generations (high temperatures), this function allows standard random mutations across a broad set of schedule entries. However, as [![][image42]](https://saxarona.github.io/mathjax-viewer/?input=%20T%20#2) decreases, the algorithm stops mutating randomly and instead converges toward targeting only the most critical bottlenecks—it isolates the specific class events that carry the heaviest soft-constraint penalties and mutates only those assignments. This transforms the genetic algorithm from a blind stochastic search into a highly efficient, directed local search.

### 3.1.4 Phase 3: Simulated Annealing Refinement {#3.1.4-phase-3:-simulated-annealing-refinement}

If further improvement is desired, the system moves to Phase 3, which utilizes Simulated Annealing (SA). For each offspring produced by the GA, SA performs a sequence of micro-mutations targeting the highest-penalty schedule entries. The probability of accepting a proposed state transition from timetable [![][image43]](https://saxarona.github.io/mathjax-viewer/?input=%5Comega#2) to a perturbed neighbor [![][image44]](https://saxarona.github.io/mathjax-viewer/?input=%5Comega'#2) is governed by the \*\*Metropolis acceptance criterion\*\* (Kirkpatrick et al., 1983):

![][image45]

where [![][image46]](<https://saxarona.github.io/mathjax-viewer/?input=%5CDelta%20U%20%3D%20U(%5Comega'%2C%20g)%20-%20U(%5Comega%2C%20g)#2>). If the proposed change reduces the system energy, it is always accepted. If it increases the energy, it is accepted with a probability that decreases as the temperature drops. This mechanism allows the search to escape shallow local minima by occasionally accepting slightly worse configurations.

The system temperature decays across generations using a **geometric cooling schedule**:

[![][image47]](<https://saxarona.github.io/mathjax-viewer/?input=T(g)%20%3D%20T_0%20%5Ccdot%20%5Cgamma%5Eg#0>)

where [![][image48]](https://saxarona.github.io/mathjax-viewer/?input=T_0#2) is the initial temperature and [![][image49]](https://saxarona.github.io/mathjax-viewer/?input=%5Cgamma%20%5Cin%20%5B0.95%2C%200.999%5D#2) is the cooling rate. At high temperatures, the algorithm performs a broad stochastic exploration; as [![][image50]](https://saxarona.github.io/mathjax-viewer/?input=T%20%5Crightarrow%200#2), it converges to a greedy descent that only accepts strictly improving moves.

The process concludes once the system reaches a stable, low-energy state, resulting in a finalized, AI-optimized timetable that balances structural validity with maximum user preference.

## 3.2 Entity-Relationship Diagram (ERD) {#3.2-entity-relationship-diagram-(erd)}

![][image51]

## 3.3 Data Flow Diagram (DFD) {#3.3-data-flow-diagram-(dfd)}

DATA FLOW DIAGRAM LEVEL 0  
![][image52]  
DATA FLOW DIAGRAM LEVEL 1  
![][image53]

## 3.4 Data Dictionary {#3.4-data-dictionary}

**Regular Student**  
RegularStudent-construct \= {Student-info}  
Student-info \=\[schedule preference\] \+ \[term schedule\]

**Faculty**  
Faculty-construct \= {Faculty-info}  
Faculty-info \= id \+ name \+ employment type \+ maxUnits \+ \[schedule preference\] \+ \[term schedule\]

**Registrar Office Staff**  
Registrar-construct \= {Registrar-info}  
Registrar-info \= \[generated schedule\] \+ \[schedule requirements\] \+ \[Room slots\] \+ \[Course requirements\] \+ \[Student list\] \+ \[Faculty list\]

**Term**  
Term-construct \= {Term-info}  
Term-info \= id \+ name \+ \[Our System\]

**Course**  
Course-construct \= {Course-info}  
Course-Info \= id+ code+ requiredRoomTypeId

**Cohort**  
Cohort-construct \= {Cohort-info}  
Cohort-info \= id \+ name

**Room**  
Room-construct \= {Room-info}  
Room-info \= id+name

**Class Section**  
Section-construct \= {Section-info}  
Section-info \= id  
**Section Timeslot**  
SectionTimeslot-construct \= {SectionTimeslot-info}  
SectionTimeslot-info=\[Class Section\] \+ \[Timeslot\]

**Timeslot**  
Timeslot-construct \= {Timeslot-info}  
Timeslot-info \= id \+ dayOfWeek \+ startTime \+ endTime

**Faculty Time Availability**  
Availability-construct {Availability-info}  
Availability-info \= isAvailable \+ preference weight

**Soft Constraint DB**  
SoftConstraint-construct \= {SC-info}  
SC-info \= \[student and faculty soft constraints\]

**Schedule Data**  
ScheduleData-construct \= {Schedule-data-info}  
Schedule-data-info \= schedule data \+ Rooms, courses, students and faculty details

**Schedule DB**  
Schedule-DB-construct \= {Schedule-info}  
Schedule-info \= formatted generated CP Algorithm schedule \+ formatted generated GA Algorithm schedule \+ formatted generated SA Algorithm schedule \+ formatted chosen schedule

**Implement Generated Schedule**  
Implementation-construct \= {Implementation-info} Implementation-info \= received formatted schedule

## 3.5 Process Specification {#process-1.0:-constraint-based-domain-reduction}

### Process 1.0: Constraint-Based Domain Reduction {#process-1.0:-constraint-based-domain-reduction}

- **Input:** Raw Institutional Data (Faculty, Rooms, Courses, Enrollments).
- **Logic:**
  1. Instantiate a class event ([![][image54]](https://saxarona.github.io/mathjax-viewer/?input=p_i#2)) for every cohort-subject pair in the enrollment mapping.
  2. Apply forward checking via the CP-SAT solver to enforce hard constraints (instructor qualification, room-type matching, non-collision).
  3. Prune the search space by computing the global viable domain [![][image55]](<https://saxarona.github.io/mathjax-viewer/?input=D_%7B%5Ctext%7Bglobal%7D%7D(p_i)#2>), eliminating all assignments that violate intrinsic constraints.
  4. Generate an initial population of [![][image56]](https://saxarona.github.io/mathjax-viewer/?input=%20N%20#2) valid (but not yet optimized) timetables over the pre-computed domains.
- **Output:** Pre-computed feasible domains and initial population.

### Process 2.0: Evolutionary Population Search (GA) {#process-2.0:-evolutionary-population-search-(ga)}

- **Input:** Valid population, system energy function [![][image57]](<https://saxarona.github.io/mathjax-viewer/?input=U(%5Comega%2C%20g)#2>).
- **Logic:**
  1. **Evaluation:** Compute the system energy [![][image58]](<https://saxarona.github.io/mathjax-viewer/?input=U(%5Comega%2C%20g)#2>) for each individual. Rank the population in ascending order of energy (lowest energy \= best).
  2. **Selection:** Sample [![][image59]](https://saxarona.github.io/mathjax-viewer/?input=N_%7B%5Ctext%7Bparents%7D%7D#2) individuals via fitness-weighted rank selection.
  3. **Reproduction:** Construct offspring by merging parental assignments, with each gene's probability weighted by the parent's rank. Validate each assignment against [![][image60]](<https://saxarona.github.io/mathjax-viewer/?input=D_%7B%5Ctext%7Bglobal%7D%7D(p_i)#2>).
  4. **Mutation:** Identify the highest-penalty entries via the mutation vulnerability function and reassign them from the feasible domain.
- **Output:** New offspring population.

### Process 3.0: Simulated Annealing Refinement {#process-3.0:-simulated-annealing-refinement}

- **Input:** New offspring, system temperature [![][image61]](<https://saxarona.github.io/mathjax-viewer/?input=T(g)#2>), cooling rate [![][image62]](https://saxarona.github.io/mathjax-viewer/?input=%5Cgamma#2).
- **Logic:**
  1. Identify the highest-penalty entries in the timetable using the localized penalty profile.
  2. Perform a micro-mutation by reassigning a target entry to a new state coordinate from the feasible domain.
  3. Compute the energy differential [![][image63]](<https://saxarona.github.io/mathjax-viewer/?input=%5CDelta%20U%20%3D%20U(%5Comega'%2C%20g)%20-%20U(%5Comega%2C%20g)#2>).
  4. If [![][image64]](https://saxarona.github.io/mathjax-viewer/?input=%5CDelta%20U%20%3C%200#2), accept the move (greedy improvement).
  5. If [![][image65]](https://saxarona.github.io/mathjax-viewer/?input=%5CDelta%20U%20%3E%200#2), accept the move with probability [![][image66]](<https://saxarona.github.io/mathjax-viewer/?input=P_%7B%5Ctext%7Bacc%7D%7D%20%3D%20e%5E%7B-%5CDelta%20U%20%2F%20T(g)%7D#2>) (Metropolis criterion).
  6. Decay temperature: [![][image67]](<https://saxarona.github.io/mathjax-viewer/?input=T(g)%20%3D%20T_0%20%5Ccdot%20%5Cgamma%5Eg#2>).
- **Output:** Refined timetable individuals.

### Process 4.0: Survivor Selection & Convergence Check {#process-4.0:-survivor-selection-&-convergence-check}

- **Input:** Refined offspring, previous generation parents.
- **Logic:**
  1. Compare the system energy [![][image68]](<https://saxarona.github.io/mathjax-viewer/?input=U(%5Comega%2C%20g)#2>) of offspring against parents (elitism).
  2. Select the [![][image69]](https://saxarona.github.io/mathjax-viewer/?input=%20K%20#2) lowest-energy individuals to form the next generation's pool.
  3. Check for convergence: halt if the change in average population energy falls below target threshold [![][image70]](https://saxarona.github.io/mathjax-viewer/?input=%5Cepsilon_%7B%5Ctext%7Btarget%7D%7D#2), if no improvement occurs for [![][image71]](https://saxarona.github.io/mathjax-viewer/?input=n_%7B%5Ctext%7Bstag%7D%7D#2) consecutive generations, or if the generation budget [![][image72]](https://saxarona.github.io/mathjax-viewer/?input=G_%7B%5Ctext%7Bmax%7D%7D#2) is reached.
  4. Final optimized timetable [![][image73]](https://saxarona.github.io/mathjax-viewer/?input=%5Comega%5E*#2).
- **Output:** Pre-computed feasible domains and initial population.

## 3.6 Software Requirements {#3.6-software-requirements}

    The AI-Optimized Class Scheduling System relies on a modern, full-stack architecture to ensure high performance during the complex algorithmic execution phases and scalability for administrative access. The core software dependencies are categorized as follows:

### 3.6.1 Backend and Algorithmic Core {#3.6.1-backend-and-algorithmic-core}

- **Python 3.x:** The primary runtime environment utilized for its robust scientific computing ecosystem. Python handles the orchestration of the three-phase memetic architecture, bridging the constraint solver, the genetic algorithm, and the local search scripts.
- **Google OR-Tools (CP-SAT Solver):** An open-source mathematical optimization solver used exclusively in Phase 1 to enforce hard constraints and dynamically compute the global viable domain for each class event.
- **DEAP (Distributed Evolutionary Algorithms in Python):** A specialized framework that provides the foundational data structures and operations for Phase 2, including population initialization, ranked parental selection, and managing mutation generations.

### 3.6.2 Frontend Web Interface {#3.6.2-frontend-web-interface}

- **React:** The core frontend web framework utilized to construct a responsive, component-based user interface. It translates the multidimensional JSON output generated by the backend into an interactive, human-readable visual timetable matrix.
- **HTML5 / Vanilla CSS:** Used alongside React to provide semantic structure and maintain robust, customizable styling across the administrative and student dashboards.

### 3.6.3 Database and Data Persistence {#3.6.3-database-and-data-persistence}

- **PostgreSQL / SQLite:** Relational database management systems utilized to persistently store and map input data, including faculty rosters, classroom inventories, course requirements, and student enrollment records.

### 3.6.4 Development Tools {#3.6.4-development-tools}

- **Git and GitHub:** Employed for strict version control, systematically tracking iterative changes to both the software architecture and the formal mathematical model, and enabling seamless codebase collaboration.

## 3.7 Mockup Screen {#3.7-mockup-screen}

![][image74]  
**Figure 1.0: Home page**  
This shows the home page of the app. Showing information about the Systems used within the Timetable Generation.  
![][image75]  
**Figure 1.1 Login Page**  
Clicking get started, you are shown a log in page. Clicking one signifies to the app that you are either an Administrator, Faculty Member, or a Student.  
![][image76]  
**Figure 1.3 Login Page**  
Here, user should input their credentials to be able to go into the application.

**![][image77]**  
**Figure 2.0: Dashboard Page (Admin)**  
This page shows the overview of the inputted sections, subjects, faculty members and rooms. Under that is the Optimization pipeline where running each stage will provide a generated timetable based on the given soft and hard constraints. Running each stage will show the generated timetable that was generated from the stage of the pipeline.  
![][image78]  
**Figure 2.1: Schedule Preview**

Once all three stages have been finished, the admin can then publish the schedule and download it.

![][image79]  
**Figure 3.0:** **Sections page**  
Here, the admin can add new sections, see the information of each already existing section, and the students within it. They can add new students, edit student name and email, and remove students within that section. They can also filter and search the section if there are many that have been made to find a specific one.

![][image80]  
**Figure 4.0: Subjects Page**  
Here, the admin can see each section and the given curriculum to be partaken by the students within the section. The admin can add subjects, edit the subject name, units, category, and whether it's a lab subject or not, and remove a subject for that section.  
![][image81]**Figure 5.0: Faculty Management Page**  
The admin can see each employed professor on this page. Clicking each professor will let you see what subject that professor may handle, and assign a new subject for that professor to teach.  
![][image82]  
**Figure 5.1 Faculty Edit Menu**  
The admin is also able to edit the information of the professor’s name, email, employment type (I.E. Part-time, or Full-time), education Category (I.E. General Education or Specialized Education), and schedule availability.

**![][image83]**  
**Figure 5.2 Add Faculty Menu**  
Shown in the figure above is how an admin could add a new faculty member into the program. Needing the Professor’s name, Email, Employment type, and Education Category.

![][image84]  
**Figure 6.0: Room Management Page**  
The figure above shows the page to manage the availability of each room. The admin can fill / clear each time slot where the room would be usable.

![][image85]  
**Figure 6.1: Add New Room Menu**  
Adding new rooms, you must provide the room name or number, and the type (I.E. Classroom or Laboratory). Editing a room also shows the same but only changing what is there, not adding a new room.

![][image86]  
**Figure 7.0: Preference Page**  
Here, the admin would find the schedule preferences of each professor, and each student. The preference is sent to the application, where it is stored here. Those who have not submitted their preferences will be marked as not yet submitted. The difference will be shown below.  
![][image87]  
**Figure 7.1: Submitted Preference**  
Here, it shows the Work Day Preference, Time of day Bias, and Gap minimization of a professor. It also shows the preference weight of each category. On a scale of 1-10, how preferred it is for the professor.

![][image88]  
**Figure 7.2: Unsubmitted Preference**  
The figure shows a professor that has not submitted their schedule preference. Admin can send an Email reminder from the application.

![][image89]  
**Figure 7.3: Student Schedule Preference Page**  
The figure shows the schedule preferences of students, categorized by sections.

![][image90]  
![][image91]  
![][image92]  
![][image93]  
**Figure 7.4, 7.5, 7.6, & 7.7: Section Preference**  
The figures above show the preference of the students that have answered in this section. Categorized as Work Day Preferences, Time of Day Bias, and Gap Minimization, along with a summary of the statistics and clicking the students answered button shows which has and which has not answered. User can also send a reminder via email for those who have not sent their preference.  
![][image94]  
![][image95]  
![][image96]  
**Figure 7.8, 7.9, 7.10: Student Preference Weight**  
The figures above shows the statistical weight of the preferences of each student within that section. Along with a summary about the preferences of the section.

![][image97]  
**Figure 8: Settings Page**  
In this page, the admin could verify thor email address, change their password, change the appearance of the application, and log out of the application.

![][image98]  
![][image99]  
![][image100]  
**Figure 9.0, 9.1, 9.2:** **Faculty Dashboard**  
This is a dashboard for Faculty members showing their assigned subjects, Schedule preferences that the faculty member to input, edit, and send, and the generated schedule for the faculty members to follow.![][image101]![][image102]![][image103]  
**Figure 10.0, 10.1, 10.2: Student Dashboard**  
The Student Dashboard shows the enrolled subjects the student is in, a menu for the student’s preferences where he can change and send it, and the given schedule that was generated for his section.

#

# REFERENCES {#references}

Bermejo, C. M., Ermac, J. J., Mahinay, K. J., & Abuloc, K. A. (2022). Impacts on class scheduling management system on students and instructors of College of Technology of CTU Danao Campus. Scribd. [https://www.scribd.com/document/632167164/Impacts-on-Class-Scheduling-Management-System-on-Students-and-Instructors-of-College-of-Technology-of-CTU-Danao-Campus-1-docx](https://www.scribd.com/document/632167164/Impacts-on-Class-Scheduling-Management-System-on-Students-and-Instructors-of-College-of-Technology-of-CTU-Danao-Campus-1-docx)

Kumargazhanova, S., Suleimenova, L., Fedkin, Y., & Urkumbaeva, A. (2019). Development and Implementation of an Automation Algorithm for Class Scheduling Process at Universities. _2019 International Multi-Conference on Engineering, Computer and Information Sciences (SIBIRCON)_, 0020–0025.[**10.1109/SIBIRCON48586.2019.8958249**](https://doi.org/10.1109/SIBIRCON48586.2019.8958249)

Pariñas, C. E. B. (2025). Optimizing academic scheduling: An automated timetabling system for the University of the Philippines Manila \[Undergraduate thesis, University of the Philippines Manila\]. CAS DSpace Repository. [http://cas.upm.edu.ph:8080/xmlui/handle/123456789/3137](http://cas.upm.edu.ph:8080/xmlui/handle/123456789/3137)

Rezaeipanah, A., Matoori, S. S., & Ahmadi, G. (2020). A hybrid algorithm for the university course timetabling problem using the improved parallel genetic algorithm and local search. _Applied Intelligence_, 50, 4239–4258. [https://doi.org/10.1007/s10489-020-01833-x](https://doi.org/10.1007/s10489-020-01833-x)

Even, S., Itai, A., & Shamir, A. (1976). On the Complexity of Timetable and Multicommodity Flow Problems. SIAM Journal on Computing, 5(4), 691–703. [https://doi.org/10.1137/0205048](https://doi.org/10.1137/0205048)

Kirkpatrick, S., Gelatt, C. D., Jr., & Vecchi, M. P. (1983). Optimization by Simulated Annealing. Science, 220(4598), 671–680. [https://doi.org/10.1126/science.220.4598.671](https://doi.org/10.1126/science.220.4598.671)

[image1]: <Omitted Binary Data>
[image2]: <Omitted Binary Data>
[image3]: <Omitted Binary Data>
[image4]: <Omitted Binary Data>
[image5]: <Omitted Binary Data>
[image6]: <Omitted Binary Data>
[image7]: <Omitted Binary Data>
[image8]: <Omitted Binary Data>
[image9]: <Omitted Binary Data>
[image10]: <Omitted Binary Data>
[image11]: <Omitted Binary Data>
[image12]: <Omitted Binary Data>
[image13]: <Omitted Binary Data>
[image14]: <Omitted Binary Data>
[image15]: <Omitted Binary Data>
[image16]: <Omitted Binary Data>
[image17]: <Omitted Binary Data>
[image18]: <Omitted Binary Data>
[image19]: <Omitted Binary Data>
[image20]: <Omitted Binary Data>
[image21]: <Omitted Binary Data>
[image22]: <Omitted Binary Data>
[image23]: <Omitted Binary Data>
[image24]: <Omitted Binary Data>
[image25]: <Omitted Binary Data>
[image26]: <Omitted Binary Data>
[image27]: <Omitted Binary Data>
[image28]: <Omitted Binary Data>
[image29]: <Omitted Binary Data>
[image30]: <Omitted Binary Data>
[image31]: <Omitted Binary Data>
[image32]: <Omitted Binary Data>
[image33]: <Omitted Binary Data>
[image34]: <Omitted Binary Data>
[image35]: <Omitted Binary Data>
[image36]: <Omitted Binary Data>
[image37]: <Omitted Binary Data>
[image38]: <Omitted Binary Data>
[image39]: <Omitted Binary Data>
[image40]: <Omitted Binary Data>
[image41]: <Omitted Binary Data>
[image42]: <Omitted Binary Data>
[image43]: <Omitted Binary Data>
[image44]: <Omitted Binary Data>
[image45]: <Omitted Binary Data>
[image46]: <Omitted Binary Data>
[image47]: <Omitted Binary Data>
[image48]: <Omitted Binary Data>
[image49]: <Omitted Binary Data>
[image50]: <Omitted Binary Data>
[image51]: <Omitted Binary Data>
[image52]: <Omitted Binary Data>
[image53]: <Omitted Binary Data>
[image54]: <Omitted Binary Data>
[image55]: <Omitted Binary Data>
[image56]: <Omitted Binary Data>
[image57]: <Omitted Binary Data>
[image58]: <Omitted Binary Data>
[image59]: <Omitted Binary Data>
[image60]: <Omitted Binary Data>
[image61]: <Omitted Binary Data>
[image62]: <Omitted Binary Data>
[image63]: <Omitted Binary Data>
[image64]: <Omitted Binary Data>
[image65]: <Omitted Binary Data>
[image66]: <Omitted Binary Data>
[image67]: <Omitted Binary Data>
[image68]: <Omitted Binary Data>
[image69]: <Omitted Binary Data>
[image70]: <Omitted Binary Data>
[image71]: <Omitted Binary Data>
[image72]: <Omitted Binary Data>
[image73]: <Omitted Binary Data>
[image74]: <Omitted Binary Data>
[image75]: <Omitted Binary Data>
[image76]: <Omitted Binary Data>
[image77]: <Omitted Binary Data>
[image78]: <Omitted Binary Data>
[image79]: <Omitted Binary Data>
[image80]: <Omitted Binary Data>
[image81]: <Omitted Binary Data>
[image82]: <Omitted Binary Data>
[image83]: <Omitted Binary Data>
[image84]: <Omitted Binary Data>
[image85]: <Omitted Binary Data>
[image86]: <Omitted Binary Data>
[image87]: <Omitted Binary Data>
[image88]: <Omitted Binary Data>
[image89]: <Omitted Binary Data>
[image90]: <Omitted Binary Data>
[image91]: <Omitted Binary Data>
[image92]: <Omitted Binary Data>
[image93]: <Omitted Binary Data>
[image94]: <Omitted Binary Data>
[image95]: <Omitted Binary Data>
[image96]: <Omitted Binary Data>
[image97]: <Omitted Binary Data>
[image98]: <Omitted Binary Data>
[image99]: <Omitted Binary Data>
[image100]: <Omitted Binary Data>
[image101]: <Omitted Binary Data>
[image102]: <Omitted Binary Data>
[image103]: <Omitted Binary Data>
