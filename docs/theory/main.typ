#import "@preview/mannot:0.3.3"

#set page(paper: "us-letter", margin: 0.8in, height: auto)
#set text(size: 11pt)
#set heading(numbering: "1.1.")
#set math.equation(numbering: "(1)")

#show outline.entry.where(
  level: 1,
): it => {
  v(12pt, weak: true)
  strong(it)
}

#align(center)[
  #block(text(weight: "bold", size: 2em)[University Timetabling Formal Model])
  #v(1em)
  #text(style: "italic")[Domain-Driven Mathematical Specification]
]

#outline(indent: auto)

#pagebreak()

= System Architecture & Strategy
<system-architecture>

Because the university timetabling problem is NP-Hard, relying on a single optimization paradigm is insufficient. We propose a Tripartite Memetic Algorithm that synthesizes Constraint Programming (CP), a Genetic Algorithm (GA), and Simulated Annealing (SA).

This architecture separates the objective into three phases: Space Pruning, Global Exploration, and Local Exploitation.

== Phase 1: Domain Reduction Guard (Arc-Consistency Pre-computation)
<phase-1-guard>

The CP engine serves as the foundational *Arc-Consistency Filter*. Rather than searching for a total solution, its role is to enforce the *Feasible Subdomain* of the solution space.

By applying arc-consistency recursively during an initial pre-computation phase, the engine establishes the *Feasible Domain* #link(<eq-global-domain>)[$D_"global"(p_i)$] for every event variable $p_i$, ensuring that #link(<timetable-validity>)[$H_"int" (omega) = 0$] is a global invariant. Crucially, the complete $Phi_"cascade"$ propagation (recursive AC until fixed-point) is *not* invoked inside the GA inner loop. During crossover and mutation, the metaheuristic validates individual gene assignments using an $O(1)$ *Domain Membership Check* ($x in D_"global"(p_i)$), which is a direct lookup against the pre-computed domain. The full $Phi_"cascade"$ is invoked only at discrete *Phase Boundaries*: (1) after a complete offspring chromosome is assembled (post-crossover repair), and (2) during the SA terminal quench (greedy convergence at $T arrow.r 0$). This decoupling prevents the $O(e dot d^3)$ cost of arc-consistency from becoming a bottleneck inside the evolutionary inner loop.

=== Conflict Mitigation ($Phi_"guard"$)
If a perturbation ($mu$) forces a domain wipeout in an event variable's neighborhood, the engine extracts a *Bounded Conflict Set* of depth $lt.eq k$ (see @search-strategy for the formal definition). This triggers a local backtracking event that prunes the search trajectory before the mutation is accepted into the population.

== Phase 2: Genetic Algorithm (Global Exploration)
<ga-exploration>
The GA handles macro-optimization. We define a *Population* $Pi$ as a set of timetables:
$ Pi = {omega_1, omega_2, ..., omega_N} $ <eq-population>

The evolutionary fitness of the solution is dictated by a thermodynamic system energy #link(<eq-system-energy>)[$U(omega, g)$]. To generate offspring, we employ a *Probabilistic Estimation of Distribution (EDA)* algorithm. This mechanism performs a *Multi-Parent State Merge*. For every gene $a_i$, we construct an offspring configuration based on the assignments of $N$ parent chromosomes selected from $Pi$. This effectively interferes $N$ valid state-space vectors to generate an offspring that inherits a fitness-weighted consensus of parental assignments (see @reproduction-engine for technical formulation).

However, standard genetic mutation is blind (Eiben & Smith, 2015, §5.2): mutation operators are stochastic and domain-agnostic, selecting neither which gene to mutate nor how to mutate it based on fitness gradient information. To provide directed, intelligent mutation, we pass the offspring to a Simulated Annealing sequence.

== Phase 3: Simulated Annealing (Local Exploitation)
<sa-exploitation>
Where the GA operates globally on a population, SA operates locally on a single timetable $omega$. SA acts as an advanced mutation operator that models the schedule as a thermodynamic system.

The objective is to refine the genetic configuration by minimizing a spatiotemporal *Energy State*. This energy #link(<eq-system-energy>)[$U(omega, g)$] is a synthesized function of hard collisions and soft preferences that evolves dynamically across generations (see @minimizing-u-omega for the formal objective equation).

For a proposed mutation (state transition from $omega$ to $omega'$), the change in energy is $Delta U = U(omega', g) - U(omega, g)$.

The engine utilizes the Metropolis-Hastings criterion to determine state transition probabilities, enabling the search to escape local minima by occasionally accepting biologically inferior configurations. The formal implementation details, including the cooling schedule and inner-loop perturbation, are defined in @sa-engine.

As $T arrow.r 0$, the algorithm executes a *Constraint Propagation Cascade*, aggressively seeking the local Stable Configuration of the offspring before returning it to the GA population pool.

== Controlled Infeasibility and Strategic Oscillation
<controlled-infeasibility>

In highly constrained problems like university timetabling, the domain of strictly feasible solutions ($H(omega) = 0$) is often disjointed. To prevent the algorithm from becoming trapped in local optima, we employ *Strategic Oscillation*.

