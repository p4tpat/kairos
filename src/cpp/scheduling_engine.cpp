#include <string>
#include <vector>
#include <unordered_set>
#include <unordered_map>
#include <cmath>
#include <random>
#include <algorithm>

// 2.1 Class Event (p_i in mathematical model)
struct ClassEvent {
    uint32_t event_id;    // Unique index i of the event demand
    uint32_t section_id;  // Unique cohort identifier (e.g., BSCS-3A)
    uint32_t subject_id;  // Academic course code (e.g., CS101)
};

// 2.2 State Coordinate (x_i = <t_i, r_i, f_i> in mathematical model)
struct StateCoordinate {
    uint32_t timeslot_id; // t_i (discrete weekly slot index, 0 to T_N-1)
    uint32_t room_id;     // r_i (classroom/laboratory identifier)
    uint32_t faculty_id;  // f_i (assigned instructor identifier)

    // Overload comparison operator for set matching
    bool operator==(const StateCoordinate& other) const {
        return timeslot_id == other.timeslot_id &&
               room_id == other.room_id &&
               faculty_id == other.faculty_id;
    }
};

// 2.3 Gene (a_i = <p_i, x_i> in mathematical model)
struct Gene {
    ClassEvent event;          // The demand unit
    StateCoordinate state;     // Assigned time, room, and faculty
    double hard_penalty = 0.0; // Individual collision score h(a_i, w)
    double soft_penalty = 0.0; // Individual preference score s(a_i, w)
    double gene_penalty = 0.0; // Aggregated score in range [0.0, 2.0]
};

// 2.4 Chromosome (Timetable w: P -> X in mathematical model)
struct Chromosome {
    std::vector<Gene> genes;        // Size matches total class events |P|
    double energy = 0.0;            // Unified system energy U(w, g)
    double adjusted_energy = 0.0;   // Energy after niche sharing calculations
    double hard_total = 0.0;        // Sum of all hard violations H(w)
    double soft_total = 0.0;        // Sum of all soft violations S(w)
    uint64_t zobrist_hash = 0;      // Unique digest for structural clone detection
};

// 2.5 Schedule Preferences (Entity-level preferences)
struct SchedulePreferences {
    uint32_t entity_id;
    std::string entity_type; // "faculty" or "student"
    
    // Day rating mapping: day_index (0-4) -> weight rating (0-10)
    std::unordered_map<uint32_t, uint32_t> day_preferences;
    
    // Slot rating mapping: slot_index (0-2) -> weight rating (0-10)
    std::unordered_map<uint32_t, uint32_t> slot_preferences;
    
    uint32_t gap_minimization_desire; // Rating (0-10)
    
    // Coefficients for soft calculations
    double day_weight = 0.0;
    double slot_weight = 0.0;
    double gap_weight = 0.0;
};

//================================================================================
//3.1 PHASE 1:Constraint-Based Domain Reduction
//================================================================================

//3.1.1 Instructor Qualification Check
bool is_instructor_qualified(
    const ClassEvent& event,
    const uint32_t faculty_id,
    const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& qualification_map
){
    auto it = qualification_map.find(faculty_id);
    if(it != qualification_map.end()) {
        const auto& qualified_subjects = it->second;
        if (qualified_subjects.find(event.subject_id) != qualified_subjects.end()) {
            return true;
        }
    }
    return false;
}

//3.1.2 Room Suitability Check
bool is_room_type_compatible(
    const uint32_t subject_category_id,
    const uint32_t room_category_id
) {
    return subject_category_id == room_category_id;
}

//3.1.3 Evaluation of intrinsic calendar blocks
bool has_intrinsic_collision(const StateCoordinate& state,
    const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& faculty_blocked_slots,
    const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& room_blocked_slots) {
        
        auto faculty_it = faculty_blocked_slots.find(state.faculty_id);
        if(faculty_it != faculty_blocked_slots.end()){
            if(faculty_it->second.find(state.timeslot_id) != faculty_it->second.end()) {
                return true;
            }
        }
        
        auto room_it = room_blocked_slots.find(state.room_id);
        if(room_it != room_blocked_slots.end()){
            if(room_it->second.find(state.timeslot_id) != room_it->second.end()) {
                return true;
            }
        }

        return false;
    }

    //3.1.4 Optimization engine to filter immutable constraints
