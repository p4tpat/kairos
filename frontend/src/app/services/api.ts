/**
 * Kairos API Client Service
 * Handles interaction with FastAPI backend & Strawberry GraphQL endpoint.
 */

const GRAPHQL_ENDPOINT = "/api/graphql";

function getAuthHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("kairos_token") : null;
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function fetchGraphQL<T = any>(
  query: string,
  variables?: Record<string, any>,
): Promise<T> {
  try {
    const response = await fetch(GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: getAuthHeaders({
        "Content-Type": "application/json",
        Accept: "application/json",
      }),
      body: JSON.stringify({ query, variables }),
    });

    if (!response.ok) {
      throw new Error(`GraphQL HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    if (result.errors && result.errors.length > 0) {
      throw new Error(result.errors[0].message || "GraphQL query error");
    }

    return result.data;
  } catch (err: any) {
    console.warn("Backend API offline or unreachable:", err?.message || err);
    throw err;
  }
}

export interface ApiModality {
  id: string;
  label: string;
}

export interface ApiRoom {
  id: string;
  code: string;
  modalityId: string;
}

export interface ApiSubject {
  id: string;
  code: string;
  description: string;
  units: number;
  modalityId: string;
}

export type AccountStatus = "none" | "pending" | "active" | "inactive";

export interface ApiInstructor {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
  email?: string;
  employmentType: string;
  maxUnits: number;
  subjectIds?: string[];
  accountStatus?: AccountStatus | undefined;
  inviteEmailStatus?: string | null | undefined;
}

export interface ApiTerm {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface ApiCohort {
  id: string;
  code: string;
}

export interface ApiStudent {
  id: string;
  studentId?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
  email?: string;
  accountStatus?: AccountStatus | undefined;
  inviteEmailStatus?: string | null | undefined;
  isIrregular?: boolean;
}

export interface ApiBlockedTimeslot {
  timeslotId: string;
  termId: string;
  roomId?: string;
  instructorId?: string;
}

export interface ApiTimetablePreference {
  id: string;
  entityType: "instructor" | "student";
  entityId: string;
  termId: string;
  preferences: {
    day_preferences?: Array<{ day: number; score: number }>;
    slot_preferences?: Array<{ slot_id: number; score: number }>;
    gap_minimization?: number;
    dead_days_minimization?: number;
  };
  submittedAt?: string;
}

export interface ApiStudentSubjectAdjustment {
  studentId: string;
  subjectId: string;
  termId: string;
  isAddition: boolean;
  reason?: string;
}

export interface ApiTimetableAssignment {
  id?: string;
  cohortId: string;
  subjectId: string;
  instructorId: string;
  roomId: string;
  timeslotId: string;
  isPinned: boolean;
}

export interface ApiTimeslot {
  id: string;
  dayOfWeek: number;
  slotIndex: number;
  startTime?: string;
  endTime?: string;
}

export interface ApiTimetable {
  id: string;
  termId: string;
  isActive: boolean;
  assignments: ApiTimetableAssignment[];
}

export interface SolverConfigInput {
  population_size?: number;
  max_generations?: number;
  crossover_probability?: number;
  mutation_rate?: number;
  instructor_preference_weight?: number;
  cohort_preference_weight?: number;
  cohort_gap_weight?: number;
  room_stability_weight?: number;
  instructor_workload_balance_weight?: number;
  respect_pins?: boolean;
  target_timetable_id?: string | undefined;
  starting_timetable_id?: string | undefined;
}

export interface SolverProgressResponse {
  solver_id?: string;
  status: "ready" | "running" | "paused" | "completed" | "failed";
  current_generation?: number;
  max_generations?: number;
  best_energy?: number;
  stagnation?: number;
  hard_violations?: number;
  error_message?: string;
  persistence_warning?: string | null;
  timetable_id?: string;
  best_schedule?: any;
}

export interface MasterBundleResponse {
  modalities: ApiModality[];
  timeslots: ApiTimeslot[];
  rooms: ApiRoom[];
  subjects: ApiSubject[];
  instructors: ApiInstructor[];
  terms: ApiTerm[];
}

export interface TermBundleResponse {
  students: ApiStudent[];
  cohorts: ApiCohort[];
  cohortAssignments: { studentId: string; cohortId: string; termId: string }[];
  cohortEnrollments: { cohortId: string; subjectId: string; termId: string }[];
  roomBlockedTimeslots: ApiBlockedTimeslot[];
  instructorBlockedTimeslots: ApiBlockedTimeslot[];
  timetablePreferences: ApiTimetablePreference[];
  studentSubjectAdjustments: ApiStudentSubjectAdjustment[];
  timetables: ApiTimetable[];
}

export const api = {
  // --- COMPOUND HYDRATION QUERIES ---

  async getMasterBundle(): Promise<MasterBundleResponse> {
    return fetchGraphQL<MasterBundleResponse>(`
      query MasterBundle {
        modalities {
          id
          label
        }
        timeslots {
          id
          dayOfWeek
          slotIndex
          startTime
          endTime
        }
        rooms {
          id
          code
          modalityId
        }
        subjects {
          id
          code
          description
          units
          modalityId
        }
        instructors {
          id
          firstName
          middleName
          lastName
          suffix
          email
          employmentType
          maxUnits
          subjectIds
          accountStatus
        }
        terms {
          id
          name
          startDate
          endDate
        }
      }
    `);
  },

  async getTermBundle(termId: string): Promise<TermBundleResponse> {
    return fetchGraphQL<TermBundleResponse>(
      `
      query TermBundle($termId: ID!) {
        students {
          id
          firstName
          middleName
          lastName
          suffix
          email
          accountStatus
          isIrregular
        }
        cohorts {
          id
          code
        }
        cohortAssignments(termId: $termId) {
          studentId
          cohortId
          termId
        }
        cohortEnrollments(termId: $termId) {
          cohortId
          subjectId
          termId
        }
        roomBlockedTimeslots(termId: $termId) {
          roomId
          timeslotId
          termId
        }
        instructorBlockedTimeslots(termId: $termId) {
          instructorId
          timeslotId
          termId
        }
        timetablePreferences(termId: $termId) {
          id
          entityType
          entityId
          termId
          preferences
          submittedAt
        }
        studentSubjectAdjustments(termId: $termId) {
          studentId
          subjectId
          termId
          isAddition
          reason
        }
        timetables(termId: $termId) {
          id
          termId
          isActive
          assignments {
            id
            cohortId
            subjectId
            instructorId
            roomId
            timeslotId
            isPinned
          }
        }
      }
    `,
      { termId },
    );
  },

  // --- QUERIES ---

  async getModalities(): Promise<ApiModality[]> {
    const data = await fetchGraphQL<{ modalities: ApiModality[] }>(`
      query {
        modalities {
          id
          label
        }
      }
    `);
    return data.modalities;
  },

  async getTimeslots(): Promise<ApiTimeslot[]> {
    const data = await fetchGraphQL<{ timeslots: ApiTimeslot[] }>(`
      query {
        timeslots {
          id
          dayOfWeek
          slotIndex
          startTime
          endTime
        }
      }
    `);
    return data.timeslots;
  },

  async getRooms(): Promise<ApiRoom[]> {
    const data = await fetchGraphQL<{ rooms: ApiRoom[] }>(`
      query {
        rooms {
          id
          code
          modalityId
        }
      }
    `);
    return data.rooms;
  },

  async getSubjects(): Promise<ApiSubject[]> {
    const data = await fetchGraphQL<{ subjects: ApiSubject[] }>(`
      query {
        subjects {
          id
          code
          description
          units
          modalityId
        }
      }
    `);
    return data.subjects;
  },

  async getInstructors(): Promise<ApiInstructor[]> {
    const data = await fetchGraphQL<{ instructors: ApiInstructor[] }>(`
      query {
        instructors {
          id
          firstName
          middleName
          lastName
          suffix
          email
          employmentType
          maxUnits
          subjectIds
          accountStatus
        }
      }
    `);
    return data.instructors;
  },

  async getTerms(): Promise<ApiTerm[]> {
    const data = await fetchGraphQL<{ terms: ApiTerm[] }>(`
      query {
        terms {
          id
          name
          startDate
          endDate
        }
      }
    `);
    return data.terms;
  },

  async getCohorts(termId?: string): Promise<ApiCohort[]> {
    const data = await fetchGraphQL<{ cohorts: ApiCohort[] }>(
      `
      query($termId: ID) {
        cohorts(termId: $termId) {
          id
          code
        }
      }
    `,
      termId ? { termId } : {},
    );
    return data.cohorts;
  },

  async getStudents(termId?: string): Promise<ApiStudent[]> {
    const data = await fetchGraphQL<{ students: ApiStudent[] }>(
      `
      query($termId: ID) {
        students(termId: $termId) {
          id
          firstName
          middleName
          lastName
          suffix
          email
          accountStatus
          isIrregular
        }
      }
    `,
      termId ? { termId } : {},
    );
    return data.students;
  },

  async getRoomBlockedTimeslots(
    termId: string,
    roomId?: string,
  ): Promise<ApiBlockedTimeslot[]> {
    const data = await fetchGraphQL<{
      roomBlockedTimeslots: ApiBlockedTimeslot[];
    }>(
      `
      query($termId: ID!, $roomId: ID) {
        roomBlockedTimeslots(termId: $termId, roomId: $roomId) {
          roomId
          timeslotId
          termId
        }
      }
    `,
      { termId, ...(roomId ? { roomId } : {}) },
    );
    return data.roomBlockedTimeslots;
  },

  async getInstructorBlockedTimeslots(
    termId: string,
    instructorId?: string,
  ): Promise<ApiBlockedTimeslot[]> {
    const data = await fetchGraphQL<{
      instructorBlockedTimeslots: ApiBlockedTimeslot[];
    }>(
      `
      query($termId: ID!, $instructorId: ID) {
        instructorBlockedTimeslots(termId: $termId, instructorId: $instructorId) {
          instructorId
          timeslotId
          termId
        }
      }
    `,
      { termId, ...(instructorId ? { instructorId } : {}) },
    );
    return data.instructorBlockedTimeslots;
  },

  async getTimetablePreferences(
    termId: string,
  ): Promise<ApiTimetablePreference[]> {
    const data = await fetchGraphQL<{
      timetablePreferences: ApiTimetablePreference[];
    }>(
      `
      query($termId: ID!) {
        timetablePreferences(termId: $termId) {
          id
          entityType
          entityId
          termId
          preferences
          submittedAt
        }
      }
    `,
      { termId },
    );
    return data.timetablePreferences;
  },

  async getStudentSubjectAdjustments(
    termId: string,
    studentId?: string,
  ): Promise<ApiStudentSubjectAdjustment[]> {
    const data = await fetchGraphQL<{
      studentSubjectAdjustments: ApiStudentSubjectAdjustment[];
    }>(
      `
      query($termId: ID!, $studentId: ID) {
        studentSubjectAdjustments(termId: $termId, studentId: $studentId) {
          studentId
          subjectId
          termId
          isAddition
          reason
        }
      }
    `,
      { termId, ...(studentId ? { studentId } : {}) },
    );
    return data.studentSubjectAdjustments;
  },

  async getCohortAssignments(
    termId: string,
  ): Promise<{ studentId: string; cohortId: string; termId: string }[]> {
    const data = await fetchGraphQL<{
      cohortAssignments: {
        studentId: string;
        cohortId: string;
        termId: string;
      }[];
    }>(
      `
      query($termId: ID!) {
        cohortAssignments(termId: $termId) {
          studentId
          cohortId
          termId
        }
      }
    `,
      { termId },
    );
    return data.cohortAssignments;
  },

  async getCohortEnrollments(
    termId: string,
  ): Promise<{ cohortId: string; subjectId: string; termId: string }[]> {
    const data = await fetchGraphQL<{
      cohortEnrollments: {
        cohortId: string;
        subjectId: string;
        termId: string;
      }[];
    }>(
      `
      query($termId: ID!) {
        cohortEnrollments(termId: $termId) {
          cohortId
          subjectId
          termId
        }
      }
    `,
      { termId },
    );
    return data.cohortEnrollments;
  },

  async getTimetables(termId: string): Promise<ApiTimetable[]> {
    const data = await fetchGraphQL<{ timetables: ApiTimetable[] }>(
      `
      query($termId: ID!) {
        timetables(termId: $termId) {
          id
          termId
          isActive
          assignments {
            id
            cohortId
            subjectId
            instructorId
            roomId
            timeslotId
            isPinned
          }
        }
      }
    `,
      { termId },
    );
    return data.timetables;
  },

  // --- SOLVER REST API INTEGRATION ---

  async createSolverRun(
    termId: string,
    config?: SolverConfigInput,
  ): Promise<{ solver_id: string; status: string }> {
    const response = await fetch("/api/solvers", {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        term_id: termId,
        respect_pins: config?.respect_pins ?? true,
        target_timetable_id: config?.target_timetable_id,
        starting_timetable_id: config?.starting_timetable_id,
        config: {
          population_size: config?.population_size ?? 25,
          max_generations: config?.max_generations ?? 500,
          crossover_probability: config?.crossover_probability ?? 0.5,
          mutation_rate: config?.mutation_rate ?? 0.05,
          instructor_preference_weight:
            config?.instructor_preference_weight ?? 1.0,
          cohort_preference_weight: config?.cohort_preference_weight ?? 1.0,
          cohort_gap_weight: config?.cohort_gap_weight ?? 2.0,
          room_stability_weight: config?.room_stability_weight ?? 0.5,
          instructor_workload_balance_weight:
            config?.instructor_workload_balance_weight ?? 3.0,
        },
      }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(
        errData?.detail?.message ||
        errData?.detail ||
        `Solver initialization failed (${response.status})`,
      );
    }
    return response.json();
  },

  async startSolverRun(solverId: string): Promise<{ status: string }> {
    const response = await fetch(`/api/solvers/${solverId}/start`, {
      method: "POST",
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to start solver execution (${response.status})`);
    }
    return response.json();
  },

  async pauseSolverRun(solverId: string): Promise<{ status: string }> {
    const response = await fetch(`/api/solvers/${solverId}/pause`, {
      method: "POST",
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(
        errData?.detail?.message ||
        errData?.detail ||
        `Failed to pause solver (${response.status})`,
      );
    }
    return response.json();
  },

  async resumeSolverRun(solverId: string): Promise<{ status: string }> {
    const response = await fetch(`/api/solvers/${solverId}/resume`, {
      method: "POST",
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(
        errData?.detail?.message ||
        errData?.detail ||
        `Failed to resume solver (${response.status})`,
      );
    }
    return response.json();
  },

  async cancelSolverRun(solverId: string): Promise<{ status: string }> {
    const response = await fetch(`/api/solvers/${solverId}/cancel`, {
      method: "POST",
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to cancel solver (${response.status})`);
    }
    return response.json();
  },

  async getSolverProgress(solverId: string): Promise<SolverProgressResponse> {
    const response = await fetch(`/api/solvers/${solverId}/progress`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch solver progress (${response.status})`);
    }
    return response.json();
  },

  async deleteSolverRun(solverId: string): Promise<{ status: string }> {
    const response = await fetch(`/api/solvers/${solverId}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to delete solver instance (${response.status})`);
    }
    return response.json();
  },

  // --- MUTATIONS ---

  async createTimetable(termId: string): Promise<ApiTimetable> {
    const data = await fetchGraphQL<{ createTimetable: ApiTimetable }>(
      `
      mutation($termId: ID!) {
        createTimetable(termId: $termId) {
          id
          termId
          isActive
        }
      }
    `,
      { termId },
    );
    return data.createTimetable;
  },

  async cloneTimetable(id: string): Promise<ApiTimetable> {
    const data = await fetchGraphQL<{ cloneTimetable: ApiTimetable }>(
      `
      mutation($id: ID!) {
        cloneTimetable(id: $id) {
          id
          termId
          isActive
          assignments {
            id
            cohortId
            subjectId
            instructorId
            roomId
            timeslotId
            isPinned
          }
        }
      }
    `,
      { id },
    );
    return data.cloneTimetable;
  },

  async deleteTimetable(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteTimetable: boolean }>(
      `
      mutation($id: ID!) {
        deleteTimetable(id: $id)
      }
    `,
      { id },
    );
    return data.deleteTimetable;
  },

  async publishTimetable(id: string): Promise<ApiTimetable> {
    const data = await fetchGraphQL<{ publishTimetable: ApiTimetable }>(
      `
      mutation($id: ID!) {
        publishTimetable(id: $id) {
          id
          termId
          isActive
        }
      }
    `,
      { id },
    );
    return data.publishTimetable;
  },

  async unpublishTimetable(id: string): Promise<ApiTimetable> {
    const data = await fetchGraphQL<{ unpublishTimetable: ApiTimetable }>(
      `
      mutation($id: ID!) {
        unpublishTimetable(id: $id) {
          id
          termId
          isActive
        }
      }
    `,
      { id },
    );
    return data.unpublishTimetable;
  },

  async toggleAssignmentPin(id: string, isPinned: boolean): Promise<boolean> {
    const data = await fetchGraphQL<{ toggleAssignmentPin: boolean }>(
      `
      mutation($id: ID!, $isPinned: Boolean!) {
        toggleAssignmentPin(id: $id, isPinned: $isPinned)
      }
    `,
      { id, isPinned },
    );
    return data.toggleAssignmentPin;
  },

  async updateAssignmentTimeslot(
    id: string,
    dayOfWeek: number,
    slotIndex: number,
  ): Promise<boolean> {
    const data = await fetchGraphQL<{ updateAssignmentTimeslot: boolean }>(
      `
      mutation($id: ID!, $dayOfWeek: Int!, $slotIndex: Int!) {
        updateAssignmentTimeslot(id: $id, dayOfWeek: $dayOfWeek, slotIndex: $slotIndex)
      }
    `,
      { id, dayOfWeek, slotIndex },
    );
    return data.updateAssignmentTimeslot;
  },

  async createTimetableAssignment(input: {
    timetableId: string;
    cohortId: string;
    subjectId: string;
    instructorId: string;
    roomId: string;
    dayOfWeek: number;
    slotIndex: number;
    isPinned?: boolean;
  }): Promise<ApiTimetableAssignment> {
    const data = await fetchGraphQL<{
      createTimetableAssignment: ApiTimetableAssignment;
    }>(
      `
      mutation(
        $timetableId: ID!,
        $cohortId: ID!,
        $subjectId: ID!,
        $instructorId: ID!,
        $roomId: ID!,
        $dayOfWeek: Int!,
        $slotIndex: Int!,
        $isPinned: Boolean!
      ) {
        createTimetableAssignment(
          timetableId: $timetableId,
          cohortId: $cohortId,
          subjectId: $subjectId,
          instructorId: $instructorId,
          roomId: $roomId,
          dayOfWeek: $dayOfWeek,
          slotIndex: $slotIndex,
          isPinned: $isPinned
        ) {
          id
          cohortId
          subjectId
          instructorId
          roomId
          timeslotId
          isPinned
        }
      }
    `,
      { ...input, isPinned: input.isPinned ?? true },
    );
    return data.createTimetableAssignment;
  },

  async updateAssignmentDetails(input: {
    id: string;
    dayOfWeek?: number;
    slotIndex?: number;
    roomId?: string;
    instructorId?: string;
    isPinned?: boolean;
  }): Promise<boolean> {
    const data = await fetchGraphQL<{ updateAssignmentDetails: boolean }>(
      `
      mutation(
        $id: ID!,
        $dayOfWeek: Int,
        $slotIndex: Int,
        $roomId: ID,
        $instructorId: ID,
        $isPinned: Boolean
      ) {
        updateAssignmentDetails(
          id: $id,
          dayOfWeek: $dayOfWeek,
          slotIndex: $slotIndex,
          roomId: $roomId,
          instructorId: $instructorId,
          isPinned: $isPinned
        )
      }
    `,
      input,
    );
    return data.updateAssignmentDetails;
  },

  async swapAssignmentTimeslots(idA: string, idB: string): Promise<boolean> {
    const data = await fetchGraphQL<{ swapAssignmentTimeslots: boolean }>(
      `
      mutation($idA: ID!, $idB: ID!) {
        swapAssignmentTimeslots(idA: $idA, idB: $idB)
      }
    `,
      { idA, idB },
    );
    return data.swapAssignmentTimeslots;
  },

  async deleteTimetableAssignment(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteTimetableAssignment: boolean }>(
      `
      mutation($id: ID!) {
        deleteTimetableAssignment(id: $id)
      }
    `,
      { id },
    );
    return data.deleteTimetableAssignment;
  },

  async clearTimetableAssignments(timetableId: string): Promise<boolean> {
    const data = await fetchGraphQL<{ clearTimetableAssignments: boolean }>(
      `
      mutation($timetableId: ID!) {
        clearTimetableAssignments(timetableId: $timetableId)
      }
    `,
      { timetableId },
    );
    return data.clearTimetableAssignments;
  },

  async createModality(label: string): Promise<ApiModality> {
    const data = await fetchGraphQL<{ createModality: ApiModality }>(
      `
      mutation($label: String!) {
        createModality(label: $label) {
          id
          label
        }
      }
    `,
      { label },
    );
    return data.createModality;
  },

  async deleteModality(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteModality: boolean }>(
      `
      mutation($id: ID!) {
        deleteModality(id: $id)
      }
    `,
      { id },
    );
    return data.deleteModality;
  },

  async createTimeslot(
    dayOfWeek: number,
    slotIndex: number,
    startTime?: string,
    endTime?: string,
  ): Promise<ApiTimeslot> {
    const data = await fetchGraphQL<{ createTimeslot: ApiTimeslot }>(
      `
      mutation($dayOfWeek: Int!, $slotIndex: Int!, $startTime: String, $endTime: String) {
        createTimeslot(dayOfWeek: $dayOfWeek, slotIndex: $slotIndex, startTime: $startTime, endTime: $endTime) {
          id
          dayOfWeek
          slotIndex
          startTime
          endTime
        }
      }
    `,
      { dayOfWeek, slotIndex, startTime, endTime },
    );
    return data.createTimeslot;
  },

  async updateTimeslot(
    id: string,
    dayOfWeek?: number,
    slotIndex?: number,
    startTime?: string,
    endTime?: string,
  ): Promise<ApiTimeslot> {
    const data = await fetchGraphQL<{ updateTimeslot: ApiTimeslot }>(
      `
      mutation($id: ID!, $dayOfWeek: Int, $slotIndex: Int, $startTime: String, $endTime: String) {
        updateTimeslot(id: $id, dayOfWeek: $dayOfWeek, slotIndex: $slotIndex, startTime: $startTime, endTime: $endTime) {
          id
          dayOfWeek
          slotIndex
          startTime
          endTime
        }
      }
    `,
      { id, dayOfWeek, slotIndex, startTime, endTime },
    );
    return data.updateTimeslot;
  },

  async deleteTimeslot(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteTimeslot: boolean }>(
      `
      mutation($id: ID!) {
        deleteTimeslot(id: $id)
      }
    `,
      { id },
    );
    return data.deleteTimeslot;
  },

  async syncTimeslots(
    slots: Array<{
      id?: string;
      dayOfWeek: number;
      slotIndex: number;
      startTime: string;
      endTime: string;
    }>,
  ): Promise<{
    timeslots: ApiTimeslot[];
    removedAssignments: number;
    removedBlockedSlots: number;
  }> {
    const data = await fetchGraphQL<{
      syncTimeslots: {
        timeslots: ApiTimeslot[];
        removedAssignments: number;
        removedBlockedSlots: number;
      };
    }>(
      `
      mutation($slots: [TimeslotSyncInput!]!) {
        syncTimeslots(slots: $slots) {
          timeslots {
            id
            dayOfWeek
            slotIndex
            startTime
            endTime
          }
          removedAssignments
          removedBlockedSlots
        }
      }
    `,
      { slots },
    );
    return data.syncTimeslots;
  },

  async createRoom(code: string, modalityId: string): Promise<ApiRoom> {
    const data = await fetchGraphQL<{ createRoom: ApiRoom }>(
      `
      mutation($code: String!, $modalityId: ID!) {
        createRoom(code: $code, modalityId: $modalityId) {
          id
          code
          modalityId
        }
      }
    `,
      { code, modalityId },
    );
    return data.createRoom;
  },

  async updateRoom(
    id: string,
    code?: string,
    modalityId?: string,
  ): Promise<ApiRoom> {
    const data = await fetchGraphQL<{ updateRoom: ApiRoom }>(
      `
      mutation($id: ID!, $code: String, $modalityId: ID) {
        updateRoom(id: $id, code: $code, modalityId: $modalityId) {
          id
          code
          modalityId
        }
      }
    `,
      { id, code, modalityId },
    );
    return data.updateRoom;
  },

  async deleteRoom(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteRoom: boolean }>(
      `
      mutation($id: ID!) {
        deleteRoom(id: $id)
      }
    `,
      { id },
    );
    return data.deleteRoom;
  },

  async setRoomBlockedTimeslots(
    termId: string,
    roomId: string,
    timeslotIds: string[],
  ): Promise<Array<{ timeslotId: string }>> {
    const data = await fetchGraphQL<{
      setRoomBlockedTimeslots: Array<{ timeslotId: string }>;
    }>(
      `
      mutation($termId: ID!, $roomId: ID!, $timeslotIds: [ID!]!) {
        setRoomBlockedTimeslots(termId: $termId, roomId: $roomId, timeslotIds: $timeslotIds) {
          timeslotId
        }
      }
    `,
      { termId, roomId, timeslotIds },
    );
    return data.setRoomBlockedTimeslots;
  },

  async createSubject(
    code: string,
    description: string,
    units: number,
    modalityId: string,
  ): Promise<ApiSubject> {
    const data = await fetchGraphQL<{ createSubject: ApiSubject }>(
      `
      mutation($code: String!, $description: String!, $units: Int!, $modalityId: ID!) {
        createSubject(code: $code, description: $description, units: $units, modalityId: $modalityId) {
          id
          code
          description
          units
          modalityId
        }
      }
    `,
      { code, description, units, modalityId },
    );
    return data.createSubject;
  },

  async updateSubject(input: {
    id: string;
    code?: string;
    description?: string;
    units?: number;
    modalityId?: string;
  }): Promise<ApiSubject> {
    const data = await fetchGraphQL<{ updateSubject: ApiSubject }>(
      `
      mutation($id: ID!, $code: String, $description: String, $units: Int, $modalityId: ID) {
        updateSubject(id: $id, code: $code, description: $description, units: $units, modalityId: $modalityId) {
          id
          code
          description
          units
          modalityId
        }
      }
    `,
      input,
    );
    return data.updateSubject;
  },

  async deleteSubject(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteSubject: boolean }>(
      `
      mutation($id: ID!) {
        deleteSubject(id: $id)
      }
    `,
      { id },
    );
    return data.deleteSubject;
  },

  async createInstructor(input: {
    firstName: string;
    lastName: string;
    employmentType: string;
    maxUnits: number;
    email?: string;
    middleName?: string;
    provisionAccount?: boolean;
  }): Promise<ApiInstructor> {
    const data = await fetchGraphQL<{ createInstructor: ApiInstructor }>(
      `
      mutation(
        $firstName: String!,
        $lastName: String!,
        $employmentType: String!,
        $maxUnits: Int!,
        $email: String,
        $middleName: String,
        $provisionAccount: Boolean
      ) {
        createInstructor(
          firstName: $firstName,
          lastName: $lastName,
          employmentType: $employmentType,
          maxUnits: $maxUnits,
          email: $email,
          middleName: $middleName,
          provisionAccount: $provisionAccount
        ) {
          id
          firstName
          lastName
          email
          employmentType
          maxUnits
          accountStatus
          inviteEmailStatus
        }
      }
    `,
      input,
    );
    return data.createInstructor;
  },

  async updateInstructor(input: {
    id: string;
    firstName?: string;
    lastName?: string;
    middleName?: string;
    suffix?: string;
    email?: string;
    employmentType?: string;
    maxUnits?: number;
  }): Promise<ApiInstructor> {
    const data = await fetchGraphQL<{ updateInstructor: ApiInstructor }>(
      `
      mutation(
        $id: ID!,
        $firstName: String,
        $lastName: String,
        $middleName: String,
        $suffix: String,
        $email: String,
        $employmentType: String,
        $maxUnits: Int
      ) {
        updateInstructor(
          id: $id,
          firstName: $firstName,
          lastName: $lastName,
          middleName: $middleName,
          suffix: $suffix,
          email: $email,
          employmentType: $employmentType,
          maxUnits: $maxUnits
        ) {
          id
          firstName
          lastName
          email
          employmentType
          maxUnits
          accountStatus
          inviteEmailStatus
        }
      }
    `,
      input,
    );
    return data.updateInstructor;
  },

  async deleteInstructor(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteInstructor: boolean }>(
      `
      mutation($id: ID!) {
        deleteInstructor(id: $id)
      }
    `,
      { id },
    );
    return data.deleteInstructor;
  },

  async assignInstructorSubject(
    instructorId: string,
    subjectId: string,
  ): Promise<boolean> {
    const data = await fetchGraphQL<{ assignInstructorSubject: boolean }>(
      `
      mutation($instructorId: ID!, $subjectId: ID!) {
        assignInstructorSubject(instructorId: $instructorId, subjectId: $subjectId)
      }
    `,
      { instructorId, subjectId },
    );
    return data.assignInstructorSubject;
  },

  async unassignInstructorSubject(
    instructorId: string,
    subjectId: string,
  ): Promise<boolean> {
    const data = await fetchGraphQL<{ unassignInstructorSubject: boolean }>(
      `
      mutation($instructorId: ID!, $subjectId: ID!) {
        unassignInstructorSubject(instructorId: $instructorId, subjectId: $subjectId)
      }
    `,
      { instructorId, subjectId },
    );
    return data.unassignInstructorSubject;
  },

  async setInstructorBlockedTimeslots(
    termId: string,
    instructorId: string,
    timeslotIds: string[],
  ): Promise<Array<{ timeslotId: string }>> {
    const data = await fetchGraphQL<{
      setInstructorBlockedTimeslots: Array<{ timeslotId: string }>;
    }>(
      `
      mutation($termId: ID!, $instructorId: ID!, $timeslotIds: [ID!]!) {
        setInstructorBlockedTimeslots(termId: $termId, instructorId: $instructorId, timeslotIds: $timeslotIds) {
          timeslotId
        }
      }
    `,
      { termId, instructorId, timeslotIds },
    );
    return data.setInstructorBlockedTimeslots;
  },

  async createCohort(code: string): Promise<ApiCohort> {
    const data = await fetchGraphQL<{ createCohort: ApiCohort }>(
      `
      mutation($code: String!) {
        createCohort(code: $code) {
          id
          code
        }
      }
    `,
      { code },
    );
    return data.createCohort;
  },

  async updateCohort(id: string, code: string): Promise<ApiCohort> {
    const data = await fetchGraphQL<{ updateCohort: ApiCohort }>(
      `
      mutation($id: ID!, $code: String!) {
        updateCohort(id: $id, code: $code) {
          id
          code
        }
      }
    `,
      { id, code },
    );
    return data.updateCohort;
  },

  async deleteCohort(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteCohort: boolean }>(
      `
      mutation($id: ID!) {
        deleteCohort(id: $id)
      }
    `,
      { id },
    );
    return data.deleteCohort;
  },

  async createStudent(input: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
    middleName?: string;
    suffix?: string;
    termId?: string;
    cohortId?: string;
    provisionAccount?: boolean;
    isIrregular?: boolean;
  }): Promise<ApiStudent> {
    const data = await fetchGraphQL<{ createStudent: ApiStudent }>(
      `
      mutation(
        $id: ID!,
        $firstName: String!,
        $lastName: String!,
        $email: String,
        $middleName: String,
        $suffix: String,
        $termId: ID,
        $cohortId: ID,
        $provisionAccount: Boolean,
        $isIrregular: Boolean
      ) {
        createStudent(
          id: $id,
          firstName: $firstName,
          lastName: $lastName,
          email: $email,
          middleName: $middleName,
          suffix: $suffix,
          termId: $termId,
          cohortId: $cohortId,
          provisionAccount: $provisionAccount,
          isIrregular: $isIrregular
        ) {
          id
          firstName
          middleName
          lastName
          suffix
          email
          accountStatus
          inviteEmailStatus
          isIrregular
        }
      }
    `,
      input,
    );
    return data.createStudent;
  },

  async updateStudent(input: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    middleName?: string;
    suffix?: string;
    isIrregular?: boolean;
    termId?: string;
    cohortId?: string;
  }): Promise<ApiStudent> {
    const data = await fetchGraphQL<{ updateStudent: ApiStudent }>(
      `
      mutation(
        $id: ID!,
        $firstName: String,
        $lastName: String,
        $email: String,
        $middleName: String,
        $suffix: String,
        $isIrregular: Boolean,
        $termId: ID,
        $cohortId: ID
      ) {
        updateStudent(
          id: $id,
          firstName: $firstName,
          lastName: $lastName,
          email: $email,
          middleName: $middleName,
          suffix: $suffix,
          isIrregular: $isIrregular,
          termId: $termId,
          cohortId: $cohortId
        ) {
          id
          firstName
          middleName
          lastName
          suffix
          email
          accountStatus
          inviteEmailStatus
          isIrregular
        }
      }
    `,
      input,
    );
    return data.updateStudent;
  },

  async deleteStudent(id: string): Promise<boolean> {
    const data = await fetchGraphQL<{ deleteStudent: boolean }>(
      `
      mutation($id: ID!) {
        deleteStudent(id: $id)
      }
    `,
      { id },
    );
    return data.deleteStudent;
  },

  async assignCohortStudent(
    termId: string,
    studentId: string,
    cohortId: string,
  ): Promise<{ studentId: string; cohortId: string; termId: string }> {
    const data = await fetchGraphQL<{
      assignCohortStudent: {
        studentId: string;
        cohortId: string;
        termId: string;
      };
    }>(
      `
      mutation($termId: ID!, $studentId: ID!, $cohortId: ID!) {
        assignCohortStudent(termId: $termId, studentId: $studentId, cohortId: $cohortId) {
          studentId
          cohortId
          termId
        }
      }
    `,
      { termId, studentId, cohortId },
    );
    return data.assignCohortStudent;
  },

  async bulkAssignCohortStudents(
    termId: string,
    cohortId: string,
    studentIds: string[],
  ): Promise<{ studentId: string; cohortId: string; termId: string }[]> {
    const data = await fetchGraphQL<{
      bulkAssignCohortStudents: {
        studentId: string;
        cohortId: string;
        termId: string;
      }[];
    }>(
      `
      mutation($termId: ID!, $cohortId: ID!, $studentIds: [ID!]!) {
        bulkAssignCohortStudents(termId: $termId, cohortId: $cohortId, studentIds: $studentIds) {
          studentId
          cohortId
          termId
        }
      }
    `,
      { termId, cohortId, studentIds },
    );
    return data.bulkAssignCohortStudents;
  },

  async unassignCohortStudent(
    termId: string,
    studentId: string,
  ): Promise<boolean> {
    const data = await fetchGraphQL<{ unassignCohortStudent: boolean }>(
      `
      mutation($termId: ID!, $studentId: ID!) {
        unassignCohortStudent(termId: $termId, studentId: $studentId)
      }
    `,
      { termId, studentId },
    );
    return data.unassignCohortStudent;
  },

  async enrollCohortSubject(
    termId: string,
    cohortId: string,
    subjectId: string,
  ): Promise<{ cohortId: string; subjectId: string; termId: string }> {
    const data = await fetchGraphQL<{
      enrollCohortSubject: {
        cohortId: string;
        subjectId: string;
        termId: string;
      };
    }>(
      `
      mutation($termId: ID!, $cohortId: ID!, $subjectId: ID!) {
        enrollCohortSubject(termId: $termId, cohortId: $cohortId, subjectId: $subjectId) {
          cohortId
          subjectId
          termId
        }
      }
    `,
      { termId, cohortId, subjectId },
    );
    return data.enrollCohortSubject;
  },

  async unenrollCohortSubject(
    termId: string,
    cohortId: string,
    subjectId: string,
  ): Promise<boolean> {
    const data = await fetchGraphQL<{ unenrollCohortSubject: boolean }>(
      `
      mutation($termId: ID!, $cohortId: ID!, $subjectId: ID!) {
        unenrollCohortSubject(termId: $termId, cohortId: $cohortId, subjectId: $subjectId)
      }
    `,
      { termId, cohortId, subjectId },
    );
    return data.unenrollCohortSubject;
  },

  async adjustStudentEnrollment(
    termId: string,
    studentId: string,
    subjectId: string,
    isAddition: boolean,
    reason?: string,
  ): Promise<ApiStudentSubjectAdjustment> {
    const data = await fetchGraphQL<{
      adjustStudentEnrollment: ApiStudentSubjectAdjustment;
    }>(
      `
      mutation(
        $termId: ID!,
        $studentId: ID!,
        $subjectId: ID!,
        $isAddition: Boolean!,
        $reason: String
      ) {
        adjustStudentEnrollment(
          termId: $termId,
          studentId: $studentId,
          subjectId: $subjectId,
          isAddition: $isAddition,
          reason: $reason
        ) {
          studentId
          subjectId
          termId
          isAddition
          reason
        }
      }
    `,
      { termId, studentId, subjectId, isAddition, reason },
    );
    return data.adjustStudentEnrollment;
  },

  async deleteStudentSubjectAdjustment(
    termId: string,
    studentId: string,
    subjectId: string,
  ): Promise<boolean> {
    const data = await fetchGraphQL<{
      deleteStudentSubjectAdjustment: boolean;
    }>(
      `
      mutation($termId: ID!, $studentId: ID!, $subjectId: ID!) {
        deleteStudentSubjectAdjustment(termId: $termId, studentId: $studentId, subjectId: $subjectId)
      }
    `,
      { termId, studentId, subjectId },
    );
    return data.deleteStudentSubjectAdjustment;
  },

  async enrollIrregularSubject(
    termId: string,
    studentId: string,
    subjectId: string,
    enroll: boolean = true,
  ): Promise<boolean> {
    const data = await fetchGraphQL<{
      enrollIrregularSubject: boolean;
    }>(
      `
      mutation(
        $termId: ID!,
        $studentId: ID!,
        $subjectId: ID!,
        $enroll: Boolean!
      ) {
        enrollIrregularSubject(
          termId: $termId,
          studentId: $studentId,
          subjectId: $subjectId,
          enroll: $enroll
        )
      }
    `,
      { termId, studentId, subjectId, enroll },
    );
    return data.enrollIrregularSubject;
  },

  async createTerm(
    name: string,
    startDate: string,
    endDate: string,
  ): Promise<ApiTerm> {
    const data = await fetchGraphQL<{ createTerm: ApiTerm }>(
      `
      mutation($name: String!, $startDate: String!, $endDate: String!) {
        createTerm(name: $name, startDate: $startDate, endDate: $endDate) {
          id
          name
          startDate
          endDate
        }
      }
    `,
      { name, startDate, endDate },
    );
    return data.createTerm;
  },

  async savePreferences(
    termId: string,
    entityId: string,
    entityType: "instructor" | "student",
    dayRatings: Array<{ day: number; score: number }>,
    slotRatings: Array<{ slot_id: number; score: number }>,
    gapDesire: number,
    deadDaysDesire?: number,
  ) {
    const data = await fetchGraphQL<{ savePreferences: any }>(
      `
      mutation(
        $termId: ID!,
        $entityId: ID!,
        $entityType: String!,
        $dayRatings: JSON!,
        $slotRatings: JSON!,
        $gapDesire: Int!,
        $deadDaysDesire: Int
      ) {
        savePreferences(
          termId: $termId,
          entityId: $entityId,
          entityType: $entityType,
          dayRatings: $dayRatings,
          slotRatings: $slotRatings,
          gapDesire: $gapDesire,
          deadDaysDesire: $deadDaysDesire
        ) {
          id
          entityId
          entityType
        }
      }
    `,
      {
        termId,
        entityId,
        entityType,
        dayRatings,
        slotRatings,
        gapDesire,
        deadDaysDesire,
      },
    );
    return data.savePreferences;
  },

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const response = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "Failed to update password");
    }
    return response.json();
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const response = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "Password recovery request failed");
    }
    return response.json();
  },

  async validateActionToken(token: string): Promise<{
    valid: boolean;
    purpose?: string;
    email?: string;
    full_name?: string;
    role?: string;
    detail?: string;
  }> {
    const response = await fetch(
      `/api/auth/action-token/validate?token=${encodeURIComponent(token)}`,
    );
    if (!response.ok) {
      throw new Error("Unable to verify activation link");
    }
    return response.json();
  },

  async activateAccount(
    token: string,
    newPassword: string,
  ): Promise<{
    access_token: string;
    token_type: string;
    user: {
      id: string;
      email: string;
      full_name: string;
      role: string;
      is_verified: boolean;
      must_change_password?: boolean;
      is_irregular?: boolean;
    };
  }> {
    const response = await fetch("/api/auth/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, new_password: newPassword }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "Account activation failed");
    }
    return response.json();
  },

  async resendAccountInvite(
    role: "instructor" | "student",
    entityId: string,
  ): Promise<{
    status: string;
    account_status: AccountStatus;
    email_status: string;
    message: string;
  }> {
    const response = await fetch("/api/auth/admin/resend-invite", {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ role, entity_id: entityId }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "Failed to send activation email");
    }
    return response.json();
  },

  async getAdminEmailStatus(): Promise<{
    mode: "smtp" | "console";
    provider: string;
    smtp_host: string | null;
    smtp_port: number;
    use_tls: boolean;
    use_ssl: boolean;
    from_email: string;
    frontend_url: string;
    credentials_configured: boolean;
  }> {
    const response = await fetch("/api/auth/admin/email-status", {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "Failed to load email settings");
    }
    return response.json();
  },

  async sendAdminTestEmail(toEmail?: string): Promise<{
    status: "sent" | "logged" | "failed";
    mode: string;
    to_email: string;
    detail: string;
  }> {
    const response = await fetch("/api/auth/admin/test-email", {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(toEmail ? { to_email: toEmail } : {}),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "Failed to send test email");
    }
    return response.json();
  },

  async getMe(
    token: string,
  ): Promise<{
    id: string;
    email: string;
    full_name: string;
    role: string;
    must_change_password?: boolean;
    is_irregular?: boolean;
  }> {
    const response = await fetch("/api/auth/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      throw new Error("Invalid or expired session token");
    }
    return response.json();
  },

  async aiDiagnose(payload: {
    term_id?: string | undefined;
    error_message?: string | undefined;
    generation?: number | undefined;
    best_energy?: number | undefined;
    hard_violations?: number | undefined;
    stagnation?: number | undefined;
    weights?: Record<string, number> | undefined;
  }): Promise<{ analysis: string }> {
    const response = await fetch("/api/ai/diagnose", {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "AI diagnosis failed");
    }
    return response.json();
  },

  async aiChat(payload: {
    message: string;
    term_id?: string | undefined;
    history?: Array<{ role: string; text: string }>;
  }): Promise<{ reply: string; sources?: string[] }> {
    const response = await fetch("/api/ai/chat", {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.detail || "Kairos AI helper is unavailable");
    }
    return response.json();
  },
};
