import { describe, expect, it } from "bun:test";
import type { Instructor, Room, Subject } from "../src/app/context/AppContext";
import {
  analyzeAssignOrEdit,
  analyzeDropAction,
  buildAvailabilityBlockKey,
  formatConflictToastSummary,
  scanDraftConflicts,
  type ScheduleAssignment,
} from "../src/app/utils/timetableConflicts";

function makeRooms(): Map<string, Room> {
  const list: Room[] = [
    {
      id: "room-lec-1",
      name: "Room 201",
      type: "Classroom",
      modalityId: "mod-lec",
      modalityLabel: "Lecture",
      availability: {
        "Tuesday-2": true,
      },
    },
    {
      id: "room-lec-2",
      name: "Room 202",
      type: "Classroom",
      modalityId: "mod-lec",
      modalityLabel: "Lecture",
      availability: {},
    },
    {
      id: "room-lab-1",
      name: "Lab 301",
      type: "Laboratory",
      modalityId: "mod-lab",
      modalityLabel: "Laboratory",
      availability: {},
    },
  ];
  return new Map(list.map((r) => [r.id, r]));
}

function makeInstructors(): Map<string, Instructor> {
  const list: Instructor[] = [
    {
      id: "inst-cruz",
      name: "Prof. Cruz",
      email: "cruz@kairos.edu",
      type: "Full-time",
      maxUnits: 24,
      category: "Specialized Education",
      subjectIds: ["subj-cs101", "subj-cs102"],
      availability: {
        "Wednesday-1": true,
      },
      preferencesFilled: true,
    },
    {
      id: "inst-reyes",
      name: "Prof. Reyes",
      email: "reyes@kairos.edu",
      type: "Full-time",
      maxUnits: 24,
      category: "Specialized Education",
      subjectIds: ["subj-it101"],
      availability: {},
      preferencesFilled: true,
    },
  ];
  return new Map(list.map((i) => [i.id, i]));
}

function makeSubjects(): Map<string, Subject> {
  const list: Subject[] = [
    {
      id: "subj-cs101",
      sectionId: "cohort-1a",
      code: "CS101",
      name: "Intro to Computing",
      units: 3,
      isLab: false,
      modalityId: "mod-lec",
      modalityLabel: "Lecture",
      category: "Specialized Education",
    },
    {
      id: "subj-cs102",
      sectionId: "cohort-1a",
      code: "CS102",
      name: "Data Structures Lab",
      units: 3,
      isLab: true,
      modalityId: "mod-lab",
      modalityLabel: "Laboratory",
      category: "Specialized Education",
    },
    {
      id: "subj-it101",
      sectionId: "cohort-1b",
      code: "IT101",
      name: "Networking",
      units: 3,
      isLab: false,
      modalityId: "mod-lec",
      modalityLabel: "Lecture",
      category: "Specialized Education",
    },
  ];
  return new Map(list.map((s) => [s.id, s]));
}

function makeAssignments(): ScheduleAssignment[] {
  return [
    {
      id: "asg-1",
      cohortId: "cohort-1a",
      cohortName: "BSCS-1A",
      subjectId: "subj-cs101",
      subjectCode: "CS101",
      subjectName: "Intro to Computing",
      instructorId: "inst-cruz",
      instructorName: "Prof. Cruz",
      roomId: "room-lec-1",
      roomName: "Room 201",
      dayOfWeek: 0,
      slotIndex: 0,
      day: "Monday",
      timeslot: "08:00 - 09:30",
      isPinned: false,
    },
    {
      id: "asg-2",
      cohortId: "cohort-1b",
      cohortName: "BSCS-1B",
      subjectId: "subj-it101",
      subjectCode: "IT101",
      subjectName: "Networking",
      instructorId: "inst-reyes",
      instructorName: "Prof. Reyes",
      roomId: "room-lec-1",
      roomName: "Room 201",
      dayOfWeek: 3,
      slotIndex: 0,
      day: "Thursday",
      timeslot: "08:00 - 09:30",
      isPinned: false,
    },
    {
      id: "asg-3",
      cohortId: "cohort-1b",
      cohortName: "BSCS-1B",
      subjectId: "subj-cs102",
      subjectCode: "CS102",
      subjectName: "Data Structures Lab",
      instructorId: "inst-cruz",
      instructorName: "Prof. Cruz",
      roomId: "room-lab-1",
      roomName: "Lab 301",
      dayOfWeek: 0,
      slotIndex: 1,
      day: "Monday",
      timeslot: "09:30 - 11:00",
      isPinned: false,
    },
  ];
}