void filter_viable_domain(
    const ClassEvent& event,
    const std::vector<StateCoordinate>& all_possible_coordinates,
    const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& qualification_map,
    const std::unordered_map<uint32_t, uint32_t>& subject_categories,
    const std::unordered_map<uint32_t, uint32_t>& room_categories,
    const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& faculty_blocked_slots,
    const std::unordered_map<uint32_t, std::unordered_set<uint32_t>>& room_blocked_slots,
    std::vector<StateCoordinate>& viable_domain_output
){
    viable_domain_output.clear();

    if(subject_categories.find(event.subject_id) == subject_categories.end()) {
        return;
    }
    uint32_t subject_cat = subject_categories.at(event.subject_id);

    for(const auto& coordinate : all_possible_coordinates){
        //Instruction Qualification check
        if(!is_instructor_qualified(event, coordinate.faculty_id, qualification_map)){
            continue;
        }
        //Safety check and Spatial compatibility check
        if(room_categories.find(coordinate.room_id) == room_categories.end()){
            continue;
        }

        uint32_t room_cat = room_categories.at(coordinate.room_id);
        if(!is_room_type_compatible(subject_cat, room_cat)){
            continue;
        }
        
        //Physical calendar block check
        if(has_intrinsic_collision(coordinate, faculty_blocked_slots, room_blocked_slots)){
            continue;
        }

        viable_domain_output.push_back(coordinate);
    }
}
//================================================================================
//3.2 PHASE 2: Genetic Algorithm Optimization
//================================================================================

//3.2.1 Structural Opverlap collision analyzer
bool check_overlap_collision(const Gene& gene_a, const Gene& gene_b){
    if(gene_a.event.event_id == gene_b.event.event_id){
        return false;
    }
    if(gene_a.state.timeslot_id == gene_b.state.timeslot_id){
        return false;
    }
    //direct collision metrics
    return(gene_a.state.room_id == gene_b.state.room_id)||
          (gene_a.state.faculty_id == gene_b.state.faculty_id)||
          (gene_a.event.section_id == gene_b.event.section_id);
}

//3.2.2 Modifies candidate chromosome metircs in place
void calculate_hard_penalties_in_place(Chromosome& timetable){
    timetable.hard_total = 0.0;

    for(auto& gene_i : timetable.genes){
        gene_i.hard_penalty = 0.0;

        for(const auto& gene_j : timetable.genes){
            if(check_overlap_collision(gene_i, gene_j)){
                gene_i.hard_penalty +=1.0;
            }

        }
        timetable.hard_total +=gene_i.hard_penalty;
    }

}


//3.2.3 Soft Mathematical preferences
double calculate_soft_preference_penalty(const Gene& gene, const SchedulePreferences& preferences){
    uint32_t day = gene.state.timeslot_id / 3;
    uint32_t slot = gene.state.timeslot_id % 3;

    uint32_t day_rating =10;
    auto day_it = preferences.day_preferences.find(day);
    if(day_it != preferences.day_preferences.end()){
        day_rating = day_it->second;
    }

    uint32_t slot_rating = 10;
    auto slot_it = preferences.slot_preferences.find(slot);
    if (slot_it != preferences.slot_preferences.end()){
        slot_rating = slot_it->second;
    }

    double day_penalty = 10.0 - static_cast<double>(day_rating);
    double slot_penalty = 10.0 - static_cast<double>(slot_rating);

    return(day_penalty * preferences.day_weight) + (slot_penalty * preferences.slot_weight);

}

//3.2.4 Measure structural idle gaps inside schedule matrix
double calculate_section_gaps_penalty(const uint32_t section_id, const Chromosome& timetable){
    bool active_slots[5][3] = { {false, false, false},
                                {false, false, false},
                                {false, false, false},
                                {false, false, false},
                                {false, false, false} };

    for (const auto& gene : timetable.genes) {
        if (gene.event.section_id == section_id) {
            uint32_t day = gene.state.timeslot_id / 3;
            uint32_t slot = gene.state.timeslot_id % 3;
            if (day < 5 && slot < 3) {
                active_slots[day][slot] = true;
            }
        }
    }

    double total_gaps = 0.0;
    for(uint32_t day = 0; day < 5; ++day){
        if (active_slots[day] && !active_slots[day] && active_slots[day]){
            total_gaps += 1.0;
        }
    }
    return total_gaps;
}

