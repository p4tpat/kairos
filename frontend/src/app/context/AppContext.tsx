import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from "react";
import { toast } from "sonner";
import {
  api,
  AccountStatus,
  ApiInstructor,
  ApiTimeslot,
  ApiTimetable,
  ApiTimetablePreference,
  ApiStudentSubjectAdjustment,
} from "../services/api";
import { ALL_DAY_NAMES, SLOT_NAMES } from "../utils/scheduleGrid";

export type UserProfile = {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "instructor" | "student";
  is_irregular?: boolean;
};

export type Modality = {
  id: string;
  name: string;
  code: string;
  description: string;
};

export type Subject = {
  id: string;
  sectionId: string;
  name: string;
  code: string;
  isLab: boolean;
  units: number;
  modalityId?: string | undefined;
  modalityLabel?: string | undefined;
  category: "General Education" | "Specialized Education";
  cohortIds?: string[] | undefined;
};

export type Section = {
  id: string;
  name: string;
  yearLevel: string;
  course: string;
};

export type PreferencesAnswers = {
  workDays: Record<string, boolean>; // e.g. 'Monday': true
  timeOfDay: Record<string, boolean>; // e.g. 'Morning': true
  gapMinimization: Record<string, boolean>; // 'Minimize Dead Hours': true
  weights?:
    | {
        workDays: Record<string, number>;
        timeOfDay: Record<string, number>;
        gapMinimization: Record<string, number>;
      }
    | undefined;
};

export type Student = {
  id: string;
  sectionId: string;
  name: string;
  email: string;
  accountStatus?: AccountStatus | undefined;
  isIrregular?: boolean;
  preferencesFilled: boolean;
  preferences?: PreferencesAnswers | undefined;
};

export type Instructor = {
  id: string;
  name: string;
  email: string;
  type: "Full-time" | "Part-time";
  maxUnits?: number | undefined;
  category: "General Education" | "Specialized Education";
  subjectIds: string[];
  availability?: Record<string, boolean> | undefined;
  accountStatus?: AccountStatus | undefined;
  preferencesFilled: boolean;
  preferences?: PreferencesAnswers | undefined;
};

export type Room = {
  id: string;
  name: string;
  type: string;
  modalityId?: string | undefined;
  modalityLabel?: string | undefined;
  availability: Record<string, boolean>;
};

export type AcademicTerm = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  instancesCount: number;
  status: "Published" | "Draft" | "Archived";
};

function notifyOnboardingFeedback(
  entityLabel: string,
  name: string,
  email: string | undefined,
  accountStatus?: AccountStatus,
  inviteEmailStatus?: string | null,
) {
  if (accountStatus === "pending") {
    if (inviteEmailStatus === "sent") {
      toast.success(
        `${entityLabel} "${name}" added and activation email sent to ${email}.`,
      );
      return;
    }
    if (inviteEmailStatus === "failed") {
      toast.warning(
        `${entityLabel} "${name}" saved, but email delivery failed. Check SMTP settings and click Resend Invite.`,
      );
      return;
    }
    toast.success(
      `${entityLabel} "${name}" added (pending activation). Inspect backend logs for the one-time setup link.`,
    );
    return;
  }
  toast.success(`${entityLabel} "${name}" added.`);
}

function parseCohortMeta(code: string): { yearLevel: string; course: string } {
  const upper = code.toUpperCase();
  const yearMatch = upper.match(/(\d)/);
  const yearNum = yearMatch?.[1] ? Number(yearMatch[1]) : 1;
  const ordinal =
    yearNum === 1
      ? "1st Year"
      : yearNum === 2
        ? "2nd Year"
        : yearNum === 3
          ? "3rd Year"
          : `${yearNum}th Year`;

  let course = "BS Computer Science";
  if (upper.includes("IT") || upper.includes("BSIT")) {
    course = "BS Information Technology";
  } else if (upper.includes("IS") || upper.includes("BSIS")) {
    course = "BS Information Systems";
  } else if (upper.includes("EMC")) {
    course = "BS Entertainment & Multimedia Computing";
  }

  return { yearLevel: ordinal, course };
}

function splitFullName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const clean = fullName.trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) {
    return { firstName: clean || "User", lastName: "Member" };
  }
  const firstName = parts[0] || "User";
  const lastName = parts.slice(1).join(" ");
  return { firstName, lastName };
}

function timeslotToKey(ts: ApiTimeslot): string {
  const dayName = ALL_DAY_NAMES[ts.dayOfWeek] || `Day${ts.dayOfWeek}`;
  return `${dayName}-${ts.slotIndex + 1}`;
}

function parsePreferenceRecord(
  pref?: ApiTimetablePreference,
): PreferencesAnswers | undefined {
  if (!pref || !pref.preferences) return undefined;
  const workDays: Record<string, boolean> = {};
  const workDayWeights: Record<string, number> = {};
  for (const dp of pref.preferences.day_preferences || []) {
    const dayName = ALL_DAY_NAMES[dp.day];
    if (dayName) {
      workDays[dayName] = dp.score > 0;
      workDayWeights[dayName] = dp.score > 0 ? dp.score : 1;
    }
  }

  const timeOfDay: Record<string, boolean> = {};
  const timeOfDayWeights: Record<string, number> = {};
  for (const sp of pref.preferences.slot_preferences || []) {
    const slotName = SLOT_NAMES[sp.slot_id] || `Slot ${sp.slot_id + 1}`;
    timeOfDay[slotName] = sp.score > 0;
    timeOfDayWeights[slotName] = sp.score > 0 ? sp.score : 1;
  }

  const gapScore = pref.preferences.gap_minimization ?? 0;
  const deadDaysScore = pref.preferences.dead_days_minimization ?? 0;
  return {
    workDays,
    timeOfDay,
    gapMinimization: {
      "Minimize Dead Hours": gapScore > 0,
      "Minimize Dead Days": deadDaysScore > 0,
    },
    weights: {
      workDays: workDayWeights,
      timeOfDay: timeOfDayWeights,
      gapMinimization: {
        "Minimize Dead Hours": gapScore > 0 ? gapScore : 5,
        "Minimize Dead Days": deadDaysScore > 0 ? deadDaysScore : 5,
      },
    },
  };
}

const GEC_SUBJECT_CODES = new Set([
  "ARTAPPRE",
  "ARTAPRE",
  "ART101",
  "COMM101",
  "CONWORLD",
  "ECON101",
  "ENG102",
  "ETH101",
  "FILIPIN3",
  "FILIPSYC",
  "FILIPWKL",
  "HIST110",
  "LITERSOC",
  "MATH201",
  "MATH202",
  "MICROECO",
  "NSTP002",
  "NSTP0002",
  "NSTPT001",
  "NSTP101",
  "NSTP102",
  "PATHFIT3",
  "PATHFIT4",
  "PE101",
  "PE102",
  "PHIL101",
  "PHYEDU03",
  "POLS101",
  "PSYC101",
  "PURPCOMM",
  "READHIST",
  "SEM101",
  "SOC101",
  "SOCRESGO",
  "UNDESELF",
]);

function isGeneralEducationSubject(code: string): boolean {
  const upper = code.trim().toUpperCase();
  if (GEC_SUBJECT_CODES.has(upper)) return true;
  return (
    upper.startsWith("NSTP") ||
    upper.startsWith("PATHFIT") ||
    upper.startsWith("PHYEDU") ||
    upper.startsWith("FILIP")
  );
}

