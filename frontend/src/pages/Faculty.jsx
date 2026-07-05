import { useState, useContext } from "react";
import { DataContext } from "../context/DataContext";

export default function Faculty() {
  const {
    professors,
    setProfessors,
    selectedProfessorId,
    setSelectedProfessorId,
    profSearchQuery,
    setProfSearchQuery,
    profTypeFilter,
    setProfTypeFilter,
  } = useContext(DataContext);

  // --- Modal Control States ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // --- Form Context Field States ---
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formType, setFormType] = useState("Full-time");
  const [formCategory, setFormCategory] = useState("General Education");

  // Matrix Layout Constants
  const days = ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const timeSlots = [
    "7:30 AM - 11:00 AM",
    "11:00 AM - 2:30 PM",
    "2:30 PM - 6:00 PM",
  ];

  const initialAvailability = {
    Tuesday: [false, false, false],
    Wednesday: [false, false, false],
    Thursday: [false, false, false],
    Friday: [false, false, false],
    Saturday: [false, false, false],
  };
  const [formAvailability, setFormAvailability] = useState(initialAvailability);

  // Resolve Currently Highlighted Professor Profile
  const activeProf =
    professors.find((p) => p.id === selectedProfessorId) || professors[0];

  // --- Filter and Search Computation ---
  const filteredProfessors = professors.filter((prof) => {
    const matchesSearch =
      prof.name.toLowerCase().includes(profSearchQuery.toLowerCase()) ||
      prof.email.toLowerCase().includes(profSearchQuery.toLowerCase());

    let matchesFilter = true;
    if (profTypeFilter !== "All Types") {
      matchesFilter =
        prof.type === profTypeFilter || prof.category === profTypeFilter;
    }
    return matchesSearch && matchesFilter;
  });

  // --- Open Modal Helpers ---
  const handleOpenAdd = () => {
    setIsEditing(false);
    setFormName("");
    setFormEmail("");
    setFormType("Full-time");
    setFormCategory("General Education");
    setFormAvailability(initialAvailability);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prof) => {
    setIsEditing(true);
    setFormName(prof.name);
    setFormEmail(prof.email);
    setFormType(prof.type);
    setFormCategory(prof.category);
    setFormAvailability({ ...prof.availability });
    setIsModalOpen(true);
  };

  // --- Matrix Field Handler ---
  const toggleCheckboxValue = (day, index) => {
    setFormAvailability((prev) => {
      const updatedRow = [...prev[day]];
      updatedRow[index] = !updatedRow[index];
      return { ...prev, [day]: updatedRow };
    });
  };

  // --- Form Submission CRUD ---
  const handleFormSubmit = (e) => {
    e.preventDefault();

    const savedAvailability =
      formType === "Full-time"
        ? {
            Tuesday: [true, true, true],
            Wednesday: [true, true, true],
            Thursday: [true, true, true],
            Friday: [true, true, true],
            Saturday: [true, true, true],
          }
        : formAvailability;

    if (isEditing) {
      const updated = professors.map((p) =>
        p.id === activeProf.id
          ? {
              ...p,
              name: formName,
              email: formEmail,
              type: formType,
              category: formCategory,
              availability: savedAvailability,
            }
          : p,
      );
      setProfessors(updated);
    } else {
      const newProf = {
        id: Date.now(),
        name: formName,
        email: formEmail,
        type: formType,
        category: formCategory,
        availability: savedAvailability,
      };
      setProfessors([...professors, newProf]);
      setSelectedProfessorId(newProf.id);
    }
    setIsModalOpen(false);
  };

  const handleDeleteProf = (id) => {
    if (confirm(`Remove ${activeProf.name} permanently from KAIROS?`)) {
      const revisedData = professors.filter((p) => p.id !== id);
      setProfessors(revisedData);
      if (revisedData.length > 0) {
        setSelectedProfessorId(revisedData[0].id);
      }
    }
  };

  return (
    <div style={{ width: "100%" }}>
      {/* BRAND ALIGNED TOP HEADER BAR */}
      <div
        className="view-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          width: "100%",
          marginBottom: "20px",
        }}
      >
        <div>
          <h1 className="view-title brand-blue-header">Faculty Management</h1>
        </div>
        <button
          className="btn-primary-blue"
          onClick={handleOpenAdd}
          style={{
            padding: "10px 20px",
            borderRadius: "10px",
            fontWeight: "600",
          }}
        >
          + Add Professor
        </button>
      </div>

      <div className="sections-workspace-layout">
        {/* LEFT SELECTION ROSTER PANEL */}
        <div>
          <div className="control-hub-card">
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
                placeholder="Search faculty..."
                value={profSearchQuery}
                onChange={(e) => setProfSearchQuery(e.target.value)}
                className="search-input-field"
                style={{ paddingLeft: "40px" }}
              />
            </div>

            {/* COHESIVE FUNNEL EMOJI FILTER BAR MATCHING SUBJECTS DESIGN */}
            <div style={{ marginTop: "10px", position: "relative" }}>
              <span
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "11px",
                  zIndex: 2,
                  pointerEvents: "none",
                  fontSize: "14px",
                }}
              >
                ⏳ Filter:
              </span>
              <select
                value={profTypeFilter}
                onChange={(e) => setProfTypeFilter(e.target.value)}
                className="search-input-field"
                style={{
                  backgroundColor: "#ffffff",
                  cursor: "pointer",
                  paddingLeft: "78px",
                }}
              >
                <option value="All Types">All Roles</option>
                <option value="Full-time">Full-time Only</option>
                <option value="Part-time">Part-time Only</option>
                <option value="General Education">General Education</option>
                <option value="Specialized Education">
                  Specialized Education
                </option>
              </select>
            </div>
          </div>

          {/* LEFT ROSTER LISTING VIA INTERACTIVE CARDS */}
          <div
            className="sections-vertical-scrollway"
            style={{ marginTop: "14px", maxHeight: "calc(100vh - 280px)" }}
          >
            {filteredProfessors.map((prof) => {
              const isSelected = activeProf?.id === prof.id;
              return (
                <div
                  key={prof.id}
                  onClick={() => setSelectedProfessorId(prof.id)}
                  className={`section-interactive-card section-tab-item ${isSelected ? "focused-active active-section-blue" : ""}`}
                >
                  <div style={{ minWidth: "0", flex: 1 }}>
                    <h4
                      style={{
                        margin: "0 0 6px 0",
                        fontSize: "14px",
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      {prof.name}
                    </h4>

                    <div
                      style={{
                        display: "flex",
                        gap: "6px",
                        alignItems: "center",
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        className={`meta-tag-badge ${prof.type === "Full-time" ? "blue" : "gray"}`}
                      >
                        {prof.type}
                      </span>
                      <span
                        className="meta-tag-badge course-badge"
                        style={{ fontSize: "10px", padding: "2px 6px" }}
                      >
                        {prof.category === "Specialized Education"
                          ? "Specialized"
                          : "Gen Ed"}
                      </span>
                    </div>
                  </div>
                  <span className="chevron-icon">›</span>
                </div>
              );
            })}
            {filteredProfessors.length === 0 && (
              <div className="empty-state-notice">
                No professor entries match your criteria.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT METRICS DISPLAY CANVAS */}
        <div className="students-canvas-drawer">
          {activeProf ? (
            <div>
              <div
                className="students-header-ribbon"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <h2
                    className="view-title student-directory-gray-header"
                    style={{ fontSize: "22px", marginBottom: 20 }}
                  >
                    {activeProf.name}
                  </h2>

                  {/* MULTI-LINE COLORED INFOBADGES */}
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <span className="meta-tag-badge label-tag">
                      email: {activeProf.email}
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                      flexWrap: "wrap",
                      marginTop: "2px",
                    }}
                  >
                    <span
                      className={`meta-tag-badge ${activeProf.type === "Full-time" ? "blue" : "gray"}`}
                    >
                      {activeProf.type}
                    </span>
                    <span className="meta-tag-badge course-badge">
                      {activeProf.category}
                    </span>
                  </div>
                </div>
                <div className="row-action-buttons-group">
                  <button
                    onClick={() => handleOpenEdit(activeProf)}
                    className="btn-inline-icon edit"
                  >
                    📝 Edit
                  </button>
                  <button
                    onClick={() => handleDeleteProf(activeProf.id)}
                    className="btn-inline-icon delete"
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>

              {/* TIMETABLE ROSTER GRID */}
              <div style={{ marginTop: "28px" }}>
                <h3
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#64748b",
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    marginBottom: "12px",
                  }}
                >
                  Availability Timetable Roster
                </h3>

                <div
                  style={{
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    overflow: "hidden",
                    backgroundColor: "#ffffff",
                  }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "160px repeat(5, 1fr)",
                      backgroundColor: "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                      padding: "10px 0",
                      textAlign: "center",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#475569",
                    }}
                  >
                    <div style={{ textAlign: "left", paddingLeft: "16px" }}>
                      Availability Slot
                    </div>
                    <div>TUE</div>
                    <div>WED</div>
                    <div>THU</div>
                    <div>FRI</div>
                    <div>SAT</div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {timeSlots.map((slot, timeIdx) => (
                      <div
                        key={timeIdx}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "160px repeat(5, 1fr)",
                          borderBottom:
                            timeIdx === 2 ? "none" : "1px solid #f1f5f9",
                          alignItems: "center",
                          padding: "14px 0",
                          textAlign: "center",
                        }}
                      >
                        <div
                          style={{
                            textAlign: "left",
                            paddingLeft: "16px",
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "#475569",
                          }}
                        >
                          {slot}
                        </div>
                        {days.map((day) => {
                          const isAvailable =
                            activeProf.availability?.[day]?.[timeIdx];
                          return (
                            <div
                              key={day}
                              style={{
                                display: "flex",
                                justifyContent: "center",
                              }}
                            >
                              <div
                                style={{
                                  width: "24px",
                                  height: "24px",
                                  borderRadius: "6px",
                                  backgroundColor: isAvailable
                                    ? "#eff6ff"
                                    : "#f8fafc",
                                  border: isAvailable
                                    ? "1px solid #bfdbfe"
                                    : "1px solid #e2e8f0",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  color: "#2563eb",
                                  fontSize: "11px",
                                  fontWeight: "bold",
                                }}
                              >
                                {isAvailable ? "✓" : ""}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
                {activeProf.type === "Full-time" && (
                  <p
                    style={{
                      marginTop: "12px",
                      fontSize: "12px",
                      color: "#ef4444",
                      fontStyle: "italic",
                      fontWeight: "500",
                    }}
                  >
                    * Time tables of Full-time instructors cannot be edited
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="empty-state-notice" style={{ padding: "100px 0" }}>
              Select an instructional personnel profile to view metrics.
            </div>
          )}
        </div>
      </div>

      {/* OVERLAY DIALOG MODAL */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div
            className="modal-card"
            style={{ width: "580px", maxWidth: "95%" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="view-title" style={{ fontSize: "18px" }}>
                {isEditing
                  ? "Modify Faculty Settings"
                  : "Create Faculty Profile"}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "16px",
                  cursor: "pointer",
                  color: "#94a3b8",
                }}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleFormSubmit}
              style={{ display: "flex", flexDirection: "column", gap: "14px" }}
            >
              <div className="form-group">
                <label>Professor Name</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Prof. Ruby Rojas"
                  required
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="e.g., r.rojas@iacademy.edu.ph"
                  required
                  className="form-input"
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                }}
              >
                <div className="form-group">
                  <label>Employment Type</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className="form-input"
                  >
                    <option value="Full-time">Full-time Status</option>
                    <option value="Part-time">Part-time Status</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Department</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="form-input"
                  >
                    <option value="General Education">General Education</option>
                    <option value="Specialized Education">
                      Specialized Education
                    </option>
                  </select>
                </div>
              </div>

              {formType === "Part-time" && (
                <div
                  style={{
                    borderTop: "1px solid #e2e8f0",
                    paddingTop: "12px",
                    marginTop: "4px",
                  }}
                >
                  <label
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#475569",
                      display: "block",
                      marginBottom: "8px",
                      textTransform: "uppercase",
                    }}
                  >
                    Select Availability (Tue-Sat)
                  </label>
                  <div
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "150px repeat(5, 1fr)",
                        backgroundColor: "#f8fafc",
                        padding: "6px 0",
                        fontWeight: "bold",
                        textAlign: "center",
                        borderBottom: "1px solid #e2e8f0",
                        fontSize: "11px",
                        color: "#64748b",
                      }}
                    >
                      <div style={{ textAlign: "left", paddingLeft: "12px" }}>
                        Slots
                      </div>
                      <div>Tue</div>
                      <div>Wed</div>
                      <div>Thu</div>
                      <div>Fri</div>
                      <div>Sat</div>
                    </div>
                    {timeSlots.map((slot, timeIdx) => (
                      <div
                        key={timeIdx}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "150px repeat(5, 1fr)",
                          padding: "8px 0",
                          borderBottom:
                            timeIdx === 2 ? "none" : "1px solid #f1f5f9",
                          alignItems: "center",
                          textAlign: "center",
                        }}
                      >
                        <div
                          style={{
                            textAlign: "left",
                            paddingLeft: "12px",
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#64748b",
                          }}
                        >
                          {slot}
                        </div>
                        {days.map((day) => (
                          <div
                            key={day}
                            style={{
                              display: "flex",
                              justifyContent: "center",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={formAvailability[day][timeIdx]}
                              onChange={() => toggleCheckboxValue(day, timeIdx)}
                              className="form-checkbox-large"
                            />
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn-primary-blue"
                style={{
                  width: "100%",
                  padding: "12px",
                  cursor: "pointer",
                  marginTop: "10px",
                }}
              >
                {isEditing ? "Save Profile Parameters" : "Register Instructor"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