//3.2.5 Core Objective Energy Assessment Function
void calculate_unified_energy(Chromosome& timetable, const double lambda_coefficient, const std::unordered_map<uint32_t, SchedulePreferences>& faculty_preferences,
    const std::unordered_map<uint32_t,SchedulePreferences>& section_preferences){
        calculate_hard_penalties_in_place(timetable);
        timetable.soft_total = 0.0;

        std::unordered_set<uint32_t> unique_sections;

        for(auto& gene : timetable.genes){
            gene.soft_penalty=0.0;
            unique_sections.insert(gene.event.section_id);

            //track faculty desires
            auto fac_it = faculty_preferences.find(gene.state.faculty_id);
            if(fac_it != faculty_preferences.end()){
                gene.soft_penalty += calculate_soft_preference_penalty(gene, fac_it->second);
            }
            //track cohort desires
            auto sec_it = section_preferences.find(gene.event.section_id);
            if(sec_it != section_preferences.end()){
                gene.soft_penalty += calculate_soft_preference_penalty(gene, sec_it->second);
            }

            //compute specialized aggregate boundary status
            if (gene.hard_penalty > 0.0){
                gene.gene_penalty = 1.0 + (gene.soft_penalty /10.0);
            }else {
                gene.gene_penalty = gene.soft_penalty / 10.0;
            }

            timetable.soft_total += gene.soft_penalty;
        }
        //factor structural student gap calculations into soft totals
        for(uint32_t section_id : unique_sections){
            auto sec_it = section_preferences.find(section_id);
            if(sec_it != section_preferences.end()){
                double gap_count = calculate_section_gaps_penalty(section_id, timetable);
                timetable.soft_total += (gap_count * sec_it ->second.gap_weight);
            }
        }

        timetable.energy = (lambda_coefficient * timetable.hard_total) + timetable.soft_total;
    }

    //3.2.6 Heuristic Micro-mutation Framework
void mutate_problematic_gene(
        Chromosome& timetable,
        const std::unordered_map<uint32_t, std::vector<StateCoordinate>>& global_viable_domains,
        const double temperature,
        const double mutation_threshold,
        std::mt19937& generator){

            if(timetable.genes.empty()) return;

            Gene* gene_worst = nullptr;
            double max_penalty = -1.0;

            for(auto& gene: timetable.genes){
                if(gene.gene_penalty > max_penalty){
                    max_penalty = gene.gene_penalty;
                    gene_worst = &gene;
                }
            }

            if(!gene_worst || gene_worst->gene_penalty < mutation_threshold){
                return;
            }

            auto domain_it = global_viable_domains.find(gene_worst->event.event_id);
            if(domain_it == global_viable_domains.end()||domain_it->second.empty()){
                return;
            }

            const auto& viable_coords = domain_it->second;
            std::uniform_int_distribution<size_t> dist(0, viable_coords.size() -1);
            size_t random_index = dist(generator);

            //Structural modification in place
            gene_worst->state = viable_coords[random_index];
    }

// ============================================================================
// 3.3 PHASE 3: SIMULATED ANNEALING REFINEMENT
// ============================================================================

//3.3.1 Metropolis Acceptance Algorithm Criterion
bool metropolis_acceptance(const double energy_current, const double energy_proposed, const double temperature, std::mt19937& generator){
    double delta_energy = energy_proposed - energy_current;
    if(delta_energy<0.0){
        return true;
    }

    double probability = std::exp(-delta_energy / temperature);
    std::uniform_real_distribution<double> dist(0.0, 1.0);
    return dist(generator)< probability;
}

//3.3.2 Geometric Decay Transition
double cool_temperature(const double current_temp, const double cooling_rate){
    return current_temp * cooling_rate;
}

