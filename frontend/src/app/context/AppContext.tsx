import React, { createContext, useContext, useState, ReactNode } from "react";
import { api } from "../services/api";

export type UserProfile = {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "instructor" | "student";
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
  category: "General Education" | "Specialized Education";
  cohortIds?: string[];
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
  gapMinimization: Record<string, boolean>; // 'Dead Days': true, 'Dead Hours': false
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
  preferencesFilled: boolean;
  preferences?: PreferencesAnswers | undefined;
};

export type Instructor = {
  id: string;
  name: string;
  email: string;
  type: "Full-time" | "Part-time";
  category: "General Education" | "Specialized Education";
  subjectIds: string[];
  availability?: Record<string, boolean> | undefined;
  preferencesFilled: boolean;
  preferences?: PreferencesAnswers | undefined;
};

export type Room = {
  id: string;
  name: string;
  type: "Classroom" | "Laboratory";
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

interface AppState {
  currentUser: UserProfile | undefined;
  terms: AcademicTerm[];
  activeTerm: AcademicTerm | undefined;
  addTerm: (
    term: Omit<AcademicTerm, "id" | "isActive" | "instancesCount" | "status">,
  ) => void;
  setActiveTerm: (termId: string) => void;

  modalities: Modality[];
  addModality: (modality: Omit<Modality, "id">) => void;

  sections: Section[];
  subjects: Subject[];
  instructors: Instructor[];
  rooms: Room[];
  students: Student[];
  courses: string[];
  isSchedulePublished: boolean;

  addSection: (section: Omit<Section, "id">) => void;
  updateSection: (id: string, updates: Partial<Section>) => void;
  deleteSection: (id: string) => void;

  addSubject: (subject: Omit<Subject, "id">) => void;
  updateSubject: (id: string, updates: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;

  addInstructor: (instructor: Omit<Instructor, "id">) => void;
  updateInstructor: (id: string, updates: Partial<Instructor>) => void;
  deleteInstructor: (id: string) => void;

  addRoom: (room: Omit<Room, "id">) => void;
  updateRoom: (id: string, updates: Partial<Room>) => void;
  deleteRoom: (id: string) => void;

  addStudent: (student: Omit<Student, "id">) => void;
  updateStudent: (id: string, updates: Partial<Student>) => void;
  deleteStudent: (id: string) => void;

  addCourse: (course: string) => void;

  assignSubjectToInstructor: (instructorId: string, subjectId: string) => void;
  toggleRoomAvailability: (roomId: string, slotKey: string) => void;
  toggleInstructorAvailability: (instructorId: string, slotKey: string) => void;

  publishSchedule: (instanceId?: string) => void;
  unpublishSchedule: (instanceId?: string) => void;

  userRole: "admin" | "instructor" | "student";

  setUserRole: (role: "admin" | "instructor" | "student") => void;

  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
}

const defaultCourses = ["BS Computer Science", "BS Information Technology"];

const defaultState: AppState = {
  currentUser: undefined,
  terms: [],
  activeTerm: undefined,
  addTerm: () => {},
  setActiveTerm: () => {},
  modalities: [],
  addModality: () => {},
  sections: [],
  subjects: [],
  instructors: [],
  rooms: [],
  students: [],
  courses: defaultCourses,
  isSchedulePublished: false,
  userRole: "admin",
  setUserRole: () => {},

  addSection: () => {},
  updateSection: () => {},
  deleteSection: () => {},
  addSubject: () => {},
  updateSubject: () => {},
  deleteSubject: () => {},
  addInstructor: () => {},
  updateInstructor: () => {},
  deleteInstructor: () => {},
  addRoom: () => {},
  updateRoom: () => {},
  deleteRoom: () => {},
  addStudent: () => {},
  updateStudent: () => {},
  deleteStudent: () => {},
  addCourse: () => {},
  assignSubjectToInstructor: () => {},
  toggleRoomAvailability: () => {},
  toggleInstructorAvailability: () => {},
  publishSchedule: () => {},
  unpublishSchedule: () => {},
  theme: "light",
  setTheme: () => {},
};

export const AppContext = createContext<AppState>(defaultState);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | undefined>(
    undefined,
  );
  const [modalities, setModalities] = useState<Modality[]>([]);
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

  // Sync state with FastAPI/GraphQL backend on mount
  React.useEffect(() => {
    async function loadBackendData() {
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("kairos_token")
            : null;
        if (token) {
          api
            .getMe(token)
            .then((user) => {
              if (user && user.role) {
                const profile: UserProfile = {
                  id: user.id,
                  email: user.email,
                  full_name: user.full_name,
                  role: user.role as "admin" | "instructor" | "student",
                };
                setCurrentUser(profile);
                setUserRole(profile.role);
              }
            })
            .catch(() => {
              localStorage.removeItem("kairos_token");
              setCurrentUser(undefined);
            });
        }

        const [
          fetchedModalities,
          fetchedRooms,
          fetchedSubjects,
          fetchedInstructors,
          fetchedTerms,
        ] = await Promise.all([
          api.getModalities().catch(() => []),
          api.getRooms().catch(() => []),
          api.getSubjects().catch(() => []),
          api.getInstructors().catch(() => []),
          api.getTerms().catch(() => []),
        ]);

        if (fetchedModalities.length > 0) {
          setModalities(
            fetchedModalities.map((m) => ({
              id: m.id,
              name: m.label,
              code: m.label.substring(0, 3).toUpperCase(),
              description: `${m.label} Modality`,
            })),
          );
        }

        if (fetchedRooms.length > 0) {
          setRooms(
            fetchedRooms.map((r) => ({
              id: r.id,
              name: r.code,
              type: r.code.toLowerCase().includes("lab")
                ? "Laboratory"
                : "Classroom",
              availability: {},
            })),
          );
        }

        if (fetchedSubjects.length > 0) {
          setSubjects(
            fetchedSubjects.map((s, idx) => ({
              id: s.id,
              name: s.description || s.code,
              code: s.code,
              sectionId: "sec1",
              isLab:
                s.code.toLowerCase().includes("lab") || s.code.endsWith("L"),
              units: s.units,
              category: (idx % 2 === 0
                ? "General Education"
                : "Specialized Education") as any,
            })),
          );
        }

        if (fetchedInstructors.length > 0) {
          setInstructors(
            fetchedInstructors.map((f) => ({
              id: f.id,
              name: `${f.firstName} ${f.lastName}`,
              email:
                f.email ||
                `${f.firstName.toLowerCase()}.${f.lastName.toLowerCase()}@iacademy.edu.ph`,
              type:
                f.employmentType === "PART_TIME" ? "Part-time" : "Full-time",
              category: "Specialized Education",
              subjectIds: f.subjectIds || [],
              preferencesFilled: false,
            })),
          );
        }

        if (fetchedTerms.length > 0) {
          setTerms(
            fetchedTerms.map((t, idx) => ({
              id: t.id,
              name: t.name,
              startDate: t.startDate,
              endDate: t.endDate,
              isActive: idx === 0,
              instancesCount: 3,
              status: idx === 0 ? "Published" : "Draft",
            })),
          );
        }

        const termIdToUse =
          fetchedTerms.length > 0 ? fetchedTerms[0]!.id : "term-1";
        const [
          fetchedStudents,
          fetchedCohorts,
          fetchedAssignments,
          fetchedEnrollments,
        ] = await Promise.all([
          api.getStudents(termIdToUse).catch(() => []),
          api.getCohorts(termIdToUse).catch(() => []),
          api.getCohortAssignments(termIdToUse).catch(() => []),
          api.getCohortEnrollments(termIdToUse).catch(() => []),
        ]);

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

        if (fetchedStudents.length > 0) {
          setStudents(
            fetchedStudents.map((s, idx) => ({
              id: s.id,
              name: `${s.firstName} ${s.lastName}`,
              email: s.email,
              sectionId:
                assignmentMap.get(s.id) ||
                fetchedCohorts[idx % fetchedCohorts.length]?.id ||
                "sec1",
              preferencesFilled: false,
            })),
          );
        }

        if (fetchedCohorts.length > 0) {
          const loadedSections = fetchedCohorts.map((c, idx) => ({
            id: c.id,
            name: c.code,
            yearLevel: `${(idx % 4) + 1}st Year`,
            course: "BS Computer Science",
          }));
          setSections(loadedSections);

          if (fetchedSubjects.length > 0) {
            setSubjects((prevSubjects) =>
              prevSubjects.map((sub, idx) => {
                const mappedCohorts = subjectCohortMap.get(sub.id) || [];
                return {
                  ...sub,
                  cohortIds: mappedCohorts,
                  sectionId:
                    mappedCohorts[0] ||
                    loadedSections[idx % loadedSections.length]?.id ||
                    sub.sectionId,
                };
              }),
            );
          }
        }
      } catch (e) {
        console.error("Backend API connection error:", e);
      }
    }
    loadBackendData();
  }, []);

  const setTheme = (newTheme: "light" | "dark") => {
    setThemeState(newTheme);
    localStorage.setItem("kairos_theme", newTheme);
  };

  React.useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("kairos_theme", theme);
  }, [theme]);

  const addModality = (mod: Omit<Modality, "id">) => {
    const newId = Math.random().toString(36).substr(2, 9);
    setModalities((prev) => [...prev, { ...mod, id: newId }]);
    api.createModality(mod.name).catch(() => {});
  };

  const addSection = (section: Omit<Section, "id">) => {
    setSections((prev) => [
      ...prev,
      { ...section, id: Math.random().toString(36).substr(2, 9) },
    ]);
  };

  const updateSection = (id: string, updates: Partial<Section>) => {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    );
  };

  const deleteSection = (id: string) => {
    setSections((prev) => prev.filter((s) => s.id !== id));
    setSubjects((prev) => prev.filter((s) => s.sectionId !== id));
    setStudents((prev) => prev.filter((s) => s.sectionId !== id));
  };

  const addSubject = (subject: Omit<Subject, "id">) => {
    const newId = Math.random().toString(36).substr(2, 9);
    setSubjects((prev) => [...prev, { ...subject, id: newId }]);
    api
      .createSubject(
        subject.code,
        subject.name,
        subject.units,
        modalities[0]?.id || "mod-1",
      )
      .catch(() => {});
  };

  const updateSubject = (id: string, updates: Partial<Subject>) => {
    setSubjects((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    );
  };

  const deleteSubject = (id: string) => {
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    setInstructors((prev) =>
      prev.map((f) => ({
        ...f,
        subjectIds: f.subjectIds.filter((sid) => sid !== id),
      })),
    );
    api.deleteSubject(id).catch(() => {});
  };

  const addInstructor = (fac: Omit<Instructor, "id">) => {
    const newId = Math.random().toString(36).substr(2, 9);
    setInstructors((prev) => [
      ...prev,
      {
        ...fac,
        id: newId,
        subjectIds: fac.subjectIds || [],
      },
    ]);
    const nameParts = fac.name.split(" ");
    api
      .createInstructor({
        firstName: nameParts[0] || fac.name,
        lastName: nameParts.slice(1).join(" ") || "Instructor",
        email: fac.email,
        employmentType: fac.type === "Part-time" ? "PART_TIME" : "FULL_TIME",
        maxUnits: 18,
      })
      .catch(() => {});
  };

  const updateInstructor = (id: string, updates: Partial<Instructor>) => {
    setInstructors((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f)),
    );
  };

  const deleteInstructor = (id: string) => {
    setInstructors((prev) => prev.filter((f) => f.id !== id));
    api.deleteInstructor(id).catch(() => {});
  };

  const addRoom = (room: Omit<Room, "id">) => {
    const newId = Math.random().toString(36).substr(2, 9);
    setRooms((prev) => [
      ...prev,
      {
        ...room,
        id: newId,
        availability: room.availability || {},
      },
    ]);
    api.createRoom(room.name, modalities[0]?.id || "mod-1").catch(() => {});
  };

  const updateRoom = (id: string, updates: Partial<Room>) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    );
    if (updates.name) {
      api.updateRoom(id, updates.name).catch(() => {});
    }
  };

  const deleteRoom = (id: string) => {
    setRooms((prev) => prev.filter((r) => r.id !== id));
    api.deleteRoom(id).catch(() => {});
  };

  const addStudent = (student: Omit<Student, "id">) => {
    setStudents((prev) => [
      ...prev,
      { ...student, id: Math.random().toString(36).substr(2, 9) },
    ]);
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    );
  };

  const deleteStudent = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  };

  const addCourse = (course: string) => {
    if (!courses.includes(course)) {
      setCourses((prev) => [...prev, course]);
    }
  };

  const assignSubjectToInstructor = (
    instructorId: string,
    subjectId: string,
  ) => {
    setInstructors((prev) =>
      prev.map((f) => {
        if (f.id === instructorId) {
          if (f.subjectIds.includes(subjectId)) return f;
          return { ...f, subjectIds: [...f.subjectIds, subjectId] };
        }
        return f;
      }),
    );
    api.assignInstructorSubject(instructorId, subjectId).catch(() => {});
  };

  const toggleRoomAvailability = (roomId: string, slotKey: string) => {
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId) {
          return {
            ...r,
            availability: {
              ...r.availability,
              [slotKey]: !r.availability[slotKey],
            },
          };
        }
        return r;
      }),
    );
  };

  const activeTerm = terms.find((t) => t.isActive) || terms[0];

  const addTerm = (
    term: Omit<AcademicTerm, "id" | "isActive" | "instancesCount" | "status">,
  ) => {
    const newTerm: AcademicTerm = {
      ...term,
      id: `term-${Date.now()}`,
      isActive: true,
      instancesCount: 0,
      status: "Draft",
    };
    setTerms((prev) => [
      newTerm,
      ...prev.map((t) => ({ ...t, isActive: false })),
    ]);
    api.createTerm(term.name, term.startDate, term.endDate).catch(() => {});
  };

  const setActiveTerm = (termId: string) => {
    setTerms((prev) =>
      prev.map((t) => ({
        ...t,
        isActive: t.id === termId,
      })),
    );
  };

  const toggleInstructorAvailability = (
    instructorId: string,
    slotKey: string,
  ) => {
    setInstructors((prev) =>
      prev.map((f) => {
        if (f.id === instructorId) {
          const avail = f.availability || {};
          return {
            ...f,
            availability: {
              ...avail,
              [slotKey]: !avail[slotKey],
            },
          };
        }
        return f;
      }),
    );
  };

  const publishSchedule = (instanceId?: string) => {
    setIsSchedulePublished(true);
    if (instanceId) {
      api.publishTimetable(instanceId).catch((err) => {
        console.warn("Could not publish timetable in DB:", err);
      });
    }
  };

  const unpublishSchedule = (instanceId?: string) => {
    setIsSchedulePublished(false);
    if (instanceId) {
      api.unpublishTimetable(instanceId).catch((err) => {
        console.warn("Could not unpublish timetable in DB:", err);
      });
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        terms,
        activeTerm,
        addTerm,
        setActiveTerm,
        modalities,
        addModality,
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
        addInstructor,
        updateInstructor,
        deleteInstructor,
        addRoom,
        updateRoom,
        deleteRoom,
        addStudent,
        updateStudent,
        deleteStudent,
        addCourse,
        assignSubjectToInstructor,
        toggleRoomAvailability,
        toggleInstructorAvailability,
        publishSchedule,
        unpublishSchedule,
        userRole,
        setUserRole,
        theme,
        setTheme,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
