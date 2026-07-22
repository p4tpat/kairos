import React, { useState } from "react";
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
} from "lucide-react";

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
const TIMESLOTS = [
  { id: "1", label: "8:00 AM - 11:00 AM" },
  { id: "2", label: "1:00 PM - 4:00 PM" },
  { id: "3", label: "5:00 PM - 8:00 PM" },
];

export function TimetableCanvas() {
  const { activeTerm, isSchedulePublished, publishSchedule } = useAppContext();
  const [viewPerspective, setViewPerspective] = useState<
    "cohort" | "room" | "instructor"
  >("cohort");
  const [selectedFilter, setSelectedFilter] = useState("BSCS 1A");

  // Initial candidate assignments (seeded from database context)
  const [assignments, setAssignments] = useState<ScheduleAssignment[]>([
    {
      id: "asg-1",
      subjectCode: "CS101",
      subjectName: "Intro to CS",
      instructorName: "Elena Rostova",
      roomName: "R101",
      cohortName: "BSCS 1A",
      day: "Monday",
      timeslot: "8:00 AM - 11:00 AM",
      isPinned: true,
    },
    {
      id: "asg-2",
      subjectCode: "MATH201",
      subjectName: "Calculus I",
      instructorName: "Marcus Vance",
      roomName: "R102",
      cohortName: "BSCS 1A",
      day: "Tuesday",
      timeslot: "1:00 PM - 4:00 PM",
      isPinned: false,
    },
    {
      id: "asg-3",
      subjectCode: "CS101L",
      subjectName: "CS Laboratory",
      instructorName: "Amara Diop",
      roomName: "LAB1",
      cohortName: "BSCS 1A",
      day: "Wednesday",
      timeslot: "8:00 AM - 11:00 AM",
      isPinned: true,
    },
    {
      id: "asg-4",
      subjectCode: "ENG102",
      subjectName: "Academic Writing",
      instructorName: "Sarah Jenkins",
      roomName: "R103",
      cohortName: "BSCS 1A",
      day: "Thursday",
      timeslot: "1:00 PM - 4:00 PM",
      isPinned: false,
    },
    {
      id: "asg-5",
      subjectCode: "PE101",
      subjectName: "Physical Fitness",
      instructorName: "Elena Rostova",
      roomName: "GYM1",
      cohortName: "BSCS 1A",
      day: "Friday",
      timeslot: "8:00 AM - 11:00 AM",
      isPinned: false,
    },
  ]);

  const togglePinAssignment = (id: string) => {
    setAssignments((prev) =>
      prev.map((asg) =>
        asg.id === id ? { ...asg, isPinned: !asg.isPinned } : asg,
      ),
    );
  };

  const pinnedCount = assignments.filter((a) => a.isPinned).length;
  const unpinnedCount = assignments.length - pinnedCount;

  return (
    <div className="space-y-6 h-full flex flex-col">
      {/* Top Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Interactive Timetable Canvas
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#155DFC]/10 text-[#155DFC] dark:text-[#38BDF8] border border-[#155DFC]/20">
              Draft Instance #1
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Scope: {activeTerm?.name || "2026-Fall"} • Drag-and-drop schedule
            grid with Human-in-the-Loop assignment locking.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() =>
              alert(
                "Guided Rerun initiated with " +
                  pinnedCount +
                  " pinned constraints.",
              )
            }
            className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A]"
          >
            <RotateCcw size={14} className="text-amber-500" />
            <span>Guided Rerun ({pinnedCount} Pinned)</span>
          </Button>

          <Button
            onClick={publishSchedule}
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

      {/* Perspective Controls Bar */}
      <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 shadow-md rounded-2xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* View Perspective Switcher */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#0B1220] p-1 rounded-xl border border-slate-200 dark:border-[#1E2E4A]">
            <button
              onClick={() => {
                setViewPerspective("cohort");
                setSelectedFilter("BSCS 1A");
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewPerspective === "cohort"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Users size={14} /> Cohort View
            </button>
            <button
              onClick={() => {
                setViewPerspective("room");
                setSelectedFilter("R101");
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewPerspective === "room"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <DoorOpen size={14} /> Room View
            </button>
            <button
              onClick={() => {
                setViewPerspective("instructor");
                setSelectedFilter("Elena Rostova");
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewPerspective === "instructor"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <User size={14} /> Instructor View
            </button>
          </div>

          {/* Target Resource Filter */}
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Filter Target:
            </span>
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value)}
              className="bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-[#155DFC]"
            >
              {viewPerspective === "cohort" && (
                <>
                  <option value="BSCS 1A">BSCS 1A</option>
                  <option value="BSCS 2A">BSCS 2A</option>
                  <option value="BSIT 3A">BSIT 3A</option>
                </>
              )}
              {viewPerspective === "room" && (
                <>
                  <option value="R101">R101 (Classroom)</option>
                  <option value="R102">R102 (Classroom)</option>
                  <option value="LAB1">LAB1 (Laboratory)</option>
                </>
              )}
              {viewPerspective === "instructor" && (
                <>
                  <option value="Elena Rostova">Elena Rostova</option>
                  <option value="Marcus Vance">Marcus Vance</option>
                  <option value="Amara Diop">Amara Diop</option>
                </>
              )}
            </select>

            {/* Pinning Summary Badge */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-[#1E2E4A]">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold text-[11px]">
                <Lock size={12} /> {pinnedCount} Locked Pins
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold text-[11px]">
                {unpinnedCount} Fluid AI Events
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* 2D Gantt Timetable Grid Canvas */}
      <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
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
            {TIMESLOTS.map((slot) => (
              <React.Fragment key={slot.id}>
                {/* Timeslot Label Cell */}
                <div className="p-3 flex items-center font-bold text-xs text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-[#1E2E4A]">
                  {slot.label}
                </div>

                {/* Grid Cells */}
                {DAYS.map((day) => {
                  const assignment = assignments.find(
                    (a) => a.day === day && a.timeslot === slot.label,
                  );

                  return (
                    <div
                      key={`${day}-${slot.id}`}
                      className="min-h-[110px] p-2.5 rounded-2xl border border-dashed border-slate-200 dark:border-[#1E2E4A] bg-slate-50/30 dark:bg-[#0B1220]/30 hover:border-[#155DFC]/50 transition-all flex flex-col justify-between"
                    >
                      {assignment ? (
                        <div
                          className={`p-3 rounded-xl border transition-all flex flex-col justify-between h-full relative group ${
                            assignment.isPinned
                              ? "bg-amber-500/10 dark:bg-amber-950/40 border-amber-500/50 text-amber-900 dark:text-amber-200 shadow-sm"
                              : "bg-white dark:bg-[#111A2E] border-slate-200 dark:border-[#1E2E4A] text-slate-900 dark:text-slate-100 hover:border-[#155DFC]"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-extrabold text-xs tracking-tight">
                                {assignment.subjectCode}
                              </span>
                              <button
                                onClick={() =>
                                  togglePinAssignment(assignment.id)
                                }
                                title={
                                  assignment.isPinned
                                    ? "Unlock assignment"
                                    : "Lock/Pin assignment (is_pinned = true)"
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
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {assignment.subjectName}
                            </p>
                          </div>

                          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#1E2E4A] flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                            <span>{assignment.instructorName}</span>
                            <span className="font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {assignment.roomName}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full flex items-center justify-center text-[10px] text-slate-400 opacity-40">
                          Empty Slot
                        </div>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