function resolveModalityId(
  modalities: Modality[],
  isLab: boolean,
  preferredLabel?: string,
): string {
  if (modalities.length === 0) return "";
  if (preferredLabel) {
    const normalized = preferredLabel.trim().toLowerCase();
    const targetName = normalized === "classroom" ? "lecture" : normalized;
    const exactMatch = modalities.find(
      (m) => m.name.toLowerCase() === targetName,
    );
    if (exactMatch) return exactMatch.id;
  }
  const match = modalities.find((m) => {
    const lower = m.name.toLowerCase();
    return isLab
      ? lower.includes("lab") ||
          lower.includes("comp") ||
          lower.includes("studio")
      : lower.includes("lect") || lower.includes("class");
  });
  return match?.id || modalities[0]?.id || "";
}

interface AppState {
  currentUser: UserProfile | undefined;
  setCurrentUser: (user: UserProfile | undefined) => void;
  isLoadingBackend: boolean;
  refreshBackendData: (termIdOverride?: string) => Promise<void>;

  terms: AcademicTerm[];
  activeTerm: AcademicTerm | undefined;
  addTerm: (
    term: Omit<AcademicTerm, "id" | "isActive" | "instancesCount" | "status">,
  ) => Promise<void>;
  setActiveTerm: (termId: string) => void;

  modalities: Modality[];
  addModality: (modality: Omit<Modality, "id">) => Promise<void>;
  deleteModality: (id: string) => Promise<void>;

  timeslots: ApiTimeslot[];
  refreshTimeslots: () => Promise<void>;
  syncScheduleTimeslots: (
    slots: Array<{
      id?: string;
      dayOfWeek: number;
      slotIndex: number;
      startTime: string;
      endTime: string;
    }>,
  ) => Promise<{ removedAssignments: number; removedBlockedSlots: number }>;

  timetables: ApiTimetable[];
  refreshTimetables: (termIdOverride?: string) => Promise<void>;

  studentAdjustments: ApiStudentSubjectAdjustment[];

  sections: Section[];
  subjects: Subject[];
  instructors: Instructor[];
  rooms: Room[];
  students: Student[];
  courses: string[];
  isSchedulePublished: boolean;

  addSection: (section: Omit<Section, "id">) => Promise<void>;
  updateSection: (id: string, updates: Partial<Section>) => Promise<void>;
  deleteSection: (id: string) => Promise<void>;