Rather than applying a "Death Penalty" to chromosomes that develop relational collisions during crossover, we permit the population to temporarily traverse the infeasible space. This allows the metaheuristic to utilize infeasible schedules as evolutionary stepping-stones, provided the engine performs a *Constraint Propagation Cascade* into a valid feasible state (#link(<aggregate-fitness>)[$H(omega) = 0$]) before termination.

#pagebreak()

= Formal Domain Specification
<formal-domain>

== Scope & Axiomatic Assumptions
<model-limitations>

To maintain the analytic tractability of the formal model, we establish the following axiomatic limitations on the problem domain:

1. *Temporal Atomicity*: Each subject $s$ enrolled by cohort $c$ is modeled as a single, discrete spatiotemporal event per week. The model does not currently support recurrent multi-session scheduling (e.g., splitting a 3-hour subject into three 1-hour sessions).
2. *Universal Capacity Feasibility*: It is assumed that for all $c in cal(C)$, there exists a non-empty subset of rooms $cal(R)_"viable" subset cal(R)$ where the physical capacity satisfies the cohort size. In this version, we treat the capacity constraint as a foundational filter for the domain $upright(bold(X))$.
3. *Unitary Frequency*: Every subject in the enrollment mapping $E(c)$ is instantiated as exactly one *Event Variable* $p_i$ per scheduling cycle.
4. *Weekly Scheduling Horizon*: The scheduling cycle is fixed at the weekly granularity. The model produces a single canonical week that is assumed to repeat uniformly across the academic term. Inter-week variation (e.g., bi-weekly laboratories, examination periods, holidays) is outside the current scope.
5. *Zero Transition Time*: The model assumes instantaneous spatial transitions between consecutive timeslots. If an instructor or cohort holds adjacent classes ($t_i$ and $t_(i+1)$) in physically distant campus zones, the schedule satisfies $H_"col" = 0$ despite being physically unrealizable. Encoding inter-zone travel time as a hard invariant ($H_"int"$) is deferred to future work; the current model addresses spatial adjacency only through the soft penalty vector ($U_"section"$, $U_"faculty"$).
6. *Unbounded Contiguous Load*: No hard constraint enforces a maximum consecutive teaching or learning duration. A timetable with $H_"col"(omega) = 0$ may schedule an instructor or cohort for arbitrarily many contiguous hours (e.g., 8 consecutive periods). Physical endurance limits are not currently modeled as intrinsic invariants ($H_"int"$) and are instead approximated via soft penalties.
7. *Atomic Slot Granularity*: Each event variable $p_i$ occupies exactly one timeslot. The model does not natively support contiguous block allocations (e.g., a 3-hour laboratory spanning $t_i, t_(i+1), t_(i+2)$). Modeling a multi-slot event as a single variable that occupies multiple $t$ values breaks the $H_"col"$ collision logic, which asserts equality ($t_i = t_j$) as the collision predicate. Modeling it as multiple discrete variables ($p_1, p_2, p_3$) requires a *Binding Constraint*—enforcing consecutive timeslots, identical room, and identical instructor across the bound group—that the current formalism does not express.

== Domain Representation
<domain-specification>

Let the foundational structures of the university be defined as finite sets. These sets form the dimensions of our solution space.

- $cal(T) = {0,1,...,cal(T)_N - 1}$ (\# of timeslots in a school week)
- $cal(R) = {0,1,...,cal(R)_N - 1}$ (\# of rooms)
- $cal(F) = {0,1,...,cal(F)_N - 1}$ (\# of instructors)
- $cal(C) = {0,1,...,cal(C)_N - 1}$ (\# of cohorts/sections)
- $cal(S) = {0,1,...,cal(S)_N - 1}$ (\# of subjects)
- $cal(K) = {"Lab","Lecture",...}$ (Categorical classification of room and subject types)

=== Foundational Atoms
These represent the irreducible components of our timetabling ontology:

- $c_j in cal(C)$ <eq-cohort>: The *Cohort* variable representing a specific student section.
- $s_j in cal(S)$ <eq-subject>: The *Subject* variable representing a unit of the curriculum.
- $p_i = chevron.l c_j, s_j chevron.r$ <eq-particle>: The *Event Variable*, the foundational unit of scheduling demand.
- $x_i = chevron.l t_i, r_i, f_i chevron.r$ <eq-state-val>: The *State Space Coordinate*, defining an allocation in time, space, and faculty.
- $a_i = chevron.l p_i, x_i chevron.r$ <eq-assignment>: The *Genetic Assignment* (Gene), representing a solidified schedule entry.
- $g in {0, ..., G_"max"}$ <eq-generation>: The *Temporal Generation* index used for thermodynamic cooling and metaheuristic progression.

=== Foundational Functions
These functions define the immutable properties (physical laws) and capabilities of the entities:

- $E : cal(C) -> PP(cal(S))$
  *Enrollment Mapping*: Defines what knowledge a cohort is required to consume.
- $cal(K)_cal(R): cal(R) -> cal(K)$ and $cal(K)_cal(S): cal(S) -> cal(K)$
  *Categorization*: Maps rooms and subjects to types (e.g., a "Chemistry" subject requires a "Science Lab" room).
- $cal(F)_S: cal(F) times cal(S) -> {0,1}$
  *Instructor Qualification*: Binary mask indicating if an instructor $f$ is qualified to teach subject $s$.
- $cal(F)_T: cal(F) times cal(T) -> {0,1}$
  *Instructor Availability*: Binary mask representing the weekly schedule availability of instructor $f$.
- $cal(U)$ : <uniform-dist-def>
  *Uniform Distribution Operator*: A stochastic operator where $cal(U)(a, b)$ retrieves a continuous sample from $[a, b]$, and $cal(U)({S})$ performs a discrete selection from set $S$. Distinct from the Energy scalar $U$.

=== Optimization Parameters
These parameters calibrate the behavior of the metaheuristic search:

- $k_n in [0, 1]$ : The *Stiffness Coefficient* representing the relative priority of soft constraint $n$.
- $T_0 in RR^+$ : The *Initial System Temperature*, defining the starting excitation state of the optimization.
- $alpha in RR^+$ : The *Niche Competition Factor*, governing the intensity of fitness sharing.
- $epsilon in [0, 1]$ : The *Stochastic Fallback Probability*, ensuring exploratory depth when parental state-merging results in a conflict.
- $sigma_"share"$ : The *Speciation Radius*, defining the minimum Hamming distance between distinct niches.
- $tau_mu in [0, 1]$ : The *Mutation Activation Threshold*, suppressing mutation of genes with penalty below $tau_mu$.
- $K_"SA" in NN^+$ : The *SA Micro-Mutation Budget*, the computation budget per offspring in the SA inner loop.
- $G_"max" in NN^+$ : The *Maximum Generation Budget*, the hard termination bound for the optimization.
- $N_"parents" in NN^+$ : The *Parent Pool Size*, parents sampled per offspring during multi-parent state merging.
- $n_"stag" in NN^+$ : The *Stagnation Generation Limit*, used for early termination relative to performance plateaus.
- $epsilon_"target" in RR^+$ : The *Target Fitness Threshold*, dictating the acceptable zero-collision soft-penalty boundary for search conclusion.
- $M_0 in RR^+$ : The *Initial Penalty Coefficient*, the base hard-constraint multiplier at generation $g = 0$.
- $M_"max" in RR^+$ : The *Terminal Penalty Coefficient*, the ceiling hard-constraint multiplier at $g = G_"max"$, where $M_"max" >> M_0$.
- $theta in RR^+$ : The *Constraint Convergence Exponent*, governing the curvature of penalty escalation across generations.
- $gamma in [0.95, 0.999]$ : The *Geometric Cooling Rate*, governing the rate of SA temperature decay across generations.

#pagebreak()

== Structure Formation
<structure-formation>

This section defines the atomic units of our optimization problem (the "Genetic" structure).

=== Event Variable Definition
We define the *Event Variable* $p_i$ as the atomic unit of work. A node is only instantiated if it mathematically satisfies the enrollment mapping:
$ upright(bold(P)) = {p_i | s_j in E(c_j)} $ <eq-event>

To solve the timetable, every event variable $p_i$ must be "placed" into a state. The *State Space* $upright(bold(X))$ represents the availability-filtered coordinate space—all combinations of time, space, and agent where the instructor is temporally available. This is _not_ the fully valid space; intrinsic validity (qualification, room-type matching) is enforced by the pruned domain #link(<eq-global-domain>)[$D_"global"(p_i)$]:
$ upright(bold(X)) = {x_i | cal(F)_(T)(f_i, t_i) = 1} $ <eq-state>

=== Timetable Mapping
<timetable-mapping>
A single *Timetable* $omega$ is a total function that projects the set of events into the state space:
$ omega: upright(bold(P)) -> upright(bold(X)) $ <eq-timetable>

Operationally, $omega$ is a set of exactly $|upright(bold(P))|$ assignments:
$
  omega = { chevron.l p_i, x_i chevron.r in upright(bold(P)) times upright(bold(X)) }
$
where for every $p_i$, there exists an assignment $x_i = chevron.l t_i, r_i, f_i chevron.r$.

We further define a *Partial Timetable* $omega_{partial}$ as a subset of assignments where the mapping is not yet total:
$
  omega_partial subset omega : |omega_partial| < |upright(bold(P))|
$ <eq-partial-timetable>
This represents the intermediate state of the timetable during constructive search or backtracking.

=== Solution Space
The *Universe of All Possible Timetables* $Omega$ is the unconstrained solution space:
$ Omega = upright(bold(X))^upright(bold(P)) $ <eq-timetable-uni>

We define the *Perturbed State* $omega'$ as the successor configuration of a timetable $omega$ following a state-transition or mutation event $mu$:
$ omega' = mu(omega) : omega, omega' in Omega $

=== The Mutation Operator ($mu$)
$mu : Omega times RR^+ -> Omega$ is a stochastic transition function. It maps a current timetable to a neighbor in $Omega$ by re-assigning a subset of event variables $p subset upright(bold(P))$. The selection of candidates is governed by the *Mutation Vulnerability Equation*:

$
  V_mu(a_i, T) = cases(1 quad & a_i = a^star, e^(- frac(2.0 - P_"gene" (a_i, omega), T)) quad & P_"gene" (a_i, omega) >= tau_mu, 0 quad & text("otherwise"))
$ <eq-mutation>

Where $a^*$ represents the *Worst Offender* (see @eq-worst-offender-sample), $T$ is the systemic temperature, and $tau_mu$ is the *Mutation Activation Threshold*. Rather than performing an independent binomial mutation trial per gene, this normalized vulnerability distribution acts as a selection matrix. It is used to systematically sample a discrete set of target genes for simultaneous mutation (see @parallel-mutation-set), preventing an unbounded number of modifications per cycle. As $T arrow.r 0$, $V_mu$ ensures the operator converges to a *Directed Gradient Descent* targeting only the highest-penalty genes.

#pagebreak()

== Timetable Validity
<timetable-validity>

Validity is the "Ground Truth". A timetable $omega$ is strictly valid only if it satisfies all three invariants:

1. *Instructor Qualification (The Knowledge Constraint):*
  $ cal(F)_S (f, s) = 1 $
  Instructors cannot teach subjects they are not qualified for.

2. *Spatial Capability (The Resource Constraint):*
  $ cal(K)_cal(R)(r) = cal(K)_cal(S)(s) $
  The room type must match the pedagogical requirements of the subject.

3. *Non-Collision (The Physics Constraint):*
  For any two distinct assignments $a_i, a_j in omega$ where $t_i = t_j$:
  - $r_i != r_j$ (Physical impossibility: two classes in one room)
  - $f_i != f_j$ (Physical impossibility: one instructor in two rooms)
  - $c_i != c_j$ (Pedagogical impossibility: one cohort in two classes)

=== Bifurcation of Infeasibility
To enable strategic search traversal, we split the aggregate hard penalty $H(omega)$ into two classifications:

1. *Intrinsic Infeasibility ($H_"int"$) *: Violations of physical laws (e.g., qualifying an instructor via @timetable-validity). These are immutable errors.
2. *Relational Infeasibility ($H_"col"$) *: Spatiotemporal collisions (e.g., double-booking a room at $t$). These are contextual errors.

In our architecture, $H_"int"$ is strictly eliminated by Constraint Programming, while $H_"col"$ is dynamically managed via the objective function.

== Consistency & Domain Pruning
<consistency-engine>

The CP engine maintains the integrity of the state space by treating $H_"col"$ as a binary relation (the "Arc") between two event variables. To prevent memory bottlenecks and clarify scope, we explicitly bifurcate the domain into a Global variant $D_"global"(p_i)$ and a Contextual variant $D_omega (p_i)$.

=== The Global Viable Domain ($D_"global"$)
Computed exactly once during the initial pre-computation phase, the *Global Viable Domain* establishes the fundamental boundaries of the problem by enforcing intrinsic invariants:
$
  D_"global" (p_i) = { x_i in upright(bold(X)) mid(|) H_"int" (p_i, x_i) = 0 }
$ <eq-global-domain>

=== The Contextual Domain ($D_omega$)
The *Contextual Domain* is the local, stateful domain specific to a particular partial timetable $omega_"partial"$ during the GA repair phase. It is initialized as a clone of the global domain ($D_omega (p_i) arrow.l D_"global" (p_i)$) and undergoes mutation as assignments are made.

An arc $(p_i, p_j)$ is contextually consistent if for every $x_i in D_omega (p_i)$, there exists a $x_j in D_omega (p_j)$ such that $H_"col" (chevron.l p_i, x_i chevron.r, chevron.l p_j, x_j chevron.r) = 0$.

=== The Reduction Operator ($Psi$)
We enforce consistency by purging invalid states from the local contextual domain:

$
  D_omega (p_i) arrow.l D_omega (p_i) minus { x_i,... : H_"col"(a_i, a_j) != 0 }
$ <eq-reduction-op>

This operator purges "Ghost States" from the domain—potential assignments that involve no intrinsic violations but render the rest of the schedule logically unsolvable. By removing states that lack a valid counterpart in neighboring event variables, the CP engine ensures that every remaining state in $D_omega(p_i)$ is part of at least one locally consistent configuration.

=== Propagation Cascade ($Phi_"cascade"$)
When an assignment $a_i arrow.r x^*$ is made in chromosome $omega$, the contextual domain collapses ($D_omega (p_i) = {x^*}$). The *Propagation Cascade* $Phi_"cascade"$ is the recursive application of $Psi$ across all topological neighbors:

$
  Phi_"cascade" (omega) : D_omega (p_j) arrow.l Psi(p_i, p_j)
$ <eq-prop-cascade>

The engine iterates $Phi_"cascade"$ until the system reaches a steady-state (a fixed point where no further domains are reduced). Termination is guaranteed: each application of $Psi$ can only remove values from $D_omega (p_j)$ (monotone contraction), so the fixed point is reached with probability monotonically increasing toward 1 as iterations progress. The implementation follows the AC-3 algorithm (Mackworth, 1977), yielding a worst-case complexity of $O(e dot d^3)$, where $e = |upright(bold(P))|^2$ is the arc count and $d = max_i |D_omega (p_i)|$ is the maximum domain cardinality.

#pagebreak()

= Optimization Engine & Fitness
<optimization-engine>

We treat the timetable as a "Chromosome" and its assignments as "Genes" ($A = upright(bold(P)) times upright(bold(X))$).

== Reproduction & Generative Engine
<reproduction-engine>

The metaheuristic drives evolution by synthesizing new configurations from elite parents.

=== Parent Selection (Rank-Weighted Random)
<parent-selection>
Parents are drawn from $Pi$ via *Rank-Weighted Random Selection*. The population is sorted by #link(<eq-adjusted-energy>)[$U_"adj" (omega, g)$] in ascending order (best first). Each individual at rank $r$ (where $r = 1$ is the fittest) receives a selection weight:
$ W_r = frac(|Pi| - r + 1, sum_(j=1)^(|Pi|) j) $ <eq-parent-selection-weight>

For each offspring, $N_"parents"$ individuals are sampled without replacement according to this distribution. Let $W_(r_k)$ denote $W_r$ evaluated at rank $r = r_k$, the population rank of the $k$-th selected parent. The weight $W_(r_k)$ in the state-merging equation below corresponds to the normalized rank-weight of that parent.

=== Multi-Parent State Merging
To ensure a valid probability distribution during the state-merge, we calculate the *Normalized Local Weight* $w_k$ for each selected parent. This represents the parent's relative influence on the offspring, derived from its global rank-weight $W_{r, k}$:
$
  w_k = frac(W_{r,k}, sum_(j=1)^(N_"parents") W_{r,j})
$ <eq-local-parent-weight>

The state selection for the offspring is sampled from the union of parental assignments $\{x_i^((1)), ..., x_i^((N_"parents"))\}$:

$
  P(a_i -> x_i) prop [ (1 - epsilon) sum_(k=1)^(N_"parents") w_k dot delta(x_i^((k)), x_i) + epsilon dot frac(1, |D_omega (p_i)|) ] dot I(x_i in D_omega (p_i))
$ <eq-gpm-probability>

Where:
- $epsilon$: The *Stochastic Fallback Factor*, which increases if the parental union set ${x_i^{(1)}, dots}$ is found to be incompatible with the current offspring topology.
- $I(x in D_omega (p_i))$: An indicator function applied to both the parental inheritance term and the stochastic fallback term, ensuring no state is assigned a non-zero probability if it violates the *CP Guard* contextual bounds. The values and weights are consequently re-normalized across valid candidates.

Intuitively, the equation balances two competing evolutionary drives:
1. *Exploitation (The left term)*: Copies success by favoring assignments heavily utilized by elite parents. The Kronecker delta $delta$ counts these matches, but the indicator function $I$ instantly zeroes out the probability of inheriting a structurally fatal error.
2. *Exploration & Healing (The right term)*: When parents fail locally, the fallback uniformly samples from *any* currently valid state in the contextual domain, allowing the offspring to safely "borrow" alternative state-space to prevent reproduction deadlocks.

#pagebreak()

== Penalty Metrics
<penalty-metrics>
We compute a localized penalty for every gene. The *Hard Penalty* #link(<eq-hard-penalty>)[$h$] aggregates topological nogood hashes and the *normalized collision count* (intrinsic violations #link(<timetable-validity>)[$H_"int"$] are omitted as they are strictly eliminated by the CP Phase 1 Guard):
$
  h(a_i, omega) = 1/2 ( P_"nogood"(a_i) + frac(1, |upright(bold(P))| - 1) sum_(j != i) P_"col" (a_i, a_j) )
$ <eq-hard-penalty>

Where $P_"nogood"(a_i)$ is the normalized frequency penalty derived from the *Probabilistic Conflict Hash* (see @search-strategy) if the assignment $a_i$ is historically associated with a Domain Wipeout, and $P_"col"(a_i, a_j) in {0, 1}$ is the binary collision indicator denoting if the two assignments share an overlapping physical or pedagogical resource.

Unlike an existential check, this formulation produces a continuous gradient proportional to collision severity: a gene entangled in a 5-way pile-up receives a strictly higher penalty than one involved in a single collision, enabling the *Worst Offender* detection (@eq-worst-offender-sample) to discriminate appropriately.

The *Aggregate Soft Penalty* #link(<eq-soft-penalty>)[$s(a_j, omega)$] is the synthesized sum of all preference metrics $S_n$ weighted by their stiffness coefficients $k_n$:
$ s(a_i, omega) = sum k_n dot S_n (a_i, omega) $ <eq-soft-penalty>

The *Gene Penalty* $P_"gene"$ provides a sortable value in the effective range $[0, 2]$:
$
  P_"gene" (a_i, omega) = cases(1 + h(a_i, omega) quad & text("if hard"), s(a_i, omega) quad & text("if soft"))
$ <eq-gene-penalty>

The hard branch produces values in $(1, 2]$; the soft branch in $[0, 1]$. For any practical $|bold(P)|$, the minimum non-zero hard penalty is $1 + frac(1, 2(|bold(P)| - 1))$, making the discontinuity at $1.0$ negligibly small and the range effectively continuous.

== Aggregate Fitness
<aggregate-fitness>
We define $H(omega)$ and $S(omega)$ as the normalized aggregate of hard and soft violations across the entire population:

$ H (omega) = 1/(|upright(bold(P))|) sum h(a_i, omega) $ <eq-agg-hard>

$ S (omega) = 1/(|upright(bold(P))|) sum s(a_i, omega) $ <eq-agg-soft>

The *Absolute Zero-Generation Penalty* $P(omega)$ determines the normalized, generation-independent quality of the week:
$
  P(omega) = cases(1 + H(omega) quad & H > 0, S(omega) quad & H = 0)
$ <eq-abs-fitness>

#pagebreak()

== Zobrist Detection & Phenotypic Speciation
<zobrist-speciation>

To maintain population diversity and prevent "Premature Convergence," we distinguish between *Strict Clone Detection* and *Niche Speciation*.

=== Exact-Clone Detection
We leverage the Zobrist digest $cal(H)(omega)$ to identify structural clones:
$ cal(H)(omega) = plus.o_(a_i in omega) bold(Z)(p_i, x_i) $ <eq-zobrist-digest>

A new offspring $omega'$ is rejected as a *Phenotypic Duplicate* if its digest exists in the population $Pi$. This detection is *probabilistic*: distinct timetables may produce identical digests (hash collision). For a population of $|Pi|$ individuals with 64-bit digests, the birthday-bound false-negative probability is $approx |Pi|^2 slash 2^64$, which is negligible for practical population sizes ($< 10^(-14)$ for $|Pi| = 100$).

*Symmetry Breaking*: Timetabling problems exhibit inherent symmetries (e.g., swapping identical classes between equivalent rooms at the exact same time produces the same pedagogical reality). Because the Zobrist digest XOR-folds over independent keys, symmetric schedules generate disparate digests and artificially bypass the speciation penalty. To break symmetry, we define a *Room Equivalence Relation* $tilde.op$ over $cal(R)$:
$
  r_1 tilde.op r_2 arrow.l.r.double cal(K)_cal(R)(r_1) = cal(K)_cal(R)(r_2)
$ <eq-room-equiv>

The *Canonical Projection* $"Canonical" : upright(bold(X)) -> upright(bold(X))$ maps each state to its equivalence class representative by replacing the room with the minimum-index member of its equivalence class:
$
  "Canonical"(chevron.l t, r, f chevron.r) = chevron.l t, min{r' in cal(R) mid(|) r' tilde.op r}, f chevron.r
$ <eq-canonical>

Functionally equivalent states are thus mapped to a single *Canonical Equivalence Class* ID prior to accessing the Zobrist table: #link(<eq-zobrist-digest>)[$cal(H)(omega)$] $= plus.o_(chevron.l p_i, x_i chevron.r in omega) bold(Z)(p_i, "Canonical"(x_i))$.

=== Phenotypic Distance & Speciation ($sigma_"share"$)
To measure the structural variety of the population and group individuals into niches, we employ the *Structural Hamming Distance*:
$
  D_"pheno" (omega_1, omega_2) = | { p_i : x_i^((1)) != x_i^((2)) } |
$ <eq-hamming-dist>

Two timetables belong to the same *Species* ($omega_1 approx omega_2$) if their distance is below the speciation radius $sigma_"share"$:
$
  omega_1 approx omega_2 arrow.l.r.double D_"pheno"(omega_1, omega_2) < sigma_"share"
$ <eq-species-equiv>

This metric ensures niches are defined by actual scheduling differences, allowing for meaningful *Fitness Sharing*. We define the *Niche Density* $rho(omega)$ as the count of conspecific individuals within the speciation radius:
$
  rho(omega) = | { omega' in Pi mid(|) D_"pheno"(omega, omega') < sigma_"share" } |
$ <eq-niche-density>

To explicitly embed speciation into the survival gradient, the *Adjusted Thermodynamic Energy* $U_"adj"$ is calculated relative to the niche density:
$
  U_"adj" (omega, g) = U(omega, g) dot (1 + alpha dot beta(omega) dot rho(omega))
$ <eq-adjusted-energy>

Where $beta(omega) = frac(1, 1 + #link(<eq-agg-hard>)[$H(omega)$])$ attenuates niche pressure for infeasible individuals. When $H(omega) = 0$ (feasible), $beta = 1$ (full sharing). As $H$ increases, $beta arrow.r 0$, preventing the sharing mechanism from prematurely killing useful infeasible stepping-stones before they can be repaired.

== Optimization Gradient
To optimize, we calculate the *Penalty Profile* (a vector of all gene scores):
$
  vec(p)_omega = chevron.l P_"gene"(a_1, omega), ..., P_"gene"(a_n, omega) chevron.r
$ <eq-penalty-profile>

=== Primary Target
The *Worst Offender* $a^star$ is pinpointed as the primary target for mutation:
$
  a^star tilde cal(U) ( { a_k in omega mid(|) P_"gene"(a_k, omega) = text("max") } )
$ <eq-worst-offender-sample>

By targeting $a^star$, the search moves from "Blind Mutation" to a "Directed Gradient". This surgery ensures that the metaheuristic prioritizes resolving the most critical bottleneck in the schedule before addressing minor soft-constraint preferences. Selection is broken via #link(<uniform-dist-def>)[$cal(U)$] if ties occur.

=== Parallel Mutation Set (Top-K)
<parallel-mutation-set>
To improve convergence speed via parallel mutation, we define the set of *Top-K Worst Offenders* $A^*_K$:
$ A^*_K subset omega, quad |A^*_K| = K $ <eq-top-k>

This selection enables the optimizer to perform multi-point local searches, resolving several bottlenecks in a single generation. All $K$ mutations are applied *simultaneously* to produce a candidate $omega'$; any transient collision inconsistencies introduced by interference between co-mutated genes are resolved by the post-crossover $Phi_"cascade"$ repair pass.

=== Amortized Delta-Evaluation ($Delta vec(p)_omega$)
Recomputing $max(vec(p)_omega)$ inside the SA inner loop (@sa-refinement) is natively an $O(|upright(bold(P))|^2)$ operation, which would negate the performance gains of the $O(1)$ CP guard. To construct a computationally tractable high-speed SA inner loop, we employ *Delta-Evaluation*. After a micro-mutation $a_i arrow.r x^*$, the engine does not recompute the full $vec(p)_omega$. It calculates the differential by updating only the specific penalty score of $a_i$ alongside the subset of assignments $a_j in omega$ that structurally intersect with $x^*$, restricting the energy update bound to $O("neighbors")$.

== Contextual Penalty Analysis
<contextual-analysis>

=== Contextual Hard Penalty Details
A gene $a_i$ may be intrinsically perfect (@timetable-validity, Rule 1 & 2 satisfied) but contextually broken. The collision check ($sum I_"col"$) evaluates $a_i$ against the entire domain of $omega$, ensuring no shared 4D coordinates (Time + Space/Agent/Cohort). Linkage to the #link(<eq-penalty-profile>)[$vec(p)_omega$] allows for granular failure tracing.

=== Contextual Soft Penalty Details
Soft constraints ($s$) measure pedagogical and operational "Comfort". While a robust implementation encompasses multiple metrics over $cal(T)$, we explicitly define the *Cohort Load Compression* constraint (#link(<eq-cohort-load>)[$S_"load"$]) as a primary driver of student satisfaction.

==== Cohort Load Compression ($S_"load"$)
Assuming an atomic granularity where every school day consists of exactly 3 structural timeslots, we define the *Day Extraction Function* $d : cal(T) -> NN$ and the *Active Day Set* $A_omega (c_j)$ for cohort $c_j$ under timetable $omega$:
$ d(t) = lr(floor(t / 3)) $ <eq-day-fn>
$
  A_omega (c_j) = { d(t_i) mid(|) chevron.l p_i, x_i chevron.r in omega, quad c(p_i) = c_j }
$ <eq-active-days>

The *Scheduling Inefficiency* measures wasted slot capacity: $3 |A_omega (c_j)|$ counts the total timeslot budget consumed by the cohort's active days (3 slots per day), while $|E(c_j)|$ counts the actual classes enrolled. The difference represents idle slots:
$
  op("Inefficiency")(c_j, omega) = 3 |A_omega (c_j)| - |E(c_j)|
$ <eq-inefficiency>

The normalized gene-level penalty distributes this inefficiency across the cohort's assignments:
$
  S_"load" (a_i, omega) = frac(op("Inefficiency")(c_j, omega), 2 |E(c_j)|)
$ <eq-cohort-load>
_(Note: The divisor $2 |E(c_j)|$ normalizes the penalty to $[0, 1]$ relative to the worst-case scenario where every class is isolated on a separate day)._

Other deferred soft constraints include:
- *Gap Reduction*: Minimizing idle intra-day hours for students.
- *Faculty Spread*: Balancing teaching load across $cal(F)$.
- *Room Proximity*: Minimizing the spatial distance between consecutive rooms $r_i$ and $r_(i+1)$.


#pagebreak()

== Search Strategy & Conflict Mitigation
<search-strategy>

In our hybrid architecture, tree-search heuristics are utilized to *repair and guide* the stochastic metaheuristic.

=== Variable Ordering (MRV)
When the GA generative engine (@reproduction-engine) performs a partial state merge, it encounters unassigned event variables ($upright(bold(P))_"open"$). The engine prioritizes the re-assignment of the most critically constrained variables:
$ p_"MRV" = arg min_(p_i in upright(bold(P))_"open") |D_omega (p_i)| $ <eq-mrv>

=== Generative Healing & Bounded Nogood Extraction
A "Dead End" occurs when a generative mutation $mu$ entirely depletes a neighboring variable's domain ($exists p_k : D_omega(p_k) = emptyset$). Because population-level evaluation requires the offspring timetable $omega$ to act as a structurally complete, total mapping ($omega: upright(bold(P)) -> upright(bold(X))$), we cannot leave the variable in a partial unmapped state. We reject the stochastic mutation and isolate the conflict by performing *Generative Healing* via CP backtracking.

The CP engine chronologically blocks the triggering assignment, extracts a *Bounded Conflict Set* $N_k subset.eq omega_"partial"$, and forces the generative engine to sample an alternative assignment from #link(<eq-reduction-op>)[$D_omega (p_i)$].

Crucially, to maintain computational tractability inside the metaheuristic inner loop, this process avoids full Arc-Consistency propagation. Instead, it relies strictly on $O(1)$ *Forward Checking (FC)*. When an assignment is made, FC peers exactly one step ahead to remove colliding timeslots from the available domains of explicitly adjacent classes, but it *does not* recursively cascade through the network to check for downstream failures. Because the mechanism only runs one step ahead, the $"PropStack"("FC")$ (the memory array tracking these single-step domain reductions) is linear and computationally cheap to traverse.

$N_k$ is traced via the last $k$ assignments ($k lt.eq 3$) on the forward checking stack that led to the wipeout:
$ N_k = "tail"_k ("PropStack"("FC")) $ <eq-nk-trace>
$
  P_"nogood" (a_i) = frac(1, |bold(K)|) sum_(C in bold(K)) I(a_i in C)
$ <eq-nogood-penalty>

This depth-bounded extraction runs in $O(k)$ time. For repeated conflicts, the engine maintains a *Probabilistic Conflict Hash*: conflict tuples $(p_k, N_k)$ are hashed and their frequencies accumulated. The resulting gene penalty term #link(<eq-nogood-penalty>)[$P_"nogood"$] (see @eq-gene-penalty) "teaches" the GA to avoid logically untenable clusters without incurring the cost of exact minimal set computation.

== Modeling Rationale
<modeling-rationale>

=== Domain-Driven Atomicity
<atomicity-rationale>
We model the problem as "Event Variables" and "States" (Assignments) to decouple the *Requirement* from the *Allocation*.
- *The Event ($p_i$)* is the demand signal. It is immutable because the school's curriculum is fixed.
- *The State ($x_i$)* is the supply signal. It is mutable because resources (rooms/teachers) can be shuffled.
By treating the timetable as a mapping function $omega: upright(bold(P)) -> upright(bold(X))$, we transform a scheduling mess into a clean mathematical projection.

=== The Localized Penalty Vector
<localized-penalty-rationale>
Traditional optimization often uses a single "Global Fitness Score". We reject this in favor of the *Penalty Profile* (#link(<eq-penalty-profile>)[$vec(p)_omega$]).
- *Why?* A global score tells you the ship is sinking, but it doesn't tell you where the holes are.
- *Value*: By maintaining a vector of penalties, the algorithm can identify specific "Worst Offenders" ($a^star$). This allows for *Informed Mutation*—instead of random guessing, the optimizer surgically targets the most broken part of the schedule.

=== The $[0, 2]$ Scoring Range
<scoring-range-rationale>
The split-range penalty ($[0,1]$ for soft, $[1,2]$ for hard) creates a mathematical *Step Function*.
- *Constraint Hierarchy*: It ensures that a single minor hard violation (e.g., a room collision) is always considered more "expensive" than the most annoying combination of soft violations.
- *Gradient Stability*: This prevents the optimizer from "settling" for a schedule that is comfortable but physically impossible.

=== Phenotypic Diversity (The Hash Strategy)
The use of Zobrist hashing (@zobrist-speciation) serves as a high-speed detector for structural clones.
- *Problem*: In Genetic Algorithms, a few elite individuals often "out-reproduce" everyone else, causing the population to collapse into a single redundant state (Low Diversity).
- *Solution*: By checking #link(<eq-zobrist-digest>)[$cal(H)(omega)$] before adding an offspring to the pool, the engine can instantly identify if the new configuration is a novel architecture or just a bit-flip of an existing one. This enables "Diversity-Driven Selection," where novelty is mathematically rewarded alongside fitness.

#pagebreak()

== Minimizing $U(omega, g)$: The Hamiltonian Approach
<minimizing-u-omega>

While the nominal Genetic Algorithm conceptually models fitness via a static piece-wise function #link(<aggregate-fitness>)[$P(omega)$], evaluating GA survival against a separate metric from the SA optimization generates debilitating evolutionary hysteresis (where the GA optimally discards what the SA minimizes). To explicitly unify the gradient and ensure coherent inter-generational survival, generation-to-generation rank selection evaluates solutions directly against the continuously evolving *System Energy* $U(omega, g)$ exactly at the *current* generation $g$.

=== The Dynamic Objective Function
The ultimate goal of the search is the minimization of the *System Energy* $U(omega, g)$:
$
  U(omega, g) = lambda(g) dot H(omega) + sum k_n dot S_n (omega)
$ <eq-system-energy>

The *Dynamic Penalty Coefficient* $lambda(g)$ replaces a static Big-M multiplier:
$ lambda(g) = M_0 + (M_"max" - M_0) (g / G_"max")^theta $ <eq-lambda>

Parameters:
- $G_"max" in NN^+$: The *Maximum Generation Budget*, defining the hard termination bound.
- $g / G_"max"$: The normalized progress of the optimization.
- $M_0$: The initial base penalty (high tolerance).
- $M_"max"$: The terminal penalty (zero tolerance).
- $theta$: The exponential growth factor (Constraint Convergence Rate).
- $S_n (omega)$: Individual soft constraint energy functions.
- $k_n$: The "stiffness" coefficient for each preference.

=== Energy States and Convergence
The optimization process is modeled as a physical cooling simulation:

1. *Unassigned Domain Space (Initial State)*: All events are in a high-entropy state (random or unassigned). $U(omega)$ is near maximum.
2. *Heuristic Gradient Descent*: The optimizer uses the #link(<eq-penalty-profile>)[*Penalty Profile* $vec(p)_omega$] to drive the state toward a lower energy state by mutating the worst offenders (#link(<eq-worst-offender-sample>)[$a^*$]).
3. *Constraint Propagation Cascade (Feasible State)*: The system reaches a state where #link(<eq-agg-hard>)[$H(omega) = 0$] and #link(<eq-agg-soft>)[$S(omega)$] is at its local/global minimum.

=== Multi-Objective Energy Components
<energy-components>
The total soft energy $S(omega)$ is decomposed into focused attractors. The following components define the architectural intent of the multi-objective optimization; their precise mathematical formulations ($S_n$ functions and associated $k_n$ stiffness coefficients) are deferred to the implementation specification alongside the remaining soft constraints listed in @contextual-analysis:

- *Section Energy ($U_"section"$) *: Minimizes pedagogical entropy (e.g., gaps between classes, excessive campus days).
- *Faculty Energy ($U_"faculty"$) *: Minimizes agent stress (e.g., teaching load variance, spread-out schedules).
- *Operational Energy ($U_"global"$) *: Maximizes resource density (e.g., grouping classes in the same building/wing).

_Note: Only #link(<eq-cohort-load>)[$S_"load"$] (Cohort Load Compression) is fully formalized in this specification. The above components are provided as named architectural slots to be instantiated during implementation._

By minimizing $P(omega)$, we transition the timetable from a mathematical abstraction into a physically viable and human-optimized school week.

=== Termination Criteria
<termination-criteria>
The optimization terminates when any of the following conditions is met:
1. *Generation Budget*: $g >= G_"max"$.
2. *Stagnation Detection*: No improvement in $min_(omega in Pi) P(omega)$ for $n_"stag"$ consecutive generations.
3. *Target Threshold*: $P(omega^*) < epsilon_"target"$, where $omega^*$ is the current best individual.

The first condition provides a hard upper bound; the remaining two enable early termination when further search is unlikely to yield improvement.

=== Population Initialization
_Note: The strategy for generating the initial population $Pi_0$ (e.g., CP-guided constructive heuristic, greedy MRV-based assignment, or constrained random walk over the pre-computed domains $D_"global"(p_i)$) is deferred to the implementation specification._

#pagebreak()

= The Simulated Annealing Engine
<sa-engine>

While the Genetic Algorithm explores the global configuration space, the *Simulated Annealing* (SA) engine is responsible for the micro-refinement of the elitist offspring. This phase treats the timetable as a thermodynamic system in which the probability of a state transition is modulated by a declining system temperature $T$.

== Metropolis-Hastings Acceptance
The probability of a transition from the current state $omega$ to a perturbed neighbor $omega' = mu(omega)$ is governed by the *Metropolis Criterion*:

$
  P_"acc" (omega arrow.r omega', T) = cases(1 quad & U(omega', g) < U(omega, g), e^(- frac(Delta U, T(g))) quad & text("else"))
$ <eq-metropolis>

Where #link(<eq-system-energy>)[$U(omega)$] is the thermodynamic energy defined in @eq-system-energy. This allows the engine to perform *Hill Climbing* to escape shallow local minima early in the optimization cycle. At the limit of high $T$, the engine executes a stochastic walk; as #link(<eq-cooling>)[$T arrow.r 0$], the engine converges to a greedy gradient descent.

== The Cooling Schedule
The system temperature $T$ is decayed across generations $g$ using a *Geometric Cooling Function*:
$ T(g) = T_0 dot gamma^g $ <eq-cooling>

Parameters:
- $T_0 in RR^+$ : The *Initial Excitation Temperature*, defining the starting search radius.
- $gamma in [0.95, 0.999]$ : The *Geometric Cooling Rate*, governing the rate of convergence toward a fixed point.

== Inner-Loop Refinement
<sa-refinement>
For every offspring $omega' in Pi$, the SA engine performs $K_"SA"$ micro-mutations on the *Worst Offenders* set $A^*$, where $K_"SA" in NN^+$ is a tunable hyperparameter controlling the SA computation budget per individual. The SA replaces the offspring *in-place*: after $K_"SA"$ iterations, the refined $omega''$ overwrites $omega'$ in the population pool. This ensures that every member of the population has reached its local optimum before the next generational tournament.

#pagebreak()

= Algorithmic Application
<algorithmic-application>

This section synthesizes the formal mathematical frameworks into their functional execution pathways. Equations and constraints are invoked strictly via their mathematical signatures to define the operation sequences without redefining the spatial or penalty architectures.

== Algorithm 1: Tripartite Memetic Evolution
#rect(width: 100%, stroke: 0.5pt, inset: 10pt)[
  *Require*: Domain entities $upright(bold(P)), cal(T), cal(R), cal(F), cal(C)$ \
  *Initialize*: \
  - Compute invariant bounding #link(<consistency-engine>)[$D_"global" (p_i)$] for all $p_i in upright(bold(P))$ \
  - Generate initial population $Pi_0$ \
  - $g arrow.l 0$, $T arrow.l T_0$, $bold(K) arrow.l emptyset$

  *while* $g < G_"max"$ *do*: \
  #h(1em) *foreach* $omega in Pi_g$ *evaluate*: \
  #h(2em) #link(<eq-penalty-profile>)[$vec(p)_omega$] $arrow.l chevron.l$ #link(<eq-gene-penalty>)[$P_"gene" (a_1, omega)$], $...,$ #link(<eq-gene-penalty>)[$P_"gene" (a_(|bold(P)|), omega)$] $chevron.r$ \
  #h(2em) #link(<eq-system-energy>)[$U(omega, g)$] $arrow.l$ #link(<eq-lambda>)[$lambda(g)$] $dot$ #link(<eq-agg-hard>)[$H(omega)$] + $sum k_n$ #link(<eq-agg-soft>)[$S_n (omega)$] \
  #h(2em) #link(<eq-adjusted-energy>)[$U_"adj" (omega, g)$] via #link(<eq-zobrist-digest>)[$cal(H)(omega)$] and speciation #link(<zobrist-speciation>)[$D_"pheno"$] \

  #h(1em) $Pi_(g+1) arrow.l emptyset$ \
  #h(1em) *while* $|Pi_(g+1)| < |Pi_g|$ *do*: \
  #h(2em) Sample $N_"parents"$ from $Pi_g$ using #link(<parent-selection>)[$W_r$] distribution \
  #h(2em) $omega_"child" arrow.l$ *ConstructOffspring*($N_"parents"$) \
  #h(2em) $omega_"child" arrow.l$ *SA_Exploit*($omega_"child"$, $T$) \
  #h(2em) $Pi_(g+1) arrow.l Pi_(g+1) union {omega_"child"}$ \

  #h(1em) $T arrow.l T_0 dot gamma^g$ \
  #h(1em) $g arrow.l g + 1$ \

  *return* $arg min_(omega in Pi) U(omega, G_"max")$
]

== Algorithm 2: ConstructOffspring
#rect(width: 100%, stroke: 0.5pt, inset: 10pt)[
  *Ensure*: Assembly of new timetable mapping $omega_"child": upright(bold(P)) -> upright(bold(X))$ \
  $omega_"child" arrow.l emptyset$ \

  *while* $|omega_"child"| < |upright(bold(P))|$ *do*: \
  #h(1em) Select $p_"MRV" =$ #link(<search-strategy>)[$arg min_(p_i) |D_omega (p_i)|$] \
  #h(1em) Sample state $x^*$ using continuous distribution #link(<reproduction-engine>)[$P(a_i -> x)$] \
  #h(1em) *if* target contextual domain triggers $|D_omega (p_k)| = 0$ *then* \
  #h(2em) Trace bounded set #link(<search-strategy>)[$N_k = "tail"_k ("PropStack"("FC"))$] \
  #h(2em) Backtrack, $bold(K) arrow.l bold(K) union {N_k}$, and resample \
  #h(1em) *else* \
  #h(2em) Commit assignment $a_i arrow.r x^*$ \
  #h(2em) Push $cal(O)(1)$ sequence via Forward Checking
]

== Algorithm 3: SA_Exploit
#rect(width: 100%, stroke: 0.5pt, inset: 10pt)[
  *Require*: Candidate $omega$, active temperature $T$ \
  *for* $k = 1$ *to* $K_"SA"$ *do*: \
  #h(1em) Locate variable fault locus #link(<parallel-mutation-set>)[$A^*_K subset omega$] using #link(<eq-penalty-profile>)[$max(vec(p)_omega)$] \
  #h(1em) Mutate candidate $omega' =$ #link(<eq-mutation>)[$mu(omega)$] around $A^*_K$ bounds \
  #h(1em) Yield energy differential $Delta U = U(omega', g) - U(omega, g)$ \
  #h(1em) *if* #link(<uniform-dist-def>)[$cal(U)(0,1)$] < #link(<eq-metropolis>)[$P_"acc"$]$(omega arrow.r omega', T)$ *then* \
  #h(2em) $omega arrow.l omega'$ \
  *return* $omega$
]

#pagebreak()

= References

Babaei, H., Karimpour, J., & Hadidi, A. (2015). A survey of approaches for university course timetabling problem. _Computers & Industrial Engineering_, _86_, 43–59. https://doi.org/10.1016/j.cie.2014.11.010 \
_(Referenced in #link(<system-architecture>)[§1.], #link(<formal-domain>)[§2.], #link(<model-limitations>)[§2.1.])_

Eiben, A. E., & Smith, J. E. (2015). _Introduction to evolutionary computing_ (2nd ed.). Springer. https://doi.org/10.1007/978-3-662-44874-8 \
_(Referenced in #link(<ga-exploration>)[§1.2.], #link(<domain-specification>)[§2.3.4.], #link(<optimization-engine>)[§3.1.], #link(<parent-selection>)[§3.1.1.], #link(<reproduction-engine>)[§3.1.2.], #link(<eq-worst-offender-sample>)[§3.4.2.], #link(<sa-exploitation>)[§3.5.], #link(<ga-exploration>)[§1.2. blind mutation])_

Even, S., Itai, A., & Shamir, A. (1976). On the complexity of timetable and multicommodity flow problems. _SIAM Journal on Computing_, _5_(4), 691–703. https://doi.org/10.1137/0205048 \
_(Referenced in #link(<system-architecture>)[§1.])_

Glover, F., & Hao, J.-K. (2011). The case for strategic oscillation. _Annals of Operations Research_, _183_(1), 163–173. https://doi.org/10.1007/s10479-009-0597-1 \
_(Referenced in #link(<controlled-infeasibility>)[§1.4.])_

Kirkpatrick, S., Gelatt, C. D., & Vecchi, M. P. (1983). Optimization by simulated annealing. _Science_, _220_(4598), 671–680. https://doi.org/10.1126/science.220.4598.671 \
_(Referenced in #link(<sa-exploitation>)[§1.3.], #link(<minimizing-u-omega>)[§3.9.], #link(<sa-engine>)[§4.], #link(<eq-metropolis>)[§4.1.], #link(<eq-cooling>)[§4.2.], #link(<sa-refinement>)[§4.3.])_

Larrañaga, P., & Lozano, J. A. (Eds.). (2002). _Estimation of distribution algorithms: A new tool for evolutionary computation_. Kluwer Academic Publishers. \
_(Referenced in #link(<reproduction-engine>)[§3.1.2.])_

Lewis, R. (2008). A survey of metaheuristic-based techniques for university timetabling problems. _OR Spectrum_, _30_(1), 167–190. https://doi.org/10.1007/s00291-007-0080-1 \
_(Referenced in #link(<system-architecture>)[§1.], #link(<ga-exploration>)[§1.2.], #link(<sa-exploitation>)[§1.3.])_

Neri, F., Cotta, C., & Moscato, P. (Eds.). (2012). _Handbook of memetic algorithms_ (Studies in Computational Intelligence, Vol. 379). Springer. https://doi.org/10.1007/978-3-642-23247-3 \
_(Referenced in #link(<system-architecture>)[§1.])_

Mackworth, A. K. (1977). Consistency in networks of relations. _Artificial Intelligence_, _8_(1), 99–118. https://doi.org/10.1016/0004-3702(77)90007-8 \
_(Referenced in #link(<consistency-engine>)[§2.5.], #link(<eq-prop-cascade>)[§2.5.4.])_

Rossi, F., van Beek, P., & Walsh, T. (Eds.). (2006). _Handbook of constraint programming_. Elsevier. \
_(Referenced in #link(<phase-1-guard>)[§1.1.], #link(<consistency-engine>)[§2.5.], #link(<search-strategy>)[§3.7.])_

Smith, A. E., & Coit, D. W. (1997). Penalty functions. In T. Bäck, D. B. Fogel, & Z. Michalewicz (Eds.), _Handbook of evolutionary computation_ (Chapter C 5.2). Oxford University Press. \
_(Referenced in #link(<penalty-metrics>)[§3.2.], #link(<aggregate-fitness>)[§3.3.], #link(<eq-system-energy>)[§3.9.1.])_

Zobrist, A. L. (1970). _A new hashing method with application for game playing_ (Technical Report No. 88). Computer Sciences Department, University of Wisconsin. \
_(Referenced in #link(<zobrist-speciation>)[§3.4.1.])_
