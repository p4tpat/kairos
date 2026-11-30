import React, { useState, useEffect, useMemo } from "react";
import { Card, CardContent, Button } from "../components/ui";
import { useAppContext } from "../context/AppContext";
import {
  Lock,
  Unlock,
  RotateCcw,
  CheckCircle2,
  Users,
  DoorOpen,
  User,
  Plus,
  X,
  Sparkles,
  BookOpen,
  GripVertical,
  Edit3,
  Trash2,
  Filter,
  Loader2,
  Copy,
  AlertCircle,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { api, ApiTimeslot } from "../services/api";
import { SchedulePreview } from "./SchedulePreview";

interface ScheduleAssignment {
  id: string;
  subjectCode: string;
  subjectName: string;
  instructorName: string;
  roomName: string;
  cohortName: string;
  day: string;
  timeslot: string;
  isPinned: boolean;
  hasConflict?: boolean;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export function TimetableCanvas() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    activeTerm,
    sections,
    rooms,
    instructors,
    subjects,
    timeslots: contextTimeslots,
    refreshTimetables,
    isSchedulePublished,
    publishSchedule,
    unpublishSchedule,
    userRole,
  } = useAppContext();

  const [viewPerspective, setViewPerspective] = useState<
    "cohort" | "room" | "instructor"
  >("cohort");

  // Dynamic filter default selection
  const [selectedFilter, setSelectedFilter] = useState<string>("");

  // Timetable assignments state
  const [assignments, setAssignments] = React.useState<ScheduleAssignment[]>(
    [],
  );
  const [isRerunning, setIsRerunning] = useState<boolean>(false);
  const [lastHardViolations, setLastHardViolations] = useState<number>(0);

  // Active timetable instance state
  const [loadedTimetableId, setLoadedTimetableId] = useState<string | null>(
    null,
  );
  const [isCurrentTimetableActive, setIsCurrentTimetableActive] =
    useState<boolean>(false);

  // Drag and Drop State
  const [draggedAssignmentId, setDraggedAssignmentId] = useState<string | null>(
    null,
  );

  // Context Menu (Right Click) State
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    assignmentId: string;
  } | null>(null);

  // Assign/Edit Slot Modal State
  const [assignModalSlot, setAssignModalSlot] = useState<{
    day: string;
    timeslot: string;
    editingAssignmentId?: string;
  } | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>("");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [isLoadingTimetable, setIsLoadingTimetable] = useState<boolean>(false);

  // DB timeslots state
  const [dbTimeslots, setDbTimeslots] = useState<ApiTimeslot[]>([]);

  // Compute timeslot labels for rows dynamically from database records
  const displaySlotRows = React.useMemo(() => {
    if (dbTimeslots.length === 0) {
      return [];
    }
    const slotMap = new Map<number, string>();
    const sortedTs = [...dbTimeslots].sort((a, b) => a.slotIndex - b.slotIndex);
    for (const ts of sortedTs) {
      if (!slotMap.has(ts.slotIndex)) {
        const label =
          ts.startTime && ts.endTime
            ? `${ts.startTime} - ${ts.endTime}`
            : ts.startTime || ts.endTime || "Unscheduled";
        slotMap.set(ts.slotIndex, label);
      }
    }
    return Array.from(slotMap.entries()).map(([slotIndex, label]) => ({
      slotIndex,
      label,
    }));
  }, [dbTimeslots]);

  // Load timetable assignments from backend DB
  const loadTimetableFromBackend = React.useCallback(async () => {
    const termId = activeTerm?.id;
    if (
      !termId ||
      sections.length === 0 ||
      subjects.length === 0 ||
      instructors.length === 0 ||
      rooms.length === 0
    )
      return;

    setIsLoadingTimetable(true);
    try {
      const [timeslots, timetables] = await Promise.all([
        api.getTimeslots(),
        api.getTimetables(termId),
      ]);
      setDbTimeslots(timeslots || []);

      // Find target timetable instance (matching instanceId from URL query param, active one, or fallback)
      const instanceIdFromUrl = searchParams.get("instanceId");
      const activeTimetable = instanceIdFromUrl
        ? timetables.find((t) => t.id === instanceIdFromUrl) ||
          timetables.find((t) => t.isActive) ||
          timetables[timetables.length - 1]
        : timetables.find((t) => t.isActive) ||
          timetables[timetables.length - 1];

      if (activeTimetable) {
        setLoadedTimetableId(activeTimetable.id);
        setIsCurrentTimetableActive(Boolean(activeTimetable.isActive));
      }

      if (
        !activeTimetable ||
        !activeTimetable.assignments ||
        activeTimetable.assignments.length === 0
      ) {
        setIsLoadingTimetable(false);
        return;
      }

      // Build lookup maps
      const timeslotMap = new Map(timeslots.map((ts) => [ts.id, ts]));
      const cohortMap = new Map(sections.map((s) => [s.id, s.name]));
      const subjectMap = new Map(
        subjects.map((s) => [s.id, { code: s.code, name: s.name }]),
      );
      const instructorMap = new Map(instructors.map((i) => [i.id, i.name]));
      const roomMap = new Map(rooms.map((r) => [r.id, r.name]));

      const mapped: ScheduleAssignment[] = [];
      for (const asg of activeTimetable.assignments) {
        const ts = timeslotMap.get(asg.timeslotId);
        if (!ts) continue;

        const day = DAYS[ts.dayOfWeek] || "Monday";
        const timeslot =
          ts.startTime && ts.endTime
            ? `${ts.startTime} - ${ts.endTime}`
            : ts.startTime || ts.endTime || "Unscheduled";
        const sub = subjectMap.get(asg.subjectId);
        const cohortName = cohortMap.get(asg.cohortId) || "Unknown";
        const instructorName =
          instructorMap.get(asg.instructorId) || "Faculty Staff";
        const roomName = roomMap.get(asg.roomId) || "Room TBD";

        mapped.push({
          id: asg.id || `db-${asg.cohortId}-${asg.subjectId}-${asg.timeslotId}`,
          subjectCode: sub?.code || "???",
          subjectName: sub?.name || "Unknown Subject",
          instructorName,
          roomName,
          cohortName,
          day,
          timeslot,
          isPinned: asg.isPinned,
        });
      }

      setAssignments(mapped);
    } catch (err) {
      console.warn("Failed to load timetable from backend:", err);
    } finally {
      setIsLoadingTimetable(false);
    }
  }, [activeTerm?.id, sections, subjects, instructors, rooms, searchParams]);

  // Load timetable on mount when context data is available
  useEffect(() => {
    loadTimetableFromBackend();
  }, [loadTimetableFromBackend]);

  // Dismiss context menu on global click
  useEffect(() => {
    const handleGlobalClick = () => setContextMenu(null);
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  // Sync selected filter default when switching perspective or context data loads
  React.useEffect(() => {
    if (viewPerspective === "cohort" && sections.length > 0) {
      setSelectedFilter((prev) =>
        sections.some((s) => s.name === prev) ? prev : sections[0]?.name || "",
      );
    } else if (viewPerspective === "room" && rooms.length > 0) {
      setSelectedFilter((prev) =>
        rooms.some((r) => r.name === prev) ? prev : rooms[0]?.name || "",
      );
    } else if (viewPerspective === "instructor" && instructors.length > 0) {
      setSelectedFilter((prev) =>
        instructors.some((i) => i.name === prev)
          ? prev
          : instructors[0]?.name || "",
      );
    }
  }, [viewPerspective, sections, rooms, instructors]);

  // Active Cohort Target derived from filter / perspective
  const activeCohort = useMemo(() => {
    if (viewPerspective === "cohort" && selectedFilter) {
      return sections.find((s) => s.name === selectedFilter) || sections[0];
    }
    return sections[0];
  }, [sections, viewPerspective, selectedFilter]);

  // Curriculum & CP Auto-Filtered Subjects for Active Cohort
  const curriculumSubjects = useMemo(() => {
    if (!activeCohort) return subjects;
    const filtered = subjects.filter(
      (sub) =>
        (sub.cohortIds && sub.cohortIds.includes(activeCohort.id)) ||
        sub.sectionId === activeCohort.id,
    );
    return filtered.length > 0 ? filtered : subjects;
  }, [subjects, activeCohort]);

  // CP Constraint Programming Auto-Filtered Instructors
  const qualifiedInstructors = useMemo(() => {
    if (!selectedSubjectId) return instructors;
    const filtered = instructors.filter((inst) =>
      inst.subjectIds?.includes(selectedSubjectId),
    );
    return filtered.length > 0 ? filtered : instructors;
  }, [instructors, selectedSubjectId]);

  // CP Constraint Programming Auto-Filtered Rooms
  const matchedRooms = useMemo(() => {
    if (!selectedSubjectId) return rooms;
    const sub = subjects.find((s) => s.id === selectedSubjectId);
    if (!sub) return rooms;
    const filtered = rooms.filter((r) =>
      sub.isLab ? r.type === "Laboratory" : r.type === "Classroom",
    );
    return filtered.length > 0 ? filtered : rooms;
  }, [rooms, subjects, selectedSubjectId]);

  // Auto-sync subject, instructor, and room when modal opens or subject changes
  useEffect(() => {
    if (curriculumSubjects.length > 0 && curriculumSubjects[0]) {
      if (!curriculumSubjects.some((s) => s.id === selectedSubjectId)) {
        setSelectedSubjectId(curriculumSubjects[0].id);
      }
    }
  }, [curriculumSubjects, selectedSubjectId]);

  useEffect(() => {
    if (qualifiedInstructors.length > 0 && qualifiedInstructors[0]) {
      if (!qualifiedInstructors.some((i) => i.id === selectedInstructorId)) {
        setSelectedInstructorId(qualifiedInstructors[0].id);
      }
    }
    if (matchedRooms.length > 0 && matchedRooms[0]) {
      if (!matchedRooms.some((r) => r.id === selectedRoomId)) {
        setSelectedRoomId(matchedRooms[0].id);
      }
    }
  }, [selectedSubjectId, qualifiedInstructors, matchedRooms]);

  const togglePinAssignment = async (id: string) => {
    const target = assignments.find((a) => a.id === id);
    if (!target) return;
    const nextPinState = !target.isPinned;
    setAssignments((prev) =>
      prev.map((asg) =>
        asg.id === id ? { ...asg, isPinned: nextPinState } : asg,
      ),
    );
    try {
      const ok = await api.toggleAssignmentPin(id, nextPinState);
      if (!ok) throw new Error("Failed to update pin state.");
    } catch (err: any) {
      setAssignments((prev) =>
        prev.map((asg) =>
          asg.id === id ? { ...asg, isPinned: target.isPinned } : asg,
        ),
      );
      toast.error(err?.message || "Could not update pin state in database.");
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    const prevSnapshot = assignments;
    setAssignments((prev) => prev.filter((asg) => asg.id !== id));
    try {
      await api.deleteTimetableAssignment(id);
      await refreshTimetables();
      toast.success("Assignment removed.");
    } catch (err: any) {
      setAssignments(prevSnapshot);
      toast.error(err?.message || "Failed to delete assignment.");
    }
  };

  const handleClearCanvas = async () => {
    const prevSnapshot = assignments;
    setAssignments([]);
    const ttId = loadedTimetableId || searchParams.get("instanceId");
    if (!ttId) return;
    try {
      await api.clearTimetableAssignments(ttId);
      await refreshTimetables();
      toast.success("Canvas cleared.");
    } catch (err: any) {
      setAssignments(prevSnapshot);
      toast.error(err?.message || "Failed to clear timetable assignments.");
    }
  };

  // Open modal handler when empty slot is clicked
  const handleOpenAssignModal = (day: string, timeslot: string) => {
    setAssignModalSlot({ day, timeslot });

    // Defaults based on active curriculum subjects & context
    if (curriculumSubjects.length > 0 && curriculumSubjects[0]) {
      setSelectedSubjectId(curriculumSubjects[0].id);
    } else if (subjects.length > 0 && subjects[0]) {
      setSelectedSubjectId(subjects[0].id);
    }

    if (instructors.length > 0 && instructors[0])
      setSelectedInstructorId(instructors[0].id);
    if (rooms.length > 0 && rooms[0]) setSelectedRoomId(rooms[0].id);
  };

  // Open edit modal for existing assignment
  const handleEditAssignment = (id: string) => {
    const asg = assignments.find((a) => a.id === id);
    if (!asg) return;

    setAssignModalSlot({
      day: asg.day,
      timeslot: asg.timeslot,
      editingAssignmentId: id,
    });

    const sub = subjects.find((s) => s.code === asg.subjectCode) || subjects[0];
    const inst =
      instructors.find((i) => i.name === asg.instructorName) || instructors[0];
    const rm = rooms.find((r) => r.name === asg.roomName) || rooms[0];

    if (sub) setSelectedSubjectId(sub.id);
    if (inst) setSelectedInstructorId(inst.id);
    if (rm) setSelectedRoomId(rm.id);
  };

  // Confirm assignment handler (AUTO PIN ON CONFIRM + DB PERSISTENCE)
  const handleConfirmAssignment = async () => {
    if (!assignModalSlot) return;

    const targetSubject =
      subjects.find((s) => s.id === selectedSubjectId) || subjects[0];
    const targetInstructor =
      instructors.find((i) => i.id === selectedInstructorId) || instructors[0];
    const targetRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];
    const targetCohort = activeCohort || sections[0];

    if (!targetSubject || !targetCohort || !targetInstructor || !targetRoom) {
      toast.error("Please select subject, instructor, and room.");
      return;
    }

    const dayIndex = DAYS.indexOf(assignModalSlot.day);
    const slotRow = displaySlotRows.find(
      (s) => s.label === assignModalSlot.timeslot,
    );
    const slotIndex = slotRow ? slotRow.slotIndex : 0;

    try {
      if (assignModalSlot.editingAssignmentId) {
        const editingId = assignModalSlot.editingAssignmentId;
        const ok = await api.updateAssignmentDetails({
          id: editingId,
          roomId: targetRoom.id,
          instructorId: targetInstructor.id,
          isPinned: true,
        });
        if (!ok) {
          throw new Error(
            "Conflict updating assignment (room or instructor already busy).",
          );
        }
        setAssignments((prev) =>
          prev.map((asg) =>
            asg.id === editingId
              ? {
                  ...asg,
                  subjectCode: targetSubject.code,
                  subjectName: targetSubject.name,
                  instructorName: targetInstructor.name,
                  roomName: targetRoom.name,
                  cohortName: targetCohort.name,
                  isPinned: true,
                }
              : asg,
          ),
        );
        toast.success("Assignment updated and pinned.");
      } else {
        let ttId = loadedTimetableId || searchParams.get("instanceId");
        if (!ttId) {
          const termId = searchParams.get("termId") || activeTerm?.id;
          if (!termId) {
            throw new Error("No active term selected to create timetable.");
          }
          const createdTt = await api.createTimetable(termId);
          ttId = createdTt.id;
          setLoadedTimetableId(ttId);
        }

        const effectiveTs =
          dbTimeslots.length > 0 ? dbTimeslots : contextTimeslots;
        if (effectiveTs.length === 0) {
          throw new Error("No timeslots defined yet.");
        }

        const created = await api.createTimetableAssignment({
          timetableId: ttId,
          cohortId: targetCohort.id,
          subjectId: targetSubject.id,
          instructorId: targetInstructor.id,
          roomId: targetRoom.id,
          dayOfWeek: dayIndex >= 0 ? dayIndex : 0,
          slotIndex,
          isPinned: true,
        });

        const newAssignment: ScheduleAssignment = {
          id: created.id || `asg-${Date.now()}`,
          subjectCode: targetSubject.code,
          subjectName: targetSubject.name,
          instructorName: targetInstructor.name,
          roomName: targetRoom.name,
          cohortName: targetCohort.name,
          day: assignModalSlot.day,
          timeslot: assignModalSlot.timeslot,
          isPinned: true,
        };
        setAssignments((prev) => [...prev, newAssignment]);
        toast.success("Assignment created and pinned.");
      }
      await refreshTimetables();
      setAssignModalSlot(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save timetable assignment.");
    }
  };

  const [isCloning, setIsCloning] = useState<boolean>(false);

  // Guided Rerun via Backend Solver REST API
  const handleGuidedRerun = async () => {
    setIsRerunning(true);
    const termId = searchParams.get("termId") || activeTerm?.id || "";
    const instanceId =
      loadedTimetableId || searchParams.get("instanceId") || undefined;

    try {
      const res = await api.createSolverRun(termId, {
        max_generations: 300,
        target_timetable_id: instanceId,
      });
      await api.startSolverRun(res.solver_id);

      const interval = setInterval(async () => {
        try {
          const progress = await api.getSolverProgress(res.solver_id);
          if (progress.hard_violations !== undefined) {
            setLastHardViolations(progress.hard_violations);
          }
          if (progress.status === "completed") {
            clearInterval(interval);
            setIsRerunning(false);
            if (progress.persistence_warning) {
              toast.warning(progress.persistence_warning);
            }
            // Reload the solved timetable from DB into the canvas
            await loadTimetableFromBackend();
            await refreshTimetables();
          } else if (progress.status === "failed") {
            clearInterval(interval);
            setIsRerunning(false);
            toast.error(progress.error_message || "Solver rerun failed.");
          }
        } catch {
          clearInterval(interval);
          setIsRerunning(false);
        }
      }, 300);
    } catch (err: any) {
      toast.error(err?.message || "Failed to start guided solver rerun.");
      setIsRerunning(false);
    }
  };

  const handleCloneDraft = async () => {
    const instanceId = loadedTimetableId || searchParams.get("instanceId");
    const termId = searchParams.get("termId") || activeTerm?.id || "";
    const termName = activeTerm?.name || "No Term Selected";
    if (!instanceId || !termId) {
      toast.error("No timetable instance available to clone.");
      return;
    }

    setIsCloning(true);
    try {
      const cloned = await api.cloneTimetable(instanceId);
      await refreshTimetables();
      navigate(
        `/dashboard?tab=canvas&termId=${encodeURIComponent(
          termId,
        )}&term=${encodeURIComponent(termName)}&instanceId=${encodeURIComponent(
          cloned.id,
        )}`,
      );
      toast.success("Timetable draft cloned.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to clone draft timetable.");
    } finally {
      setIsCloning(false);
    }
  };

  // Drag and Drop Event Handlers (With Pointer at Card Center)
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("text/plain", id);
    setDraggedAssignmentId(id);

    // Set pointer position at center of holding card
    const targetElement = e.currentTarget as HTMLElement;
    if (targetElement) {
      const width = targetElement.offsetWidth;
      const height = targetElement.offsetHeight;
      e.dataTransfer.setDragImage(targetElement, width / 2, height / 2);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (
    e: React.DragEvent,
    targetDay: string,
    targetTimeslot: string,
  ) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || draggedAssignmentId;
    if (!id) return;

    const sourceAsg = assignments.find((a) => a.id === id);
    if (!sourceAsg) return;

    const originDay = sourceAsg.day;
    const originTimeslot = sourceAsg.timeslot;

    // If dropping on the exact same slot, do nothing
    if (originDay === targetDay && originTimeslot === targetTimeslot) {
      setDraggedAssignmentId(null);
      return;
    }

    // Find any existing assignment occupying the target slot in the current perspective
    const occupyingAsg = visibleAssignments.find(
      (a) =>
        a.day === targetDay && a.timeslot === targetTimeslot && a.id !== id,
    );

    const targetDayIndex = DAYS.indexOf(targetDay);
    const targetSlotObj = displaySlotRows.find(
      (s) => s.label === targetTimeslot,
    );
    const targetSlotIndex = targetSlotObj ? targetSlotObj.slotIndex : -1;

    const prevSnapshot = assignments;

    if (occupyingAsg) {
      // Optimistically swap positions in React state
      setAssignments((prev) =>
        prev.map((asg) => {
          if (asg.id === id) {
            return { ...asg, day: targetDay, timeslot: targetTimeslot };
          }
          if (asg.id === occupyingAsg.id) {
            return { ...asg, day: originDay, timeslot: originTimeslot };
          }
          return asg;
        }),
      );
      setDraggedAssignmentId(null);

      try {
        const ok = await api.swapAssignmentTimeslots(id, occupyingAsg.id);
        if (!ok) {
          throw new Error("Swap rejected due to schedule conflict.");
        }
      } catch (err: any) {
        setAssignments(prevSnapshot);
        toast.error(
          err?.message ||
            "Cannot swap slots: room or instructor conflict detected.",
        );
      }
    } else {
      // Optimistically move into empty slot
      setAssignments((prev) =>
        prev.map((asg) =>
          asg.id === id
            ? { ...asg, day: targetDay, timeslot: targetTimeslot }
            : asg,
        ),
      );
      setDraggedAssignmentId(null);

      if (targetDayIndex !== -1 && targetSlotIndex !== -1) {
        try {
          const ok = await api.updateAssignmentTimeslot(
            id,
            targetDayIndex,
            targetSlotIndex,
          );
          if (!ok) {
            throw new Error(
              "Move rejected due to cohort, room, or instructor conflict.",
            );
          }
        } catch (err: any) {
          setAssignments(prevSnapshot);
          toast.error(
            err?.message ||
              "Cannot move slot: cohort, room, or instructor is already booked.",
          );
        }
      }
    }
  };

  // Right Click Context Menu Handler
  const handleContextMenu = (e: React.MouseEvent, assignmentId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      assignmentId,
    });
  };

  // Filter assignments based on active perspective & selected filter
  const visibleAssignments = assignments.filter((a) => {
    if (!selectedFilter) return true;
    if (viewPerspective === "cohort") return a.cohortName === selectedFilter;
    if (viewPerspective === "room") return a.roomName === selectedFilter;
    if (viewPerspective === "instructor")
      return a.instructorName === selectedFilter;
    return true;
  });

  const pinnedCount = visibleAssignments.filter((a) => a.isPinned).length;
  const unpinnedCount = visibleAssignments.length - pinnedCount;
  const targetContextMenuAsg = assignments.find(
    (a) => a.id === contextMenu?.assignmentId,
  );

  const handlePublish = async () => {
    const targetId =
      loadedTimetableId || searchParams.get("instanceId") || undefined;
    publishSchedule(targetId);
    setIsCurrentTimetableActive(true);
  };

  const handleUnlockEditing = async () => {
    const targetId =
      loadedTimetableId || searchParams.get("instanceId") || undefined;
    unpublishSchedule(targetId);
    setIsCurrentTimetableActive(false);
  };

  const isPublished = isSchedulePublished || isCurrentTimetableActive;

  if (isPublished) {
    return (
      <div className="space-y-6 h-full flex flex-col select-none">
        {/* Published Timetable Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Official Published Timetable
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-100 dark:bg-emerald-900/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                  Published & Locked
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Term:{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeTerm?.name || "Active Term"}
                </span>{" "}
                • This timetable is published and locked. Interactive canvas
                editing is disabled.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {userRole === "admin" && (
              <Button
                variant="outline"
                onClick={handleUnlockEditing}
                className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A] hover:bg-slate-100 dark:hover:bg-[#1E2E4A]"
                title="Unlock timetable to re-open editable canvas"
              >
                <Unlock size={14} className="text-slate-500" />
                <span>Unlock Canvas Editing</span>
              </Button>
            )}
            <Button
              onClick={() =>
                navigate(
                  `/dashboard?tab=instances&termId=${encodeURIComponent(activeTerm?.id || "")}`,
                )
              }
              variant="outline"
              className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A]"
            >
              <span>Back to Instances</span>
            </Button>
          </div>
        </div>

        {/* Read-Only Published Timetable View */}
        <SchedulePreview isModal={true} />
      </div>
    );
  }

  return (
    <div className="space-y-6 h-full flex flex-col relative select-none">
      {/* Top Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-[#1E2E4A]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Interactive Timetable Canvas
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#155DFC]/10 text-[#155DFC] dark:text-[#38BDF8] border border-[#155DFC]/20">
              Stage 3: Solver Timetable Instance
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Term: {activeTerm?.name || "No Active Term"} • Connected to C++
            OR-Tools Solver Rerun Engine.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleClearCanvas}
            className="text-xs font-semibold gap-2 border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
            title="Clear all assignments from canvas grid"
          >
            <Trash2 size={14} />
            <span>Clear Canvas</span>
          </Button>

          <Button
            variant="outline"
            disabled={isRerunning}
            onClick={handleGuidedRerun}
            className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A]"
          >
            {isRerunning ? (
              <>
                <Loader2 size={14} className="text-amber-500 animate-spin" />
                <span>Running C++ Solver...</span>
              </>
            ) : (
              <>
                <RotateCcw size={14} className="text-amber-500" />
                <span>Guided Rerun ({pinnedCount} Pinned)</span>
              </>
            )}
          </Button>

          {searchParams.get("instanceId") && (
            <Button
              variant="outline"
              disabled={isCloning}
              onClick={handleCloneDraft}
              className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A]"
              title="Clone current draft timetable into a new instance"
            >
              <Copy size={14} className="text-blue-500" />
              <span>{isCloning ? "Cloning..." : "Clone Draft"}</span>
            </Button>
          )}

          <Button
            onClick={handlePublish}
            disabled={isSchedulePublished}
            className={`text-xs font-bold gap-2 shadow-md ${
              isSchedulePublished
                ? "bg-emerald-600 text-white"
                : "bg-[#155DFC] hover:bg-blue-600 text-white"
            }`}
          >
            <CheckCircle2 size={16} />
            <span>
              {isSchedulePublished
                ? "Schedule Published ✓"
                : "Publish Schedule"}
            </span>
          </Button>
        </div>
      </div>

      {/* Pin Conflict Notice Alert Banner */}
      {lastHardViolations > 0 && (
        <div className="p-3 bg-amber-950/60 border border-amber-500/40 rounded-xl text-amber-300 text-xs flex items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle size={18} className="shrink-0 text-amber-400" />
            <div>
              <strong className="text-amber-200 font-semibold block mb-0.5">
                Pin Conflict Notice: {lastHardViolations} Hard Violation(s)
                Detected
              </strong>
              <span>
                Your active pinned assignments have created a double-booking or
                room/instructor conflict. The solver cannot achieve 0 hard
                violations with these pins active. Unpin or move the conflicting
                items.
              </span>
            </div>
          </div>
          <button
            onClick={() => setLastHardViolations(0)}
            className="text-amber-400 hover:text-amber-200 text-xs font-semibold px-2 py-1 bg-amber-900/40 hover:bg-amber-900/70 rounded-lg shrink-0 transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Perspective Controls Bar */}
      <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 shadow-md rounded-2xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* View Perspective Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#0B1220] p-1 rounded-xl border border-slate-200 dark:border-[#1E2E4A]">
            <button
              onClick={() => setViewPerspective("cohort")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewPerspective === "cohort"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Users size={14} /> Cohort View
            </button>
            <button
              onClick={() => setViewPerspective("room")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewPerspective === "room"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <DoorOpen size={14} /> Room View
            </button>
            <button
              onClick={() => setViewPerspective("instructor")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewPerspective === "instructor"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <User size={14} /> Instructor View
            </button>
          </div>

          {/* Target Resource Selector */}
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Target:
            </span>
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value)}
              className="bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-[#155DFC]"
            >
              {viewPerspective === "cohort" &&
                sections.map((cohort) => (
                  <option key={cohort.id} value={cohort.name}>
                    {cohort.name}
                  </option>
                ))}
              {viewPerspective === "room" &&
                rooms.map((room) => (
                  <option key={room.id} value={room.name}>
                    {room.name} ({room.type})
                  </option>
                ))}
              {viewPerspective === "instructor" &&
                instructors.map((inst) => (
                  <option key={inst.id} value={inst.name}>
                    {inst.name}
                  </option>
                ))}
            </select>

            {/* Pinning Summary Badge */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-[#1E2E4A]">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold text-[11px]">
                <Lock size={12} /> {pinnedCount} AI-Pinned
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold text-[11px]">
                {unpinnedCount} Fluid AI Events
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* 2D Gantt Timetable Grid Canvas */}
      <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden relative">
        {isLoadingTimetable && (
          <div className="absolute inset-0 z-20 bg-[#0B1220]/60 flex items-center justify-center rounded-2xl backdrop-blur-sm">
            <div className="flex items-center gap-3 text-sm font-bold text-slate-200">
              <Loader2 size={20} className="animate-spin text-[#155DFC]" />
              Loading solved timetable...
            </div>
          </div>
        )}
        <CardContent className="flex-1 overflow-x-auto p-6">
          <div className="min-w-[800px] grid grid-cols-6 gap-3">
            {/* Header Row: Days */}
            <div className="p-3 font-extrabold text-xs text-slate-400 uppercase tracking-wider">
              Timeslots
            </div>
            {DAYS.map((day) => (
              <div
                key={day}
                className="p-3 text-center font-bold text-xs text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50/50 dark:bg-[#0B1220]/50 rounded-xl"
              >
                {day}
              </div>
            ))}

            {/* Timeslot Rows */}
            {displaySlotRows.map((slot) => (
              <React.Fragment key={slot.slotIndex}>
                {/* Timeslot Label Cell */}
                <div className="p-3 flex items-center font-bold text-xs text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-[#1E2E4A]">
                  {slot.label}
                </div>

                {/* Grid Cells */}
                {DAYS.map((day) => {
                  const assignment = visibleAssignments.find(
                    (a) => a.day === day && a.timeslot === slot.label,
                  );

                  return (
                    <div
                      key={`${day}-${slot.slotIndex}`}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, day, slot.label)}
                      className="min-h-[110px] rounded-2xl flex flex-col justify-between"
                    >
                      {assignment ? (
                        <div
                          draggable={true}
                          onDragStart={(e) => handleDragStart(e, assignment.id)}
                          onContextMenu={(e) =>
                            handleContextMenu(e, assignment.id)
                          }
                          className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between h-full w-full relative group cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md ${
                            assignment.isPinned
                              ? "bg-amber-500/10 dark:bg-amber-950/40 border-amber-500/50 text-amber-900 dark:text-amber-200"
                              : "bg-white dark:bg-[#111A2E] border-slate-200 dark:border-[#1E2E4A] text-slate-900 dark:text-slate-100 hover:border-[#155DFC]"
                          }`}
                          title="Drag to reposition (centered cursor). Right-click for options."
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <GripVertical
                                  size={13}
                                  className="text-slate-400 opacity-60 group-hover:opacity-100 shrink-0"
                                />
                                <span className="font-extrabold text-xs tracking-tight truncate">
                                  {assignment.subjectCode}
                                </span>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePinAssignment(assignment.id);
                                }}
                                title={
                                  assignment.isPinned
                                    ? "AI Pin active (Solver keeps in place during rerun). Click to unpin."
                                    : "Pin for AI solver (is_pinned = true)"
                                }
                                className={`p-1 rounded-lg transition-colors ${
                                  assignment.isPinned
                                    ? "text-amber-500 hover:bg-amber-500/20"
                                    : "text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-[#1E2E4A]"
                                }`}
                              >
                                {assignment.isPinned ? (
                                  <Lock
                                    size={13}
                                    className="fill-amber-500/20"
                                  />
                                ) : (
                                  <Unlock size={13} />
                                )}
                              </button>
                            </div>
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-1">
                              {assignment.subjectName}
                            </p>
                          </div>

                          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#1E2E4A] flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                            <span className="truncate max-w-[90px]">
                              {assignment.instructorName}
                            </span>
                            <span className="font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                              {assignment.roomName}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenAssignModal(day, slot.label)}
                          className="h-full w-full min-h-[110px] flex flex-col items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-[#155DFC] dark:hover:text-[#38BDF8] bg-slate-50/30 dark:bg-[#0B1220]/30 hover:bg-blue-50/30 dark:hover:bg-blue-950/40 rounded-2xl transition-all border border-dashed border-slate-200 dark:border-[#1E2E4A] hover:border-[#155DFC]/60 group cursor-pointer p-3"
                          title={`Click to assign a class on ${day} (${slot.label})`}
                        >
                          <Plus
                            size={16}
                            className="text-slate-400 group-hover:text-[#155DFC] dark:group-hover:text-[#38BDF8] transition-colors"
                          />
                          <span className="opacity-75 group-hover:opacity-100">
                            Empty Slot
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Right Click Context Menu */}
      {contextMenu && targetContextMenuAsg && (
        <div
          className="fixed z-50 bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] rounded-xl shadow-2xl p-1.5 min-w-[170px] text-xs font-semibold animate-in fade-in duration-100 space-y-0.5"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-[#1E2E4A] mb-1">
            {targetContextMenuAsg.subjectCode} Actions
          </div>
          <button
            onClick={() => {
              togglePinAssignment(contextMenu.assignmentId);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2E4A] text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Lock size={14} className="text-amber-500" />
            <span>
              {targetContextMenuAsg.isPinned
                ? "Unpin AI Constraint"
                : "Pin for AI Solver"}
            </span>
          </button>
          <button
            onClick={() => {
              handleEditAssignment(contextMenu.assignmentId);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2E4A] text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Edit3 size={14} className="text-blue-500" />
            <span>Edit Assignment</span>
          </button>
          <div className="my-1 border-t border-slate-100 dark:border-[#1E2E4A]" />
          <button
            onClick={() => {
              handleDeleteAssignment(contextMenu.assignmentId);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 transition-colors"
          >
            <Trash2 size={14} />
            <span>Delete Assignment</span>
          </button>
        </div>
      )}

      {/* Assign / Edit Slot Modal */}
      {assignModalSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <Card className="w-full max-w-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] rounded-2xl shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50/50 dark:bg-[#0B1220]/50">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#155DFC]/10 text-[#155DFC] dark:text-[#38BDF8]">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {assignModalSlot.editingAssignmentId
                      ? "Edit Assignment"
                      : "Assign Schedule Slot"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {assignModalSlot.day} • {assignModalSlot.timeslot}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAssignModalSlot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E4A] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form Body */}
            <div className="p-6 space-y-4 text-xs">
              {/* CP Auto Filter Badge & Target Cohort Header */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-800 dark:text-blue-300">
                <div className="flex items-center gap-2">
                  <Filter size={14} className="text-[#155DFC] shrink-0" />
                  <span className="font-semibold text-[11px]">
                    CP &amp; Curriculum Filtered: Subjects, instructors &amp;
                    room types are auto-matched for{" "}
                    <strong className="text-[#155DFC] dark:text-[#38BDF8] font-bold">
                      {activeCohort?.name || "BSCS-1A"}
                    </strong>
                    .
                  </span>
                </div>
              </div>

              {/* Subject (Curriculum Filtered) */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <BookOpen size={14} className="text-[#155DFC]" /> Curriculum
                    Subject
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                    ✓ Curriculum Matched
                  </span>
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-[#155DFC]"
                >
                  {curriculumSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} – {sub.name} ({sub.units} Units{" "}
                      {sub.isLab ? "• Lab" : "• Lecture"})
                    </option>
                  ))}
                </select>
              </div>

              {/* Instructor (CP Filtered) */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <User size={14} className="text-[#155DFC]" /> Qualified
                    Instructor
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                    ✓ CP Qualified
                  </span>
                </label>
                <select
                  value={selectedInstructorId}
                  onChange={(e) => setSelectedInstructorId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-[#155DFC]"
                >
                  {qualifiedInstructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.type})
                    </option>
                  ))}
                </select>
              </div>

              {/* Room (CP Filtered) */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <DoorOpen size={14} className="text-[#155DFC]" /> Compatible
                    Space
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                    ✓ CP Modality Match
                  </span>
                </label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-[#155DFC]"
                >
                  {matchedRooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} ({room.type})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-[#1E2E4A] bg-slate-50/50 dark:bg-[#0B1220]/50">
              <Button
                variant="outline"
                onClick={() => setAssignModalSlot(null)}
                className="text-xs font-semibold border-slate-300 dark:border-[#1E2E4A]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmAssignment}
                className="bg-[#155DFC] hover:bg-blue-600 text-white font-bold gap-2 text-xs shadow-md"
              >
                <Lock size={14} />{" "}
                {assignModalSlot.editingAssignmentId
                  ? "Save Changes"
                  : "Confirm & Pin Assignment"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
