import type { Instructor, Room, Subject } from "../context/AppContext";
import { ALL_DAY_NAMES } from "./scheduleGrid";

export type ConflictType =
  | "DOUBLE_ROOM"
  | "DOUBLE_INSTRUCTOR"
  | "DOUBLE_COHORT"
  | "DUPLICATE_SUBJECT"
  | "ROOM_BLOCKED"
  | "INSTRUCTOR_BLOCKED"
  | "MODALITY_MISMATCH"
  | "UNQUALIFIED_INSTRUCTOR";

export interface ScheduleAssignment {
  id: string;
  cohortId: string;
  subjectId: string;
  instructorId: string;
  roomId: string;
  dayOfWeek: number;
  slotIndex: number;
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

export interface ConflictJumpTarget {
  label: string;
  perspective?: "cohort" | "room" | "instructor";
  filter?: string;
  dayOfWeek?: number;
  slotIndex?: number;
  assignmentId?: string;
  navTab?:
    | "room-blocked"
    | "instructor-availability"
    | "instructors"
    | "subjects"
    | "rooms";
}

export interface CanvasConflictDetail {
  id: string;
  conflictType: ConflictType;
  title: string;
  shortBadge: string;
  legLabel: string;
  why: string;
  whereSummary: string;
  affectedAssignmentIds: string[];
  jumpTargets: ConflictJumpTarget[];
}

export interface ConflictReport {
  valid: boolean;
  mode: "move" | "swap" | "assign" | "edit" | "scan";
  actionTitle: string;
  conflicts: CanvasConflictDetail[];
}

export function buildAvailabilityBlockKey(
  dayOfWeek: number,
  slotIndex: number,
): string {
  const dayName = ALL_DAY_NAMES[dayOfWeek] || `Day${dayOfWeek}`;
  return `${dayName}-${slotIndex + 1}`;
}

export function formatSlotWindow(day: string, timeslot: string): string {
  return `${day} (${timeslot})`;
}

function formatLocationSummary(asg: ScheduleAssignment): string {
  return `Cohort ${asg.cohortName} · ${asg.subjectCode} (${asg.subjectName}) · Room ${asg.roomName} · ${asg.instructorName} · ${asg.day}, ${asg.timeslot}`;
}

interface CandidateEvalInput {
  candidateId?: string;
  cohortId: string;
  cohortName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  instructorId: string;
  instructorName: string;
  roomId: string;
  roomName: string;
  dayOfWeek: number;
  slotIndex: number;
  day: string;
  timeslot: string;
  legLabel: string;
  excludeIds: Set<string>;
  allAssignments: ScheduleAssignment[];
  roomsById: Map<string, Room>;
  instructorsById: Map<string, Instructor>;
  subjectsById: Map<string, Subject>;
  checkCapabilityRules: boolean;
}

function evaluateCandidatePlacement(
  input: CandidateEvalInput,
): CanvasConflictDetail[] {
  const conflicts: CanvasConflictDetail[] = [];
  const targetWindow = formatSlotWindow(input.day, input.timeslot);

  const affected = (otherId: string) =>
    input.candidateId ? [input.candidateId, otherId] : [otherId];

  for (const other of input.allAssignments) {
    if (input.excludeIds.has(other.id)) continue;

    const sameSlot =
      other.dayOfWeek === input.dayOfWeek &&
      other.slotIndex === input.slotIndex;

    if (sameSlot) {
      if (input.roomId && other.roomId === input.roomId) {
        conflicts.push({
          id: `DOUBLE_ROOM:${input.candidateId || "new"}:${other.id}`,
          conflictType: "DOUBLE_ROOM",
          title: "Double-Booked Room",
          shortBadge: `Room ${input.roomName} busy (${other.cohortName})`,
          legLabel: input.legLabel,
          why: `Room ${input.roomName} cannot host two classes at the same time on ${targetWindow}.`,
          whereSummary: formatLocationSummary(other),
          affectedAssignmentIds: affected(other.id),
          jumpTargets: [
            {
              label: `Locate in ${other.cohortName}`,
              perspective: "cohort",
              filter: other.cohortName,
              dayOfWeek: other.dayOfWeek,
              slotIndex: other.slotIndex,
              assignmentId: other.id,
            },
            {
              label: `Inspect Room ${other.roomName}`,
              perspective: "room",
              filter: other.roomName,
              dayOfWeek: other.dayOfWeek,
              slotIndex: other.slotIndex,
              assignmentId: other.id,
            },
          ],
        });
      }

      if (input.instructorId && other.instructorId === input.instructorId) {
        conflicts.push({
          id: `DOUBLE_INSTRUCTOR:${input.candidateId || "new"}:${other.id}`,
          conflictType: "DOUBLE_INSTRUCTOR",
          title: "Double-Booked Instructor",
          shortBadge: `${input.instructorName} busy (${other.cohortName})`,
          legLabel: input.legLabel,
          why: `${input.instructorName} is already teaching ${other.subjectCode} for ${other.cohortName} on ${targetWindow}.`,
          whereSummary: formatLocationSummary(other),
          affectedAssignmentIds: affected(other.id),
          jumpTargets: [
            {
              label: `Locate in ${other.cohortName}`,
              perspective: "cohort",
              filter: other.cohortName,
              dayOfWeek: other.dayOfWeek,
              slotIndex: other.slotIndex,
              assignmentId: other.id,
            },
            {
              label: `View ${other.instructorName}`,
              perspective: "instructor",
              filter: other.instructorName,
              dayOfWeek: other.dayOfWeek,
              slotIndex: other.slotIndex,
              assignmentId: other.id,
            },
          ],
        });
      }

      if (input.cohortId && other.cohortId === input.cohortId) {
        conflicts.push({
          id: `DOUBLE_COHORT:${input.candidateId || "new"}:${other.id}`,
          conflictType: "DOUBLE_COHORT",
          title: "Double-Booked Student Cohort",
          shortBadge: `${input.cohortName} busy (${other.subjectCode})`,
          legLabel: input.legLabel,
          why: `Cohort ${input.cohortName} already has ${other.subjectCode} scheduled at ${targetWindow}.`,
          whereSummary: formatLocationSummary(other),
          affectedAssignmentIds: affected(other.id),
          jumpTargets: [
            {
              label: `Locate ${other.subjectCode} in ${other.cohortName}`,
              perspective: "cohort",
              filter: other.cohortName,
              dayOfWeek: other.dayOfWeek,
              slotIndex: other.slotIndex,
              assignmentId: other.id,
            },
          ],
        });
      }
    }

    if (
      input.cohortId &&
      input.subjectId &&
      other.cohortId === input.cohortId &&
      other.subjectId === input.subjectId
    ) {
      conflicts.push({
        id: `DUPLICATE_SUBJECT:${input.candidateId || "new"}:${other.id}`,
        conflictType: "DUPLICATE_SUBJECT",
        title: "Duplicate Subject in Cohort",
        shortBadge: `${input.subjectCode} already in ${input.cohortName}`,
        legLabel: input.legLabel,
        why: `Cohort ${input.cohortName} already takes ${input.subjectCode} at ${other.day} (${other.timeslot}).`,
        whereSummary: formatLocationSummary(other),
        affectedAssignmentIds: affected(other.id),
        jumpTargets: [
          {
            label: `Locate in ${other.cohortName}`,
            perspective: "cohort",
            filter: other.cohortName,
            dayOfWeek: other.dayOfWeek,
            slotIndex: other.slotIndex,
            assignmentId: other.id,
          },
        ],
      });
    }
  }

  const blockKey = buildAvailabilityBlockKey(input.dayOfWeek, input.slotIndex);
  const roomObj = input.roomsById.get(input.roomId);
  if (roomObj?.availability?.[blockKey]) {
    conflicts.push({
      id: `ROOM_BLOCKED:${input.candidateId || "new"}:${input.roomId}:${blockKey}`,
      conflictType: "ROOM_BLOCKED",
      title: "Room Blocked / Unavailable",
      shortBadge: `Room ${input.roomName} blocked`,
      legLabel: input.legLabel,
      why: `Room ${input.roomName} is marked unavailable on ${targetWindow} in Stage 2 Room Blocked Slots.`,
      whereSummary: `Stage 2 · Room Blocked Slots · ${input.roomName} · ${input.day}, ${input.timeslot}`,
      affectedAssignmentIds: input.candidateId ? [input.candidateId] : [],
      jumpTargets: [
        {
          label: `Inspect Room ${input.roomName}`,
          perspective: "room",
          filter: input.roomName,
          dayOfWeek: input.dayOfWeek,
          slotIndex: input.slotIndex,
        },
        {
          label: "Open Room Blocked Slots",
          navTab: "room-blocked",
        },
      ],
    });
  }

  const instObj = input.instructorsById.get(input.instructorId);
  if (instObj?.availability?.[blockKey]) {
    conflicts.push({
      id: `INSTRUCTOR_BLOCKED:${input.candidateId || "new"}:${input.instructorId}:${blockKey}`,
      conflictType: "INSTRUCTOR_BLOCKED",
      title: "Instructor Blocked / Unavailable",
      shortBadge: `${input.instructorName} blocked`,
      legLabel: input.legLabel,
      why: `${input.instructorName} is marked unavailable on ${targetWindow} in Stage 2 Instructor Availability.`,
      whereSummary: `Stage 2 · Instructor Availability · ${input.instructorName} · ${input.day}, ${input.timeslot}`,
      affectedAssignmentIds: input.candidateId ? [input.candidateId] : [],
      jumpTargets: [
        {
          label: `View ${input.instructorName}`,
          perspective: "instructor",
          filter: input.instructorName,
          dayOfWeek: input.dayOfWeek,
          slotIndex: input.slotIndex,
        },
        {
          label: "Open Instructor Availability",
          navTab: "instructor-availability",
        },
      ],
    });
  }

  if (input.checkCapabilityRules) {
    const subjObj = input.subjectsById.get(input.subjectId);
    if (subjObj && roomObj) {
      const mismatched = subjObj.modalityId && roomObj.modalityId
        ? subjObj.modalityId !== roomObj.modalityId
        : subjObj.isLab
          ? roomObj.type === "Classroom"
          : roomObj.type === "Laboratory";

      if (mismatched) {
        const subjMod =
          subjObj.modalityLabel || (subjObj.isLab ? "Laboratory" : "Lecture");
        const roomMod = roomObj.modalityLabel || roomObj.type;
        conflicts.push({
          id: `MODALITY_MISMATCH:${input.candidateId || "new"}:${input.roomId}`,
          conflictType: "MODALITY_MISMATCH",
          title: "Wrong Room Type (Modality Mismatch)",
          shortBadge: `Needs ${subjMod} room`,
          legLabel: input.legLabel,
          why: `${input.subjectCode} requires a "${subjMod}" room, but ${input.roomName} is configured as "${roomMod}".`,
          whereSummary: `Room ${input.roomName} (${roomMod}) · ${input.subjectCode} · Cohort ${input.cohortName}`,
          affectedAssignmentIds: input.candidateId ? [input.candidateId] : [],
          jumpTargets: [
            {
              label: "Open Rooms & Spaces",
              navTab: "rooms",
            },
            {
              label: "Open Subjects",
              navTab: "subjects",
            },
          ],
        });
      }
    }

    if (subjObj && instObj && !instObj.subjectIds.includes(input.subjectId)) {
      conflicts.push({
        id: `UNQUALIFIED_INSTRUCTOR:${input.candidateId || "new"}:${input.instructorId}`,
        conflictType: "UNQUALIFIED_INSTRUCTOR",
        title: "Unqualified Instructor",
        shortBadge: "Unqualified prof",
        legLabel: input.legLabel,
        why: `${input.instructorName} is not assigned as qualified to teach ${input.subjectCode} in Stage 1 Instructors.`,
        whereSummary: `Stage 1 · Instructors · ${input.instructorName} (missing ${input.subjectCode})`,
        affectedAssignmentIds: input.candidateId ? [input.candidateId] : [],
        jumpTargets: [
          {
            label: "Open Instructors",
            navTab: "instructors",
          },
        ],
      });
    }
  }

  return conflicts;
}

export function analyzeDropAction(params: {
  source: ScheduleAssignment;
  occupying?: ScheduleAssignment | undefined;
  targetDayOfWeek: number;
  targetSlotIndex: number;
  targetDay: string;
  targetTimeslot: string;
  allAssignments: ScheduleAssignment[];
  roomsById: Map<string, Room>;
  instructorsById: Map<string, Instructor>;
  subjectsById: Map<string, Subject>;
}): ConflictReport {
  const {
    source,
    occupying,
    targetDayOfWeek,
    targetSlotIndex,
    targetDay,
    targetTimeslot,
    allAssignments,
    roomsById,
    instructorsById,
    subjectsById,
  } = params;

  if (!occupying) {
    const legLabel = `Moving ${source.subjectCode} (${source.cohortName}) → ${formatSlotWindow(targetDay, targetTimeslot)}`;
    const conflicts = evaluateCandidatePlacement({
      candidateId: source.id,
      cohortId: source.cohortId,
      cohortName: source.cohortName,
      subjectId: source.subjectId,
      subjectCode: source.subjectCode,
      subjectName: source.subjectName,
      instructorId: source.instructorId,
      instructorName: source.instructorName,
      roomId: source.roomId,
      roomName: source.roomName,
      dayOfWeek: targetDayOfWeek,
      slotIndex: targetSlotIndex,
      day: targetDay,
      timeslot: targetTimeslot,
      legLabel,
      excludeIds: new Set([source.id]),
      allAssignments,
      roomsById,
      instructorsById,
      subjectsById,
      checkCapabilityRules: false,
    });

    return {
      valid: conflicts.length === 0,
      mode: "move",
      actionTitle: `Move Blocked: ${source.subjectCode} (${source.cohortName}) → ${targetDay} · ${targetTimeslot}`,
      conflicts,
    };
  }

  const excludeBoth = new Set([source.id, occupying.id]);
  const leg1 = evaluateCandidatePlacement({
    candidateId: source.id,
    cohortId: source.cohortId,
    cohortName: source.cohortName,
    subjectId: source.subjectId,
    subjectCode: source.subjectCode,
    subjectName: source.subjectName,
    instructorId: source.instructorId,
    instructorName: source.instructorName,
    roomId: source.roomId,
    roomName: source.roomName,
    dayOfWeek: targetDayOfWeek,
    slotIndex: targetSlotIndex,
    day: targetDay,
    timeslot: targetTimeslot,
    legLabel: `Moving ${source.subjectCode} (${source.cohortName}) → ${formatSlotWindow(targetDay, targetTimeslot)}`,
    excludeIds: excludeBoth,
    allAssignments,
    roomsById,
    instructorsById,
    subjectsById,
    checkCapabilityRules: false,
  });

  const leg2 = evaluateCandidatePlacement({
    candidateId: occupying.id,
    cohortId: occupying.cohortId,
    cohortName: occupying.cohortName,
    subjectId: occupying.subjectId,
    subjectCode: occupying.subjectCode,
    subjectName: occupying.subjectName,
    instructorId: occupying.instructorId,
    instructorName: occupying.instructorName,
    roomId: occupying.roomId,
    roomName: occupying.roomName,
    dayOfWeek: source.dayOfWeek,
    slotIndex: source.slotIndex,
    day: source.day,
    timeslot: source.timeslot,
    legLabel: `Swapping ${occupying.subjectCode} (${occupying.cohortName}) → ${formatSlotWindow(source.day, source.timeslot)}`,
    excludeIds: excludeBoth,
    allAssignments,
    roomsById,
    instructorsById,
    subjectsById,
    checkCapabilityRules: false,
  });

  const conflicts = [...leg1, ...leg2];
  return {
    valid: conflicts.length === 0,
    mode: "swap",
    actionTitle: `Swap Blocked: ${source.subjectCode} (${source.cohortName}) ⇄ ${occupying.subjectCode} (${occupying.cohortName})`,
    conflicts,
  };
}

export function analyzeAssignOrEdit(params: {
  editingAssignmentId?: string | undefined;
  cohort: { id: string; name: string };
  subject: { id: string; code: string; name: string };
  instructor: { id: string; name: string };
  room: { id: string; name: string };
  dayOfWeek: number;
  slotIndex: number;
  day: string;
  timeslot: string;
  allAssignments: ScheduleAssignment[];
  roomsById: Map<string, Room>;
  instructorsById: Map<string, Instructor>;
  subjectsById: Map<string, Subject>;
}): ConflictReport {
  const excludeIds = new Set<string>();
  if (params.editingAssignmentId) {
    excludeIds.add(params.editingAssignmentId);
  }
  const mode = params.editingAssignmentId ? "edit" : "assign";
  const legLabel = `${mode === "edit" ? "Updating" : "Assigning"} ${params.subject.code} (${params.cohort.name}) at ${formatSlotWindow(params.day, params.timeslot)}`;

  const conflicts = evaluateCandidatePlacement({
    ...(params.editingAssignmentId
      ? { candidateId: params.editingAssignmentId }
      : {}),
    cohortId: params.cohort.id,
    cohortName: params.cohort.name,
    subjectId: params.subject.id,
    subjectCode: params.subject.code,
    subjectName: params.subject.name,
    instructorId: params.instructor.id,
    instructorName: params.instructor.name,
    roomId: params.room.id,
    roomName: params.room.name,
    dayOfWeek: params.dayOfWeek,
    slotIndex: params.slotIndex,
    day: params.day,
    timeslot: params.timeslot,
    legLabel,
    excludeIds,
    allAssignments: params.allAssignments,
    roomsById: params.roomsById,
    instructorsById: params.instructorsById,
    subjectsById: params.subjectsById,
    checkCapabilityRules: true,
  });

  return {
    valid: conflicts.length === 0,
    mode,
    actionTitle: `Cannot Save ${params.subject.code} (${params.cohort.name}) on ${params.day} · ${params.timeslot}`,
    conflicts,
  };
}

export function scanDraftConflicts(params: {
  allAssignments: ScheduleAssignment[];
  roomsById: Map<string, Room>;
  instructorsById: Map<string, Instructor>;
  subjectsById: Map<string, Subject>;
}): {
  conflicts: CanvasConflictDetail[];
  conflictingAssignmentIds: Set<string>;
} {
  const { allAssignments, roomsById, instructorsById, subjectsById } = params;
  const conflicts: CanvasConflictDetail[] = [];
  const conflictingAssignmentIds = new Set<string>();
  const seenKeys = new Set<string>();

  for (const asg of allAssignments) {
    const legLabel = `${asg.subjectCode} (${asg.cohortName}) at ${formatSlotWindow(asg.day, asg.timeslot)}`;
    const found = evaluateCandidatePlacement({
      candidateId: asg.id,
      cohortId: asg.cohortId,
      cohortName: asg.cohortName,
      subjectId: asg.subjectId,
      subjectCode: asg.subjectCode,
      subjectName: asg.subjectName,
      instructorId: asg.instructorId,
      instructorName: asg.instructorName,
      roomId: asg.roomId,
      roomName: asg.roomName,
      dayOfWeek: asg.dayOfWeek,
      slotIndex: asg.slotIndex,
      day: asg.day,
      timeslot: asg.timeslot,
      legLabel,
      excludeIds: new Set([asg.id]),
      allAssignments,
      roomsById,
      instructorsById,
      subjectsById,
      checkCapabilityRules: true,
    });

    for (const c of found) {
      const sortedIds = [...c.affectedAssignmentIds].sort().join("|");
      const dedupeKey = `${c.conflictType}:${sortedIds}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      conflicts.push(c);
      for (const aid of c.affectedAssignmentIds) {
        conflictingAssignmentIds.add(aid);
      }
    }
  }

  return { conflicts, conflictingAssignmentIds };
}

export function formatConflictToastSummary(report: ConflictReport): string {
  const first = report.conflicts[0];
  if (!first) return "Schedule conflict detected.";
  const countSuffix =
    report.conflicts.length > 1
      ? ` (+${report.conflicts.length - 1} more — see AI Conflict Detector)`
      : "";
  return `${first.title}: ${first.why}${countSuffix}`;
}
