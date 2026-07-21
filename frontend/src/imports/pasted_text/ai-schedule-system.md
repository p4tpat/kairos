The AI-Optimized Class Scheduling System is an automated, web-based solution designed to generate optimized weekly timetables for a single academic department encompassing multiple courses and majors. The system operates by processing essential prerequisite data, including room inventories, available timeslots, course subjects, faculty assignments, and student enrollment numbers. A critical distinction is made between **Hard Constraints**, which are non-negotiable logical requirements such as preventing faculty double-bookings or room overlaps, and **Soft Constraints**, which involve optional student and faculty preferences regarding specific days, time patterns, and schedules. By categorizing these variables, the system ensures that while basic operational integrity is maintained, it also strives to achieve high user satisfaction through preference alignment.

The scheduling process follows a structured, three-stage algorithmic pipeline where the administrator maintains control over the depth of optimization. In **Stage 1**, the system utilizes **Constraint Programming (CP)** to generate an initial feasible schedule that strictly adheres to all defined hard constraints. Upon successful initialization, the administrator may choose to proceed to **Stage 2**, which employs a **Genetic Algorithm (GA)** to perform global optimization. In this stage, the system evaluates potential schedules using a **Fitness Function**—a scoring mechanism ranging from 0 to 1—which quantifies how effectively the current iteration satisfies the soft constraints. This allows the system to evolve a population of schedules, eventually identifying the version with the highest fitness score for further refinement.

If further improvement is desired, the system moves to **Stage 3**, utilizing **Simulated Annealing (SA)** for high-precision local refinement. This stage begins with the GA-generated schedule ($S_0$) and an initial high temperature ($T_0$), which dictates the probability of accepting various modifications. Through **Neighborhood Search**, the algorithm performs small perturbations—such as swapping class slots—and evaluates the objective function to determine if the change improves the schedule. To prevent the system from being trapped in local optima, the algorithm may probabilistically accept inferior solutions at higher temperatures, gradually narrowing its focus as it "cools" according to a predefined schedule. The process concludes once the system reaches a stable, low temperature, resulting in a finalized, formatted, and AI-optimized schedule that balances structural validity with maximum user preference.

the system needs to gather the ff info:

HARD CONSTRAINTS

1.sections per year level (add a button saying "add section" and then it shows an option to select year level (1st year, 2nd year, 3rd year, 4th year)

2.Subject-to-Section Mapping: You need a list of which subjects belong to which sections (e.g., "Section 1A needs Intro to Computing, Algebra, etc.") -- I was thinking when we press the add section and select year level, when you press the created section name card or button under the classes, it will have an option that says "add subject" that allows admin to add all subject of the class

3.faculty names (separate full time with part-time) -- add a button saying "add faculty" and then it shows an option whether the faculty is full-time or part-time

4.Specific subject of Faculty: The algorithm needs to know which specific faculty members are qualified (or assigned) to teach which subjects. Without this, the CP algorithm might accidentally assign a Math professor to a Software Engineering lab. -- from here, when we press the faculty name button or card, it says "add subject" and it will show all of the subjects created from the classes. because of the multiple number of subjects, user can search for the subject name instead to add it under the professor's subject

5.how many available time (the school always issues 7:30-11:00 AM, 11:00 AM-2:30 PM, 2:30 - 6:00 PM for time slots) and room slots (which is the full 8 to 10th floor) -- for the available rooms, add a button saying "add room". then when we press the room, there will be a weekly calendar ui where users can press tuesday to saturday slots of (7:30-11:00 AM, 11:00 AM-2:30 PM, 2:30 - 6:00 PM =overall 3 slots per day)

SOFT CONSTRAINTS (only for student and faculty ui)
Add a note where this is the soft constraints part where the given suggestions will not guarantee for it to be implemented:

Work day Preference: Specific request for some days to assign their classes.
Add buttons of tuesday, wednesday, thursday, friday, saturday then add a sliding bar from 1 to 10 (1 being not really of importance to 10 being of high importance)

Time-of-Day Bias: Preference for (7:30 AM start) vs. (ending at 6:00 PM) sessions.
Add buttons of 7:30-11:00 AM, 11:00 AM-2:30 PM, 2:30 - 6:00 PM =overall 3 slots then add a sliding bar from 1 to 10 (1 being not really of importance to 10 being of high importance)

Gap Minimization (Compactness): Reducing "dead hours" between classes.
Add button yes or no, if yes:
add a sliding bar from 1 to 10 (1 being not really of importance to 10 being of high importance)

Gap Minimization (Compactness): Reducing "dead days" between classes.
Add button yes or no, if yes:

add a sliding bar from 1 to 10 (1 being not really of importance to 10 being of high importance)
