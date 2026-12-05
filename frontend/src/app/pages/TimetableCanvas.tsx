import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import {
  Card,
  CardContent,
  Button,
  Dialog,
  DialogContent,
} from "../components/ui";
import {
  PageHeader,
  ConfirmDialog,
  DismissibleTip,
} from "../components/PagePatterns";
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
  BookOpen,
  GripVertical,
  Edit3,
  Trash2,
  Filter,
  Loader2,
  Copy,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  MapPin,
  MoreHorizontal,
  Activity,
  X,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { api, ApiTimeslot, ApiTimetable } from "../services/api";
import { SchedulePreview } from "./SchedulePreview";
import {
  ALL_DAY_NAMES,
  getActiveDaysFromTimeslots,
  getDayIndexByName,
} from "../utils/scheduleGrid";
import {
  analyzeAssignOrEdit,
  analyzeDropAction,
  ConflictJumpTarget,
  ConflictReport,
  formatConflictToastSummary,
  scanDraftConflicts,
  ScheduleAssignment,
} from "../utils/timetableConflicts";

interface CanvasAssignmentCardProps {
  assignment: ScheduleAssignment;
  isLab: boolean;
  isHighlighted?: boolean;
  viewPerspective: "cohort" | "room" | "instructor";
  onDragStart: (e: React.DragEvent, id: string) => void;
  onDragEnd: () => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
  onTogglePin: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

const CanvasAssignmentCard = React.memo(function CanvasAssignmentCard({
  assignment,
  isLab,
  isHighlighted = false,
  viewPerspective,
  onDragStart,
  onDragEnd,
  onContextMenu,
  onTogglePin,
  onEdit,
  onDelete,
}: CanvasAssignmentCardProps) {
  const accentClass = isHighlighted
    ? "border-2 border-rose-500 ring-2 ring-rose-500/40 bg-rose-50/90 dark:bg-rose-950/45 text-rose-950 dark:text-rose-100 animate-pulse"
    : assignment.hasConflict
      ? "border-2 border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 text-rose-950 dark:text-rose-100"
      : assignment.isPinned
        ? "border-l-4 border-l-amber-500 bg-amber-500/8 dark:bg-amber-950/35 border-amber-400/50 text-amber-950 dark:text-amber-100"
        : isLab
          ? "border-l-4 border-l-emerald-500 bg-white dark:bg-[#111A2E] border-slate-200 dark:border-[#1E2E4A] text-slate-900 dark:text-slate-100 hover:border-[#155DFC]"
          : "border-l-4 border-l-[#155DFC] bg-white dark:bg-[#111A2E] border-slate-200 dark:border-[#1E2E4A] text-slate-900 dark:text-slate-100 hover:border-[#155DFC]";

  return (
    <div
      data-assignment-id={assignment.id}
      draggable={true}
      onDragStart={(e) => onDragStart(e, assignment.id)}
      onDragEnd={onDragEnd}
      onContextMenu={(e) => onContextMenu(e, assignment.id)}
      className={`p-3 rounded-2xl border transition-colors flex flex-col justify-between h-full w-full relative group cursor-grab active:cursor-grabbing shadow-xs hover:shadow-md ${accentClass}`}
      title="Drag to swap/move · Click Lock to pin · Use ⋯ for actions"
    >
      <div>
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <GripVertical
              size={13}
              className="text-slate-400 opacity-60 group-hover:opacity-100 shrink-0"
            />
            <span className="font-extrabold text-xs tracking-tight truncate">
              {assignment.subjectCode}
            </span>
            {isLab && (
              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 shrink-0">
                LAB
              </span>
            )}
            {(assignment.hasConflict || isHighlighted) && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-900/70 dark:text-rose-200 shrink-0">
                <AlertTriangle size={10} />
                Conflict
              </span>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(assignment.id);
              }}
              aria-label={
                assignment.isPinned ? "Unpin assignment" : "Pin assignment"
              }
              title={
                assignment.isPinned
                  ? "AI Pin active — click to unpin"
                  : "Pin for AI Guided Rerun"
              }
              className={`cursor-pointer p-1 rounded-lg transition-colors ${
                assignment.isPinned
                  ? "text-amber-500 hover:bg-amber-500/20"
                  : "text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-[#1E2E4A]"
              }`}
            >
              {assignment.isPinned ? (
                <Lock size={13} className="fill-amber-500/20" />
              ) : (
                <Unlock size={13} />
              )}
            </button>

            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Actions for ${assignment.subjectCode}`}
                  className="cursor-pointer p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1E2E4A] transition-colors"
                >
                  <MoreHorizontal size={13} />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  className="z-50 min-w-[165px] rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] p-1.5 shadow-xl text-xs font-semibold"
                  onClick={(e) => e.stopPropagation()}
                >
                  <DropdownMenu.Item
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 dark:text-slate-200 outline-none hover:bg-slate-100 dark:hover:bg-[#0B1220]"
                    onClick={() => onTogglePin(assignment.id)}
                  >
                    <Lock size={13} className="text-amber-500" />
                    <span>
                      {assignment.isPinned ? "Unpin Slot" : "Pin for Rerun"}
                    </span>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 dark:text-slate-200 outline-none hover:bg-slate-100 dark:hover:bg-[#0B1220]"
                    onClick={() => onEdit(assignment.id)}
                  >
                    <Edit3
                      size={13}
                      className="text-[#155DFC] dark:text-[#38BDF8]"
                    />
                    <span>Edit Assignment</span>
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator className="my-1 h-px bg-slate-100 dark:bg-[#1E2E4A]" />
                  <DropdownMenu.Item
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-red-600 dark:text-red-400 outline-none hover:bg-red-50 dark:hover:bg-red-950/40"
                    onClick={() => onDelete(assignment.id)}
                  >
                    <Trash2 size={13} />
                    <span>Remove Slot</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </div>
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-1">
          {assignment.subjectName}
        </p>
      </div>

      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#1E2E4A] flex items-center justify-between gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
        <span className="min-w-0 truncate">
          {viewPerspective === "instructor"
            ? assignment.cohortName
            : assignment.instructorName}
        </span>
        <span
          title={
            viewPerspective === "room"
              ? assignment.cohortName
              : assignment.roomName
          }
          className="max-w-[55%] truncate font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0"
        >
          {viewPerspective === "room"
            ? assignment.cohortName
            : assignment.roomName}
        </span>
      </div>
    </div>
  );
});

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
    timetables: contextTimetables,
    isLoadingBackend,
    refreshTimetables,
    isSchedulePublished,
    publishSchedule,
    unpublishSchedule,
    userRole,
  } = useAppContext();

  const targetTermId = searchParams.get("termId") || activeTerm?.id || "";
  const instanceIdFromUrl = searchParams.get("instanceId");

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

  // Drag and Drop State & AI Conflict Detector State
  const [draggedAssignmentId, setDraggedAssignmentId] = useState<string | null>(
    null,
  );
  const [conflictReport, setConflictReport] = useState<ConflictReport | null>(
    null,
  );
  const [highlightedTarget, setHighlightedTarget] = useState<{
    assignmentId?: string | undefined;
    dayOfWeek?: number | undefined;
    slotIndex?: number | undefined;
  } | null>(null);
  const pendingFilterRef = useRef<string | null>(null);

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

  const [selectedCohortId, setSelectedCohortId] = useState<string>("");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>("");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [isLoadingTimetable, setIsLoadingTimetable] = useState<boolean>(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState<boolean>(false);

  // DB timeslots & active raw timetable instance state
  const [dbTimeslots, setDbTimeslots] = useState<ApiTimeslot[]>(
    () => contextTimeslots,
  );
  const [rawTimetable, setRawTimetable] = useState<ApiTimetable | null>(null);

  const assignmentsRef = useRef<ScheduleAssignment[]>(assignments);
  assignmentsRef.current = assignments;

  // Compute active operating days and timeslot rows dynamically from database records
  const displayDays = React.useMemo(
    () => getActiveDaysFromTimeslots(dbTimeslots),
    [dbTimeslots],
  );

  const activeCellSet = React.useMemo(
    () => new Set(dbTimeslots.map((ts) => `${ts.dayOfWeek}::${ts.slotIndex}`)),
    [dbTimeslots],
  );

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

  const pickActiveTimetable = useCallback(
    (timetables: ApiTimetable[], instId: string | null): ApiTimetable | null => {
      if (timetables.length === 0) return null;
      return instId
        ? timetables.find((t) => t.id === instId) ||
            timetables.find((t) => t.isActive) ||
            timetables[timetables.length - 1] ||
            null
        : timetables.find((t) => t.isActive) ||
            timetables[timetables.length - 1] ||
            null;
    },
    [],
  );

  // Load timetable instances & timeslots only when URL/term changes (or explicit rerun forceFetch)
  const loadTimetableFromBackend = React.useCallback(
    async (forceFetch = false) => {
      if (!targetTermId) return;

      const matchesActiveContext = targetTermId === activeTerm?.id;
      if (!forceFetch && matchesActiveContext) {
        if (!isLoadingBackend) {
          setDbTimeslots(contextTimeslots);
        } else if (contextTimeslots.length > 0) {
          setDbTimeslots(contextTimeslots);
        }
        if (contextTimetables.length > 0 || !isLoadingBackend) {
          const picked = pickActiveTimetable(
            contextTimetables,
            instanceIdFromUrl,
          );
          setRawTimetable(picked);
          setLoadedTimetableId(picked?.id ?? null);
          setIsCurrentTimetableActive(Boolean(picked?.isActive));
          setIsLoadingTimetable(false);
          if (contextTimeslots.length > 0 || !isLoadingBackend) return;
        }
      }

      setIsLoadingTimetable(true);
      try {
        const [timeslots, timetables] = await Promise.all([
          !forceFetch && contextTimeslots.length > 0
            ? Promise.resolve(contextTimeslots)
            : api.getTimeslots(),
          api.getTimetables(targetTermId),
        ]);
        setDbTimeslots(timeslots || []);
        const picked = pickActiveTimetable(timetables || [], instanceIdFromUrl);
        setRawTimetable(picked);
        setLoadedTimetableId(picked?.id ?? null);
        setIsCurrentTimetableActive(Boolean(picked?.isActive));
      } catch (err) {
        console.warn("Failed to load timetable from backend:", err);
      } finally {
        setIsLoadingTimetable(false);
      }
    },
    [
      targetTermId,
      activeTerm?.id,
      instanceIdFromUrl,
      contextTimetables,
      contextTimeslots,
      isLoadingBackend,
      pickActiveTimetable,
    ],
  );

  // Trigger timetable load on mount or term/instance change
  useEffect(() => {
    loadTimetableFromBackend(false);
  }, [loadTimetableFromBackend]);

  // Pre-index lookup maps cleanly in memory without network refetches
  const {
    cohortMap,
    subjectMap,
    instructorMap,
    roomMap,
    subjectByCode,
    cohortsById,
    subjectsById,
    instructorsById,
    roomsById,
  } = useMemo(() => {
    const sByCode = new Map<string, (typeof subjects)[number]>();
    const sMap = new Map<string, { code: string; name: string }>();
    const sById = new Map<string, (typeof subjects)[number]>();
    for (const s of subjects) {
      sByCode.set(s.code, s);
      sById.set(s.id, s);
      sMap.set(s.id, { code: s.code, name: s.name });
    }
    return {
      cohortMap: new Map(sections.map((s) => [s.id, s.name])),
      subjectMap: sMap,
      instructorMap: new Map(instructors.map((i) => [i.id, i.name])),
      roomMap: new Map(rooms.map((r) => [r.id, r.name])),
      subjectByCode: sByCode,
      cohortsById: new Map(sections.map((s) => [s.id, s])),
      subjectsById: sById,
      instructorsById: new Map(instructors.map((i) => [i.id, i])),
      roomsById: new Map(rooms.map((r) => [r.id, r])),
    };
  }, [sections, subjects, instructors, rooms]);

  // Derive mapped ScheduleAssignment rows when rawTimetable or catalog names update
  useEffect(() => {
    if (!rawTimetable?.assignments || rawTimetable.assignments.length === 0) {
      setAssignments([]);
      return;
    }
    const timeslotMap = new Map(dbTimeslots.map((ts) => [ts.id, ts]));
    const mapped: ScheduleAssignment[] = [];
    for (const asg of rawTimetable.assignments) {
      const ts = timeslotMap.get(asg.timeslotId);
      if (!ts) continue;

      const day = ALL_DAY_NAMES[ts.dayOfWeek] || `Day ${ts.dayOfWeek}`;
      const timeslot =
        ts.startTime && ts.endTime
          ? `${ts.startTime} - ${ts.endTime}`
          : ts.startTime || ts.endTime || "Unscheduled";
      const sub = subjectMap.get(asg.subjectId);
      mapped.push({
        id: asg.id || `db-${asg.cohortId}-${asg.subjectId}-${asg.timeslotId}`,
        cohortId: asg.cohortId,
        subjectId: asg.subjectId,
        instructorId: asg.instructorId,
        roomId: asg.roomId,
        dayOfWeek: ts.dayOfWeek,
        slotIndex: ts.slotIndex,
        subjectCode: sub?.code || "???",
        subjectName: sub?.name || "Unknown Subject",
        instructorName: instructorMap.get(asg.instructorId) || "Faculty Staff",
        roomName: roomMap.get(asg.roomId) || "Room TBD",
        cohortName: cohortMap.get(asg.cohortId) || "Unknown",
        day,
        timeslot,
        isPinned: asg.isPinned,
      });
    }
    setAssignments(mapped);
  }, [rawTimetable, dbTimeslots, cohortMap, subjectMap, instructorMap, roomMap]);

  // Dismiss context menu on global click
  useEffect(() => {
    const handleGlobalClick = () => setContextMenu(null);
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  // Scroll smoothly to highlighted conflict assignment or cell after jumping views
  useEffect(() => {
    if (!highlightedTarget) return;
    const raf = requestAnimationFrame(() => {
      const cardEl = highlightedTarget.assignmentId
        ? document.querySelector(
            `[data-assignment-id="${highlightedTarget.assignmentId}"]`,
          )
        : null;
      const cellEl =
        highlightedTarget.dayOfWeek !== undefined &&
        highlightedTarget.slotIndex !== undefined
          ? document.querySelector(
              `[data-cell-key="${highlightedTarget.dayOfWeek}-${highlightedTarget.slotIndex}"]`,
            )
          : null;
      (cardEl || cellEl)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "nearest",
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [highlightedTarget, viewPerspective, selectedFilter]);

  // Sync selected filter default when switching perspective or context data loads
  React.useEffect(() => {
    const pending = pendingFilterRef.current;
    if (viewPerspective === "cohort" && sections.length > 0) {
      if (pending && sections.some((s) => s.name === pending)) {
        pendingFilterRef.current = null;
        setSelectedFilter(pending);
        return;
      }
      setSelectedFilter((prev) =>
        sections.some((s) => s.name === prev) ? prev : sections[0]?.name || "",
      );
    } else if (viewPerspective === "room" && rooms.length > 0) {
      if (pending && rooms.some((r) => r.name === pending)) {
        pendingFilterRef.current = null;
        setSelectedFilter(pending);
        return;
      }
      setSelectedFilter((prev) =>
        rooms.some((r) => r.name === prev) ? prev : rooms[0]?.name || "",
      );
    } else if (viewPerspective === "instructor" && instructors.length > 0) {
      if (pending && instructors.some((i) => i.name === pending)) {
        pendingFilterRef.current = null;
        setSelectedFilter(pending);
        return;
      }
      setSelectedFilter((prev) =>
        instructors.some((i) => i.name === prev)
          ? prev
          : instructors[0]?.name || "",
      );
    }
  }, [viewPerspective, sections, rooms, instructors]);

  // Active Cohort Target derived from selected cohort in modal, filter, or fallback
  const activeCohort = useMemo(() => {
    if (assignModalSlot && selectedCohortId) {
      const fromModal = cohortsById.get(selectedCohortId);
      if (fromModal) return fromModal;
    }
    if (viewPerspective === "cohort" && selectedFilter) {
      return sections.find((s) => s.name === selectedFilter) || sections[0];
    }
    return sections[0];
  }, [
    assignModalSlot,
    selectedCohortId,
    cohortsById,
    sections,
    viewPerspective,
    selectedFilter,
  ]);

  // Cohort curriculum subjects (for Add mode and display)
  const { curriculumSubjects, hasCurriculumMatch } = useMemo(() => {
    if (!activeCohort) {
      return { curriculumSubjects: subjects, hasCurriculumMatch: true };
    }
    const filtered = subjects.filter((sub) =>
      sub.cohortIds !== undefined
        ? sub.cohortIds.includes(activeCohort.id)
        : sub.sectionId === activeCohort.id,
    );
    return {
      curriculumSubjects: filtered.length > 0 ? filtered : subjects,
      hasCurriculumMatch: filtered.length > 0,
    };
  }, [subjects, activeCohort]);

  // CP Constraint Programming Split: Qualified vs Other Instructors
  const { qualifiedInstructors, otherInstructors, isSelectedInstructorQualified } =
    useMemo(() => {
      if (!selectedSubjectId) {
        return {
          qualifiedInstructors: instructors,
          otherInstructors: [] as typeof instructors,
          isSelectedInstructorQualified: true,
        };
      }
      const qualified = instructors.filter((inst) =>
        inst.subjectIds?.includes(selectedSubjectId),
      );
      const others = instructors.filter(
        (inst) => !inst.subjectIds?.includes(selectedSubjectId),
      );
      const selectedInst = instructorsById.get(selectedInstructorId);
      return {
        qualifiedInstructors: qualified,
        otherInstructors: others,
        isSelectedInstructorQualified: Boolean(
          selectedInst?.subjectIds?.includes(selectedSubjectId),
        ),
      };
    }, [instructors, instructorsById, selectedSubjectId, selectedInstructorId]);

  // CP Constraint Programming Split: Modality-Compatible vs Mismatched Rooms
  const { matchedRooms, mismatchedRooms, isSelectedRoomMatched } = useMemo(() => {
    if (!selectedSubjectId) {
      return {
        matchedRooms: rooms,
        mismatchedRooms: [] as typeof rooms,
        isSelectedRoomMatched: true,
      };
    }
    const sub = subjectsById.get(selectedSubjectId);
    if (!sub) {
      return {
        matchedRooms: rooms,
        mismatchedRooms: [] as typeof rooms,
        isSelectedRoomMatched: true,
      };
    }
    const isRoomCompatible = (r: (typeof rooms)[number]) =>
      sub.modalityId && r.modalityId
        ? r.modalityId === sub.modalityId
        : sub.isLab
          ? r.type === "Laboratory"
          : r.type === "Classroom";

    const matched = rooms.filter(isRoomCompatible);
    const mismatched = rooms.filter((r) => !isRoomCompatible(r));
    const selectedRm = roomsById.get(selectedRoomId);
    return {
      matchedRooms: matched,
      mismatchedRooms: mismatched,
      isSelectedRoomMatched: selectedRm ? isRoomCompatible(selectedRm) : true,
    };
  }, [rooms, roomsById, subjectsById, selectedSubjectId, selectedRoomId]);

  // Auto-sync subject, instructor, and room when adding a new slot or switching subject
  useEffect(() => {
    if (!assignModalSlot || assignModalSlot.editingAssignmentId) return;
    if (curriculumSubjects.length > 0 && curriculumSubjects[0]) {
      if (!curriculumSubjects.some((s) => s.id === selectedSubjectId)) {
        setSelectedSubjectId(curriculumSubjects[0].id);
      }
    }
  }, [assignModalSlot, curriculumSubjects, selectedSubjectId]);

  useEffect(() => {
    if (!assignModalSlot || assignModalSlot.editingAssignmentId) return;
    const preferredInstPool =
      qualifiedInstructors.length > 0 ? qualifiedInstructors : instructors;
    if (
      preferredInstPool.length > 0 &&
      preferredInstPool[0] &&
      !preferredInstPool.some((i) => i.id === selectedInstructorId)
    ) {
      // Preserve explicit instructor selection if user is in Instructor View
      const viewedInst =
        viewPerspective === "instructor"
          ? instructors.find((i) => i.name === selectedFilter)
          : undefined;
      setSelectedInstructorId(viewedInst?.id || preferredInstPool[0].id);
    }

    const preferredRoomPool = matchedRooms.length > 0 ? matchedRooms : rooms;
    if (
      preferredRoomPool.length > 0 &&
      preferredRoomPool[0] &&
      !preferredRoomPool.some((r) => r.id === selectedRoomId)
    ) {
      const viewedRoom =
        viewPerspective === "room"
          ? rooms.find((r) => r.name === selectedFilter)
          : undefined;
      setSelectedRoomId(viewedRoom?.id || preferredRoomPool[0].id);
    }
  }, [
    assignModalSlot,
    selectedSubjectId,
    qualifiedInstructors,
    matchedRooms,
    instructors,
    rooms,
    selectedInstructorId,
    selectedRoomId,
    viewPerspective,
    selectedFilter,
  ]);

  const togglePinAssignment = useCallback(async (id: string) => {
    const target = assignmentsRef.current.find((a) => a.id === id);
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
      refreshTimetables().catch(() => {});
    } catch (err: any) {
      setAssignments((prev) =>
        prev.map((asg) =>
          asg.id === id ? { ...asg, isPinned: target.isPinned } : asg,
        ),
      );
      toast.error(err?.message || "Could not update pin state in database.");
    }
  }, [refreshTimetables]);

  const handleDeleteAssignment = useCallback(
    async (id: string) => {
      const prevSnapshot = assignmentsRef.current;
      setAssignments((prev) => prev.filter((asg) => asg.id !== id));
      try {
        await api.deleteTimetableAssignment(id);
        await refreshTimetables();
        toast.success("Assignment removed.");
      } catch (err: any) {
        setAssignments(prevSnapshot);
        toast.error(err?.message || "Failed to delete assignment.");
      }
    },
    [refreshTimetables],
  );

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
    const dayIndex = getDayIndexByName(day);
    const slotRow = displaySlotRows.find((s) => s.label === timeslot);
    const slotIndex = slotRow ? slotRow.slotIndex : -1;

    // Resolve default cohort based on perspective
    const busyCohortIdsAtSlot = new Set(
      assignmentsRef.current
        .filter((a) => a.dayOfWeek === dayIndex && a.slotIndex === slotIndex)
        .map((a) => a.cohortId),
    );
    const defaultCohort =
      viewPerspective === "cohort" && selectedFilter
        ? sections.find((s) => s.name === selectedFilter) || sections[0]
        : sections.find((s) => !busyCohortIdsAtSlot.has(s.id)) || sections[0];

    const cohortId = defaultCohort?.id || "";
    setSelectedCohortId(cohortId);

    // Pick first curriculum subject for this cohort not already scheduled
    const cohortSubjects = defaultCohort
      ? subjects.filter((sub) =>
          sub.cohortIds !== undefined
            ? sub.cohortIds.includes(defaultCohort.id)
            : sub.sectionId === defaultCohort.id,
        )
      : subjects;
    const subPool = cohortSubjects.length > 0 ? cohortSubjects : subjects;
    const assignedSubIdsForCohort = new Set(
      assignmentsRef.current
        .filter((a) => a.cohortId === cohortId)
        .map((a) => a.subjectId),
    );
    const chosenSub =
      subPool.find((s) => !assignedSubIdsForCohort.has(s.id)) || subPool[0];
    if (chosenSub) setSelectedSubjectId(chosenSub.id);

    // Pick best instructor default (viewed instructor in Instructor View, else qualified & free)
    const busyInstIdsAtSlot = new Set(
      assignmentsRef.current
        .filter((a) => a.dayOfWeek === dayIndex && a.slotIndex === slotIndex)
        .map((a) => a.instructorId),
    );
    const qualInsts = chosenSub
      ? instructors.filter((inst) => inst.subjectIds?.includes(chosenSub.id))
      : instructors;
    const instPool = qualInsts.length > 0 ? qualInsts : instructors;
    const viewedInst =
      viewPerspective === "instructor" && selectedFilter
        ? instructors.find((i) => i.name === selectedFilter)
        : undefined;
    const chosenInst =
      viewedInst ||
      instPool.find((i) => !busyInstIdsAtSlot.has(i.id)) ||
      instPool[0];
    if (chosenInst) setSelectedInstructorId(chosenInst.id);

    // Pick best room default (viewed room in Room View, else compatible & free)
    const busyRoomIdsAtSlot = new Set(
      assignmentsRef.current
        .filter((a) => a.dayOfWeek === dayIndex && a.slotIndex === slotIndex)
        .map((a) => a.roomId),
    );
    const compRooms = chosenSub
      ? rooms.filter((r) =>
          chosenSub.modalityId && r.modalityId
            ? r.modalityId === chosenSub.modalityId
            : chosenSub.isLab
              ? r.type === "Laboratory"
              : r.type === "Classroom",
        )
      : rooms;
    const roomPool = compRooms.length > 0 ? compRooms : rooms;
    const viewedRoom =
      viewPerspective === "room" && selectedFilter
        ? rooms.find((r) => r.name === selectedFilter)
        : undefined;
    const chosenRoom =
      viewedRoom ||
      roomPool.find((r) => !busyRoomIdsAtSlot.has(r.id)) ||
      roomPool[0];
    if (chosenRoom) setSelectedRoomId(chosenRoom.id);

    setAssignModalSlot({ day, timeslot });
  };

  // Open edit modal for existing assignment (matching exact entity IDs)
  const handleEditAssignment = useCallback(
    (id: string) => {
      const asg = assignmentsRef.current.find((a) => a.id === id);
      if (!asg) return;

      const cohort =
        cohortsById.get(asg.cohortId) ||
        sections.find((s) => s.name === asg.cohortName) ||
        sections[0];
      const sub =
        subjectsById.get(asg.subjectId) ||
        subjectByCode.get(asg.subjectCode) ||
        subjects[0];
      const inst =
        instructorsById.get(asg.instructorId) ||
        instructors.find((i) => i.name === asg.instructorName) ||
        instructors[0];
      const rm =
        roomsById.get(asg.roomId) ||
        rooms.find((r) => r.name === asg.roomName) ||
        rooms[0];

      if (cohort) setSelectedCohortId(cohort.id);
      if (sub) setSelectedSubjectId(sub.id);
      if (inst) setSelectedInstructorId(inst.id);
      if (rm) setSelectedRoomId(rm.id);

      setAssignModalSlot({
        day: asg.day,
        timeslot: asg.timeslot,
        editingAssignmentId: id,
      });
    },
    [
      cohortsById,
      subjectsById,
      instructorsById,
      roomsById,
      subjectByCode,
      sections,
      subjects,
      instructors,
      rooms,
    ],
  );

  // Live conflict evaluation inside the Assign/Edit modal
  const modalConflictReport = useMemo<ConflictReport | null>(() => {
    if (!assignModalSlot) return null;
    const editingAsg = assignModalSlot.editingAssignmentId
      ? assignments.find((a) => a.id === assignModalSlot.editingAssignmentId)
      : undefined;

    const targetCohort = editingAsg
      ? cohortsById.get(editingAsg.cohortId) || {
          id: editingAsg.cohortId,
          name: editingAsg.cohortName,
        }
      : cohortsById.get(selectedCohortId) || activeCohort || sections[0];
    const targetSubject = editingAsg
      ? subjectsById.get(editingAsg.subjectId) || {
          id: editingAsg.subjectId,
          code: editingAsg.subjectCode,
          name: editingAsg.subjectName,
        }
      : subjectsById.get(selectedSubjectId) || subjects[0];
    const targetInstructor =
      instructorsById.get(selectedInstructorId) || instructors[0];
    const targetRoom = roomsById.get(selectedRoomId) || rooms[0];

    if (!targetCohort || !targetSubject || !targetInstructor || !targetRoom) {
      return null;
    }

    const dayIndex = getDayIndexByName(assignModalSlot.day);
    const slotRow = displaySlotRows.find(
      (s) => s.label === assignModalSlot.timeslot,
    );
    const slotIndex = slotRow ? slotRow.slotIndex : 0;

    return analyzeAssignOrEdit({
      ...(assignModalSlot.editingAssignmentId
        ? { editingAssignmentId: assignModalSlot.editingAssignmentId }
        : {}),
      cohort: targetCohort,
      subject: targetSubject,
      instructor: targetInstructor,
      room: targetRoom,
      dayOfWeek: dayIndex,
      slotIndex,
      day: assignModalSlot.day,
      timeslot: assignModalSlot.timeslot,
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });
  }, [
    assignModalSlot,
    assignments,
    cohortsById,
    subjectsById,
    instructorsById,
    roomsById,
    selectedCohortId,
    selectedSubjectId,
    selectedInstructorId,
    selectedRoomId,
    activeCohort,
    sections,
    subjects,
    instructors,
    rooms,
    displaySlotRows,
  ]);

  // Confirm assignment handler (AUTO PIN ON CONFIRM + DB PERSISTENCE)
  const handleConfirmAssignment = async () => {
    if (!assignModalSlot) return;

    const editingAsg = assignModalSlot.editingAssignmentId
      ? assignments.find((a) => a.id === assignModalSlot.editingAssignmentId)
      : undefined;

    const targetCohort = editingAsg
      ? cohortsById.get(editingAsg.cohortId) || {
          id: editingAsg.cohortId,
          name: editingAsg.cohortName,
        }
      : cohortsById.get(selectedCohortId) || activeCohort || sections[0];
    const targetSubject = editingAsg
      ? subjectsById.get(editingAsg.subjectId) || {
          id: editingAsg.subjectId,
          code: editingAsg.subjectCode,
          name: editingAsg.subjectName,
        }
      : subjectsById.get(selectedSubjectId) || subjects[0];
    const targetInstructor =
      instructorsById.get(selectedInstructorId) || instructors[0];
    const targetRoom = roomsById.get(selectedRoomId) || rooms[0];

    if (!targetSubject || !targetCohort || !targetInstructor || !targetRoom) {
      toast.error("Please select cohort, subject, instructor, and room.");
      return;
    }

    const dayIndex = getDayIndexByName(assignModalSlot.day);
    const slotRow = displaySlotRows.find(
      (s) => s.label === assignModalSlot.timeslot,
    );
    const slotIndex = slotRow ? slotRow.slotIndex : 0;
    if (
      dayIndex < 0 ||
      (dbTimeslots.length > 0 && !activeCellSet.has(`${dayIndex}::${slotIndex}`))
    ) {
      toast.error("Selected timeslot does not exist in operating schedule.");
      return;
    }

    if (modalConflictReport && !modalConflictReport.valid) {
      setConflictReport(modalConflictReport);
      toast.error(formatConflictToastSummary(modalConflictReport));
      return;
    }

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
                  instructorId: targetInstructor.id,
                  instructorName: targetInstructor.name,
                  roomId: targetRoom.id,
                  roomName: targetRoom.name,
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
          cohortId: targetCohort.id,
          subjectId: targetSubject.id,
          instructorId: targetInstructor.id,
          roomId: targetRoom.id,
          dayOfWeek: dayIndex >= 0 ? dayIndex : 0,
          slotIndex,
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
      setConflictReport(null);
      setHighlightedTarget(null);
      await refreshTimetables();
      setAssignModalSlot(null);
    } catch (err: any) {
      const msg = err?.message || "Failed to save timetable assignment.";
      toast.error(msg);
      loadTimetableFromBackend(true).catch(() => {});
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
            await loadTimetableFromBackend(true);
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
  const handleDragStart = useCallback((e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("text/plain", id);
    setDraggedAssignmentId(id);

    // Set pointer position at center of holding card
    const targetElement = e.currentTarget as HTMLElement;
    if (targetElement) {
      const width = targetElement.offsetWidth;
      const height = targetElement.offsetHeight;
      e.dataTransfer.setDragImage(targetElement, width / 2, height / 2);
    }
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  // Precompute all draft-wide conflicts (including cross-cohort collisions & capability rules)
  const draftScan = useMemo(
    () =>
      scanDraftConflicts({
        allAssignments: assignments,
        roomsById,
        instructorsById,
        subjectsById,
      }),
    [assignments, roomsById, instructorsById, subjectsById],
  );

  // Filter assignments based on active perspective & selected filter
  const visibleAssignments = useMemo(
    () =>
      assignments
        .filter((a) => {
          if (!selectedFilter) return true;
          if (viewPerspective === "cohort")
            return a.cohortName === selectedFilter;
          if (viewPerspective === "room") return a.roomName === selectedFilter;
          if (viewPerspective === "instructor")
            return a.instructorName === selectedFilter;
          return true;
        })
        .map((a) => ({
          ...a,
          hasConflict: Boolean(
            a.hasConflict || draftScan.conflictingAssignmentIds.has(a.id),
          ),
        })),
    [assignments, selectedFilter, viewPerspective, draftScan],
  );

  const assignmentsByCell = useMemo(() => {
    const map = new Map<string, ScheduleAssignment[]>();
    for (const a of visibleAssignments) {
      const key = `${a.day}::${a.timeslot}`;
      const list = map.get(key);
      if (list) {
        list.push(a);
      } else {
        map.set(key, [a]);
      }
    }
    return map;
  }, [visibleAssignments]);

  // Real-time drag-over diagnostics for every active grid cell
  const dragCellReports = useMemo(() => {
    const map = new Map<string, ConflictReport>();
    if (!draggedAssignmentId) return map;
    const sourceAsg = assignments.find((a) => a.id === draggedAssignmentId);
    if (!sourceAsg) return map;

    for (const dayObj of displayDays) {
      for (const slot of displaySlotRows) {
        if (
          dbTimeslots.length > 0 &&
          !activeCellSet.has(`${dayObj.dayOfWeek}::${slot.slotIndex}`)
        ) {
          continue;
        }
        if (
          sourceAsg.dayOfWeek === dayObj.dayOfWeek &&
          sourceAsg.slotIndex === slot.slotIndex
        ) {
          continue;
        }
        const cellCards =
          assignmentsByCell.get(`${dayObj.name}::${slot.label}`) || [];
        const occupying = cellCards.find((a) => a.id !== sourceAsg.id);
        const report = analyzeDropAction({
          source: sourceAsg,
          occupying,
          targetDayOfWeek: dayObj.dayOfWeek,
          targetSlotIndex: slot.slotIndex,
          targetDay: dayObj.name,
          targetTimeslot: slot.label,
          allAssignments: assignments,
          roomsById,
          instructorsById,
          subjectsById,
        });
        map.set(`${dayObj.dayOfWeek}::${slot.slotIndex}`, report);
      }
    }
    return map;
  }, [
    draggedAssignmentId,
    assignments,
    displayDays,
    displaySlotRows,
    dbTimeslots.length,
    activeCellSet,
    assignmentsByCell,
    roomsById,
    instructorsById,
    subjectsById,
  ]);

  const handleJumpToConflictTarget = useCallback(
    (target: ConflictJumpTarget) => {
      if (target.navTab) {
        const params = new URLSearchParams({ tab: target.navTab });
        const termId = searchParams.get("termId") || activeTerm?.id;
        if (termId) params.set("termId", termId);
        if (activeTerm?.name) params.set("term", activeTerm.name);
        navigate(`/dashboard?${params.toString()}`);
        return;
      }

      if (target.perspective && target.filter) {
        if (target.perspective === viewPerspective) {
          pendingFilterRef.current = null;
          setSelectedFilter(target.filter);
        } else {
          pendingFilterRef.current = target.filter;
          setViewPerspective(target.perspective);
        }
      }

      setHighlightedTarget({
        ...(target.assignmentId ? { assignmentId: target.assignmentId } : {}),
        ...(target.dayOfWeek !== undefined
          ? { dayOfWeek: target.dayOfWeek }
          : {}),
        ...(target.slotIndex !== undefined
          ? { slotIndex: target.slotIndex }
          : {}),
      });
    },
    [navigate, searchParams, activeTerm, viewPerspective],
  );

  const handleDrop = async (
    e: React.DragEvent,
    targetDay: string,
    targetTimeslot: string,
  ) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || draggedAssignmentId;
    setDraggedAssignmentId(null);
    if (!id) return;

    const sourceAsg = assignments.find((a) => a.id === id);
    if (!sourceAsg) return;

    const originDay = sourceAsg.day;
    const originTimeslot = sourceAsg.timeslot;

    // If dropping on the exact same slot, do nothing
    if (originDay === targetDay && originTimeslot === targetTimeslot) {
      return;
    }

    const targetDayIndex = getDayIndexByName(targetDay);
    const targetSlotObj = displaySlotRows.find(
      (s) => s.label === targetTimeslot,
    );
    const targetSlotIndex = targetSlotObj ? targetSlotObj.slotIndex : -1;
    if (
      targetDayIndex === -1 ||
      targetSlotIndex === -1 ||
      (dbTimeslots.length > 0 &&
        !activeCellSet.has(`${targetDayIndex}::${targetSlotIndex}`))
    ) {
      toast.error("Target day/slot is not active in the operating schedule.");
      return;
    }

    // Find any existing assignment occupying the target slot in the current perspective
    const cellCards = (
      assignmentsByCell.get(`${targetDay}::${targetTimeslot}`) || []
    ).filter((a) => a.id !== id);
    const occupyingAsg = cellCards[0];

    // Pre-flight exact AI conflict diagnostics BEFORE mutating React state
    const preflightReport = analyzeDropAction({
      source: sourceAsg,
      occupying: occupyingAsg,
      targetDayOfWeek: targetDayIndex,
      targetSlotIndex,
      targetDay,
      targetTimeslot,
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });

    if (!preflightReport.valid) {
      setConflictReport(preflightReport);
      setHighlightedTarget(null);
      toast.error(formatConflictToastSummary(preflightReport));
      return;
    }

    const prevSnapshot = assignments;

    if (occupyingAsg) {
      // Optimistically swap positions in React state (including dayOfWeek & slotIndex)
      setAssignments((prev) =>
        prev.map((asg) => {
          if (asg.id === id) {
            return {
              ...asg,
              day: targetDay,
              timeslot: targetTimeslot,
              dayOfWeek: targetDayIndex,
              slotIndex: targetSlotIndex,
            };
          }
          if (asg.id === occupyingAsg.id) {
            return {
              ...asg,
              day: originDay,
              timeslot: originTimeslot,
              dayOfWeek: sourceAsg.dayOfWeek,
              slotIndex: sourceAsg.slotIndex,
            };
          }
          return asg;
        }),
      );

      try {
        const ok = await api.swapAssignmentTimeslots(id, occupyingAsg.id);
        if (!ok) {
          throw new Error("Swap rejected due to schedule conflict.");
        }
        setConflictReport(null);
        setHighlightedTarget(null);
        refreshTimetables().catch(() => {});
      } catch (err: any) {
        setAssignments(prevSnapshot);
        loadTimetableFromBackend(true).catch(() => {});
        const serverMsg =
          err?.message ||
          "Cannot swap slots: room or instructor conflict detected.";
        setConflictReport({
          valid: false,
          mode: "swap",
          actionTitle: `Swap Blocked: ${sourceAsg.subjectCode} (${sourceAsg.cohortName}) ⇄ ${occupyingAsg.subjectCode} (${occupyingAsg.cohortName})`,
          conflicts: [
            {
              id: `SERVER_SWAP:${id}:${occupyingAsg.id}`,
              conflictType: "DOUBLE_ROOM",
              title: "Schedule Swap Conflict",
              shortBadge: "Backend blocked swap",
              legLabel: `${sourceAsg.subjectCode} ⇄ ${occupyingAsg.subjectCode}`,
              why: serverMsg,
              whereSummary: `Target ${targetDay} (${targetTimeslot}) ⇄ ${originDay} (${originTimeslot})`,
              affectedAssignmentIds: [id, occupyingAsg.id],
              jumpTargets: [],
            },
          ],
        });
        toast.error(serverMsg);
      }
    } else {
      // Optimistically move into empty slot (including dayOfWeek & slotIndex)
      setAssignments((prev) =>
        prev.map((asg) =>
          asg.id === id
            ? {
                ...asg,
                day: targetDay,
                timeslot: targetTimeslot,
                dayOfWeek: targetDayIndex,
                slotIndex: targetSlotIndex,
              }
            : asg,
        ),
      );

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
        setConflictReport(null);
        setHighlightedTarget(null);
        refreshTimetables().catch(() => {});
      } catch (err: any) {
        setAssignments(prevSnapshot);
        loadTimetableFromBackend(true).catch(() => {});
        const serverMsg =
          err?.message ||
          "Cannot move slot: cohort, room, or instructor is already booked.";
        setConflictReport({
          valid: false,
          mode: "move",
          actionTitle: `Move Blocked: ${sourceAsg.subjectCode} (${sourceAsg.cohortName}) → ${targetDay} · ${targetTimeslot}`,
          conflicts: [
            {
              id: `SERVER_MOVE:${id}`,
              conflictType: "DOUBLE_ROOM",
              title: "Schedule Move Conflict",
              shortBadge: "Backend blocked move",
              legLabel: `Moving ${sourceAsg.subjectCode} (${sourceAsg.cohortName}) → ${targetDay} (${targetTimeslot})`,
              why: serverMsg,
              whereSummary: `${sourceAsg.cohortName} · Room ${sourceAsg.roomName} · ${sourceAsg.instructorName} · ${targetDay}, ${targetTimeslot}`,
              affectedAssignmentIds: [id],
              jumpTargets: [],
            },
          ],
        });
        toast.error(serverMsg);
      }
    }
  };

  // Right Click Context Menu Handler
  const handleContextMenu = useCallback(
    (e: React.MouseEvent, assignmentId: string) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        assignmentId,
      });
    },
    [],
  );

  const pinnedCount = useMemo(
    () => visibleAssignments.filter((a) => a.isPinned).length,
    [visibleAssignments],
  );
  const unpinnedCount = visibleAssignments.length - pinnedCount;
  const targetContextMenuAsg = assignments.find(
    (a) => a.id === contextMenu?.assignmentId,
  );

  const handlePublish = async () => {
    const targetId =
      loadedTimetableId || searchParams.get("instanceId") || undefined;
    try {
      await publishSchedule(targetId);
      setIsCurrentTimetableActive(true);
    } catch {
      // AppContext already shows error toast
    }
  };

  const handleUnlockEditing = async () => {
    const targetId =
      loadedTimetableId || searchParams.get("instanceId") || undefined;
    try {
      await unpublishSchedule(targetId);
      setIsCurrentTimetableActive(false);
    } catch {
      // AppContext already shows error toast
    }
  };

  const isPublished = isCurrentTimetableActive;
  const activeInstanceId = loadedTimetableId || searchParams.get("instanceId") || "";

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
                  Published &amp; Locked
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Term:{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeTerm?.name || "Active Term"}
                </span>{" "}
                · Live for instructors and students. Clone to a new draft to experiment safely, or unlock to edit directly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {userRole === "admin" && activeInstanceId && (
              <Button
                variant="outline"
                disabled={isCloning}
                onClick={handleCloneDraft}
                className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A]"
                title="Fork an editable draft copy without unpublishing the live schedule"
              >
                <Copy size={14} className="text-[#155DFC] dark:text-[#38BDF8]" />
                <span>{isCloning ? "Cloning..." : "Clone to Draft"}</span>
              </Button>
            )}
            {userRole === "admin" && (
              <Button
                variant="outline"
                onClick={handleUnlockEditing}
                className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A] hover:bg-slate-100 dark:hover:bg-[#1E2E4A]"
                title="Unpublish and unlock this timetable for direct editing"
              >
                <Unlock size={14} className="text-slate-500" />
                <span>Unlock Editing</span>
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
        <SchedulePreview
          isModal={true}
          {...(loadedTimetableId ? { timetableId: loadedTimetableId } : {})}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 h-full flex flex-col relative select-none">
      <PageHeader
        title="Interactive Timetable Canvas"
        stageLabel={
          activeInstanceId
            ? `Stage 3 · Draft #${activeInstanceId.slice(0, 8)}`
            : "Stage 3 · New Draft"
        }
        description={`Term: ${activeTerm?.name || "No Active Term"} · Drag cards to reposition, lock pins before Guided Rerun, or publish when ready.`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsClearConfirmOpen(true)}
              disabled={assignments.length === 0}
              className="text-xs font-semibold gap-1.5 border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              title="Clear all assignments from canvas grid"
            >
              <Trash2 size={14} />
              <span>Clear Canvas</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const params = new URLSearchParams({ tab: "telemetry" });
                const termId = searchParams.get("termId") || activeTerm?.id;
                if (termId) params.set("termId", termId);
                if (activeTerm?.name) params.set("term", activeTerm.name);
                if (activeInstanceId) params.set("instanceId", activeInstanceId);
                navigate(`/dashboard?${params.toString()}`);
              }}
              className="text-xs font-semibold gap-1.5"
              title="Open Solver Telemetry & weight controls targeting this draft"
            >
              <Activity size={14} className="text-[#155DFC] dark:text-[#38BDF8]" />
              <span>Open Telemetry</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              disabled={isRerunning}
              onClick={handleGuidedRerun}
              className="text-xs font-semibold gap-1.5"
            >
              {isRerunning ? (
                <>
                  <Loader2 size={14} className="text-amber-500 animate-spin" />
                  <span>Running Solver...</span>
                </>
              ) : (
                <>
                  <RotateCcw size={14} className="text-amber-500" />
                  <span>Guided Rerun ({pinnedCount} Pinned)</span>
                </>
              )}
            </Button>

            {activeInstanceId && (
              <Button
                variant="outline"
                size="sm"
                disabled={isCloning}
                onClick={handleCloneDraft}
                className="text-xs font-semibold gap-1.5"
                title="Clone current draft timetable into a new instance"
              >
                <Copy size={14} className="text-[#155DFC] dark:text-[#38BDF8]" />
                <span>{isCloning ? "Cloning..." : "Clone Draft"}</span>
              </Button>
            )}

            <Button
              size="sm"
              onClick={handlePublish}
              disabled={isCurrentTimetableActive}
              className={`text-xs font-bold gap-1.5 shadow-sm ${
                isCurrentTimetableActive ? "bg-emerald-600 text-white" : ""
              }`}
            >
              <CheckCircle2 size={15} />
              <span>
                {isCurrentTimetableActive
                  ? "Published ✓"
                  : isSchedulePublished
                    ? "Publish & Set Active"
                    : "Publish Schedule"}
              </span>
            </Button>
          </>
        }
      />

      <DismissibleTip storageKey="stage3_canvas_tips">
        <strong>Canvas Tips:</strong> Drag cards to swap slots · Click the{" "}
        <strong>Lock icon</strong> to freeze slots during{" "}
        <strong>Guided Rerun</strong> · Use the{" "}
        <strong>⋯ menu</strong> (or right-click) to edit or remove classes.
      </DismissibleTip>

      {/* Interactive AI Conflict Detector Panel */}
      {conflictReport && !conflictReport.valid ? (
        <div
          role="alert"
          className="p-4 bg-rose-50 dark:bg-rose-950/60 border-2 border-rose-300 dark:border-rose-500/60 rounded-2xl text-rose-950 dark:text-rose-100 text-xs space-y-3 shadow-sm animate-in fade-in duration-150"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                size={18}
                className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm font-extrabold">
                    AI Conflict Detector · {conflictReport.conflicts.length}{" "}
                    Conflict{conflictReport.conflicts.length === 1 ? "" : "s"}
                  </strong>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-200/80 dark:bg-rose-900 text-rose-900 dark:text-rose-200">
                    {conflictReport.actionTitle}
                  </span>
                </div>
                <p className="text-[11px] text-rose-800 dark:text-rose-300 mt-0.5">
                  Your change was blocked before saving. Inspect why each conflict occurs and click a location button to jump straight to it.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConflictReport(null);
                setHighlightedTarget(null);
              }}
              className="cursor-pointer inline-flex items-center gap-1 text-rose-800 dark:text-rose-200 text-xs font-semibold px-2.5 py-1 bg-rose-200/70 dark:bg-rose-900/60 hover:bg-rose-300/80 dark:hover:bg-rose-900 rounded-lg shrink-0 transition-colors"
            >
              <X size={13} />
              Dismiss
            </button>
          </div>

          <div className="space-y-2">
            {conflictReport.conflicts.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-white/90 dark:bg-[#0B1220]/85 border border-rose-200 dark:border-rose-800/60 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-rose-600 text-white">
                      {c.title}
                    </span>
                    {conflictReport.mode === "swap" && (
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {c.legLabel}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200">
                  <strong className="font-bold text-rose-700 dark:text-rose-300">
                    Why:
                  </strong>{" "}
                  {c.why}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  <strong className="font-bold text-slate-700 dark:text-slate-300">
                    Located at:
                  </strong>{" "}
                  {c.whereSummary}
                </p>
                {c.jumpTargets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {c.jumpTargets.map((jt, idx) => (
                      <button
                        key={`${c.id}-jt-${idx}`}
                        type="button"
                        onClick={() => handleJumpToConflictTarget(jt)}
                        className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#155DFC]/10 text-[#155DFC] dark:text-[#38BDF8] hover:bg-[#155DFC]/20 border border-[#155DFC]/25 transition-colors"
                      >
                        <MapPin size={12} />
                        <span>{jt.label}</span>
                        <ArrowRight size={11} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (draftScan.conflicts.length > 0 || lastHardViolations > 0) && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-500/40 rounded-2xl text-amber-950 dark:text-amber-100 text-xs space-y-2.5 animate-in fade-in duration-200">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle
                size={18}
                className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
              />
              <div>
                <strong className="font-extrabold block mb-0.5 text-sm">
                  AI Conflict Detector:{" "}
                  {draftScan.conflicts.length > 0
                    ? `${draftScan.conflicts.length} Conflict(s) Found in Current Draft`
                    : `${lastHardViolations} Hard Violation(s) Reported by Solver`}
                </strong>
                <span className="text-amber-800 dark:text-amber-300">
                  {draftScan.conflicts.length > 0
                    ? "Resolve or unpin highlighted conflicts below before running Guided Rerun."
                    : "Your active pinned assignments create a room, instructor, or cohort conflict. Unpin or move conflicting items before rerunning."}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {highlightedTarget && (
                <button
                  type="button"
                  onClick={() => setHighlightedTarget(null)}
                  className="cursor-pointer text-amber-900 dark:text-amber-100 text-xs font-semibold px-2.5 py-1 bg-white/80 dark:bg-amber-900/40 hover:bg-white rounded-lg border border-amber-300 dark:border-amber-700 transition-colors"
                >
                  Clear Highlight
                </button>
              )}
              {lastHardViolations > 0 && draftScan.conflicts.length === 0 && (
                <button
                  type="button"
                  onClick={() => setLastHardViolations(0)}
                  className="cursor-pointer text-amber-800 dark:text-amber-200 text-xs font-semibold px-2.5 py-1 bg-amber-200/70 dark:bg-amber-900/50 hover:bg-amber-300/70 dark:hover:bg-amber-900/80 rounded-lg shrink-0 transition-colors"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>

          {draftScan.conflicts.length > 0 && (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {draftScan.conflicts.map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 rounded-xl bg-white/85 dark:bg-[#0B1220]/75 border border-amber-200 dark:border-amber-800/50 space-y-1"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-amber-600 text-white">
                      {c.title}
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {c.legLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200">
                    <strong>Why:</strong> {c.why}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    <strong>Located at:</strong> {c.whereSummary}
                  </p>
                  {c.jumpTargets.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {c.jumpTargets.map((jt, idx) => (
                        <button
                          key={`${c.id}-draft-jt-${idx}`}
                          type="button"
                          onClick={() => handleJumpToConflictTarget(jt)}
                          className="cursor-pointer inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#155DFC]/10 text-[#155DFC] dark:text-[#38BDF8] hover:bg-[#155DFC]/20 border border-[#155DFC]/25 transition-colors"
                        >
                          <MapPin size={11} />
                          <span>{jt.label}</span>
                          <ArrowRight size={11} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Perspective Controls Bar */}
      <Card className="p-4 shadow-sm rounded-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* View Perspective Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-[#0B1220] p-1 rounded-xl border border-slate-200 dark:border-[#1E2E4A] w-fit">
            <button
              type="button"
              onClick={() => setViewPerspective("cohort")}
              className={`cursor-pointer flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewPerspective === "cohort"
                  ? "bg-[#155DFC] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Users size={14} /> Cohort View
            </button>
            <button
              type="button"
              onClick={() => setViewPerspective("room")}
              className={`cursor-pointer flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewPerspective === "room"
                  ? "bg-[#155DFC] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <DoorOpen size={14} /> Room View
            </button>
            <button
              type="button"
              onClick={() => setViewPerspective("instructor")}
              className={`cursor-pointer flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewPerspective === "instructor"
                  ? "bg-[#155DFC] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <User size={14} /> Instructor View
            </button>
          </div>

          {/* Target Resource Selector & Summary */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
              Target:
            </span>
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value)}
              className="bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-[#155DFC] focus:ring-2 focus:ring-[#155DFC]/30"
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

            <div className="flex items-center gap-2 sm:pl-2 sm:border-l border-slate-200 dark:border-[#1E2E4A]">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 font-bold text-[11px]">
                <Lock size={12} /> {pinnedCount} AI-Pinned
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-[11px]">
                {unpinnedCount} Fluid
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* 2D Gantt Timetable Grid Canvas */}
      <Card className="flex-1 flex flex-col shadow-md rounded-2xl overflow-hidden relative">
        {isLoadingTimetable && (
          <div className="absolute inset-0 z-20 bg-slate-900/60 dark:bg-[#0B1220]/80 flex items-center justify-center rounded-2xl">
            <div className="flex items-center gap-3 rounded-xl bg-white dark:bg-[#111A2E] px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-100 shadow-lg border border-slate-200 dark:border-[#1E2E4A]">
              <Loader2 size={18} className="animate-spin text-[#155DFC]" />
              Loading solved timetable...
            </div>
          </div>
        )}
        <CardContent className="flex-1 overflow-x-auto p-5 sm:p-6">
          <div
            className="grid gap-3"
            style={{
              minWidth: `${Math.max(520, 150 + displayDays.length * 155)}px`,
              gridTemplateColumns: `minmax(140px, 1fr) repeat(${displayDays.length}, minmax(145px, 1fr))`,
            }}
          >
            {/* Header Row: Days */}
            <div className="p-3 font-bold text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center">
              Timeslots
            </div>
            {displayDays.map((dayObj) => (
              <div
                key={dayObj.dayOfWeek}
                className="p-3 text-center font-bold text-xs text-slate-800 dark:text-slate-200 border border-slate-200/70 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] rounded-xl"
              >
                {dayObj.name}
              </div>
            ))}

            {/* Timeslot Rows */}
            {displaySlotRows.map((slot) => (
              <React.Fragment key={slot.slotIndex}>
                {/* Timeslot Label Cell */}
                <div className="p-3 flex items-center font-semibold text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-[#1E2E4A]">
                  {slot.label}
                </div>

                {/* Grid Cells */}
                {displayDays.map((dayObj) => {
                  const day = dayObj.name;
                  const cellKey = `${dayObj.dayOfWeek}::${slot.slotIndex}`;
                  const isCellActive =
                    dbTimeslots.length === 0 || activeCellSet.has(cellKey);
                  const cellAssignments =
                    assignmentsByCell.get(`${day}::${slot.label}`) || [];
                  const dragReport = draggedAssignmentId
                    ? dragCellReports.get(cellKey)
                    : undefined;
                  const isCellHighlighted =
                    highlightedTarget?.dayOfWeek === dayObj.dayOfWeek &&
                    highlightedTarget?.slotIndex === slot.slotIndex;
                  const dragStatusClass = dragReport
                    ? dragReport.valid
                      ? "ring-2 ring-emerald-400/70 bg-emerald-50/30 dark:bg-emerald-950/15"
                      : "ring-2 ring-rose-400/80 bg-rose-50/40 dark:bg-rose-950/20"
                    : isCellHighlighted
                      ? "ring-2 ring-rose-500 bg-rose-50/50 dark:bg-rose-950/25"
                      : "";

                  return (
                    <div
                      key={`${dayObj.dayOfWeek}-${slot.slotIndex}`}
                      data-cell-key={`${dayObj.dayOfWeek}-${slot.slotIndex}`}
                      onDragOver={isCellActive ? handleDragOver : undefined}
                      onDrop={
                        isCellActive
                          ? (e) => handleDrop(e, day, slot.label)
                          : undefined
                      }
                      className={`kairos-grid-cell min-h-[118px] rounded-2xl flex flex-col justify-between gap-1.5 transition-shadow ${dragStatusClass}`}
                    >
                      {cellAssignments.length > 0 ? (
                        <>
                          <div className="flex flex-col gap-1.5 flex-1">
                            {cellAssignments.map((assignment) => {
                              const matchedSubj = subjectByCode.get(
                                assignment.subjectCode,
                              );
                              return (
                                <CanvasAssignmentCard
                                  key={assignment.id}
                                  assignment={assignment}
                                  isLab={Boolean(matchedSubj?.isLab)}
                                  isHighlighted={
                                    highlightedTarget?.assignmentId ===
                                    assignment.id
                                  }
                                  viewPerspective={viewPerspective}
                                  onDragStart={handleDragStart}
                                  onDragEnd={() => setDraggedAssignmentId(null)}
                                  onContextMenu={handleContextMenu}
                                  onTogglePin={togglePinAssignment}
                                  onEdit={handleEditAssignment}
                                  onDelete={handleDeleteAssignment}
                                />
                              );
                            })}
                          </div>
                          {dragReport && !dragReport.valid && (
                            <div className="px-2 py-1 rounded-lg bg-rose-100/95 dark:bg-rose-950/90 border border-rose-300 dark:border-rose-700 text-[10px] font-bold text-rose-800 dark:text-rose-200 truncate">
                              ⚠{" "}
                              {dragReport.conflicts[0]?.shortBadge || "Conflict"}
                              {dragReport.conflicts.length > 1
                                ? ` (+${dragReport.conflicts.length - 1})`
                                : ""}
                            </div>
                          )}
                        </>
                      ) : !isCellActive ? (
                        <div className="h-full w-full min-h-[118px] flex items-center justify-center text-[11px] font-medium text-slate-400/70 bg-slate-100/40 dark:bg-[#0B1220]/20 rounded-2xl border border-dashed border-slate-200/60 dark:border-[#1E2E4A]/50">
                          Inactive
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenAssignModal(day, slot.label)}
                          className={`h-full w-full min-h-[118px] flex flex-col items-center justify-center gap-1.5 text-[11px] font-semibold rounded-2xl transition-colors border border-dashed group cursor-pointer p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155DFC] ${
                            dragReport
                              ? dragReport.valid
                                ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/25 border-emerald-400"
                                : "text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/30 border-rose-400"
                              : "text-slate-400 hover:text-[#155DFC] dark:hover:text-[#38BDF8] bg-slate-50/40 dark:bg-[#0B1220]/30 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 border-slate-200 dark:border-[#1E2E4A] hover:border-[#155DFC]/60"
                          }`}
                          title={
                            dragReport && !dragReport.valid
                              ? dragReport.conflicts[0]?.why ||
                                "Drop blocked by conflict"
                              : `Click to assign a class on ${day} (${slot.label})`
                          }
                        >
                          {dragReport && !dragReport.valid ? (
                            <>
                              <AlertTriangle
                                size={15}
                                className="text-rose-600 dark:text-rose-400 shrink-0"
                              />
                              <span className="text-center leading-tight font-bold">
                                {dragReport.conflicts[0]?.shortBadge ||
                                  "Conflict"}
                              </span>
                              {dragReport.conflicts.length > 1 && (
                                <span className="text-[9px] font-bold opacity-85">
                                  +{dragReport.conflicts.length - 1} more (drop
                                  for details)
                                </span>
                              )}
                            </>
                          ) : dragReport?.valid ? (
                            <>
                              <Plus
                                size={16}
                                className="text-emerald-600 dark:text-emerald-400"
                              />
                              <span>Drop to Move Here</span>
                            </>
                          ) : (
                            <>
                              <Plus
                                size={16}
                                className="text-slate-400 group-hover:text-[#155DFC] dark:group-hover:text-[#38BDF8] transition-colors"
                              />
                              <span className="opacity-75 group-hover:opacity-100">
                                Empty Slot
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>

          {/* Grid Visual Legend */}
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-[#1E2E4A] flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#155DFC]" />
              Fluid Lecture
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Fluid Laboratory
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              AI-Pinned (Locked on Guided Rerun)
            </span>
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
            type="button"
            onClick={() => {
              togglePinAssignment(contextMenu.assignmentId);
              setContextMenu(null);
            }}
            className="cursor-pointer w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2E4A] text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Lock size={14} className="text-amber-500" />
            <span>
              {targetContextMenuAsg.isPinned
                ? "Unpin AI Constraint"
                : "Pin for AI Solver"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              handleEditAssignment(contextMenu.assignmentId);
              setContextMenu(null);
            }}
            className="cursor-pointer w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2E4A] text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Edit3 size={14} className="text-blue-500" />
            <span>Edit Assignment</span>
          </button>
          <div className="my-1 border-t border-slate-100 dark:border-[#1E2E4A]" />
          <button
            type="button"
            onClick={() => {
              handleDeleteAssignment(contextMenu.assignmentId);
              setContextMenu(null);
            }}
            className="cursor-pointer w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 transition-colors"
          >
            <Trash2 size={14} />
            <span>Delete Assignment</span>
          </button>
        </div>
      )}

      {/* Accessible Assign / Edit Slot Dialog */}
      <Dialog
        open={Boolean(assignModalSlot)}
        onOpenChange={(open) => {
          if (!open) setAssignModalSlot(null);
        }}
      >
        <DialogContent
          title={
            assignModalSlot?.editingAssignmentId
              ? "Edit Assignment"
              : "Assign Schedule Slot"
          }
          {...(assignModalSlot
            ? {
                description: `${assignModalSlot.day} · ${assignModalSlot.timeslot}`,
              }
            : {})}
          className="max-w-lg"
        >
          {assignModalSlot && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-2 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 text-blue-900 dark:text-blue-200">
                <Filter
                  size={14}
                  className="text-[#155DFC] dark:text-[#38BDF8] shrink-0"
                />
                <span className="font-semibold text-[11px]">
                  CP &amp; Curriculum Filtered for{" "}
                  <strong className="text-[#155DFC] dark:text-[#38BDF8]">
                    {activeCohort?.name || "Active Cohort"}
                  </strong>
                  .
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Users size={14} className="text-[#155DFC]" /> Target Cohort
                    / Section
                  </span>
                  {assignModalSlot.editingAssignmentId && (
                    <span className="text-[10px] text-slate-500 font-semibold">
                      Locked on edit
                    </span>
                  )}
                </label>
                <select
                  value={selectedCohortId || activeCohort?.id || ""}
                  disabled={Boolean(assignModalSlot.editingAssignmentId)}
                  onChange={(e) => setSelectedCohortId(e.target.value)}
                  className="w-full h-10 bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#155DFC] disabled:opacity-65 disabled:cursor-not-allowed"
                >
                  {sections.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <BookOpen size={14} className="text-[#155DFC]" /> Curriculum
                    Subject
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      assignModalSlot.editingAssignmentId
                        ? "text-slate-500"
                        : hasCurriculumMatch
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {assignModalSlot.editingAssignmentId
                      ? "Locked on edit"
                      : hasCurriculumMatch
                        ? "✓ Curriculum Matched"
                        : "⚠ All Subjects"}
                  </span>
                </label>
                <select
                  value={selectedSubjectId}
                  disabled={Boolean(assignModalSlot.editingAssignmentId)}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full h-10 bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#155DFC] disabled:opacity-65 disabled:cursor-not-allowed"
                >
                  {(assignModalSlot.editingAssignmentId
                    ? subjects
                    : curriculumSubjects
                  ).map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} – {sub.name} ({sub.units} Units •{" "}
                      {sub.modalityLabel || (sub.isLab ? "Lab" : "Lecture")})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <User size={14} className="text-[#155DFC]" /> Qualified
                    Instructor
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      isSelectedInstructorQualified
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {isSelectedInstructorQualified
                      ? "✓ CP Qualified"
                      : "⚠ Unqualified for Subject"}
                  </span>
                </label>
                <select
                  value={selectedInstructorId}
                  onChange={(e) => setSelectedInstructorId(e.target.value)}
                  className="w-full h-10 bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#155DFC]"
                >
                  {qualifiedInstructors.length > 0 && (
                    <optgroup label="CP Qualified Instructors">
                      {qualifiedInstructors.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.name} ({inst.type})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherInstructors.length > 0 && (
                    <optgroup label="Unqualified Instructors (Blocked)">
                      {otherInstructors.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.name} ({inst.type}) — Unqualified
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <DoorOpen size={14} className="text-[#155DFC]" /> Compatible
                    Space
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      isSelectedRoomMatched
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {isSelectedRoomMatched
                      ? "✓ CP Modality Match"
                      : "⚠ Wrong Room Type"}
                  </span>
                </label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full h-10 bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#155DFC]"
                >
                  {matchedRooms.length > 0 && (
                    <optgroup label="Compatible Modality Rooms">
                      {matchedRooms.map((room) => (
                        <option key={room.id} value={room.id}>
                          {room.name} ({room.modalityLabel || room.type})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {mismatchedRooms.length > 0 && (
                    <optgroup label="Wrong Room Type (Blocked)">
                      {mismatchedRooms.map((room) => (
                        <option key={room.id} value={room.id}>
                          {room.name} ({room.modalityLabel || room.type}) —
                          Mismatch
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {modalConflictReport && !modalConflictReport.valid && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/70 space-y-2 max-h-48 overflow-y-auto">
                  <div className="flex items-center gap-1.5 font-extrabold text-rose-800 dark:text-rose-200">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>
                      {modalConflictReport.conflicts.length} Conflict
                      {modalConflictReport.conflicts.length === 1 ? "" : "s"}{" "}
                      Prevent Saving
                    </span>
                  </div>
                  {modalConflictReport.conflicts.map((c) => (
                    <div
                      key={c.id}
                      className="p-2 rounded-lg bg-white/90 dark:bg-[#0B1220]/80 border border-rose-200 dark:border-rose-800/60 space-y-1 text-[11px]"
                    >
                      <span className="inline-block px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold uppercase">
                        {c.title}
                      </span>
                      <p className="text-slate-800 dark:text-slate-200">
                        <strong>Why:</strong> {c.why}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        <strong>Where:</strong> {c.whereSummary}
                      </p>
                      {c.jumpTargets.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {c.jumpTargets.map((jt, idx) => (
                            <button
                              key={`${c.id}-modal-jt-${idx}`}
                              type="button"
                              onClick={() => {
                                setConflictReport(modalConflictReport);
                                setAssignModalSlot(null);
                                handleJumpToConflictTarget(jt);
                              }}
                              className="cursor-pointer inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#155DFC]/10 text-[#155DFC] dark:text-[#38BDF8] font-bold hover:bg-[#155DFC]/20"
                            >
                              <MapPin size={10} />
                              <span>{jt.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2E4A]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAssignModalSlot(null)}
                  className="text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={Boolean(
                    modalConflictReport && !modalConflictReport.valid,
                  )}
                  onClick={handleConfirmAssignment}
                  className="font-bold gap-1.5 text-xs shadow-sm"
                >
                  <Lock size={13} />
                  {assignModalSlot.editingAssignmentId
                    ? "Save Changes"
                    : "Confirm & Pin"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={isClearConfirmOpen}
        onOpenChange={setIsClearConfirmOpen}
        title="Clear Entire Canvas?"
        description="Remove all scheduled class slots from this draft timetable instance? You can run the AI solver again afterwards to regenerate."
        confirmLabel="Clear Canvas"
        onConfirm={handleClearCanvas}
      />
    </div>
  );
}
