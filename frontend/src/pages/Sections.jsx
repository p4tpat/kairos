import { useState } from "react";
import { useData } from "../context/DataContext";

export default function Sections() {
  // Read absolutely everything from the global persistent store!
  const {
    courses,
    setCourses,
    sections,
    setSections,
    selectedSectionId,
    setSelectedSectionId,
    searchQuery,
    setSearchQuery,
    yearFilter,
    setYearFilter,
    courseFilter,
    setCourseFilter,
  } = useData();

  // Keep ONLY form/modal toggles local (since modals should close when leaving pages)
  const [sectionModal, setSectionModal] = useState({
    open: false,
    mode: "ADD",
    editId: null,
  });
  const [studentModal, setStudentModal] = useState({
    open: false,
    mode: "ADD",
    editId: null,
  });
  const [isAddingInlineCourse, setIsAddingInlineCourse] = useState(false);

  const [formSectionName, setFormSectionName] = useState("");
  const [formYearLevel, setFormYearLevel] = useState("1st Year");
  const [formCourse, setFormCourse] = useState("BSCS");
  const [formStudentName, setFormStudentName] = useState("");
  const [formStudentEmail, setFormStudentEmail] = useState("");
  const [formNewCourse, setFormNewCourse] = useState("");

  // Fallback engine if active selection was dropped
  const activeSectionObj =
    sections.find((s) => s.id === selectedSectionId) || sections[0];

  const filteredSections = sections.filter((sec) => {
    const matchesSearch =
      sec.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sec.course.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesYear =
      yearFilter === "All Years" || sec.yearLevel === yearFilter;
    const matchesCourse =
      courseFilter === "All Courses" || sec.course === courseFilter;
    return matchesSearch && matchesYear && matchesCourse;
  });

  const saveInlineCourse = () => {
    const cleanCourse = formNewCourse.trim().toUpperCase();
    if (!cleanCourse) {
      setIsAddingInlineCourse(false);
      return;
    }
    if (courses.includes(cleanCourse)) {
      alert("This course stream identifier is already registered!");
      return;
    }
    setCourses([...courses, cleanCourse]);
    setFormCourse(cleanCourse);
    setFormNewCourse("");
    setIsAddingInlineCourse(false);
  };

  const openAddSection = () => {
    setFormSectionName("");
    setFormYearLevel("1st Year");
    setFormCourse(courses[0] || "BSCS");
    setIsAddingInlineCourse(false);
    setSectionModal({ open: true, mode: "ADD", editId: null });
  };

  const openEditSection = (sec, e) => {
    e.stopPropagation();
    setFormSectionName(sec.name);
    setFormYearLevel(sec.yearLevel);
    setFormCourse(sec.course);
    setIsAddingInlineCourse(false);
    setSectionModal({ open: true, mode: "EDIT", editId: sec.id });
  };

  const handleSectionSubmit = (e) => {
    e.preventDefault();
    if (sectionModal.mode === "ADD") {
      const newSec = {
        id: Date.now(),
        name: formSectionName,
        yearLevel: formYearLevel,
        course: formCourse,
        students: [],
      };
      setSections([...sections, newSec]);
      setSelectedSectionId(newSec.id);
    } else {
      setSections(
        sections.map((s) =>
          s.id === sectionModal.editId
            ? {
                ...s,
                name: formSectionName,
                yearLevel: formYearLevel,
                course: formCourse,
              }
            : s,
        ),
      );
    }
    setSectionModal({ open: false, mode: "ADD", editId: null });
  };

  const handleDeleteSection = (id, e) => {
    e.stopPropagation();
    if (
      window.confirm(
        "Are you sure you want to completely remove this cohort section?",
      )
    ) {
      const remaining = sections.filter((s) => s.id !== id);
      setSections(remaining);
      if (selectedSectionId === id && remaining.length > 0) {
        setSelectedSectionId(remaining[0].id);
      }
    }
  };

  const openAddStudent = () => {
    setFormStudentName("");
    setFormStudentEmail("");
    setStudentModal({ open: true, mode: "ADD", editId: null });
  };

  const openEditStudent = (student) => {
    setFormStudentName(student.name);
    setFormStudentEmail(student.email);
    setStudentModal({ open: true, mode: "EDIT", editId: student.id });
  };

  const handleStudentSubmit = (e) => {
    e.preventDefault();
    if (!activeSectionObj) return;

    if (studentModal.mode === "ADD") {
      const newStudent = {
        id: Date.now(),
        name: formStudentName,
        email: formStudentEmail,
      };
      setSections(
        sections.map((s) =>
          s.id === activeSectionObj.id
            ? { ...s, students: [...s.students, newStudent] }
            : s,
        ),
      );
    } else {
      setSections(
        sections.map((s) =>
          s.id === activeSectionObj.id
            ? {
                ...s,
                students: s.students.map((st) =>
                  st.id === studentModal.editId
                    ? { ...st, name: formStudentName, email: formStudentEmail }
                    : st,
                ),
              }
            : s,
        ),
      );
    }
    setStudentModal({ open: false, mode: "ADD", editId: null });
  };

  const handleDeleteStudent = (studentId) => {
    if (window.confirm("Remove this student profile roster entry?")) {
      setSections(
        sections.map((s) =>
          s.id === activeSectionObj.id
            ? { ...s, students: s.students.filter((st) => st.id !== studentId) }
            : s,
        ),
      );
    }
  };

  return (
    <div>
      <div className="subjects-header-container">
        <div>
          <h1 className="view-title brand-blue-header">Classroom management</h1>
        </div>
        <button className="btn-action slate-gray-btn" onClick={openAddSection}>
          + Add Section
        </button>
      </div>

      <div className="sections-workspace-layout">
        <div>
          <div className="control-hub-card">
            <div className="search-bar-wrapper">
              <input
                type="text"
                className="search-input-field"
                placeholder="🔍 Search sections..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="filter-selectors-row">
              <select
                className="form-input"
                style={{ padding: "6px" }}
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option>All Years</option>
                <option>1st Year</option>
                <option>2nd Year</option>
                <option>3rd Year</option>
                <option>4th Year</option>
              </select>

              <select
                className="form-input"
                style={{ padding: "6px" }}
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
              >
                <option>All Courses</option>
                {courses.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="sections-vertical-scrollway">
            {filteredSections.map((sec) => (
              <div
                key={sec.id}
                className={`section-interactive-card ${activeSectionObj?.id === sec.id ? "focused-active" : ""}`}
                onClick={() => setSelectedSectionId(sec.id)}
              >
                <div>
                  <strong style={{ fontSize: "1.05rem", display: "block" }}>
                    {sec.name}
                  </strong>
                  <div style={{ marginTop: "6px" }}>
                    <span className="meta-tag-badge blue">{sec.course}</span>
                    <span className="meta-tag-badge">{sec.yearLevel}</span>
                  </div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--text-muted)",
                      display: "block",
                      marginTop: "8px",
                    }}
                  >
                    {sec.students.length} Enrolled Students
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <button
                    className="btn-inline-icon edit"
                    style={{ padding: "2px 6px" }}
                    onClick={(e) => openEditSection(sec, e)}
                  >
                    ⚙️
                  </button>
                  <button
                    className="btn-inline-icon delete"
                    style={{ padding: "2px 6px" }}
                    onClick={(e) => handleDeleteSection(sec.id, e)}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="students-canvas-drawer">
          {activeSectionObj ? (
            <div>
              <div className="students-header-ribbon">
                <div>
                  <h2
                    className="student-directory-gray-header"
                    style={{ fontSize: "1.3rem" }}
                  >
                    {activeSectionObj.name} Student Directory
                  </h2>
                  <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    Class Track: {activeSectionObj.course} —{" "}
                    {activeSectionObj.yearLevel}
                  </p>
                </div>
                <button
                  className="btn-action slate-gray-btn"
                  onClick={openAddStudent}
                >
                  + Add Student
                </button>
              </div>

              <div className="student-list-table">
                {activeSectionObj.students.map((student) => (
                  <div key={student.id} className="student-list-row">
                    <div>
                      <strong
                        style={{
                          fontSize: "0.95rem",
                          color: "var(--text-dark)",
                          display: "block",
                        }}
                      >
                        {student.name}
                      </strong>
                      <span
                        style={{
                          fontSize: "0.8rem",
                          color: "var(--text-muted)",
                        }}
                      >
                        {student.email}
                      </span>
                    </div>
                    <div className="row-action-buttons-group">
                      <button
                        className="btn-inline-icon edit"
                        onClick={() => openEditStudent(student)}
                      >
                        Modify
                      </button>
                      <button
                        className="btn-inline-icon delete"
                        onClick={() => handleDeleteStudent(student.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
                {activeSectionObj.students.length === 0 && (
                  <div className="empty-state-notice">
                    Roster profile directory is blank. Click '+ Add Student' to
                    populate this class block.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="empty-state-notice" style={{ paddingTop: "100px" }}>
              Select a section tracking card from the left grid interface to
              inspect directory rosters.
            </div>
          )}
        </div>
      </div>

      {/* SECTION MODAL */}
      {sectionModal.open && (
        <div
          className="modal-overlay"
          onClick={() =>
            setSectionModal({ open: false, mode: "ADD", editId: null })
          }
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {sectionModal.mode === "ADD"
                  ? "Create New Section"
                  : "Modify Section Parameter"}
              </h3>
              <button
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "1.25rem",
                  cursor: "pointer",
                }}
                onClick={() =>
                  setSectionModal({ open: false, mode: "ADD", editId: null })
                }
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSectionSubmit}>
              <div className="form-group">
                <label>Section Name Designation</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., SEG 2A"
                  value={formSectionName}
                  onChange={(e) => setFormSectionName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Academic Year</label>
                <select
                  className="form-input"
                  value={formYearLevel}
                  onChange={(e) => setFormYearLevel(e.target.value)}
                >
                  <option>1st Year</option>
                  <option>2nd Year</option>
                  <option>3rd Year</option>
                  <option>4th Year</option>
                </select>
              </div>
              <div className="form-group">
                <label>Course</label>
                {!isAddingInlineCourse ? (
                  <div className="form-input-row-with-btn">
                    <select
                      className="form-input"
                      style={{ marginBottom: 0 }}
                      value={formCourse}
                      onChange={(e) => setFormCourse(e.target.value)}
                    >
                      {courses.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn-form-inline-add"
                      onClick={() => setIsAddingInlineCourse(true)}
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <div className="form-input-row-with-btn">
                    <input
                      type="text"
                      className="form-input"
                      style={{ marginBottom: 0 }}
                      placeholder="e.g., BSCPE"
                      value={formNewCourse}
                      onChange={(e) => setFormNewCourse(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="btn-form-inline-add"
                      onClick={saveInlineCourse}
                    >
                      ✓
                    </button>
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="btn-action"
                style={{ width: "100%", marginTop: "16px", padding: "12px" }}
              >
                {sectionModal.mode === "ADD"
                  ? "Register Section Block"
                  : "Update Section Configurations"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT MODAL */}
      {studentModal.open && (
        <div
          className="modal-overlay"
          onClick={() =>
            setStudentModal({ open: false, mode: "ADD", editId: null })
          }
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {studentModal.mode === "ADD"
                  ? "Enroll Student"
                  : "Edit Student Profile"}
              </h3>
              <button
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "1.25rem",
                  cursor: "pointer",
                }}
                onClick={() =>
                  setStudentModal({ open: false, mode: "ADD", editId: null })
                }
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleStudentSubmit}>
              <div className="form-group">
                <label>Student Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Angel Ruby Rojas"
                  value={formStudentName}
                  onChange={(e) => setFormStudentName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Institutional Email Address</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="name@student.edu"
                  value={formStudentEmail}
                  onChange={(e) => setFormStudentEmail(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn-action"
                style={{ width: "100%", marginTop: "16px", padding: "12px" }}
              >
                {studentModal.mode === "ADD"
                  ? "Save Student Profile"
                  : "Apply Changes"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