  addSubject: (subject: Omit<Subject, "id">) => Promise<void>;
  updateSubject: (id: string, updates: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  enrollCohortSubject: (cohortId: string, subjectId: string) => Promise<void>;
  unenrollCohortSubject: (cohortId: string, subjectId: string) => Promise<void>;

  addInstructor: (
    instructor: Omit<Instructor, "id"> & { provisionAccount?: boolean },
  ) => Promise<void>;
  updateInstructor: (id: string, updates: Partial<Instructor>) => Promise<void>;
  deleteInstructor: (id: string) => Promise<void>;

  addRoom: (room: Omit<Room, "id">) => Promise<void>;
  updateRoom: (id: string, updates: Partial<Room>) => Promise<void>;
  deleteRoom: (id: string) => Promise<void>;

  addStudent: (
    student: Omit<Student, "id"> & { id?: string; provisionAccount?: boolean },
  ) => Promise<void>;
  updateStudent: (id: string, updates: Partial<Student>) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  assignStudentsToSection: (
    sectionId: string,
    studentIds: string[],
  ) => Promise<void>;
  unassignStudentFromSection: (studentId: string) => Promise<void>;
  sendAccountInvite: (
    role: "instructor" | "student",
    entityId: string,
  ) => Promise<void>;

  adjustStudentEnrollment: (
    studentId: string,
    subjectId: string,
    isAddition: boolean,
    reason?: string,
  ) => Promise<void>;
  deleteStudentSubjectAdjustment: (
    studentId: string,
    subjectId: string,
  ) => Promise<void>;
  enrollIrregularSubject: (
    studentId: string,
    subjectId: string,
    enroll?: boolean,
  ) => Promise<void>;

  addCourse: (course: string) => void;

  assignSubjectToInstructor: (
    instructorId: string,
    subjectId: string,
  ) => Promise<void>;
  unassignSubjectFromInstructor: (
    instructorId: string,
    subjectId: string,
  ) => Promise<void>;

  toggleRoomAvailability: (roomId: string, slotKey: string) => Promise<void>;
  setRoomBlockedSlots: (
    roomId: string,
    availability: Record<string, boolean>,
  ) => Promise<void>;
  toggleInstructorAvailability: (
    instructorId: string,
    slotKey: string,
  ) => Promise<void>;
  setInstructorBlockedSlots: (
    instructorId: string,
    availability: Record<string, boolean>,
  ) => Promise<void>;

  publishSchedule: (instanceId?: string) => Promise<void>;
  unpublishSchedule: (instanceId?: string) => Promise<void>;

  userRole: "admin" | "instructor" | "student";
  setUserRole: (role: "admin" | "instructor" | "student") => void;

  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
}

const defaultCourses = [
  "BS Computer Science",
  "BS Information Technology",
  "BS Information Systems",
  "BS Entertainment & Multimedia Computing",
];

const defaultState: AppState = {
  currentUser: undefined,
  setCurrentUser: () => {},
  isLoadingBackend: false,
  refreshBackendData: async () => {},
  terms: [],
  activeTerm: undefined,
  addTerm: async () => {},
  setActiveTerm: () => {},
  modalities: [],
  addModality: async () => {},
  deleteModality: async () => {},
  timeslots: [],
  refreshTimeslots: async () => {},
  syncScheduleTimeslots: async () => ({
    removedAssignments: 0,
    removedBlockedSlots: 0,
  }),
  timetables: [],
  refreshTimetables: async () => {},
  studentAdjustments: [],
  sections: [],
  subjects: [],
  instructors: [],
  rooms: [],
  students: [],
  courses: defaultCourses,
  isSchedulePublished: false,
  userRole: "admin",
  setUserRole: () => {},
  addSection: async () => {},
  updateSection: async () => {},
  deleteSection: async () => {},
  addSubject: async () => {},
  updateSubject: async () => {},
  deleteSubject: async () => {},
  enrollCohortSubject: async () => {},
  unenrollCohortSubject: async () => {},
  addInstructor: async () => {},
  updateInstructor: async () => {},
  deleteInstructor: async () => {},
  addRoom: async () => {},
  updateRoom: async () => {},
  deleteRoom: async () => {},
  addStudent: async () => {},
  updateStudent: async () => {},
  deleteStudent: async () => {},
  assignStudentsToSection: async () => {},
  unassignStudentFromSection: async () => {},
  sendAccountInvite: async () => {},
  adjustStudentEnrollment: async () => {},
  deleteStudentSubjectAdjustment: async () => {},
  enrollIrregularSubject: async () => {},
  addCourse: () => {},
  assignSubjectToInstructor: async () => {},
  unassignSubjectFromInstructor: async () => {},
  toggleRoomAvailability: async () => {},
  setRoomBlockedSlots: async () => {},
  toggleInstructorAvailability: async () => {},
  setInstructorBlockedSlots: async () => {},
  publishSchedule: async () => {},
  unpublishSchedule: async () => {},
  theme: "light",
  setTheme: () => {},
};

export const AppContext = createContext<AppState>(defaultState);

interface AppThemeState {
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
}

const AppThemeContext = createContext<AppThemeState>({
  theme: "light",
  setTheme: () => {},
});

interface AppShellState {
  currentUser: UserProfile | undefined;
  userRole: "admin" | "instructor" | "student";
  activeTerm: AcademicTerm | undefined;
  timetables: ApiTimetable[];
  isSchedulePublished: boolean;
  isLoadingBackend: boolean;
}

const AppShellContext = createContext<AppShellState>({
  currentUser: undefined,
  userRole: "admin",
  activeTerm: undefined,
  timetables: [],
  isSchedulePublished: false,
  isLoadingBackend: false,
});

export const useAppTheme = () => useContext(AppThemeContext);
export const useAppShellState = () => useContext(AppShellContext);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | undefined>(
    undefined,
  );
  const [isLoadingBackend, setIsLoadingBackend] = useState(false);
  const [modalities, setModalities] = useState<Modality[]>([]);
  const [timeslots, setTimeslots] = useState<ApiTimeslot[]>([]);
  const [timetables, setTimetables] = useState<ApiTimetable[]>([]);
  const [studentAdjustments, setStudentAdjustments] = useState<
    ApiStudentSubjectAdjustment[]
  >([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<string[]>(defaultState.courses);
  const [isSchedulePublished, setIsSchedulePublished] = useState(
    defaultState.isSchedulePublished,
  );
  const [userRole, setUserRole] = useState<"admin" | "instructor" | "student">(
    defaultState.userRole,
  );
  const [theme, setThemeState] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("kairos_theme");
      if (saved === "light" || saved === "dark") return saved;
    }
    return "dark";
  });
  const [terms, setTerms] = useState<AcademicTerm[]>([]);

  const selectedTermIdRef = useRef<string | undefined>(undefined);

  const loadTermData = useCallback(
    async (
      termId: string,
      loadedTimeslots: ApiTimeslot[],
      loadedModalities: Modality[],
      rawRooms: Array<{ id: string; code: string; modalityId: string }>,
      rawSubjects: Array<{
        id: string;
        code: string;
        description: string;
        units: number;
        modalityId: string;
      }>,
      rawInstructors: ApiInstructor[],
    ) => {
      const termBundle = await api.getTermBundle(termId).catch(async () => {
        const [
          students,
          cohorts,
          cohortAssignments,
          cohortEnrollments,
          roomBlockedTimeslots,
          instructorBlockedTimeslots,
          timetablePreferences,
          studentSubjectAdjustments,
          timetables,
        ] = await Promise.all([
          api.getStudents().catch(() => []),
          api.getCohorts().catch(() => []),
          api.getCohortAssignments(termId).catch(() => []),
          api.getCohortEnrollments(termId).catch(() => []),
          api.getRoomBlockedTimeslots(termId).catch(() => []),
          api.getInstructorBlockedTimeslots(termId).catch(() => []),
          api.getTimetablePreferences(termId).catch(() => []),
          api.getStudentSubjectAdjustments(termId).catch(() => []),
          api.getTimetables(termId).catch(() => []),
        ]);
        return {
          students,
          cohorts,
          cohortAssignments,
          cohortEnrollments,
          roomBlockedTimeslots,
          instructorBlockedTimeslots,
          timetablePreferences,
          studentSubjectAdjustments,
          timetables,
        };
      });

      const fetchedStudents = termBundle.students || [];
      const fetchedCohorts = termBundle.cohorts || [];
      const fetchedAssignments = termBundle.cohortAssignments || [];
      const fetchedEnrollments = termBundle.cohortEnrollments || [];
      const fetchedRoomBlocked = termBundle.roomBlockedTimeslots || [];
      const fetchedInstBlocked = termBundle.instructorBlockedTimeslots || [];
      const fetchedPrefs = termBundle.timetablePreferences || [];
      const fetchedAdjustments = termBundle.studentSubjectAdjustments || [];
      const fetchedTimetables = termBundle.timetables || [];

      const timeslotById = new Map(loadedTimeslots.map((t) => [t.id, t]));
      const modalityDisplayMap = new Map(
        loadedModalities.map((m) => [m.id, m.name]),
      );
      const modalityLabelMap = new Map(
        loadedModalities.map((m) => [m.id, m.name.toLowerCase()]),
      );

      // Blocked slots per room & instructor
      const roomAvailByRoom = new Map<string, Record<string, boolean>>();
      for (const blk of fetchedRoomBlocked) {
        if (!blk.roomId) continue;
        const ts = timeslotById.get(blk.timeslotId);
        if (!ts) continue;
        const map = roomAvailByRoom.get(blk.roomId) || {};
        map[timeslotToKey(ts)] = true;
        roomAvailByRoom.set(blk.roomId, map);
      }

      const instAvailByInst = new Map<string, Record<string, boolean>>();
      for (const blk of fetchedInstBlocked) {
        if (!blk.instructorId) continue;
        const ts = timeslotById.get(blk.timeslotId);
        if (!ts) continue;
        const map = instAvailByInst.get(blk.instructorId) || {};
        map[timeslotToKey(ts)] = true;
        instAvailByInst.set(blk.instructorId, map);
      }

      const prefMap = new Map<string, ApiTimetablePreference>();
      for (const p of fetchedPrefs) {
        prefMap.set(`${p.entityType}:${p.entityId}`, p);
      }

      const assignmentMap = new Map(
        fetchedAssignments.map((a) => [a.studentId, a.cohortId]),
      );

      const subjectCohortMap = new Map<string, string[]>();
      for (const e of fetchedEnrollments) {
        const existing = subjectCohortMap.get(e.subjectId) || [];
        if (!existing.includes(e.cohortId)) {
          existing.push(e.cohortId);
        }
        subjectCohortMap.set(e.subjectId, existing);
      }

      const loadedSections: Section[] = fetchedCohorts.map((c) => {
        const meta = parseCohortMeta(c.code);
        return {
          id: c.id,
          name: c.code,
          yearLevel: meta.yearLevel,
          course: meta.course,
        };
      });
      setSections(loadedSections);

      setRooms(
        rawRooms.map((r) => {
          const rawModLabel = modalityDisplayMap.get(r.modalityId) || "";
          const modLabel = modalityLabelMap.get(r.modalityId) || "";
          const isLab =
            modLabel.includes("lab") || r.code.toLowerCase().includes("lab");
          const displayType =
            modLabel === "lecture"
              ? "Classroom"
              : rawModLabel || (isLab ? "Laboratory" : "Classroom");
          return {
            id: r.id,
            name: r.code,
            type: displayType,
            modalityId: r.modalityId,
            modalityLabel: rawModLabel || displayType,
            availability: roomAvailByRoom.get(r.id) || {},
          };
        }),
      );

      setSubjects(
        rawSubjects.map((s) => {
          const rawModLabel = modalityDisplayMap.get(s.modalityId) || "";
          const modLabel = modalityLabelMap.get(s.modalityId) || "";
          const isLab =
            modLabel.includes("lab") ||
            modLabel.includes("studio") ||
            s.code.toLowerCase().includes("lab") ||
            s.code.endsWith("L");
          const mappedCohorts = subjectCohortMap.get(s.id) || [];
          return {
            id: s.id,
            name: s.description || s.code,
            code: s.code,
            sectionId: mappedCohorts[0] || "",
            isLab,
            units: s.units,
            modalityId: s.modalityId,
            modalityLabel: rawModLabel || (isLab ? "Laboratory" : "Lecture"),
            category: isGeneralEducationSubject(s.code)
              ? "General Education"
              : "Specialized Education",
            cohortIds: mappedCohorts,
          };
        }),
      );

      setInstructors(
        rawInstructors.map((f) => {
          const prefRecord = prefMap.get(`instructor:${f.id}`);
          const normalizedEmp = f.employmentType.toLowerCase();
          return {
            id: f.id,
            name: `${f.firstName} ${f.lastName}`,
            email: f.email || "",
            type: normalizedEmp.includes("part") ? "Part-time" : "Full-time",
            maxUnits: f.maxUnits,
            category: "Specialized Education",
            subjectIds: f.subjectIds || [],
            availability: instAvailByInst.get(f.id) || {},
            accountStatus: f.accountStatus || "none",
            preferencesFilled: Boolean(prefRecord),
            preferences: parsePreferenceRecord(prefRecord),
          };
        }),
      );

      setStudents(
        fetchedStudents.map((s) => {
          const prefRecord = prefMap.get(`student:${s.id}`);
          const irregular = Boolean(s.isIrregular);
          return {
            id: s.id,
            name: `${s.firstName} ${s.lastName}`,
            email: s.email || "",
            isIrregular: irregular,
            sectionId: assignmentMap.get(s.id) || "",
            accountStatus: s.accountStatus || "none",
            preferencesFilled: Boolean(prefRecord),
            preferences: parsePreferenceRecord(prefRecord),
          };
        }),
      );

      setStudentAdjustments(fetchedAdjustments);
      setTimetables(fetchedTimetables);
      const hasPublished = fetchedTimetables.some((t) => t.isActive);
      setIsSchedulePublished(hasPublished);

      setTerms((prev) =>
        prev.map((t) =>
          t.id === termId
            ? {
                ...t,
                instancesCount: fetchedTimetables.length,
                status: hasPublished ? "Published" : "Draft",
              }
            : t,
        ),
      );
    },
    [],
  );

  const refreshBackendData = useCallback(
    async (termIdOverride?: string) => {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("kairos_token")
          : null;
      if (!token) {
        setCurrentUser(undefined);
        return;
      }

      setIsLoadingBackend(true);
      try {
        try {
          const user = await api.getMe(token);
          if (user && user.role) {
            const profile: UserProfile = {
              id: user.id,
              email: user.email,
              full_name: user.full_name,
              role: user.role as "admin" | "instructor" | "student",
              is_irregular: Boolean(user.is_irregular),
            };
            setCurrentUser(profile);
            setUserRole(profile.role);
          }
        } catch {
          localStorage.removeItem("kairos_token");
          setCurrentUser(undefined);
          return;
        }

        const masterBundle = await api.getMasterBundle().catch(async () => {
          const [modalities, timeslots, rooms, subjects, instructors, terms] =
            await Promise.all([
              api.getModalities().catch(() => []),
              api.getTimeslots().catch(() => []),
              api.getRooms().catch(() => []),
              api.getSubjects().catch(() => []),
              api.getInstructors().catch(() => []),
              api.getTerms().catch(() => []),
            ]);
          return {
            modalities,
            timeslots,
            rooms,
            subjects,
            instructors,
            terms,
          };
        });

        const fetchedModalities = masterBundle.modalities || [];
        const fetchedTimeslots = masterBundle.timeslots || [];
        const fetchedRooms = masterBundle.rooms || [];
        const fetchedSubjects = masterBundle.subjects || [];
        const fetchedInstructors = masterBundle.instructors || [];
        const fetchedTerms = masterBundle.terms || [];

        const mappedModalities: Modality[] = fetchedModalities.map((m) => ({
          id: m.id,
          name: m.label,
          code: m.label.substring(0, 3).toUpperCase(),
          description: `${m.label} Modality`,
        }));
        setModalities(mappedModalities);
        setTimeslots(fetchedTimeslots);

        const targetTermId =
          termIdOverride || selectedTermIdRef.current || fetchedTerms[0]?.id;

        if (fetchedTerms.length > 0) {
          selectedTermIdRef.current = targetTermId;
          setTerms(
            fetchedTerms.map((t) => ({
              id: t.id,
              name: t.name,
              startDate: t.startDate,
              endDate: t.endDate,
              isActive: t.id === targetTermId,
              instancesCount: 0,
              status: "Draft",
            })),
          );
        }

        if (targetTermId) {
          await loadTermData(
            targetTermId,
            fetchedTimeslots,
            mappedModalities,
            fetchedRooms,
            fetchedSubjects,
            fetchedInstructors,
          );
        } else {
          // Even before Term 1 is created, hydrate Stage 1 institutional master lists cleanly
          const [fetchedCohorts, fetchedStudents] = await Promise.all([
            api.getCohorts().catch(() => []),
            api.getStudents().catch(() => []),
          ]);
          const modalityDisplayMap = new Map(
            mappedModalities.map((m) => [m.id, m.name]),
          );
          const modalityLabelMap = new Map(
            mappedModalities.map((m) => [m.id, m.name.toLowerCase()]),
          );
          setSections(
            fetchedCohorts.map((c) => {
              const meta = parseCohortMeta(c.code);
              return {
                id: c.id,
                name: c.code,
                yearLevel: meta.yearLevel,
                course: meta.course,
              };
            }),
          );
          setRooms(
            fetchedRooms.map((r) => {
              const rawModLabel = modalityDisplayMap.get(r.modalityId) || "";
              const modLabel = modalityLabelMap.get(r.modalityId) || "";
              const isLab =
                modLabel.includes("lab") || r.code.toLowerCase().includes("lab");
              const displayType =
                modLabel === "lecture"
                  ? "Classroom"
                  : rawModLabel || (isLab ? "Laboratory" : "Classroom");
              return {
                id: r.id,
                name: r.code,
                type: displayType,
                modalityId: r.modalityId,
                modalityLabel: rawModLabel || displayType,
                availability: {},
              };
            }),
          );
          setSubjects(
            fetchedSubjects.map((s) => {
              const rawModLabel = modalityDisplayMap.get(s.modalityId) || "";
              const modLabel = modalityLabelMap.get(s.modalityId) || "";
              const isLab =
                modLabel.includes("lab") ||
                modLabel.includes("studio") ||
                s.code.toLowerCase().includes("lab") ||
                s.code.endsWith("L");
              return {
                id: s.id,
                name: s.description || s.code,
                code: s.code,
                sectionId: "",
                isLab,
                units: s.units,
                modalityId: s.modalityId,
                modalityLabel: rawModLabel || (isLab ? "Laboratory" : "Lecture"),
                category: isGeneralEducationSubject(s.code)
                  ? "General Education"
                  : "Specialized Education",
                cohortIds: [],
              };
            }),
          );
          setInstructors(
            fetchedInstructors.map((f) => {
              const normalizedEmp = f.employmentType.toLowerCase();
              return {
                id: f.id,
                name: `${f.firstName} ${f.lastName}`,
                email: f.email || "",
                type: normalizedEmp.includes("part") ? "Part-time" : "Full-time",
                maxUnits: f.maxUnits,
                category: "Specialized Education",
                subjectIds: f.subjectIds || [],
                availability: {},
                accountStatus: f.accountStatus || "none",
                preferencesFilled: false,
              };
            }),
          );
          setStudents(
            fetchedStudents.map((s) => ({
              id: s.id,
              name: `${s.firstName} ${s.lastName}`,
              email: s.email || "",
              isIrregular: Boolean(s.isIrregular),
              sectionId: "",
              accountStatus: s.accountStatus || "none",
              preferencesFilled: false,
            })),
          );
        }
      } catch (e) {
        console.error("Backend API connection error:", e);
      } finally {
        setIsLoadingBackend(false);
      }
    },
    [loadTermData],
  );

  React.useEffect(() => {
    refreshBackendData();
  }, [refreshBackendData]);

  const setTheme = useCallback((newTheme: "light" | "dark") => {
    setThemeState(newTheme);
    localStorage.setItem("kairos_theme", newTheme);
  }, []);

  React.useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("kairos_theme", theme);
  }, [theme]);

  const activeTerm = useMemo(
    () => terms.find((t) => t.isActive) || terms[0],
    [terms],
  );

  const refreshTimeslots = useCallback(async () => {
    const fresh = await api.getTimeslots().catch(() => []);
    setTimeslots(fresh);
  }, []);

  const syncScheduleTimeslots = useCallback(
    async (
      slots: Array<{
        id?: string;
        dayOfWeek: number;
        slotIndex: number;
        startTime: string;
        endTime: string;
      }>,
    ) => {
      const result = await api.syncTimeslots(slots);
      setTimeslots(result.timeslots);
      const tid = selectedTermIdRef.current || activeTerm?.id;
      await refreshBackendData(tid);
      return {
        removedAssignments: result.removedAssignments,
        removedBlockedSlots: result.removedBlockedSlots,
      };
    },
    [activeTerm?.id, refreshBackendData],
  );

  const refreshTimetables = useCallback(
    async (termIdOverride?: string) => {
      const tid = termIdOverride || selectedTermIdRef.current || activeTerm?.id;
      if (!tid) return;
      const fresh = await api.getTimetables(tid).catch(() => []);
      setTimetables(fresh);
      const hasPublished = fresh.some((t) => t.isActive);
      setIsSchedulePublished(hasPublished);
      setTerms((prev) =>
        prev.map((t) =>
          t.id === tid
            ? {
                ...t,
                instancesCount: fresh.length,
                status: hasPublished ? "Published" : "Draft",
              }
            : t,
        ),
      );
    },
    [activeTerm?.id],
  );

  const addModality = async (mod: Omit<Modality, "id">) => {
    try {
      const created = await api.createModality(mod.name);
      setModalities((prev) => [
        ...prev,
        {
          id: created.id,
          name: created.label,
          code: created.label.substring(0, 3).toUpperCase(),
          description: mod.description || `${created.label} Modality`,
        },
      ]);
      toast.success(`Modality "${created.label}" created.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to create modality.");
      throw err;
    }
  };

  const deleteModality = async (id: string) => {
    try {
      await api.deleteModality(id);
      setModalities((prev) => prev.filter((m) => m.id !== id));
      toast.success("Modality deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Cannot delete modality in use.");
      throw err;
    }
  };

  const addSection = async (section: Omit<Section, "id">) => {
    try {
      const created = await api.createCohort(section.name);
      setSections((prev) => [
        ...prev,
        {
          id: created.id,
          name: created.code,
          yearLevel: section.yearLevel,
          course: section.course,
        },
      ]);
      toast.success(`Section "${created.code}" created.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to create section.");
      throw err;
    }
  };

  const updateSection = async (id: string, updates: Partial<Section>) => {
    try {
      if (updates.name) {
        await api.updateCohort(id, updates.name);
      }
      setSections((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...updates } : s)),
      );
      toast.success("Section updated.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update section.");
      throw err;
    }
  };

  const deleteSection = async (id: string) => {
    try {
      await api.deleteCohort(id);
      setSections((prev) => prev.filter((s) => s.id !== id));
      setStudents((prev) =>
        prev.map((s) => (s.sectionId === id ? { ...s, sectionId: "" } : s)),
      );
      setSubjects((prev) =>
        prev.map((sub) => ({
          ...sub,
          cohortIds: (sub.cohortIds || []).filter((cid) => cid !== id),
        })),
      );
      toast.success("Section deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete section.");
      throw err;
    }
  };

  const addSubject = async (subject: Omit<Subject, "id">) => {
    try {
      const modId =
        subject.modalityId ||
        resolveModalityId(modalities, subject.isLab, subject.modalityLabel);
      const created = await api.createSubject(
        subject.code,
        subject.name,
        subject.units,
        modId,
      );
      const modLabel =
        modalities.find((m) => m.id === created.modalityId)?.name ||
        subject.modalityLabel ||
        (subject.isLab ? "Laboratory" : "Lecture");

      const cohortIds =
        subject.cohortIds && subject.cohortIds.length > 0
          ? subject.cohortIds
          : subject.sectionId
            ? [subject.sectionId]
            : [];

      if (activeTerm?.id && cohortIds.length > 0) {
        await Promise.all(
          cohortIds.map((cid) =>
            api.enrollCohortSubject(activeTerm.id, cid, created.id),
          ),
        );
      }

      setSubjects((prev) => [
        ...prev,
        {
          ...subject,
          id: created.id,
          sectionId: cohortIds[0] || "",
          modalityId: created.modalityId,
          modalityLabel: modLabel,
          cohortIds,
        },
      ]);
      toast.success(`Subject "${created.code}" saved.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save subject.");
      throw err;
    }
  };

  const updateSubject = async (id: string, updates: Partial<Subject>) => {
    try {
      const existing = subjects.find((s) => s.id === id);
      const isLab =
        updates.isLab !== undefined
          ? updates.isLab
          : (existing?.isLab ?? false);
      const modId =
        updates.modalityId !== undefined
          ? updates.modalityId
          : updates.modalityLabel !== undefined || updates.isLab !== undefined
            ? resolveModalityId(modalities, isLab, updates.modalityLabel)
            : undefined;
      const nextModLabel = modId
        ? modalities.find((m) => m.id === modId)?.name || updates.modalityLabel
        : updates.modalityLabel;

      await api.updateSubject({
        id,
        ...(updates.code !== undefined ? { code: updates.code } : {}),
        ...(updates.name !== undefined ? { description: updates.name } : {}),
        ...(updates.units !== undefined ? { units: updates.units } : {}),
        ...(modId ? { modalityId: modId } : {}),
      });

      setSubjects((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                ...updates,
                ...(modId ? { modalityId: modId } : {}),
                ...(nextModLabel ? { modalityLabel: nextModLabel } : {}),
              }
            : s,
        ),
      );
      toast.success("Subject updated.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update subject.");
      throw err;
    }
  };

  const deleteSubject = async (id: string) => {
    try {
      await api.deleteSubject(id);
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      setStudentAdjustments((prev) => prev.filter((a) => a.subjectId !== id));
      setInstructors((prev) =>
        prev.map((f) => ({
          ...f,
          subjectIds: f.subjectIds.filter((sid) => sid !== id),
        })),
      );
      toast.success("Subject deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete subject.");
      throw err;
    }
  };

  const enrollCohortSubject = async (cohortId: string, subjectId: string) => {
    if (!activeTerm?.id) {
      toast.error("Please select an active term first.");
      return;
    }
    try {
      await api.enrollCohortSubject(activeTerm.id, cohortId, subjectId);
      setSubjects((prev) =>
        prev.map((s) => {
          if (s.id !== subjectId) return s;
          const existing = s.cohortIds || [];
          if (existing.includes(cohortId)) return s;
          return {
            ...s,
            cohortIds: [...existing, cohortId],
            sectionId: s.sectionId || cohortId,
          };
        }),
      );
      toast.success("Section enrolled in subject.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to enroll section.");
      throw err;
    }
  };

  const unenrollCohortSubject = async (cohortId: string, subjectId: string) => {
    if (!activeTerm?.id) return;
    try {
      await api.unenrollCohortSubject(activeTerm.id, cohortId, subjectId);
      setSubjects((prev) =>
        prev.map((s) => {
          if (s.id !== subjectId) return s;
          const remaining = (s.cohortIds || []).filter((c) => c !== cohortId);
          return {
            ...s,
            cohortIds: remaining,
            sectionId: remaining[0] || "",
          };
        }),
      );
      toast.success("Section unenrolled from subject.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to unenroll section.");
      throw err;
    }
  };

  const addInstructor = async (
    fac: Omit<Instructor, "id"> & { provisionAccount?: boolean },
  ) => {
    try {
      const { firstName, lastName } = splitFullName(fac.name);
      const employmentType =
        fac.type === "Part-time" ? "part-time" : "full-time";
      const created = await api.createInstructor({
        firstName,
        lastName,
        email: fac.email,
        employmentType,
        maxUnits: fac.maxUnits ?? (fac.type === "Part-time" ? 12 : 18),
        provisionAccount: fac.provisionAccount ?? true,
      });

      setInstructors((prev) => [
        ...prev,
        {
          ...fac,
          id: created.id,
          email: created.email || fac.email,
          maxUnits: created.maxUnits,
          subjectIds: fac.subjectIds || [],
          availability: fac.availability || {},
          accountStatus: created.accountStatus || "none",
        },
      ]);
      notifyOnboardingFeedback(
        "Instructor",
        fac.name,
        created.email || fac.email,
        created.accountStatus,
        created.inviteEmailStatus,
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to add instructor.");
      throw err;
    }
  };

  const updateInstructor = async (id: string, updates: Partial<Instructor>) => {
    try {
      const payload: {
        id: string;
        firstName?: string;
        lastName?: string;
        email?: string;
        employmentType?: string;
        maxUnits?: number;
      } = { id };

      if (updates.name !== undefined) {
        const { firstName, lastName } = splitFullName(updates.name);
        payload.firstName = firstName;
        payload.lastName = lastName;
      }
      if (updates.email !== undefined) payload.email = updates.email;
      if (updates.type !== undefined) {
        payload.employmentType =
          updates.type === "Part-time" ? "part-time" : "full-time";
      }
      if (updates.maxUnits !== undefined) payload.maxUnits = updates.maxUnits;

      const hasProfileUpdates = Object.keys(payload).length > 1;
      let nextAccountStatus: AccountStatus | undefined;
      if (hasProfileUpdates) {
        const updated = await api.updateInstructor(payload);
        nextAccountStatus = updated.accountStatus;
        if (updated.inviteEmailStatus === "sent") {
          toast.info(`New activation email sent to ${updated.email}.`);
        }
      }
      setInstructors((prev) =>
        prev.map((f) =>
          f.id === id
            ? {
                ...f,
                ...updates,
                ...(nextAccountStatus !== undefined
                  ? { accountStatus: nextAccountStatus }
                  : {}),
              }
            : f,
        ),
      );
      if (hasProfileUpdates) {
        toast.success("Instructor updated.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update instructor.");
      throw err;
    }
  };

  const deleteInstructor = async (id: string) => {
    try {
      await api.deleteInstructor(id);
      setInstructors((prev) => prev.filter((f) => f.id !== id));
      toast.success("Instructor deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete instructor.");
      throw err;
    }
  };

  const addRoom = async (room: Omit<Room, "id">) => {
    try {
      const modId =
        room.modalityId ||
        resolveModalityId(
          modalities,
          room.type === "Laboratory",
          room.modalityLabel || room.type,
        );
      const created = await api.createRoom(room.name, modId);
      const modLabel =
        modalities.find((m) => m.id === created.modalityId)?.name ||
        room.modalityLabel ||
        room.type;
      const displayType =
        modLabel.toLowerCase() === "lecture" ? "Classroom" : modLabel;
      setRooms((prev) => [
        ...prev,
        {
          ...room,
          id: created.id,
          type: displayType,
          modalityId: created.modalityId,
          modalityLabel: modLabel,
          availability: room.availability || {},
        },
      ]);
      toast.success(`Room "${created.code}" added.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to add room.");
      throw err;
    }
  };

  const updateRoom = async (id: string, updates: Partial<Room>) => {
    try {
      const modId =
        updates.modalityId !== undefined
          ? updates.modalityId
          : updates.modalityLabel !== undefined || updates.type !== undefined
            ? resolveModalityId(
                modalities,
                updates.type === "Laboratory",
                updates.modalityLabel || updates.type,
              )
            : undefined;
      const nextModLabel = modId
        ? modalities.find((m) => m.id === modId)?.name || updates.modalityLabel
        : updates.modalityLabel;
      const nextDisplayType = nextModLabel
        ? nextModLabel.toLowerCase() === "lecture"
          ? "Classroom"
          : nextModLabel
        : updates.type;
      await api.updateRoom(id, updates.name, modId);
      setRooms((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                ...updates,
                ...(modId ? { modalityId: modId } : {}),
                ...(nextModLabel ? { modalityLabel: nextModLabel } : {}),
                ...(nextDisplayType ? { type: nextDisplayType } : {}),
              }
            : r,
        ),
      );
      toast.success("Room updated.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update room.");
      throw err;
    }
  };

  const deleteRoom = async (id: string) => {
    try {
      await api.deleteRoom(id);
      setRooms((prev) => prev.filter((r) => r.id !== id));
      toast.success("Room deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete room.");
      throw err;
    }
  };

  const addStudent = async (
    student: Omit<Student, "id"> & { id?: string; provisionAccount?: boolean },
  ) => {
    try {
      const usedIds = new Set(students.map((s) => s.id));
      let generatedId = student.id?.trim() || "";
      if (!generatedId) {
        const yearPrefix = new Date().getFullYear();
        let candidate = "";
        do {
          candidate = `${yearPrefix}-${Math.floor(1000 + Math.random() * 9000)}`;
        } while (usedIds.has(candidate));
        generatedId = candidate;
      }
      const { firstName, lastName } = splitFullName(student.name);
      const isIrregular = Boolean(student.isIrregular);
      const created = await api.createStudent({
        id: generatedId,
        firstName,
        lastName,
        email: student.email,
        isIrregular,
        ...(activeTerm?.id ? { termId: activeTerm.id } : {}),
        ...(!isIrregular && student.sectionId
          ? { cohortId: student.sectionId }
          : {}),
        provisionAccount: student.provisionAccount ?? true,
      });
      if (isIrregular) {
        await refreshBackendData();
      } else {
        setStudents((prev) => [
          ...prev,
          {
            ...student,
            id: created.id,
            email: created.email || student.email,
            sectionId: student.sectionId || "",
            accountStatus: created.accountStatus || "none",
            isIrregular: false,
          },
        ]);
      }
      notifyOnboardingFeedback(
        "Student",
        student.name,
        created.email || student.email,
        created.accountStatus,
        created.inviteEmailStatus,
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to add student.");
      throw err;
    }
  };

  const updateStudent = async (id: string, updates: Partial<Student>) => {
    try {
      const existingStudent = students.find((s) => s.id === id);
      const nextIsIrregular =
        updates.isIrregular !== undefined
          ? updates.isIrregular
          : Boolean(existingStudent?.isIrregular);
      const payload: {
        id: string;
        firstName?: string;
        lastName?: string;
        email?: string;
        isIrregular?: boolean;
        termId?: string;
        cohortId?: string;
      } = { id };
      if (updates.name !== undefined) {
        const { firstName, lastName } = splitFullName(updates.name);
        payload.firstName = firstName;
        payload.lastName = lastName;
      }
      if (updates.email !== undefined) payload.email = updates.email;
      if (updates.isIrregular !== undefined) {
        payload.isIrregular = updates.isIrregular;
        if (activeTerm?.id) payload.termId = activeTerm.id;
        if (!updates.isIrregular && updates.sectionId) {
          payload.cohortId = updates.sectionId;
        }
      }
      const hasProfileUpdates = Object.keys(payload).length > 1;
      let nextAccountStatus: AccountStatus | undefined;
      if (hasProfileUpdates) {
        const updated = await api.updateStudent(payload);
        nextAccountStatus = updated.accountStatus;
        if (updated.inviteEmailStatus === "sent") {
          toast.info(`New activation email sent to ${updated.email}.`);
        }
      }

      if (
        updates.sectionId !== undefined &&
        !nextIsIrregular &&
        activeTerm?.id
      ) {
        if (updates.sectionId === "") {
          await api.unassignCohortStudent(activeTerm.id, id);
        } else if (updates.isIrregular === undefined) {
          await api.assignCohortStudent(activeTerm.id, id, updates.sectionId);
        }
      }

      if (updates.isIrregular !== undefined) {
        await refreshBackendData();
      } else {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  ...updates,
                  ...(nextAccountStatus !== undefined
                    ? { accountStatus: nextAccountStatus }
                    : {}),
                }
              : s,
          ),
        );
      }
      if (hasProfileUpdates || updates.sectionId !== undefined) {
        toast.success("Student updated.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update student.");
      throw err;
    }
  };

  const assignStudentsToSection = async (
    sectionId: string,
    studentIds: string[],
  ) => {
    if (!activeTerm?.id) {
      toast.error("Please select or create an active term first.");
      return;
    }
    const cleanIds = Array.from(
      new Set(studentIds.map((sid) => sid.trim()).filter(Boolean)),
    );
    if (cleanIds.length === 0) return;

    try {
      await api.bulkAssignCohortStudents(activeTerm.id, sectionId, cleanIds);
      const idSet = new Set(cleanIds);
      setStudents((prev) =>
        prev.map((s) => (idSet.has(s.id) ? { ...s, sectionId } : s)),
      );
      const secName =
        sections.find((sec) => sec.id === sectionId)?.name || "section";
      toast.success(
        cleanIds.length === 1
          ? `Student enrolled in ${secName}.`
          : `${cleanIds.length} students enrolled in ${secName}.`,
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to enroll student(s) in section.");
      throw err;
    }
  };

  const unassignStudentFromSection = async (studentId: string) => {
    if (!activeTerm?.id) {
      toast.error("Please select an active term first.");
      return;
    }
    try {
      await api.unassignCohortStudent(activeTerm.id, studentId);
      setStudents((prev) =>
        prev.map((s) => (s.id === studentId ? { ...s, sectionId: "" } : s)),
      );
      toast.success(
        "Removed student from section (profile and login account preserved in Students).",
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to unassign student from section.");
      throw err;
    }
  };

  const sendAccountInvite = async (
    role: "instructor" | "student",
    entityId: string,
  ) => {
    try {
      const res = await api.resendAccountInvite(role, entityId);
      if (role === "instructor") {
        setInstructors((prev) =>
          prev.map((f) =>
            f.id === entityId ? { ...f, accountStatus: res.account_status } : f,
          ),
        );
      } else {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === entityId ? { ...s, accountStatus: res.account_status } : s,
          ),
        );
      }
      if (res.email_status === "failed") {
        toast.warning(res.message);
      } else {
        toast.success(res.message);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to send activation link.");
      throw err;
    }
  };

  const deleteStudent = async (id: string) => {
    try {
      await api.deleteStudent(id);
      setStudents((prev) => prev.filter((s) => s.id !== id));
      toast.success("Student deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete student.");
      throw err;
    }
  };

  const adjustStudentEnrollment = async (
    studentId: string,
    subjectId: string,
    isAddition: boolean,
    reason?: string,
  ) => {
    if (!activeTerm?.id) {
      toast.error("Please select an active term first.");
      return;
    }
    try {
      const saved = await api.adjustStudentEnrollment(
        activeTerm.id,
        studentId,
        subjectId,
        isAddition,
        reason,
      );
      setStudentAdjustments((prev) => {
        const filtered = prev.filter(
          (a) =>
            !(
              a.studentId === studentId &&
              a.subjectId === subjectId &&
              a.termId === activeTerm.id
            ),
        );
        return [...filtered, saved];
      });
      toast.success(
        isAddition ? "Subject addition recorded." : "Subject drop recorded.",
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to save adjustment.");
      throw err;
    }
  };

  const deleteStudentSubjectAdjustment = async (
    studentId: string,
    subjectId: string,
  ) => {
    if (!activeTerm?.id) return;
    try {
      await api.deleteStudentSubjectAdjustment(
        activeTerm.id,
        studentId,
        subjectId,
      );
      setStudentAdjustments((prev) =>
        prev.filter(
          (a) =>
            !(
              a.studentId === studentId &&
              a.subjectId === subjectId &&
              a.termId === activeTerm.id
            ),
        ),
      );
      toast.success("Adjustment removed.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove adjustment.");
      throw err;
    }
  };

  const enrollIrregularSubject = async (
    studentId: string,
    subjectId: string,
    enroll: boolean = true,
  ) => {
    if (!activeTerm?.id) {
      toast.error("No active academic term selected.");
      return;
    }
    try {
      await api.enrollIrregularSubject(
        activeTerm.id,
        studentId,
        subjectId,
        enroll,
      );
      await refreshBackendData();
      toast.success(
        enroll ? "Subject enrolled." : "Subject dropped from your load.",
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to update subject enrollment.");
      throw err;
    }
  };

  const addCourse = (course: string) => {
    if (!courses.includes(course)) {
      setCourses((prev) => [...prev, course]);
    }
  };

  const assignSubjectToInstructor = async (
    instructorId: string,
    subjectId: string,
  ) => {
    try {
      await api.assignInstructorSubject(instructorId, subjectId);
      setInstructors((prev) =>
        prev.map((f) => {
          if (f.id === instructorId && !f.subjectIds.includes(subjectId)) {
            return { ...f, subjectIds: [...f.subjectIds, subjectId] };
          }
          return f;
        }),
      );
      toast.success("Subject assigned to instructor.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to assign subject.");
      throw err;
    }
  };

  const unassignSubjectFromInstructor = async (
    instructorId: string,
    subjectId: string,
  ) => {
    try {
      await api.unassignInstructorSubject(instructorId, subjectId);
      setInstructors((prev) =>
        prev.map((f) =>
          f.id === instructorId
            ? { ...f, subjectIds: f.subjectIds.filter((s) => s !== subjectId) }
            : f,
        ),
      );
      toast.success("Subject unassigned from instructor.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to unassign subject.");
      throw err;
    }
  };

  const mapBlockedKeysToTimeslotIds = (
    availability: Record<string, boolean>,
  ): string[] => {
    const keyToId = new Map(timeslots.map((t) => [timeslotToKey(t), t.id]));
    const ids: string[] = [];
    for (const [key, isBlocked] of Object.entries(availability)) {
      if (!isBlocked) continue;
      const tid = keyToId.get(key);
      if (tid) ids.push(tid);
    }
    return ids;
  };

  const setRoomBlockedSlots = async (
    roomId: string,
    nextAvailability: Record<string, boolean>,
  ) => {
    const currentRoom = rooms.find((r) => r.id === roomId);
    const prevAvailability = currentRoom?.availability || {};
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId ? { ...r, availability: nextAvailability } : r,
      ),
    );
    if (!activeTerm?.id) return;
    try {
      const blockedIds = mapBlockedKeysToTimeslotIds(nextAvailability);
      await api.setRoomBlockedTimeslots(activeTerm.id, roomId, blockedIds);
    } catch (err: any) {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId ? { ...r, availability: prevAvailability } : r,
        ),
      );
      toast.error(err?.message || "Failed to save room blocked slots.");
    }
  };

  const toggleRoomAvailability = async (roomId: string, slotKey: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;
    const nextAvailability = {
      ...room.availability,
      [slotKey]: !room.availability[slotKey],
    };
    await setRoomBlockedSlots(roomId, nextAvailability);
  };

  const setInstructorBlockedSlots = async (
    instructorId: string,
    nextAvailability: Record<string, boolean>,
  ) => {
    const currentInst = instructors.find((f) => f.id === instructorId);
    const prevAvailability = currentInst?.availability || {};
    setInstructors((prev) =>
      prev.map((f) =>
        f.id === instructorId ? { ...f, availability: nextAvailability } : f,
      ),
    );
    if (!activeTerm?.id) return;
    try {
      const blockedIds = mapBlockedKeysToTimeslotIds(nextAvailability);
      await api.setInstructorBlockedTimeslots(
        activeTerm.id,
        instructorId,
        blockedIds,
      );
    } catch (err: any) {
      setInstructors((prev) =>
        prev.map((f) =>
          f.id === instructorId ? { ...f, availability: prevAvailability } : f,
        ),
      );
      toast.error(err?.message || "Failed to save instructor blocked slots.");
    }
  };

  const toggleInstructorAvailability = async (
    instructorId: string,
    slotKey: string,
  ) => {
    const inst = instructors.find((f) => f.id === instructorId);
    if (!inst) return;
    const avail = inst.availability || {};
    const nextAvailability = {
      ...avail,
      [slotKey]: !avail[slotKey],
    };
    await setInstructorBlockedSlots(instructorId, nextAvailability);
  };

  const addTerm = async (
    term: Omit<AcademicTerm, "id" | "isActive" | "instancesCount" | "status">,
  ) => {
    try {
      const created = await api.createTerm(
        term.name,
        term.startDate,
        term.endDate,
      );
      const newTerm: AcademicTerm = {
        id: created.id,
        name: created.name,
        startDate: created.startDate,
        endDate: created.endDate,
        isActive: true,
        instancesCount: 0,
        status: "Draft",
      };
      selectedTermIdRef.current = created.id;
      setTerms((prev) => [
        newTerm,
        ...prev.map((t) => ({ ...t, isActive: false })),
      ]);
      await refreshBackendData(created.id);
      toast.success(`Term "${created.name}" created.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to create term.");
      throw err;
    }
  };

  const setActiveTerm = (termId: string) => {
    selectedTermIdRef.current = termId;
    setTerms((prev) =>
      prev.map((t) => ({
        ...t,
        isActive: t.id === termId,
      })),
    );
    refreshBackendData(termId);
  };

  const publishSchedule = async (instanceId?: string) => {
    const targetId = instanceId || timetables[0]?.id;
    try {
      if (targetId) {
        await api.publishTimetable(targetId);
      }
      setIsSchedulePublished(true);
      await refreshTimetables();
      toast.success("Timetable published.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to publish timetable.");
      throw err;
    }
  };

  const unpublishSchedule = async (instanceId?: string) => {
    const targetId =
      instanceId || timetables.find((t) => t.isActive)?.id || timetables[0]?.id;
    try {
      if (targetId) {
        await api.unpublishTimetable(targetId);
      }
      setIsSchedulePublished(false);
      await refreshTimetables();
      toast.success("Timetable unpublished.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to unpublish timetable.");
      throw err;
    }
  };

  const themeContextValue = useMemo<AppThemeState>(
    () => ({ theme, setTheme }),
    [theme, setTheme],
  );

  const shellContextValue = useMemo<AppShellState>(
    () => ({
      currentUser,
      userRole,
      activeTerm,
      timetables,
      isSchedulePublished,
      isLoadingBackend,
    }),
    [
      currentUser,
      userRole,
      activeTerm,
      timetables,
      isSchedulePublished,
      isLoadingBackend,
    ],
  );

  const compositeContextValue = useMemo<AppState>(
    () => ({
      currentUser,
      setCurrentUser,
      isLoadingBackend,
      refreshBackendData,
      terms,
      activeTerm,
      addTerm,
      setActiveTerm,
      modalities,
      addModality,
      deleteModality,
      timeslots,
      refreshTimeslots,
      syncScheduleTimeslots,
      timetables,
      refreshTimetables,
      studentAdjustments,
      sections,
      subjects,
      instructors,
      rooms,
      students,
      courses,
      isSchedulePublished,
      addSection,
      updateSection,
      deleteSection,
      addSubject,
      updateSubject,
      deleteSubject,
      enrollCohortSubject,
      unenrollCohortSubject,
      addInstructor,
      updateInstructor,
      deleteInstructor,
      addRoom,
      updateRoom,
      deleteRoom,
      addStudent,
      updateStudent,
      deleteStudent,
      assignStudentsToSection,
      unassignStudentFromSection,
      sendAccountInvite,
      adjustStudentEnrollment,
      deleteStudentSubjectAdjustment,
      enrollIrregularSubject,
      addCourse,
      assignSubjectToInstructor,
      unassignSubjectFromInstructor,
      toggleRoomAvailability,
      setRoomBlockedSlots,
      toggleInstructorAvailability,
      setInstructorBlockedSlots,
      publishSchedule,
      unpublishSchedule,
      userRole,
      setUserRole,
      theme,
      setTheme,
    }),
    [
      currentUser,
      isLoadingBackend,
      refreshBackendData,
      terms,
      activeTerm,
      modalities,
      timeslots,
      refreshTimeslots,
      syncScheduleTimeslots,
      timetables,
      refreshTimetables,
      studentAdjustments,
      sections,
      subjects,
      instructors,
      rooms,
      students,
      courses,
      isSchedulePublished,
      userRole,
      theme,
      setTheme,
    ],
  );

  return (
    <AppThemeContext.Provider value={themeContextValue}>
      <AppShellContext.Provider value={shellContextValue}>
        <AppContext.Provider value={compositeContextValue}>
          {children}
        </AppContext.Provider>
      </AppShellContext.Provider>
    </AppThemeContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
