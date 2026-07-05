import { useState, useContext, useEffect, useRef } from "react";
import { DataContext } from "../context/DataContext";

export default function Rooms() {
  const { rooms, setRooms, selectedRoomId, setSelectedRoomId } =
    useContext(DataContext);

  // --- Modal & Context Submenu UI Control States ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [activeMenuRoomId, setActiveMenuRoomId] = useState(null);

  // --- Context Field States ---
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("Classroom");

  const actionMenuRef = useRef(null);

  // Structural Constants
  const days = ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const timeSlots = [
    "7:30 AM - 11:00 AM",
    "11:00 AM - 2:30 PM",
    "2:30 PM - 6:00 PM",
  ];

  // Identify currently focused index item object
  const activeRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];

  // Dismiss dropdown element when user targets external layout parameters
  useEffect(() => {
    function clickOutsideHandler(event) {
      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(event.target)
      ) {
        setActiveMenuRoomId(null);
      }
    }
    document.addEventListener("mousedown", clickOutsideHandler);
    return () => document.removeEventListener("mousedown", clickOutsideHandler);
  }, []);

  // --- Action Form Control Handlers ---
  const handleOpenAddModal = () => {
    setIsEditing(false);
    setFormName("");
    setFormType("Classroom");
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (room) => {
    setIsEditing(true);
    setFormName(room.name);
    setFormType(room.type);
    setIsModalOpen(true);
    setActiveMenuRoomId(null);
  };

  const handleRoomDeletion = (id, name) => {
    setActiveMenuRoomId(null);
    if (confirm(`Remove room "${name}" permanently from KAIROS?`)) {
      const filtered = rooms.filter((r) => r.id !== id);
      setRooms(filtered);
      if (selectedRoomId === id && filtered.length > 0) {
        setSelectedRoomId(filtered[0].id);
      }
    }
  };

  const handleFormSubmission = (e) => {
    e.preventDefault();
    if (isEditing) {
      setRooms(
        rooms.map((r) =>
          r.id === activeRoom.id ? { ...r, name: formName, type: formType } : r,
        ),
      );
    } else {
      const newRoom = {
        id: Date.now(),
        name: formName,
        type: formType,
        availability: {
          Tuesday: [false, false, false],
          Wednesday: [false, false, false],
          Thursday: [false, false, false],
          Friday: [false, false, false],
          Saturday: [false, false, false],
        },
      };
      setRooms([...rooms, newRoom]);
      setSelectedRoomId(newRoom.id);
    }
    setIsModalOpen(false);
  };

  // --- Timetable Tracking Modifiers ---
  const toggleIndividualCell = (day, index) => {
    if (!activeRoom) return;
    const currentAvailability = { ...activeRoom.availability };
    currentAvailability[day][index] = !currentAvailability[day][index];

    setRooms(
      rooms.map((r) =>
        r.id === activeRoom.id
          ? { ...r, availability: currentAvailability }
          : r,
      ),
    );
  };

  const bulkColumnAction = (day, fillStatus) => {
    if (!activeRoom) return;
    const currentAvailability = { ...activeRoom.availability };
    currentAvailability[day] = [fillStatus, fillStatus, fillStatus];

    setRooms(
      rooms.map((r) =>
        r.id === activeRoom.id
          ? { ...r, availability: currentAvailability }
          : r,
      ),
    );
  };

  return (
    <div style={{ width: "100%" }}>
      {/* BRAND VIEW HEADER PANEL */}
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
          <h1 className="view-title brand-blue-header">Rooms Management</h1>
        </div>
        <button
          className="btn-primary-blue"
          onClick={handleOpenAddModal}
          style={{
            padding: "10px 20px",
            borderRadius: "10px",
            fontWeight: "600",
          }}
        >
          + Add Room
        </button>
      </div>

      <div className="sections-workspace-layout">
        {/* LEFT WORKSPACE SELECTION SECTOR */}
        <div style={{ width: "300px", flexShrink: 0 }}>
          <div
            className="sections-vertical-scrollway"
            style={{
              maxHeight: "calc(100vh - 220px)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            {rooms.map((room) => {
              const isSelected = activeRoom?.id === room.id;
              return (
                <div
                  key={room.id}
                  onClick={() => setSelectedRoomId(room.id)}
                  className={`section-interactive-card section-tab-item ${isSelected ? "focused-active active-section-blue" : ""}`}
                  style={{
                    position: "relative",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "16px",
                  }}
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
                      {room.name}
                    </h4>
                    <span
                      className="meta-tag-badge gray"
                      style={{ fontSize: "11px" }}
                    >
                      {room.type}
                    </span>
                  </div>

                  {/* THREE-DOT INTERACTIVE POPUP ELEMENT CONTAINER */}
                  <div
                    style={{ position: "relative" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() =>
                        setActiveMenuRoomId(
                          activeMenuRoomId === room.id ? null : room.id,
                        )
                      }
                      style={{
                        background: "none",
                        border: "none",
                        fontSize: "18px",
                        cursor: "pointer",
                        color: "#94a3b8",
                        padding: "0 4px",
                      }}
                    >
                      ⋮
                    </button>

                    {activeMenuRoomId === room.id && (
                      <div
                        ref={actionMenuRef}
                        style={{
                          position: "absolute",
                          right: 0,
                          top: "22px",
                          backgroundColor: "#ffffff",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                          zIndex: 50,
                          width: "140px",
                        }}
                      >
                        <button
                          onClick={() => handleOpenEditModal(room)}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "10px 12px",
                            textAlign: "left",
                            border: "none",
                            background: "none",
                            fontSize: "13px",
                            cursor: "pointer",
                            color: "#334155",
                          }}
                        >
                          📝 Rename / Edit
                        </button>
                        <button
                          onClick={() => handleRoomDeletion(room.id, room.name)}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "10px 12px",
                            textAlign: "left",
                            border: "none",
                            background: "#fff5f5",
                            fontSize: "13px",
                            cursor: "pointer",
                            color: "#ef4444",
                          }}
                        >
                          🗑️ Delete Room
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {rooms.length === 0 && (
              <div className="empty-state-notice">
                No facilities matched in collection storage.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT WORKSPACE DETAILS GRID CANVAS */}
        <div className="students-canvas-drawer">
          {activeRoom ? (
            <div>
              <div
                className="students-header-ribbon"
                style={{
                  borderBottom: "1px solid #f1f5f9",
                  paddingBottom: "16px",
                  marginBottom: "24px",
                }}
              >
                <h2
                  className="view-title student-directory-gray-header"
                  style={{ fontSize: "22px", margin: 0 }}
                >
                  {activeRoom.name}{" "}
                </h2>
                <div style={{ display: "flex", gap: "6px", marginTop: "6px" }}>
                  <span className="meta-tag-badge blue">
                    {activeRoom.type}{" "}
                  </span>
                </div>
              </div>

              {/* SCHEDULE ROSTER MAP WRAPPER TABLE */}
              <div>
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
                  Room Availability Framework Roster
                </h3>

                <div
                  style={{
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    overflow: "hidden",
                    backgroundColor: "#ffffff",
                  }}
                >
                  {/* MATRIX GRID COLS TITLE LINE */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "160px repeat(5, 1fr)",
                      backgroundColor: "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                      padding: "12px 0",
                      textAlign: "center",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#475569",
                    }}
                  >
                    <div style={{ textAlign: "left", paddingLeft: "16px" }}>
                      TIMEFRAME SLOTS
                    </div>
                    {days.map((d) => (
                      <div key={d}>{d.toUpperCase().substring(0, 3)}</div>
                    ))}
                  </div>

                  {/* ITERATIVE SLOTS MATRIX TRACK ROWS */}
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
                            activeRoom.availability?.[day]?.[timeIdx] || false;
                          return (
                            <div
                              key={day}
                              style={{
                                display: "flex",
                                justifyContent: "center",
                                alignItems: "center",
                              }}
                            >
                              <div
                                onClick={() =>
                                  toggleIndividualCell(day, timeIdx)
                                }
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
                                  justifyContent: "center", // FIXED Typo from justify to justifyContent
                                  color: "#2563eb",
                                  fontSize: "14px", // Increased slightly for better fit
                                  fontWeight: "bold",
                                  cursor: "pointer",
                                  userSelect: "none",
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

                  {/* INTERACTIVE COLUMN BULK CONTROLS PANEL BLOCK FOOTER */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "160px repeat(5, 1fr)",
                      backgroundColor: "#f8fafc",
                      borderTop: "1px solid #e2e8f0",
                      padding: "10px 0",
                      textAlign: "center",
                      alignItems: "center",
                    }}
                  >
                    <div
                      style={{
                        textAlign: "left",
                        paddingLeft: "16px",
                        fontSize: "11px",
                        fontWeight: 700,
                        color: "#64748b",
                      }}
                    >
                      BULK ACTIONS:
                    </div>
                    {days.map((day) => {
                      const isFullyChecked =
                        activeRoom.availability?.[day]?.every((v) => v) ||
                        false;
                      return (
                        <div
                          key={day}
                          style={{ display: "flex", justifyContent: "center" }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              bulkColumnAction(day, !isFullyChecked)
                            }
                            style={{
                              border: "none",
                              padding: "4px 6px",
                              borderRadius: "4px",
                              fontSize: "10px",
                              fontWeight: "700",
                              cursor: "pointer",
                              backgroundColor: isFullyChecked
                                ? "#fee2e2"
                                : "#e0f2fe",
                              color: isFullyChecked ? "#ef4444" : "#0369a1",
                            }}
                          >
                            {isFullyChecked ? "Clear Day" : "Fill Day"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-state-notice" style={{ padding: "120px 0" }}>
              Please select an asset resource tracking target from the panel
              sidebar.
            </div>
          )}
        </div>
      </div>

      {/* OVERLAY INTERACTIVE MODAL COMPONENT WINDOW */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div
            className="modal-card"
            style={{ width: "480px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="view-title" style={{ fontSize: "18px" }}>
                {isEditing
                  ? "Modify Facility Configuration"
                  : "Register New Campus Room"}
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
              onSubmit={handleFormSubmission}
              style={{ display: "flex", flexDirection: "column", gap: "14px" }}
            >
              <div className="form-group">
                <label>Room Identifier Title</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Room 502, Tech Lab A"
                  required
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Operational Structural Classification</label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                  className="form-input"
                >
                  <option value="Classroom">Classroom</option>
                  <option value="Laboratory">Laboratory</option>
                </select>
              </div>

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
                {isEditing
                  ? "Save Asset Configurations"
                  : "Confirm Registration"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