describe("timetableConflicts engine", () => {
  it("builds Stage 2 block keys matching AppContext timeslotToKey", () => {
    expect(buildAvailabilityBlockKey(0, 0)).toBe("Monday-1");
    expect(buildAvailabilityBlockKey(1, 1)).toBe("Tuesday-2");
    expect(buildAvailabilityBlockKey(4, 3)).toBe("Friday-4");
  });

  it("explains hidden cross-cohort DOUBLE_ROOM conflict with exact location & jump targets", () => {
    const assignments = makeAssignments();
    const roomsById = makeRooms();
    const instructorsById = makeInstructors();
    const subjectsById = makeSubjects();

    const report = analyzeDropAction({
      source: assignments[0]!,
      targetDayOfWeek: 3,
      targetSlotIndex: 0,
      targetDay: "Thursday",
      targetTimeslot: "08:00 - 09:30",
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });

    expect(report.valid).toBe(false);
    expect(report.mode).toBe("move");
    expect(report.conflicts).toHaveLength(1);
    const conflict = report.conflicts[0]!;
    expect(conflict.conflictType).toBe("DOUBLE_ROOM");
    expect(conflict.title).toBe("Double-Booked Room");
    expect(conflict.why).toContain("Room 201");
    expect(conflict.why).toContain("Thursday (08:00 - 09:30)");
    expect(conflict.whereSummary).toContain("BSCS-1B");
    expect(conflict.whereSummary).toContain("IT101");
    expect(conflict.jumpTargets.some((j) => j.filter === "BSCS-1B")).toBe(true);
    expect(conflict.jumpTargets.some((j) => j.filter === "Room 201")).toBe(true);
  });

  it("aggregates multiple simultaneous conflicts on move (DOUBLE_INSTRUCTOR + DOUBLE_COHORT)", () => {
    const assignments = makeAssignments();
    assignments.push({
      id: "asg-4",
      cohortId: "cohort-1a",
      cohortName: "BSCS-1A",
      subjectId: "subj-cs102",
      subjectCode: "CS102",
      subjectName: "Data Structures Lab",
      instructorId: "inst-reyes",
      instructorName: "Prof. Reyes",
      roomId: "room-lec-2",
      roomName: "Room 202",
      dayOfWeek: 0,
      slotIndex: 1,
      day: "Monday",
      timeslot: "09:30 - 11:00",
      isPinned: false,
    });

    const report = analyzeDropAction({
      source: assignments[0]!,
      targetDayOfWeek: 0,
      targetSlotIndex: 1,
      targetDay: "Monday",
      targetTimeslot: "09:30 - 11:00",
      allAssignments: assignments,
      roomsById: makeRooms(),
      instructorsById: makeInstructors(),
      subjectsById: makeSubjects(),
    });

    expect(report.valid).toBe(false);
    const types = report.conflicts.map((c) => c.conflictType).sort();
    expect(types).toEqual(["DOUBLE_COHORT", "DOUBLE_INSTRUCTOR"]);
    expect(formatConflictToastSummary(report)).toContain("+1 more");
  });

  it("blocks drops onto Stage 2 RoomBlocked and InstructorBlocked slots with Stage 2 links", () => {
    const assignments = makeAssignments();
    const roomsById = makeRooms();
    const instructorsById = makeInstructors();
    const subjectsById = makeSubjects();

    const roomBlockedReport = analyzeDropAction({
      source: assignments[0]!,
      targetDayOfWeek: 1,
      targetSlotIndex: 1,
      targetDay: "Tuesday",
      targetTimeslot: "09:30 - 11:00",
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });

    expect(roomBlockedReport.valid).toBe(false);
    expect(roomBlockedReport.conflicts[0]?.conflictType).toBe("ROOM_BLOCKED");
    expect(
      roomBlockedReport.conflicts[0]?.jumpTargets.some(
        (j) => j.navTab === "room-blocked",
      ),
    ).toBe(true);

    const instBlockedReport = analyzeDropAction({
      source: assignments[0]!,
      targetDayOfWeek: 2,
      targetSlotIndex: 0,
      targetDay: "Wednesday",
      targetTimeslot: "08:00 - 09:30",
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });

    expect(instBlockedReport.valid).toBe(false);
    expect(instBlockedReport.conflicts[0]?.conflictType).toBe(
      "INSTRUCTOR_BLOCKED",
    );
    expect(
      instBlockedReport.conflicts[0]?.jumpTargets.some(
        (j) => j.navTab === "instructor-availability",
      ),
    ).toBe(true);
  });

  it("validates 2-way swap excluding both swapped items and catches Leg 2 conflicts", () => {
    const assignments = makeAssignments();
    const roomsById = makeRooms();
    const instructorsById = makeInstructors();
    const subjectsById = makeSubjects();

    const cardB: ScheduleAssignment = {
      id: "asg-swap-ok",
      cohortId: "cohort-1a",
      cohortName: "BSCS-1A",
      subjectId: "subj-it101",
      subjectCode: "IT101",
      subjectName: "Networking",
      instructorId: "inst-reyes",
      instructorName: "Prof. Reyes",
      roomId: "room-lec-2",
      roomName: "Room 202",
      dayOfWeek: 4,
      slotIndex: 0,
      day: "Friday",
      timeslot: "08:00 - 09:30",
      isPinned: false,
    };
    const withB = [...assignments, cardB];

    const validSwap = analyzeDropAction({
      source: assignments[0]!,
      occupying: cardB,
      targetDayOfWeek: 4,
      targetSlotIndex: 0,
      targetDay: "Friday",
      targetTimeslot: "08:00 - 09:30",
      allAssignments: withB,
      roomsById,
      instructorsById,
      subjectsById,
    });
    expect(validSwap.valid).toBe(true);
    expect(validSwap.conflicts).toHaveLength(0);

    const asgAtTue0: ScheduleAssignment = {
      id: "asg-leg2-src",
      cohortId: "cohort-1a",
      cohortName: "BSCS-1A",
      subjectId: "subj-it101",
      subjectCode: "IT101",
      subjectName: "Networking",
      instructorId: "inst-reyes",
      instructorName: "Prof. Reyes",
      roomId: "room-lec-2",
      roomName: "Room 202",
      dayOfWeek: 2,
      slotIndex: 0,
      day: "Wednesday",
      timeslot: "08:00 - 09:30",
      isPinned: false,
    };
    const asgAtFri1: ScheduleAssignment = {
      id: "asg-leg2-occ",
      cohortId: "cohort-1a",
      cohortName: "BSCS-1A",
      subjectId: "subj-cs101",
      subjectCode: "CS101",
      subjectName: "Intro to Computing",
      instructorId: "inst-cruz", // Prof. Cruz is blocked on Wednesday-1!
      instructorName: "Prof. Cruz",
      roomId: "room-lec-2",
      roomName: "Room 202",
      dayOfWeek: 4,
      slotIndex: 1,
      day: "Friday",
      timeslot: "09:30 - 11:00",
      isPinned: false,
    };
    const leg2Fail = analyzeDropAction({
      source: asgAtTue0,
      occupying: asgAtFri1,
      targetDayOfWeek: 4,
      targetSlotIndex: 1,
      targetDay: "Friday",
      targetTimeslot: "09:30 - 11:00",
      allAssignments: [asgAtTue0, asgAtFri1],
      roomsById,
      instructorsById,
      subjectsById,
    });

    expect(leg2Fail.valid).toBe(false);
    expect(leg2Fail.mode).toBe("swap");
    expect(leg2Fail.conflicts).toHaveLength(1);
    expect(leg2Fail.conflicts[0]?.conflictType).toBe("INSTRUCTOR_BLOCKED");
    expect(leg2Fail.conflicts[0]?.legLabel).toContain("Swapping CS101");
  });

  it("enforces Option 1 capability rules (MODALITY_MISMATCH & UNQUALIFIED_INSTRUCTOR) and DUPLICATE_SUBJECT in Assign/Edit", () => {
    const assignments = makeAssignments();
    const roomsById = makeRooms();
    const instructorsById = makeInstructors();
    const subjectsById = makeSubjects();

    const report = analyzeAssignOrEdit({
      cohort: { id: "cohort-1a", name: "BSCS-1A" },
      subject: subjectsById.get("subj-cs102")!,
      instructor: instructorsById.get("inst-reyes")!,
      room: roomsById.get("room-lec-2")!,
      dayOfWeek: 4,
      slotIndex: 2,
      day: "Friday",
      timeslot: "11:00 - 12:30",
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });

    expect(report.valid).toBe(false);
    const types = report.conflicts.map((c) => c.conflictType).sort();
    expect(types).toEqual(["MODALITY_MISMATCH", "UNQUALIFIED_INSTRUCTOR"]);

    const dupReport = analyzeAssignOrEdit({
      cohort: { id: "cohort-1a", name: "BSCS-1A" },
      subject: subjectsById.get("subj-cs101")!,
      instructor: instructorsById.get("inst-cruz")!,
      room: roomsById.get("room-lec-2")!,
      dayOfWeek: 4,
      slotIndex: 2,
      day: "Friday",
      timeslot: "11:00 - 12:30",
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });
    expect(dupReport.valid).toBe(false);
    expect(dupReport.conflicts[0]?.conflictType).toBe("DUPLICATE_SUBJECT");

    const editSelfOk = analyzeAssignOrEdit({
      editingAssignmentId: "asg-1",
      cohort: { id: "cohort-1a", name: "BSCS-1A" },
      subject: subjectsById.get("subj-cs101")!,
      instructor: instructorsById.get("inst-cruz")!,
      room: roomsById.get("room-lec-1")!,
      dayOfWeek: 0,
      slotIndex: 0,
      day: "Monday",
      timeslot: "08:00 - 09:30",
      allAssignments: assignments,
      roomsById,
      instructorsById,
      subjectsById,
    });
    expect(editSelfOk.valid).toBe(true);
  });

  it("scans an existing draft for conflicting assignments and deduplicates bidirectional pairs", () => {
    const base = makeAssignments();
    const collidingRoomAsg: ScheduleAssignment = {
      id: "asg-dup-room",
      cohortId: "cohort-1c",
      cohortName: "BSCS-1C",
      subjectId: "subj-it101",
      subjectCode: "IT101",
      subjectName: "Networking",
      instructorId: "inst-reyes",
      instructorName: "Prof. Reyes",
      roomId: "room-lec-1",
      roomName: "Room 201",
      dayOfWeek: 0,
      slotIndex: 0,
      day: "Monday",
      timeslot: "08:00 - 09:30",
      isPinned: true,
    };

    const scan = scanDraftConflicts({
      allAssignments: [...base, collidingRoomAsg],
      roomsById: makeRooms(),
      instructorsById: makeInstructors(),
      subjectsById: makeSubjects(),
    });

    const doubleRooms = scan.conflicts.filter(
      (c) => c.conflictType === "DOUBLE_ROOM",
    );
    expect(doubleRooms).toHaveLength(1);
    expect(scan.conflictingAssignmentIds.has("asg-1")).toBe(true);
    expect(scan.conflictingAssignmentIds.has("asg-dup-room")).toBe(true);
  });
});
