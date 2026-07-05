import { useState, useEffect, useRef } from "react";
import { useData } from "../context/DataContext";

export default function Dashboard() {
  const { sections, subjects, professors, rooms } = useData();

  // --- API Solver State Management ---
  const [connectionStatus, setConnectionStatus] = useState("Checking...");
  const [solverId, setSolverId] = useState(null);
  const [solverState, setSolverState] = useState({
    status: "idle", // 'idle', 'ready', 'running', 'paused', 'completed', 'failed'
    current_generation: 0,
    best_energy: 0,
    hard_violations: 0,
    error_message: null,
    best_schedule: null,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Filtering & View Control for the Schedule Grid ---
  const [scheduleViewType, setScheduleViewType] = useState("section"); // 'section', 'room', 'faculty'
  const [filterEntityId, setFilterEntityId] = useState("");

  const pollIntervalRef = useRef(null);

  // Layout Constants
  const days = ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const timeSlots = [
    "7:30 AM - 11:00 AM",
    "11:00 AM - 2:30 PM",
    "2:30 PM - 6:00 PM",
  ];

  // --- 1. Connection Monitoring ---
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await fetch("http://localhost:8000/");
        if (res.ok) {
          const data = await res.json();
          setConnectionStatus(`Connected (${data.engine})`);
        } else {
          setConnectionStatus("Error Response");
        }
      } catch (err) {
        setConnectionStatus("Offline (C++ Server Not Running)");
      }
    };
    checkBackend();
    const interval = setInterval(checkBackend, 5000);
    return () => clearInterval(interval);
  }, []);

  // --- 2. Auto-Select Filter Entity when Schedule is Loaded ---
  useEffect(() => {
    if (solverState.best_schedule && !filterEntityId) {
      if (scheduleViewType === "section" && sections.length > 0) {
        setFilterEntityId(sections[0].id.toString());
      } else if (scheduleViewType === "room" && rooms.length > 0) {
        setFilterEntityId(rooms[0].id.toString());
      } else if (scheduleViewType === "faculty" && professors.length > 0) {
        setFilterEntityId(professors[0].id.toString());
      }
    }
  }, [
    solverState.best_schedule,
    scheduleViewType,
    sections,
    rooms,
    professors,
  ]);

  // --- 3. Clean up Polling on Unmount ---
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  // --- Helper: Run System Health Check ---
  const systemHealth = {
    hasSections: sections.length > 0,
    hasSubjects: Object.values(subjects).some((arr) => arr.length > 0),
    hasFaculty: professors.length > 0,
    hasRooms: rooms.length > 0,
    isSolvable:
      sections.length > 0 &&
      professors.length > 0 &&
      rooms.length > 0 &&
      Object.values(subjects).some((arr) => arr.length > 0),
  };

  // --- 4. Marshalling & Solver Execution ---
  const handleStartOptimization = async () => {
    if (!systemHealth.isSolvable) {
      alert(
        "System is not ready for scheduling. Please ensure you have added sections, subjects, faculty, and rooms.",
      );
      return;
    }

    setIsSubmitting(true);
    setSolverState((prev) => ({
      ...prev,
      status: "initializing",
      error_message: null,
    }));

    try {
      // Create Category & Subject ID mappings
      // General Education -> Category 1
      // Specialized Education -> Category 2
      const subjectCategories = {};
      const subjectIdToNumber = {};
      let subjectIntCounter = 1;

      // Collect all events and build subject categories map
      const eventsPayload = [];
      let eventIntCounter = 1;

      sections.forEach((sec) => {
        const secSubjects = subjects[sec.id] || [];
        secSubjects.forEach((subj) => {
          // Assign a unique integer ID for this subject if not already done
          if (!subjectIdToNumber[subj.id]) {
            subjectIdToNumber[subj.id] = subjectIntCounter++;
          }
          const subjectNumberId = subjectIdToNumber[subj.id];

          // Map subject category
          const isLab = subj.isLab || false;
          subjectCategories[subjectNumberId] =
            subj.category === "General Education" && !isLab ? 1 : 2;

          // Create the ClassEvent
          eventsPayload.push({
            event_id: eventIntCounter++,
            section_id: Number(sec.id),
            subject_id: subjectNumberId,
          });
        });
      });

      // Format Faculty
      const facultyPayload = professors.map((prof) => {
        // Faculty is qualified to teach subjects belonging to their category
        const profCategoryNum = prof.category === "General Education" ? 1 : 2;
        const qualifiedSubjects = [];

        // Find all subjects in this category
        sections.forEach((sec) => {
          const secSubjects = subjects[sec.id] || [];
          secSubjects.forEach((subj) => {
            const isLab = subj.isLab || false;
            const subjCatNum =
              subj.category === "General Education" && !isLab ? 1 : 2;
            if (subjCatNum === profCategoryNum) {
              const numId = subjectIdToNumber[subj.id];
              if (numId && !qualifiedSubjects.includes(numId)) {
                qualifiedSubjects.push(numId);
              }
            }
          });
        });

        // Format availabilities: Tuesday-Saturday (Day 0-4), 3 slots per day
        let availabilities = [];
        days.forEach((day, dayIdx) => {
          const slots = prof.availability?.[day] || [false, false, false];
          slots.forEach((slotActive, slotIdx) => {
            if (slotActive) {
              availabilities.push(dayIdx * 3 + slotIdx);
            }
          });
        });

        // Fail-safe fallback: if no availabilities are set, assume fully available
        if (availabilities.length === 0) {
          availabilities = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
        }

        return {
          id: Number(prof.id),
          subjects: qualifiedSubjects,
          availabilities: availabilities,
        };
      });

      // Format Rooms
      const roomsPayload = rooms.map((rm) => {
        const roomCategoryNum = rm.type === "Classroom" ? 1 : 2;

        let availabilities = [];
        days.forEach((day, dayIdx) => {
          const slots = rm.availability?.[day] || [false, false, false];
          slots.forEach((slotActive, slotIdx) => {
            if (slotActive) {
              availabilities.push(dayIdx * 3 + slotIdx);
            }
          });
        });

        // Fail-safe fallback: if no availabilities are set, assume fully available
        if (availabilities.length === 0) {
          availabilities = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
        }

        return {
          id: Number(rm.id),
          category_id: roomCategoryNum,
          availabilities: availabilities,
        };
      });

      // Complete Schedule Request Schema
      const requestPayload = {
        timeslots: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
        events: eventsPayload,
        faculty: facultyPayload,
        rooms: roomsPayload,
        subject_categories: subjectCategories,
        faculty_preferences: [],
        section_preferences: [],
      };

      // 1. Create Solver Job
      const createRes = await fetch("http://localhost:8000/solvers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });

      if (!createRes.ok) {
        const errData = await createRes.json();
        throw new Error(
          errData.detail?.message ||
            errData.detail ||
            "Failed to initialize solver.",
        );
      }

      const createData = await createRes.json();
      const newSolverId = createData.solver_id;
      setSolverId(newSolverId);

      // 2. Start Solver Job Asynchronously
      const startRes = await fetch(
        `http://localhost:8000/solvers/${newSolverId}/start`,
        {
          method: "POST",
        },
      );

      if (!startRes.ok) {
        throw new Error("Failed to dispatch background solver thread.");
      }

      setSolverState((prev) => ({ ...prev, status: "running" }));
      startPolling(newSolverId);
    } catch (err) {
      console.error(err);
      setSolverState((prev) => ({
        ...prev,
        status: "failed",
        error_message:
          err.message || "Network connection failure during initialization.",
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- 5. Solver Progress Polling ---
  const startPolling = (id) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollIntervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`http://localhost:8000/solvers/${id}/progress`);
        if (!res.ok) throw new Error("Failed to poll progress.");
        const data = await res.json();

        setSolverState((prev) => ({
          ...prev,
          status: data.status,
          current_generation: data.current_generation,
          best_energy: data.best_energy,
          hard_violations: data.hard_violations,
          error_message: data.error_message,
          best_schedule: data.best_schedule || prev.best_schedule,
        }));

        // Stop polling if completed or failed
        if (data.status === "completed" || data.status === "failed") {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 1000);
  };

  // --- 6. Interactive Job Control Handlers ---
  const handlePause = async () => {
    if (!solverId) return;
    try {
      await fetch(`http://localhost:8000/solvers/${solverId}/pause`, {
        method: "POST",
      });
      setSolverState((prev) => ({ ...prev, status: "paused" }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleResume = async () => {
    if (!solverId) return;
    try {
      await fetch(`http://localhost:8000/solvers/${solverId}/resume`, {
        method: "POST",
      });
      setSolverState((prev) => ({ ...prev, status: "running" }));
      startPolling(solverId);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancel = async () => {
    if (!solverId) return;
    if (!confirm("Are you sure you want to cancel the current scheduling job?"))
      return;
    try {
      await fetch(`http://localhost:8000/solvers/${solverId}/cancel`, {
        method: "POST",
      });
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      setSolverState((prev) => ({
        ...prev,
        status: "failed",
        error_message: "Optimization job canceled by user.",
      }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleReset = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    setSolverId(null);
    setSolverState({
      status: "idle",
      current_generation: 0,
      best_energy: 0,
      hard_violations: 0,
      error_message: null,
      best_schedule: null,
    });
  };

  const handleResetDatabase = () => {
    if (
      confirm(
        "Reset the local database to its fresh out-of-the-box defaults? This will clear any changes you made in the browser's cache.",
      )
    ) {
      localStorage.removeItem("myRooms");
      localStorage.removeItem("myProfessors");
      localStorage.removeItem("mySections");
      localStorage.removeItem("mySubjects");
      localStorage.removeItem("myCourses");
      window.location.reload();
    }
  };

  // --- 7. Render Timetable Matrix Mapping ---
  const renderScheduleGrid = () => {
    if (!solverState.best_schedule || !solverState.best_schedule.genes) {
      return (
        <div
          className="empty-state-notice"
          style={{
            padding: "60px 0",
            border: "1px dashed #cbd5e1",
            borderRadius: "12px",
          }}
        >
          📅 No active timetable loaded. Run the C++ solver to generate the
          master schedule.
        </div>
      );
    }

    const genes = solverState.best_schedule.genes;

    // Filter genes based on view type and selected entity
    const filteredGenes = genes.filter((gene) => {
      if (!filterEntityId) return true;
      if (scheduleViewType === "section") {
        return gene.section_id.toString() === filterEntityId;
      } else if (scheduleViewType === "room") {
        return gene.room_id.toString() === filterEntityId;
      } else if (scheduleViewType === "faculty") {
        return gene.faculty_id.toString() === filterEntityId;
      }
      return true;
    });

    // Map genes to day and slot grid [dayIdx][slotIdx]
    const grid = Array(5)
      .fill(null)
      .map(() =>
        Array(3)
          .fill(null)
          .map(() => []),
      );

    filteredGenes.forEach((gene) => {
      const timeslot = gene.timeslot_id;
      const dayIdx = Math.floor(timeslot / 3);
      const slotIdx = timeslot % 3;

      if (dayIdx >= 0 && dayIdx < 5 && slotIdx >= 0 && slotIdx < 3) {
        grid[dayIdx][slotIdx].push(gene);
      }
    });

    return (
      <div style={{ marginTop: "20px" }}>
        {/* Timetable Filter Bar */}
        <div
          style={{
            display: "flex",
            gap: "12px",
            marginBottom: "16px",
            alignItems: "center",
            backgroundColor: "#f8fafc",
            padding: "12px",
            borderRadius: "10px",
            border: "1px solid #e2e8f0",
          }}
        >
          <span style={{ fontSize: "13px", fontWeight: 700, color: "#475569" }}>
            VIEW TIMETABLE BY:
          </span>

          <select
            value={scheduleViewType}
            onChange={(e) => {
              setScheduleViewType(e.target.value);
              setFilterEntityId("");
            }}
            className="form-input"
            style={{ width: "140px", padding: "6px", marginBottom: 0 }}
          >
            <option value="section">Class Section</option>
            <option value="room">Classroom/Lab</option>
            <option value="faculty">Instructor</option>
          </select>

          <select
            value={filterEntityId}
            onChange={(e) => setFilterEntityId(e.target.value)}
            className="form-input"
            style={{ width: "220px", padding: "6px", marginBottom: 0 }}
          >
            <option value="">-- Select Target --</option>
            {scheduleViewType === "section" &&
              sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.course})
                </option>
              ))}
            {scheduleViewType === "room" &&
              rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.type})
                </option>
              ))}
            {scheduleViewType === "faculty" &&
              professors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </div>

        {/* Timetable Matrix */}
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            overflow: "hidden",
            backgroundColor: "#ffffff",
            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.05)",
          }}
        >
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
              letterSpacing: "0.05em",
            }}
          >
            <div style={{ textAlign: "left", paddingLeft: "16px" }}>
              TIME FRAME
            </div>
            {days.map((d) => (
              <div key={d}>{d.toUpperCase()}</div>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            {timeSlots.map((slot, timeIdx) => (
              <div
                key={timeIdx}
                style={{
                  display: "grid",
                  gridTemplateColumns: "160px repeat(5, 1fr)",
                  borderBottom: timeIdx === 2 ? "none" : "1px solid #f1f5f9",
                  alignItems: "stretch",
                  minHeight: "110px",
                  textAlign: "center",
                }}
              >
                {/* Time Slot Label */}
                <div
                  style={{
                    textAlign: "left",
                    padding: "16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#475569",
                    backgroundColor: "#f8fafc",
                    display: "flex",
                    alignItems: "center",
                    borderRight: "1px solid #f1f5f9",
                  }}
                >
                  {slot}
                </div>

                {/* Day Columns */}
                {days.map((day, dayIdx) => {
                  const cellGenes = grid[dayIdx][timeIdx];
                  return (
                    <div
                      key={day}
                      style={{
                        padding: "8px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                        justifyContent: "center",
                        alignItems: "center",
                        borderRight: "1px solid #f1f5f9",
                        backgroundColor:
                          cellGenes.length > 0 ? "#f0f9ff" : "transparent",
                      }}
                    >
                      {cellGenes.map((gene, gIdx) => {
                        // Find human-readable details
                        const secObj = sections.find(
                          (s) => s.id === gene.section_id,
                        );
                        const profObj = professors.find(
                          (p) => p.id === gene.faculty_id,
                        );
                        const roomObj = rooms.find(
                          (r) => r.id === gene.room_id,
                        );

                        // Search all subjects in all sections for matches
                        let subjectObj = null;
                        Object.values(subjects).forEach((subjArr) => {
                          const match = subjArr.find(
                            (s) =>
                              s.id === gene.subject_id ||
                              ((subjectIdToNumber) => {
                                // Helper map search
                              }),
                          );
                          if (match) subjectObj = match;
                        });

                        // Fallback search by index if subject ID mapping was integer-modified
                        if (!subjectObj) {
                          // Let's deduce code
                          sections.forEach((s) => {
                            const arr = subjects[s.id] || [];
                            const match = arr.find(
                              (item, idx) => idx + 1 === gene.subject_id,
                            );
                            if (match) subjectObj = match;
                          });
                        }

                        const hasConflict = gene.hard_penalty > 0;

                        return (
                          <div
                            key={gIdx}
                            style={{
                              width: "100%",
                              padding: "8px",
                              borderRadius: "8px",
                              backgroundColor: hasConflict
                                ? "#fef2f2"
                                : "#ffffff",
                              border: hasConflict
                                ? "1px solid #fca5a5"
                                : "1px solid #e2e8f0",
                              boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1)",
                              textAlign: "left",
                              fontSize: "11px",
                              lineHeight: "1.4",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                marginBottom: "4px",
                              }}
                            >
                              <strong
                                style={{
                                  color: hasConflict ? "#b91c1c" : "#1e3a8a",
                                  fontSize: "12px",
                                }}
                              >
                                {subjectObj
                                  ? subjectObj.code
                                  : `Subject ${gene.subject_id}`}
                              </strong>
                              {hasConflict && (
                                <span
                                  style={{
                                    backgroundColor: "#fee2e2",
                                    color: "#b91c1c",
                                    fontSize: "9px",
                                    fontWeight: "bold",
                                    padding: "1px 4px",
                                    borderRadius: "4px",
                                    border: "1px solid #f87171",
                                  }}
                                >
                                  CONFLICT
                                </span>
                              )}
                            </div>

                            <div
                              style={{
                                color: "#334155",
                                fontWeight: 600,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                marginBottom: "2px",
                              }}
                            >
                              {subjectObj
                                ? subjectObj.name
                                : "Intro to Computing"}
                            </div>

                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "1px",
                                color: "#64748b",
                                fontSize: "10px",
                              }}
                            >
                              <div>
                                👤{" "}
                                {profObj
                                  ? profObj.name
                                  : `Faculty ${gene.faculty_id}`}
                              </div>
                              <div>
                                🏢{" "}
                                {roomObj
                                  ? roomObj.name
                                  : `Room ${gene.room_id}`}
                              </div>
                              {scheduleViewType !== "section" && (
                                <div
                                  style={{ color: "#0369a1", fontWeight: 600 }}
                                >
                                  👥 Section:{" "}
                                  {secObj
                                    ? secObj.name
                                    : `Section ${gene.section_id}`}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {cellGenes.length === 0 && (
                        <span
                          style={{
                            color: "#94a3b8",
                            fontSize: "10px",
                            fontStyle: "italic",
                          }}
                        >
                          Free
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // --- 8. Render Progress bar / Stats ---
  const renderSolverProgress = () => {
    const isSolving =
      solverState.status === "running" || solverState.status === "paused";
    const progressPercent = Math.min(
      100,
      Math.round((solverState.current_generation / 1000) * 100),
    );

    let statusBadgeColor = "#e2e8f0";
    let statusBadgeTextColor = "#475569";
    let pulseClass = "";

    if (solverState.status === "running") {
      statusBadgeColor = "#dbeafe";
      statusBadgeTextColor = "#2563eb";
      pulseClass = "pulse-active";
    } else if (solverState.status === "paused") {
      statusBadgeColor = "#fef3c7";
      statusBadgeTextColor = "#d97706";
    } else if (solverState.status === "completed") {
      statusBadgeColor = "#dcfce7";
      statusBadgeTextColor = "#16a34a";
    } else if (solverState.status === "failed") {
      statusBadgeColor = "#fee2e2";
      statusBadgeTextColor = "#dc2626";
    }

    return (
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          padding: "24px",
          border: "1px solid #e2e8f0",
          boxShadow:
            "0 10px 15px -3px rgb(0 0 0 / 0.05), 0 4px 6px -4px rgb(0 0 0 / 0.05)",
        }}
      >
        {/* Header Row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <div>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 800,
                color: "#94a3b8",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              OPTIMIZATION RUNTIME STATUS
            </span>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginTop: "4px",
              }}
            >
              <h2
                style={{
                  fontSize: "20px",
                  fontWeight: 800,
                  color: "#0f172a",
                  margin: 0,
                }}
              >
                C++ Solver Pipeline
              </h2>
              <span
                className={pulseClass}
                style={{
                  backgroundColor: statusBadgeColor,
                  color: statusBadgeTextColor,
                  fontSize: "11px",
                  fontWeight: "bold",
                  padding: "4px 10px",
                  borderRadius: "9999px",
                  textTransform: "uppercase",
                  letterSpacing: "0.03em",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {solverState.status === "running" && (
                  <span
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "50%",
                      backgroundColor: "#2563eb",
                      display: "inline-block",
                    }}
                  ></span>
                )}
                {solverState.status}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "8px" }}>
            {solverState.status === "running" && (
              <button
                onClick={handlePause}
                className="btn-action slate-gray-btn"
                style={{
                  padding: "8px 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                ⏸️ Pause
              </button>
            )}
            {solverState.status === "paused" && (
              <button
                onClick={handleResume}
                className="btn-primary-blue"
                style={{
                  padding: "8px 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                ▶️ Resume
              </button>
            )}
            {isSolving && (
              <button
                onClick={handleCancel}
                className="btn-inline-icon delete"
                style={{
                  padding: "8px 16px",
                  height: "auto",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                ⏹️ Cancel
              </button>
            )}
            {(solverState.status === "completed" ||
              solverState.status === "failed") && (
              <button
                onClick={handleReset}
                className="btn-action slate-gray-btn"
                style={{ padding: "8px 16px" }}
              >
                🔄 Reset / New Run
              </button>
            )}
          </div>
        </div>

        {/* Error notice if failed */}
        {solverState.error_message && (
          <div
            style={{
              backgroundColor: "#fef2f2",
              border: "1px solid #fca5a5",
              borderRadius: "10px",
              padding: "12px 16px",
              color: "#b91c1c",
              fontSize: "13px",
              fontWeight: 600,
              marginBottom: "20px",
            }}
          >
            ⚠️ Solver Failure: {solverState.error_message}
          </div>
        )}

        {/* Progress bar */}
        {isSolving && (
          <div style={{ marginBottom: "24px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "13px",
                color: "#475569",
                fontWeight: "bold",
                marginBottom: "8px",
              }}
            >
              <span>Optimization Progress</span>
              <span>
                {progressPercent}% ({solverState.current_generation} / 1000
                generations)
              </span>
            </div>
            <div
              style={{
                width: "100%",
                height: "10px",
                backgroundColor: "#f1f5f9",
                borderRadius: "9999px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${progressPercent}%`,
                  height: "100%",
                  backgroundColor: "#2563eb",
                  borderRadius: "9999px",
                  transition: "width 0.3s ease-in-out",
                }}
              ></div>
            </div>
          </div>
        )}

        {/* Live Metrics Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "16px",
              textAlign: "center",
            }}
          >
            <span
              style={{
                fontSize: "10px",
                fontWeight: 800,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Generations Run
            </span>
            <div
              style={{
                fontSize: "24px",
                fontWeight: 800,
                color: "#0f172a",
                marginTop: "6px",
              }}
            >
              {solverState.current_generation}
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "16px",
              textAlign: "center",
            }}
          >
            <span
              style={{
                fontSize: "10px",
                fontWeight: 800,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Hard Conflicts
            </span>
            <div
              style={{
                fontSize: "24px",
                fontWeight: 800,
                color: solverState.hard_violations > 0 ? "#dc2626" : "#16a34a",
                marginTop: "6px",
              }}
            >
              {solverState.hard_violations}
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "16px",
              textAlign: "center",
            }}
          >
            <span
              style={{
                fontSize: "10px",
                fontWeight: 800,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Unified Energy
            </span>
            <div
              style={{
                fontSize: "24px",
                fontWeight: 800,
                color: "#d97706",
                marginTop: "6px",
              }}
            >
              {Math.round(solverState.best_energy * 100) / 100}
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "16px",
              textAlign: "center",
            }}
          >
            <span
              style={{
                fontSize: "10px",
                fontWeight: 800,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Total Scheduled Classes
            </span>
            <div
              style={{
                fontSize: "24px",
                fontWeight: 800,
                color: "#2563eb",
                marginTop: "6px",
              }}
            >
              {solverState.best_schedule?.genes?.length || 0}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ width: "100%" }}>
      {/* BRAND HEADER BAR */}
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
          <h1 className="view-title brand-blue-header">Pipeline Optimizer</h1>
          <p className="view-subtitle" style={{ margin: "4px 0 0 0" }}>
            Execute parallel evolutionary optimization workflows and monitor
            schedule solvability phases.
          </p>
        </div>

        {/* Status Indicator Pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            padding: "8px 16px",
            borderRadius: "10px",
          }}
        >
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              backgroundColor: connectionStatus.includes("Connected")
                ? "#10b981"
                : "#f59e0b",
              display: "inline-block",
            }}
          ></span>
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>
            {connectionStatus}
          </span>
        </div>
      </div>

      {/* Main Layout Grid */}
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        {/* Diagnostics & Pre-Flight Health Checklist (Rendered only when solver is idle) */}
        {solverState.status === "idle" && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr",
              gap: "20px",
            }}
          >
            {/* Run Trigger Card */}
            <div
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "24px",
                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.05)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div>
                <h3
                  style={{
                    margin: "0 0 8px 0",
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Execute Scheduling Engine
                </h3>
                <p
                  style={{
                    color: "#475569",
                    fontSize: "13px",
                    lineHeight: "1.6",
                    margin: "0 0 20px 0",
                  }}
                >
                  This will marshal the local database entities (sections,
                  subjects, faculty and room schedules) and compile them into a
                  high-dimensional optimization matrix. The C++ genetic core
                  will run on multiple parallel CPU threads using a
                  work-stealing queue to find a zero-conflict schedule.
                </p>
              </div>

              <button
                onClick={handleStartOptimization}
                disabled={isSubmitting || !systemHealth.isSolvable}
                className="btn-primary-blue"
                style={{
                  width: "100%",
                  padding: "16px",
                  fontSize: "15px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  borderRadius: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  boxShadow: "0 10px 15px -3px rgb(37 99 235 / 0.2)",
                }}
              >
                {isSubmitting
                  ? "🚀 Marshalling Data..."
                  : "🚀 Run Genetic Scheduler"}
              </button>
            </div>

            {/* Diagnostics Checkbox Card */}
            <div
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "20px",
                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.05)",
              }}
            >
              <h3
                style={{
                  margin: "0 0 12px 0",
                  fontSize: "14px",
                  fontWeight: 800,
                  color: "#475569",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Pre-Flight Health Checklist
              </h3>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  <span style={{ fontSize: "16px" }}>
                    {systemHealth.hasSections ? "✅" : "❌"}
                  </span>
                  <span
                    style={{
                      color: systemHealth.hasSections ? "#0f172a" : "#ef4444",
                    }}
                  >
                    Class Sections ({sections.length})
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  <span style={{ fontSize: "16px" }}>
                    {systemHealth.hasSubjects ? "✅" : "❌"}
                  </span>
                  <span
                    style={{
                      color: systemHealth.hasSubjects ? "#0f172a" : "#ef4444",
                    }}
                  >
                    Subjects Mapped
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  <span style={{ fontSize: "16px" }}>
                    {systemHealth.hasFaculty ? "✅" : "❌"}
                  </span>
                  <span
                    style={{
                      color: systemHealth.hasFaculty ? "#0f172a" : "#ef4444",
                    }}
                  >
                    Faculty Roster ({professors.length})
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  <span style={{ fontSize: "16px" }}>
                    {systemHealth.hasRooms ? "✅" : "❌"}
                  </span>
                  <span
                    style={{
                      color: systemHealth.hasRooms ? "#0f172a" : "#ef4444",
                    }}
                  >
                    Classrooms & Labs ({rooms.length})
                  </span>
                </div>
              </div>

              {!systemHealth.isSolvable && (
                <div
                  style={{
                    marginTop: "16px",
                    fontSize: "11px",
                    color: "#ef4444",
                    fontStyle: "italic",
                    fontWeight: 600,
                    lineHeight: "1.4",
                    padding: "8px",
                    border: "1px dashed #fca5a5",
                    borderRadius: "8px",
                    backgroundColor: "#fef2f2",
                  }}
                >
                  * Solver is disabled. Populate the missing database entities
                  via the sidebar panels before optimization.
                </div>
              )}

              <button
                onClick={handleResetDatabase}
                style={{
                  marginTop: "20px",
                  width: "100%",
                  padding: "10px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  borderRadius: "8px",
                  backgroundColor: "#f1f5f9",
                  color: "#475569",
                  border: "1px solid #cbd5e1",
                  transition: "background-color 0.2s",
                }}
                onMouseOver={(e) =>
                  (e.target.style.backgroundColor = "#e2e8f0")
                }
                onMouseOut={(e) => (e.target.style.backgroundColor = "#f1f5f9")}
              >
                🔄 Reset Local Cache to Defaults
              </button>
            </div>
          </div>
        )}

        {/* Solver Progress & Real-Time Metrics Dashboard */}
        {solverState.status !== "idle" && renderSolverProgress()}

        {/* Interactive Schedule Timetable Grid Viewer */}
        {solverState.best_schedule && renderScheduleGrid()}
      </div>

      {/* Global CSS Inject for pulse animation */}
      <style>{`
        @keyframes pulseGlow {
          0% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.4); }
          70% { box-shadow: 0 0 0 8px rgba(37, 99, 235, 0); }
          100% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0); }
        }
        .pulse-active {
          animation: pulseGlow 2s infinite;
        }
      `}</style>
    </div>
  );
}
