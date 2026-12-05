import { useState, useEffect, useMemo, Fragment } from "react";
import { useSearchParams } from "react-router";
import { useAppContext, Section } from "../context/AppContext";
import { api, ApiTimetableAssignment, ApiTimeslot } from "../services/api";
import { EmptyState } from "../components/PagePatterns";
import { Calendar, LayoutGrid, Table as TableIcon } from "lucide-react";
import {
  formatTimeslotRange,
  getActiveDaysFromTimeslots,
  getActiveSlotsFromTimeslots,
  getDayName,
} from "../utils/scheduleGrid";

interface SchedulePreviewProps {
  stage?: string | undefined;
  isModal?: boolean | undefined;
  timetableId?: string | undefined;
  filterSectionId?: string | undefined;
  filterInstructorId?: string | undefined;
}

function formatDayName(dayOfWeek: number): string {
  return getDayName(dayOfWeek);
}

function formatTimeslotLabel(ts?: ApiTimeslot): string {
  if (!ts) return "Unassigned";
  return formatTimeslotRange(ts.startTime, ts.endTime, ts.slotIndex);
}

export function SchedulePreview({
  stage: propStage,
  isModal,
  timetableId,
  filterSectionId,
  filterInstructorId,
}: SchedulePreviewProps) {
  const [searchParams] = useSearchParams();
  const stage = propStage || searchParams.get("stage") || "1";
  const {
    sections,
    subjects,
    rooms,
    activeTerm,
    userRole,
    currentUser,
    students,
    instructors,
    timeslots: contextTimeslots,
    timetables: contextTimetables,
    isLoadingBackend,
  } = useAppContext();

  const pickTargetTimetable = (
    ttList: typeof contextTimetables,
    preferredId?: string,
  ) =>
    preferredId
      ? ttList.find((t) => t.id === preferredId) ||
        ttList.find((t) => t.isActive) ||
        ttList[0]
      : ttList.find((t) => t.isActive) || ttList[0];

  const [assignments, setAssignments] = useState<ApiTimetableAssignment[]>(
    () =>
      pickTargetTimetable(contextTimetables, timetableId)?.assignments || [],
  );
  const [timeslots, setTimeslots] = useState<ApiTimeslot[]>(
    () => contextTimeslots,
  );
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const activeDays = useMemo(
    () => getActiveDaysFromTimeslots(timeslots).map((d) => d.dayOfWeek),
    [timeslots],
  );

  const activeSlotRows = useMemo(
    () =>
      timeslots.length > 0
        ? getActiveSlotsFromTimeslots(timeslots).map((s) => ({
            slotIndex: s.slotIndex,
            label: s.timeLabel,
          }))
        : [],
    [timeslots],
  );

  useEffect(() => {
    if (contextTimeslots.length > 0) {
      setTimeslots(contextTimeslots);
    } else if (!isLoadingBackend) {
      api
        .getTimeslots()
        .then((tsList) => {
          if (tsList) setTimeslots(tsList);
        })
        .catch(() => {});
    }
  }, [contextTimeslots, isLoadingBackend]);

  useEffect(() => {
    if (!activeTerm) return;
    if (contextTimetables.length > 0) {
      const targetTT = pickTargetTimetable(contextTimetables, timetableId);
      setAssignments(targetTT?.assignments || []);
      return;
    }
    if (!isLoadingBackend) {
      api
        .getTimetables(activeTerm.id)
        .then((ttList) => {
          const targetTT = pickTargetTimetable(ttList, timetableId);
          setAssignments(targetTT?.assignments || []);
        })
        .catch(() => {});
    }
  }, [activeTerm, timetableId, contextTimetables, isLoadingBackend]);

  const timeslotById = useMemo(
    () => new Map(timeslots.map((ts) => [ts.id, ts])),
    [timeslots],
  );
  const roomById = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const instructorById = useMemo(
    () => new Map(instructors.map((i) => [i.id, i])),
    [instructors],
  );
  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const assignmentByCohortSubject = useMemo(() => {
    const map = new Map<string, ApiTimetableAssignment>();
    for (const a of assignments) {
      map.set(`${a.cohortId}::${a.subjectId}`, a);
    }
    return map;
  }, [assignments]);

  // Determine filtering bounds for student or instructor
  const targetSectionId = useMemo(() => {
    if (filterSectionId !== undefined) return filterSectionId;
    if (userRole === "student" && currentUser) {
      const currentEmail = currentUser.email?.toLowerCase();
      const studentObj = students.find(
        (s) =>
          s.email?.toLowerCase() === currentEmail || s.id === currentUser.id,
      );
      return studentObj ? studentObj.sectionId : "";
    }
    return undefined;
  }, [filterSectionId, userRole, currentUser, students]);

  const targetInstructorId = useMemo(() => {
    if (filterInstructorId) return filterInstructorId;
    if (userRole === "instructor" && currentUser) {
      const currentEmail = currentUser.email?.toLowerCase();
      const instructorObj = instructors.find(
        (inst) =>
          inst.email?.toLowerCase() === currentEmail ||
          inst.id === currentUser.id,
      );
      return instructorObj?.id;
    }
    return undefined;
  }, [filterInstructorId, userRole, currentUser, instructors]);

  const displaySections: Section[] = useMemo(() => {
    if (targetSectionId !== undefined) {
      if (!targetSectionId) return [];
      const matched = sections.filter((sec) => sec.id === targetSectionId);
      if (matched.length > 0) return matched;
      if (userRole === "student") return [];
      const fallbackSec = sections[0];
      return fallbackSec ? [fallbackSec] : [];
    }
    if (targetInstructorId) {
      const instructorObj = instructorById.get(targetInstructorId);
      const assignedSubIds = instructorObj?.subjectIds || [];
      const matchingSecIds = new Set<string>();
      for (const a of assignments) {
        if (a.instructorId === targetInstructorId) {
          matchingSecIds.add(a.cohortId);
        }
      }
      if (matchingSecIds.size === 0) {
        for (const s of subjects) {
          if (!assignedSubIds.includes(s.id)) continue;
          if (s.cohortIds !== undefined) {
            s.cohortIds.forEach((cid) => matchingSecIds.add(cid));
          } else if (s.sectionId) {
            matchingSecIds.add(s.sectionId);
          }
        }
      }
      if (matchingSecIds.size > 0) {
        return sections.filter((sec) => matchingSecIds.has(sec.id));
      }
    }
    return sections;
  }, [
    sections,
    subjects,
    assignments,
    instructorById,
    targetSectionId,
    targetInstructorId,
  ]);

  const { secSubjectsBySectionId, gridCellMap } = useMemo(() => {
    const subMap = new Map<string, typeof subjects>();
    const cellMap = new Map<
      string,
      { sub: (typeof subjects)[number]; assignMatch: ApiTimetableAssignment }
    >();

    const targetInstObj = targetInstructorId
      ? instructorById.get(targetInstructorId)
      : undefined;
    const targetInstSubSet = targetInstObj
      ? new Set(targetInstObj.subjectIds)
      : null;

    // Pre-index subject enrollment per cohort to avoid filtering all subjects for every cohort
    const subjectsForCohort = new Map<string, typeof subjects>();
    for (const s of subjects) {
      if (s.cohortIds !== undefined) {
        for (const cid of s.cohortIds) {
          const list = subjectsForCohort.get(cid);
          if (list) list.push(s);
          else subjectsForCohort.set(cid, [s]);
        }
      } else if (s.sectionId) {
        const list = subjectsForCohort.get(s.sectionId);
        if (list) list.push(s);
        else subjectsForCohort.set(s.sectionId, [s]);
      }
    }

    for (const sec of displaySections) {
      const enrolled = subjectsForCohort.get(sec.id) || [];
      const filtered = targetInstructorId
        ? enrolled.filter((s) => {
            const assignMatch = assignmentByCohortSubject.get(
              `${sec.id}::${s.id}`,
            );
            if (assignments.length > 0) {
              return assignMatch?.instructorId === targetInstructorId;
            }
            return targetInstSubSet ? targetInstSubSet.has(s.id) : true;
          })
        : enrolled;

      subMap.set(sec.id, filtered);

      for (const sub of filtered) {
        const assignMatch = assignmentByCohortSubject.get(
          `${sec.id}::${sub.id}`,
        );
        if (!assignMatch) continue;
        const ts = timeslotById.get(assignMatch.timeslotId);
        if (!ts) continue;
        const cellKey = `${sec.id}::${ts.dayOfWeek}::${ts.slotIndex}`;
        if (!cellMap.has(cellKey)) {
          cellMap.set(cellKey, { sub, assignMatch });
        }
      }
    }

    // Fallback: include any assignments mapped to a displaySection even if subject wasn't listed on cohortIds
    for (const a of assignments) {
      if (targetInstructorId && a.instructorId !== targetInstructorId) continue;
      const ts = timeslotById.get(a.timeslotId);
      const sub = subjectById.get(a.subjectId);
      if (!ts || !sub) continue;
      const cellKey = `${a.cohortId}::${ts.dayOfWeek}::${ts.slotIndex}`;
      if (!cellMap.has(cellKey)) {
        cellMap.set(cellKey, { sub, assignMatch: a });
      }
    }

    return { secSubjectsBySectionId: subMap, gridCellMap: cellMap };
  }, [
    displaySections,
    subjects,
    assignments,
    assignmentByCohortSubject,
    timeslotById,
    instructorById,
    subjectById,
    targetInstructorId,
  ]);

  return (
    <div
      className={`${isModal ? "" : "p-5 sm:p-6 max-w-6xl mx-auto"} space-y-6 bg-transparent text-slate-900 dark:text-slate-100 font-sans`}
    >
      {!isModal && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Official Schedule Preview
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Active Term: {activeTerm?.name || "Current Term"} · Stage {stage}{" "}
              Published Output
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1220] p-1 border border-slate-200 dark:border-[#1E2E4A] w-fit">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "grid"
                  ? "bg-[#155DFC] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <LayoutGrid size={13} />
              Weekly Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "table"
                  ? "bg-[#155DFC] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <TableIcon size={13} />
              Course Table
            </button>
          </div>
        </div>
      )}

      {isModal && displaySections.length > 0 && (
        <div className="flex items-center justify-end">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1220] p-1 border border-slate-200 dark:border-[#1E2E4A]">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "grid"
                  ? "bg-[#155DFC] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <LayoutGrid size={13} />
              Weekly Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "table"
                  ? "bg-[#155DFC] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <TableIcon size={13} />
              Course Table
            </button>
          </div>
        </div>
      )}

      {displaySections.map((section) => {
        const secSubjects = secSubjectsBySectionId.get(section.id) || [];

        const totalSectionUnits = secSubjects.reduce(
          (sum, sub) => sum + (sub.units || 0),
          0,
        );

        return (
          <div
            key={section.id}
            className="border border-slate-200 dark:border-[#1E2E4A] rounded-2xl overflow-hidden shadow-md bg-white dark:bg-[#111A2E]"
          >
            <div className="bg-slate-50 dark:bg-[#0B1220] px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E4A] flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                {section.name.startsWith("IRR-")
                  ? "Personal Irregular Schedule"
                  : section.name}{" "}
                <span className="font-normal text-slate-500 dark:text-slate-400 text-xs">
                  ·{" "}
                  {section.name.startsWith("IRR-")
                    ? "Custom Enrolled Load"
                    : section.yearLevel}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] text-slate-600 dark:text-slate-300">
                  {secSubjects.length} course
                  {secSubjects.length === 1 ? "" : "s"}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/40 text-[#155DFC] dark:text-[#38BDF8]">
                  {totalSectionUnits} Units
                </span>
              </div>
            </div>

            {viewMode === "grid" && activeSlotRows.length > 0 ? (
              <div className="overflow-x-auto p-4 sm:p-5">
                <div
                  className="min-w-[720px] grid gap-2.5 text-xs"
                  style={{
                    gridTemplateColumns: `minmax(135px, 1fr) repeat(${activeDays.length}, minmax(110px, 1.2fr))`,
                  }}
                >
                  <div className="p-2.5 font-bold text-[11px] uppercase tracking-wider text-slate-400">
                    Timeslot
                  </div>
                  {activeDays.map((day) => (
                    <div
                      key={day}
                      className="p-2.5 text-center font-bold text-xs text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0B1220] rounded-xl border border-slate-200/70 dark:border-[#1E2E4A]"
                    >
                      {formatDayName(day)}
                    </div>
                  ))}

                  {activeSlotRows.map((slotRow) => (
                    <Fragment key={slotRow.slotIndex}>
                      <div className="p-2.5 flex items-center font-semibold text-xs text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-[#1E2E4A]">
                        {slotRow.label}
                      </div>
                      {activeDays.map((day) => {
                        const cellMatch = gridCellMap.get(
                          `${section.id}::${day}::${slotRow.slotIndex}`,
                        );

                        if (!cellMatch) {
                          return (
                            <div
                              key={`${day}-${slotRow.slotIndex}`}
                              className="min-h-[92px] rounded-xl border border-dashed border-slate-200/80 dark:border-[#1E2E4A]/70 bg-slate-50/40 dark:bg-[#0B1220]/30"
                            />
                          );
                        }

                        const { sub, assignMatch } = cellMatch;
                        const roomName =
                          roomById.get(assignMatch.roomId)?.name || "TBD";
                        const instName =
                          instructorById.get(assignMatch.instructorId)?.name ||
                          "TBA";

                        return (
                          <div
                            key={`${day}-${slotRow.slotIndex}`}
                            className={`min-h-[92px] rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0B1220] p-3 flex flex-col justify-between shadow-xs border-l-4 ${
                              sub.isLab
                                ? "border-l-emerald-500"
                                : "border-l-[#155DFC]"
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-extrabold text-xs text-slate-900 dark:text-slate-100 truncate">
                                  {sub.code}
                                </span>
                                {sub.isLab && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                                    LAB
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {sub.name}
                              </p>
                            </div>
                            <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-[#1E2E4A] flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                              <span className="min-w-0 truncate">
                                {instName}
                              </span>
                              <span
                                title={roomName}
                                className="max-w-[55%] truncate font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#111A2E] text-slate-700 dark:text-slate-300 shrink-0"
                              >
                                {roomName}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50/50 dark:bg-[#0B1220]/50 text-slate-500 dark:text-slate-400 font-semibold">
                    <tr>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        #
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Subject Code
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Subject
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Lec
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Lab
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Units
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Day
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Time
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Room
                      </th>
                      <th className="px-4 py-3 font-medium whitespace-nowrap">
                        Instructor
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E4A]">
                    {secSubjects.length > 0 ? (
                      secSubjects.map((sub, index) => {
                        const lec = sub.isLab ? 2 : 3;
                        const lab = sub.isLab ? 1 : 0;
                        const assignMatch = assignmentByCohortSubject.get(
                          `${section.id}::${sub.id}`,
                        );
                        const assignedRoomObj = assignMatch
                          ? roomById.get(assignMatch.roomId)
                          : undefined;
                        const assignedInstObj = assignMatch
                          ? instructorById.get(assignMatch.instructorId)
                          : undefined;
                        const assignedTimeslotObj = assignMatch
                          ? timeslotById.get(assignMatch.timeslotId)
                          : undefined;

                        const displayDay = assignedTimeslotObj
                          ? formatDayName(assignedTimeslotObj.dayOfWeek)
                          : "Unassigned";
                        const displayTime = assignedTimeslotObj
                          ? formatTimeslotLabel(assignedTimeslotObj)
                          : "Unassigned";
                        const displayRoom = assignedRoomObj?.name || "TBD";
                        const displayInstructor =
                          assignedInstObj?.name || "TBA";

                        return (
                          <tr
                            key={sub.id}
                            className="hover:bg-slate-50 dark:hover:bg-[#0B1220]/70 transition-colors"
                          >
                            <td className="px-4 py-3 font-medium text-slate-500">
                              {index + 1}
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                              {sub.code}
                            </td>
                            <td className="px-4 py-3">{sub.name}</td>
                            <td className="px-4 py-3">{lec}</td>
                            <td className="px-4 py-3">{lab}</td>
                            <td className="px-4 py-3">{sub.units}</td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {displayDay}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {displayTime}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {displayRoom}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {displayInstructor}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={10}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          No subjects assigned to this section.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
      {displaySections.length === 0 && (
        <EmptyState
          icon={<Calendar size={22} />}
          title={
            userRole === "student"
              ? "No Schedule Assigned Yet"
              : "No Sections to Preview"
          }
          description={
            userRole === "student"
              ? "You have not been placed into a cohort section or enrolled in scheduled subjects for this term yet."
              : "No cohort schedule assignments are currently available for this term."
          }
        />
      )}
    </div>
  );
}
