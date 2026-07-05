import { useState } from "react";
import { useData } from "../context/DataContext";

export default function Subjects() {
  const {
    sections,
    subjects,
    setSubjects,
    selectedSectionId,
    setSelectedSectionId,
  } = useData();

  // --- Local Filtering States (Unique to Subjects View Layout) ---
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");

  // --- Modal Control Triggers ---
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(null);

  // --- Form Context Field State Hooks ---
  const [formCode, setFormCode] = useState("");
  const [formName, setFormName] = useState("");
  const [formUnits, setFormUnits] = useState(3);
  const [formCategory, setFormCategory] = useState("General Education");
  const [formIsLab, setFormIsLab] = useState(false);

  // Safely grab the currently focused section, or fall back to your first available block
  const activeSection =
    sections.find((s) => s.id === Number(selectedSectionId)) ||
    sections.find((s) => s.id === selectedSectionId) ||
    sections[0];
  const sectionSubjectsList = activeSection
    ? subjects[activeSection.id] || []
    : [];

  // --- Search Filtering Pipeline ---
  const displayedSubjects = sectionSubjectsList.filter((subj) => {
    const matchesSearch =
      subj.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      subj.code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      categoryFilter === "All Categories" || subj.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // --- Event Inits ---
  const openNewSubjectModal = () => {
    setIsEditing(false);
    setFormCode("");
    setFormName("");
    setFormUnits(3);
    setFormCategory("General Education");
    setFormIsLab(false);
    setIsFormModalOpen(true);
  };

  const openDetailsPopup = (subj) => {
    setSelectedSubject(subj);
    setIsDetailsModalOpen(true);
  };

  const enterEditModeFromDetails = () => {
    setIsDetailsModalOpen(false);
    setIsEditing(true);
    setFormCode(selectedSubject.code);
    setFormName(selectedSubject.name);
    setFormUnits(selectedSubject.units);
    setFormCategory(selectedSubject.category);
    setFormIsLab(selectedSubject.isLab);
    setIsFormModalOpen(true);
  };

  // --- CRUD Functions ---
  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!activeSection) return;

    if (isEditing) {
      const updatedArray = sectionSubjectsList.map((item) =>
        item.id === selectedSubject.id
          ? {
              ...item,
              code: formCode.toUpperCase(),
              name: formName,
              units: Number(formUnits),
              category: formCategory,
              isLab: formIsLab,
            }
          : item,
      );
      setSubjects({ ...subjects, [activeSection.id]: updatedArray });
    } else {
      const newSubj = {
        id: Date.now().toString(),
        code: formCode.toUpperCase(),
        name: formName,
        units: Number(formUnits),
        category: formCategory,
        isLab: formIsLab,
      };
      setSubjects({
        ...subjects,
        [activeSection.id]: [...sectionSubjectsList, newSubj],
      });
    }
    setIsFormModalOpen(false);
  };

  const handleDeleteSubject = () => {
    if (!activeSection || !selectedSubject) return;
    const cleanArray = sectionSubjectsList.filter(
      (item) => item.id !== selectedSubject.id,
    );
    setSubjects({ ...subjects, [activeSection.id]: cleanArray });
    setIsDetailsModalOpen(false);
  };

  return (
    <div className="content-window">
      {/* HEADER SECTION - Matches Classroom Management Header Pattern */}
      <div
        className="view-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <div>
          <h1 className="view-title brand-blue-header">Subject Management</h1>
        </div>
        <button
          className="btn-action slate-gray-btn"
          onClick={openNewSubjectModal}
        >
          <span>+</span> Add Subject
        </button>
      </div>

      <div className="sections-workspace-layout">
        {/* LEFT COLUMN: Section Selection Cards */}
        <div className="sections-vertical-scrollway">
          {sections.map((sec) => {
            const isSelected = activeSection?.id === sec.id;
            return (
              <div
                key={sec.id}
                onClick={() => setSelectedSectionId(sec.id)}
                className={`section-interactive-card section-tab-item ${isSelected ? "focused-active active-section-blue" : ""}`}
              >
                <div>
                  <h4
                    style={{
                      margin: "0 0 4px 0",
                      fontSize: "16px",
                      fontWeight: 700,
                      color: "#1e293b",
                    }}
                  >
                    {sec.name}
                  </h4>
                  <span
                    style={{
                      fontSize: "13px",
                      color: "#64748b",
                      fontWeight: 500,
                    }}
                  >
                    {sec.course} — {sec.yearLevel}
                  </span>
                </div>
                <span
                  className="chevron-icon"
                  style={{ fontSize: "18px", fontWeight: 700 }}
                >
                  ›
                </span>
              </div>
            );
          })}
        </div>

        {/* RIGHT COLUMN: Dashboard List View */}
        <div className="students-canvas-drawer">
          <div className="students-header-ribbon">
            <div>
              <h2 className="view-title student-directory-gray-header">
                {activeSection?.name} Subjects
              </h2>
              <p className="view-subtitle">
                Manage subjects mapped to this section.
              </p>
            </div>
          </div>

          {/* DYNAMIC FILTERS & SEARCH */}
          <div className="control-hub-card" style={{ flexDirection: "row" }}>
            <div className="search-bar-wrapper">
              <span
                style={{
                  position: "absolute",
                  left: "14px",
                  top: "11px",
                  color: "#94a3b8",
                }}
              >
                🔍
              </span>
              <input
                type="text"
                placeholder="Search subjects..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input-field"
                style={{ paddingLeft: "40px" }}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ color: "#94a3b8", fontSize: "16px" }}>⏳</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="search-input-field"
                style={{ width: "200px", cursor: "pointer" }}
              >
                <option value="All Categories">All Categories</option>
                <option value="General Education">General Education</option>
                <option value="Specialized Education">
                  Specialized Education
                </option>
              </select>
            </div>
          </div>

          {/* MAIN GENERATIVE SUBJECT CARDS */}
          <div className="student-list-table">
            {displayedSubjects.map((subj, index) => (
              <div
                key={subj.id || index}
                onClick={() => openDetailsPopup(subj)}
                className="student-list-row"
                style={{ cursor: "pointer" }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: "16px" }}
                >
                  <div
                    className="subject-number-badge"
                    style={{
                      width: "32px",
                      height: "32px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {index + 1}
                  </div>
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "2px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "14px",
                          fontWeight: 700,
                          color: "#1e293b",
                        }}
                      >
                        {subj.code}
                      </span>
                      <span className="meta-tag-badge">{subj.category}</span>
                      {subj.isLab && (
                        <span className="meta-tag-badge blue">Lab Subject</span>
                      )}
                    </div>
                    <span
                      style={{
                        fontSize: "14px",
                        color: "#64748b",
                        fontWeight: 500,
                      }}
                    >
                      {subj.name}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    color: "#94a3b8",
                    fontWeight: "bold",
                    fontSize: "18px",
                    paddingRight: "4px",
                  }}
                >
                  ⋮
                </div>
              </div>
            ))}

            {displayedSubjects.length === 0 && (
              <div className="empty-state-notice">
                📖 No subjects assigned or found matching filters.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DETAIL DRAWER POPUP MODAL */}
      {isDetailsModalOpen && selectedSubject && (
        <div
          className="modal-overlay"
          onClick={() => setIsDetailsModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="view-title" style={{ fontSize: "20px" }}>
                Subject Details
              </h3>
              <button
                onClick={() => setIsDetailsModalOpen(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "18px",
                  cursor: "pointer",
                  color: "#94a3b8",
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "16px",
                marginBottom: "24px",
              }}
            >
              <div className="form-group">
                <label>Subject Code</label>
                <div
                  style={{
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#1e293b",
                    marginTop: "2px",
                  }}
                >
                  {selectedSubject.code}
                </div>
              </div>
              <div className="form-group">
                <label>Units Weight</label>
                <div
                  style={{
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#1e293b",
                    marginTop: "2px",
                  }}
                >
                  {selectedSubject.units}
                </div>
              </div>
              <div className="form-group" style={{ gridColumn: "span 2" }}>
                <label>Subject Full Name</label>
                <div
                  style={{
                    fontSize: "16px",
                    fontWeight: 600,
                    color: "#334155",
                    marginTop: "2px",
                  }}
                >
                  {selectedSubject.name}
                </div>
              </div>
              <div className="form-group" style={{ gridColumn: "span 2" }}>
                <label>Category Track</label>
                <div
                  style={{
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "#334155",
                    marginTop: "2px",
                  }}
                >
                  {selectedSubject.category}
                </div>
              </div>
              <div className="form-group">
                <label>Lecture Value</label>
                <div
                  style={{
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "#334155",
                    marginTop: "2px",
                  }}
                >
                  {selectedSubject.units}
                </div>
              </div>
              <div className="form-group">
                <label>Lab Value</label>
                <div
                  style={{
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "#334155",
                    marginTop: "2px",
                  }}
                >
                  {selectedSubject.isLab ? selectedSubject.units : 0}
                </div>
              </div>
            </div>

            <div
              className="row-action-buttons-group"
              style={{
                borderTop: "1px solid #f1f5f9",
                paddingTop: "18px",
                gap: "12px",
              }}
            >
              <button
                onClick={enterEditModeFromDetails}
                className="btn-inline-icon edit"
                style={{
                  flex: 1,
                  padding: "10px",
                  textAlign: "center",
                  justifyContent: "center",
                }}
              >
                📝 Edit
              </button>
              <button
                onClick={handleDeleteSubject}
                className="btn-inline-icon delete"
                style={{
                  flex: 1,
                  padding: "10px",
                  textAlign: "center",
                  justifyContent: "center",
                }}
              >
                🗑️ Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORM INPUT MODAL */}
      {isFormModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsFormModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="view-title" style={{ fontSize: "20px" }}>
                {isEditing
                  ? "Edit Subject Details"
                  : `Add Subject to ${activeSection?.name}`}
              </h3>
              <button
                onClick={() => setIsFormModalOpen(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "18px",
                  cursor: "pointer",
                  color: "#94a3b8",
                }}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleFormSubmit}
              style={{ display: "flex", flexDirection: "column", gap: "16px" }}
            >
              <div className="form-group">
                <label>Subject Code</label>
                <input
                  type="text"
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  placeholder="e.g., CS101"
                  required
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Subject Full Name</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Intro to Computing"
                  required
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Units Weight</label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={formUnits}
                  onChange={(e) => setFormUnits(e.target.value)}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Category Track</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="form-input"
                  style={{ backgroundColor: "#ffffff", cursor: "pointer" }}
                >
                  <option value="General Education">General Education</option>
                  <option value="Specialized Education">
                    Specialized Education
                  </option>
                </select>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "6px 0",
                }}
              >
                <input
                  type="checkbox"
                  id="modalLabToggle"
                  checked={formIsLab}
                  onChange={(e) => setFormIsLab(e.target.checked)}
                  className="form-checkbox-large"
                />
                <label
                  htmlFor="modalLabToggle"
                  style={{
                    fontSize: "15px",
                    fontWeight: 600,
                    color: "#334155",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                >
                  Lab Subject
                </label>
              </div>

              <button
                type="submit"
                className="btn-primary-blue"
                style={{
                  width: "100%",
                  padding: "12px",
                  fontSize: "14px",
                  cursor: "pointer",
                  marginTop: "8px",
                }}
              >
                {isEditing ? "Save Changes" : "Add Subject"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
