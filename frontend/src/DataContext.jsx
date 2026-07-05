import { useState, useEffect } from "react";
import { DataContext } from "./context/DataContext";

export const DataProvider = ({ children }) => {
  // --- 1. Core Persistent Collections (Courses & Sections) ---
  const [courses, setCourses] = useState(() => {
    const saved = localStorage.getItem("myCourses");
    return saved ? JSON.parse(saved) : ["BSCS", "BSIT", "BSCC", "BSCPE"];
  });

  const [sections, setSections] = useState(() => {
    const saved = localStorage.getItem("mySections");
    return saved
      ? JSON.parse(saved)
      : [
          {
            id: 1,
            name: "SEG 21",
            yearLevel: "2nd Year",
            course: "BSCS",
            students: [
              {
                id: 101,
                name: "Angel Ruby Rojas",
                email: "angel.rojas@iacademy.edu.ph",
              },
              {
                id: 102,
                name: "Karel Matthieu Logro",
                email: "karel.logro@iacademy.edu.ph",
              },
              {
                id: 103,
                name: "Owen Albano",
                email: "owen.albano@iacademy.edu.ph",
              },
            ],
          },
          {
            id: 2,
            name: "BSIT 3B",
            yearLevel: "3rd Year",
            course: "BSIT",
            students: [
              {
                id: 201,
                name: "Jane Smith",
                email: "jane.smith@iacademy.edu.ph",
              },
            ],
          },
          {
            id: 3,
            name: "BSCS 1A",
            yearLevel: "1st Year",
            course: "BSCS",
            students: [],
          },
          {
            id: 4,
            name: "BSCS 2A",
            yearLevel: "2nd Year",
            course: "BSCS",
            students: [],
          },
          {
            id: 5,
            name: "BSIT 3A",
            yearLevel: "3rd Year",
            course: "BSIT",
            students: [],
          },
          {
            id: 6,
            name: "BSIT 4A",
            yearLevel: "4th Year",
            course: "BSIT",
            students: [],
          },
          {
            id: 7,
            name: "BSCC 2A",
            yearLevel: "2nd Year",
            course: "BSCC",
            students: [],
          },
          {
            id: 8,
            name: "SEG22",
            yearLevel: "1st Year",
            course: "BSCS",
            students: [],
          },
          {
            id: 9,
            name: "SEG11A",
            yearLevel: "1st Year",
            course: "BSCS",
            students: [],
          },
        ];
  });

  // --- 2. Dynamic Subjects Mapping Roster ---
  const [subjects, setSubjects] = useState(() => {
    const saved = localStorage.getItem("mySubjects");
    return saved
      ? JSON.parse(saved)
      : {
          3: [
            {
              id: "s1",
              code: "CS101",
              name: "Intro to Computing",
              units: 3,
              category: "General Education",
              isLab: false,
            },
            {
              id: "s2",
              code: "MATH101",
              name: "Algebra",
              units: 3,
              category: "General Education",
              isLab: false,
            },
          ],
          1: [
            {
              id: "s9",
              code: "CS101",
              name: "Intro to Computing",
              units: 3,
              category: "Specialized Education",
              isLab: false,
            },
          ],
        };
  });

  // --- 3. Persistent Professors Dataset ---
  const [professors, setProfessors] = useState(() => {
    const saved = localStorage.getItem("myProfessors");
    return saved
      ? JSON.parse(saved)
      : [
          {
            id: 1,
            name: "Dr. Ruby Rojas",
            email: "ruby.rojas@iacademy.edu.ph",
            type: "Part-time",
            category: "Specialized Education",
            availability: {
              Tuesday: [true, false, true],
              Wednesday: [false, true, true],
              Thursday: [true, true, false],
              Friday: [false, false, false],
              Saturday: [true, false, false],
            },
          },
          {
            id: 2,
            name: "Dr. Karel Logro",
            email: "karel.logro@iacademy.edu.ph",
            type: "Full-time",
            category: "General Education",
            availability: {
              Tuesday: [true, true, true],
              Wednesday: [true, true, true],
              Thursday: [true, true, true],
              Friday: [true, true, true],
              Saturday: [true, true, true],
            },
          },
        ];
  });

  // --- NEW: Persistent Rooms Dataset Collection ---
  const [rooms, setRooms] = useState(() => {
    const saved = localStorage.getItem("myRooms");
    return saved
      ? JSON.parse(saved)
      : [
          {
            id: 101,
            name: "Room 801",
            type: "Classroom",
            availability: {
              Tuesday: [true, true, true],
              Wednesday: [true, true, true],
              Thursday: [true, true, true],
              Friday: [true, true, true],
              Saturday: [true, true, true],
            },
          },
          {
            id: 102,
            name: "Lab 1004",
            type: "Laboratory",
            availability: {
              Tuesday: [true, true, true],
              Wednesday: [true, true, true],
              Thursday: [true, true, true],
              Friday: [true, true, true],
              Saturday: [true, true, true],
            },
          },
        ];
  });

  // --- Shared View Tracking & Filtering States ---
  const [selectedSectionId, setSelectedSectionId] = useState(3);
  const [selectedProfessorId, setSelectedProfessorId] = useState(1);
  const [selectedRoomId, setSelectedRoomId] = useState(101); // Track selected room item

  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("All Years");
  const [courseFilter, setCourseFilter] = useState("All Courses");
  const [profSearchQuery, setProfSearchQuery] = useState("");
  const [profTypeFilter, setProfTypeFilter] = useState("All Types");

  // --- Synchronization Hooks to LocalStorage ---
  useEffect(() => {
    localStorage.setItem("myCourses", JSON.stringify(courses));
  }, [courses]);

  useEffect(() => {
    localStorage.setItem("mySections", JSON.stringify(sections));
  }, [sections]);

  useEffect(() => {
    localStorage.setItem("mySubjects", JSON.stringify(subjects));
  }, [subjects]);

  useEffect(() => {
    localStorage.setItem("myProfessors", JSON.stringify(professors));
  }, [professors]);

  useEffect(() => {
    localStorage.setItem("myRooms", JSON.stringify(rooms));
  }, [rooms]);

  return (
    <DataContext.Provider
      value={{
        courses,
        setCourses,
        sections,
        setSections,
        subjects,
        setSubjects,
        professors,
        setProfessors,
        rooms,
        setRooms,
        selectedSectionId,
        setSelectedSectionId,
        selectedProfessorId,
        setSelectedProfessorId,
        selectedRoomId,
        setSelectedRoomId,
        searchQuery,
        setSearchQuery,
        yearFilter,
        setYearFilter,
        courseFilter,
        setCourseFilter,
        profSearchQuery,
        setProfSearchQuery,
        profTypeFilter,
        setProfTypeFilter,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};
