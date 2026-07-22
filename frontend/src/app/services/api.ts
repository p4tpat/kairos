/**
 * Kairos API Client Service
 * Handles interaction with FastAPI backend & Strawberry GraphQL endpoint.
 */

const GRAPHQL_ENDPOINT = "/api/graphql";

async function fetchGraphQL<T = any>(
  query: string,
  variables?: Record<string, any>,
): Promise<T> {
  try {
    const response = await fetch(GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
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
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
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
  cohort_gap_weight?: number;
  room_stability_weight?: number;
  target_timetable_id?: string | undefined;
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
  timetable_id?: string;
  best_schedule?: any;
}

export const api = {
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

  async getCohorts(termId: string): Promise<ApiCohort[]> {
    const data = await fetchGraphQL<{ cohorts: ApiCohort[] }>(
      `
      query($termId: ID!) {
        cohorts(termId: $termId) {
          id
          code
        }
      }
    `,
      { termId },
    );
    return data.cohorts;
  },

  async getStudents(termId: string): Promise<ApiStudent[]> {
    const data = await fetchGraphQL<{ students: ApiStudent[] }>(
      `
      query($termId: ID!) {
        students(termId: $termId) {
          id
          firstName
          lastName
          email
        }
      }
    `,
      { termId },
    );
    return data.students;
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        term_id: termId,
        target_timetable_id: config?.target_timetable_id,
        config: {
          population_size: config?.population_size ?? 10,
          max_generations: config?.max_generations ?? 500,
          crossover_probability: config?.crossover_probability ?? 0.5,
          mutation_rate: config?.mutation_rate ?? 0.05,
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
    });
    if (!response.ok) {
      throw new Error(`Failed to start solver execution (${response.status})`);
    }
    return response.json();
  },

  async getSolverProgress(solverId: string): Promise<SolverProgressResponse> {
    const response = await fetch(`/api/solvers/${solverId}/progress`);
    if (!response.ok) {
      throw new Error(`Failed to fetch solver progress (${response.status})`);
    }
    return response.json();
  },

  async deleteSolverRun(solverId: string): Promise<{ status: string }> {
    const response = await fetch(`/api/solvers/${solverId}`, {
      method: "DELETE",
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

  async createSubject(
    code: string,
    description: string,
    units: number,
    modalityId: string,
  ): Promise<ApiSubject> {
    const data = await fetchGraphQL<{ createSubject: ApiSubject }>(
      `
      mutation($code: String!, $description: String!, $units: Int!, $modalityId: ID!) {
        createSubject(code: $code, description: $description, units: units, modalityId: $modalityId) {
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
  }): Promise<ApiInstructor> {
    const data = await fetchGraphQL<{ createInstructor: ApiInstructor }>(
      `
      mutation(
        $firstName: String!,
        $lastName: String!,
        $employmentType: String!,
        $maxUnits: Int!,
        $email: String,
        $middleName: String
      ) {
        createInstructor(
          firstName: $firstName,
          lastName: $lastName,
          employmentType: $employmentType,
          maxUnits: $maxUnits,
          email: $email,
          middleName: $middleName
        ) {
          id
          firstName
          lastName
          email
          employmentType
          maxUnits
        }
      }
    `,
      input,
    );
    return data.createInstructor;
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
  ) {
    const data = await fetchGraphQL<{ savePreferences: any }>(
      `
      mutation(
        $termId: ID!,
        $entityId: ID!,
        $entityType: String!,
        $dayRatings: JSON!,
        $slotRatings: JSON!,
        $gapDesire: Int!
      ) {
        savePreferences(
          termId: $termId,
          entityId: $entityId,
          entityType: $entityType,
          dayRatings: $dayRatings,
          slotRatings: $slotRatings,
          gapDesire: $gapDesire
        ) {
          id
          entityId
          entityType
        }
      }
    `,
      { termId, entityId, entityType, dayRatings, slotRatings, gapDesire },
    );
    return data.savePreferences;
  },

  async getMe(
    token: string,
  ): Promise<{ id: string; email: string; full_name: string; role: string }> {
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
};
