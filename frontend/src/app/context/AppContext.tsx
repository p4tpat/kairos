import React, { createContext, useContext, useState, ReactNode } from "react";

export type Subject = {
  id: string;
  sectionId: string;
  name: string;
  code: string;
  isLab: boolean;
  units: number;
  category: "General Education" | "Specialized Education";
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
  terms: AcademicTerm[];
  activeTerm: AcademicTerm | undefined;
  addTerm: (
    term: Omit<AcademicTerm, "id" | "isActive" | "instancesCount" | "status">,
  ) => void;
  setActiveTerm: (termId: string) => void;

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

  publishSchedule: () => void;

  userRole: "admin" | "instructor" | "student";
  setUserRole: (role: "admin" | "instructor" | "student") => void;

  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
}

// Simple seeded pseudo-random for deterministic but varied mock data
let _seed = 42;
const seededRandom = () => {
  _seed = (_seed * 16807 + 0) % 2147483647;
  return (_seed & 0x7fffffff) / 0x7fffffff;
};

const mockPreferences = (): PreferencesAnswers => {
  const wd: Record<string, boolean> = {};
  const wdW: Record<string, number> = {};
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const dayThresholds = [0.3, 0.5, 0.6, 0.35, 0.55];
  for (let i = 0; i < days.length; i++) {
    const day = days[i]!;
    const threshold = dayThresholds[i]!;
    wd[day] = seededRandom() > threshold;
    wdW[day] = wd[day] ? Math.floor(seededRandom() * 8) + 3 : 0;
  }
  const td: Record<string, boolean> = {};
  const tdW: Record<string, number> = {};
  const times = ["Morning", "Afternoon", "Evening"];
  const timeThresholds = [0.35, 0.45, 0.65];
  for (let i = 0; i < times.length; i++) {
    const time = times[i]!;
    const threshold = timeThresholds[i]!;
    td[time] = seededRandom() > threshold;
    tdW[time] = td[time] ? Math.floor(seededRandom() * 8) + 3 : 0;
  }
  const gm: Record<string, boolean> = {};
  const gmW: Record<string, number> = {};
  const gaps = ["Minimize Dead Days", "Minimize Dead Hours"];
  const gapThresholds = [0.4, 0.5];
  for (let i = 0; i < gaps.length; i++) {
    const gap = gaps[i]!;
    const threshold = gapThresholds[i]!;
    gm[gap] = seededRandom() > threshold;
    gmW[gap] = gm[gap] ? Math.floor(seededRandom() * 8) + 3 : 0;
  }
  return {
    workDays: wd,
    timeOfDay: td,
    gapMinimization: gm,
    weights: { workDays: wdW, timeOfDay: tdW, gapMinimization: gmW },
  };
};

const defaultSections: Section[] = [
  {
    id: "sec1",
    name: "BSCS 1A",
    yearLevel: "1st Year",
    course: "BS Computer Science",
  },
  {
    id: "sec2",
    name: "BSCS 2A",
    yearLevel: "2nd Year",
    course: "BS Computer Science",
  },
  {
    id: "sec3",
    name: "BSIT 3A",
    yearLevel: "3rd Year",
    course: "BS Information Technology",
  },
  {
    id: "sec4",
    name: "BSIT 4A",
    yearLevel: "4th Year",
    course: "BS Information Technology",
  },
];

const defaultSubjects: Subject[] = [
  {
    id: "sub1",
    name: "Intro to Computing",
    code: "CS101",
    sectionId: "sec1",
    isLab: false,
    units: 3,
    category: "General Education",
  },
  {
    id: "sub2",
    name: "Algebra",
    code: "MATH101",
    sectionId: "sec1",
    isLab: false,
    units: 3,
    category: "General Education",
  },
  {
    id: "sub3",
    name: "Programming 1",
    code: "CS102",
    sectionId: "sec1",
    isLab: true,
    units: 3,
    category: "Specialized Education",
  },
  {
    id: "sub4",
    name: "Physical Education 1",
    code: "PE101",
    sectionId: "sec1",
    isLab: false,
    units: 2,
    category: "General Education",
  },
  {
    id: "sub5",
    name: "Understanding the Self",
    code: "GE101",
    sectionId: "sec1",
    isLab: false,
    units: 3,
    category: "General Education",
  },

  {
    id: "sub6",
    name: "Data Structures",
    code: "CS201",
    sectionId: "sec2",
    isLab: true,
    units: 3,
    category: "Specialized Education",
  },
  {
    id: "sub7",
    name: "Object Oriented Programming",
    code: "CS202",
    sectionId: "sec2",
    isLab: true,
    units: 3,
    category: "Specialized Education",
  },
  {
    id: "sub8",
    name: "Discrete Math",
    code: "MATH201",
    sectionId: "sec2",
    isLab: false,
    units: 3,
    category: "Specialized Education",
  },
  {
    id: "sub9",
    name: "Science Tech & Society",
    code: "GE201",
    sectionId: "sec2",
    isLab: false,
    units: 3,
    category: "General Education",
  },
  {
    id: "sub10",
    name: "Physical Education 2",
    code: "PE201",
    sectionId: "sec2",
    isLab: false,
    units: 2,
    category: "General Education",
  },
];

const defaultInstructors: Instructor[] = Array.from({ length: 15 }).map(
  (_, i) => ({
    id: `fac${i + 1}`,
    name: `Professor ${i + 1}`,
    email: `prof${i + 1}@iacademy.edu.ph`,
    type: i % 3 === 0 ? "Part-time" : "Full-time",
    category: i % 2 === 0 ? "General Education" : "Specialized Education",
    subjectIds: i === 0 ? ["sub1", "sub3"] : i === 1 ? ["sub2", "sub4"] : [],
    preferencesFilled: i % 2 === 0,
    preferences: i % 2 === 0 ? mockPreferences() : undefined,
  }),
);

const defaultStudents: Student[] = [
  ...Array.from({ length: 10 }).map((_, i) => ({
    id: `stu${i + 1}`,
    sectionId: "sec1",
    name: `Student ${i + 1}`,
    email: `student${i + 1}@iacademy.edu.ph`,
    preferencesFilled: i < 6,
    preferences: i < 6 ? mockPreferences() : undefined,
  })),
  ...Array.from({ length: 8 }).map((_, i) => ({
    id: `stu${11 + i}`,
    sectionId: "sec2",
    name: `Student ${11 + i}`,
    email: `student${11 + i}@iacademy.edu.ph`,
    preferencesFilled: i < 5,
    preferences: i < 5 ? mockPreferences() : undefined,
  })),
  ...Array.from({ length: 7 }).map((_, i) => ({
    id: `stu${19 + i}`,
    sectionId: "sec3",
    name: `Student ${19 + i}`,
    email: `student${19 + i}@iacademy.edu.ph`,
    preferencesFilled: i < 4,
    preferences: i < 4 ? mockPreferences() : undefined,
  })),
  ...Array.from({ length: 6 }).map((_, i) => ({
    id: `stu${26 + i}`,
    sectionId: "sec4",
    name: `Student ${26 + i}`,
    email: `student${26 + i}@iacademy.edu.ph`,
    preferencesFilled: i < 3,
    preferences: i < 3 ? mockPreferences() : undefined,
  })),
];

const defaultCourses = ["BS Computer Science", "BS Information Technology"];

const defaultState: AppState = {
  terms: [],
  activeTerm: undefined,
  addTerm: () => {},
  setActiveTerm: () => {},
  sections: defaultSections,
  subjects: defaultSubjects,
  instructors: defaultInstructors,
  rooms: [
    { id: "r1", name: "Room 801", type: "Classroom", availability: {} },
    { id: "r2", name: "Lab 1004", type: "Laboratory", availability: {} },
  ],
  students: defaultStudents,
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
  theme: "light",
  setTheme: () => {},
};

export const AppContext = createContext<AppState>(defaultState);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [sections, setSections] = useState<Section[]>(defaultState.sections);
  const [subjects, setSubjects] = useState<Subject[]>(defaultState.subjects);
  const [instructors, setInstructors] = useState<Instructor[]>(
    defaultState.instructors,
  );
  const [rooms, setRooms] = useState<Room[]>(defaultState.rooms);
  const [students, setStudents] = useState<Student[]>(defaultState.students);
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
    setSubjects((prev) => [
      ...prev,
      { ...subject, id: Math.random().toString(36).substr(2, 9) },
    ]);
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
  };

  const addInstructor = (fac: Omit<Instructor, "id">) => {
    setInstructors((prev) => [
      ...prev,
      {
        ...fac,
        id: Math.random().toString(36).substr(2, 9),
        subjectIds: fac.subjectIds || [],
      },
    ]);
  };

  const updateInstructor = (id: string, updates: Partial<Instructor>) => {
    setInstructors((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f)),
    );
  };

  const deleteInstructor = (id: string) => {
    setInstructors((prev) => prev.filter((f) => f.id !== id));
  };

  const addRoom = (room: Omit<Room, "id">) => {
    setRooms((prev) => [
      ...prev,
      {
        ...room,
        id: Math.random().toString(36).substr(2, 9),
        availability: room.availability || {},
      },
    ]);
  };

  const updateRoom = (id: string, updates: Partial<Room>) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    );
  };

  const deleteRoom = (id: string) => {
    setRooms((prev) => prev.filter((r) => r.id !== id));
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

  const [terms, setTerms] = useState<AcademicTerm[]>([
    {
      id: "term-1",
      name: "2026-Fall Semester",
      startDate: "2026-08-24",
      endDate: "2026-12-18",
      isActive: true,
      instancesCount: 3,
      status: "Draft",
    },
    {
      id: "term-2",
      name: "2026-Spring Semester",
      startDate: "2026-01-12",
      endDate: "2026-05-22",
      isActive: false,
      instancesCount: 4,
      status: "Archived",
    },
    {
      id: "term-3",
      name: "2025-Fall Semester",
      startDate: "2025-08-25",
      endDate: "2025-12-19",
      isActive: false,
      instancesCount: 2,
      status: "Archived",
    },
  ]);

  const activeTerm = terms[0];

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

  const publishSchedule = () => setIsSchedulePublished(true);

  return (
    <AppContext.Provider
      value={{
        terms,
        activeTerm,
        addTerm,
        setActiveTerm,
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
