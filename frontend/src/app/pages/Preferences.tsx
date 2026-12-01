import { useState, useMemo, useDeferredValue } from "react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Dialog,
  DialogContent,
} from "../components/ui";
import { PageHeader } from "../components/PagePatterns";
import { useAppContext, Instructor, Section } from "../context/AppContext";
import {
  getActiveDaysFromTimeslots,
  getActiveSlotsFromTimeslots,
} from "../utils/scheduleGrid";
import {
  Search,
  Filter,
  Mail,
  Users as UsersIcon,
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  Info,
} from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";

const STUDENT_COLORS = [
  "#8884d8",
  "#82ca9d",
  "#ffc658",
  "#ff7300",
  "#0088fe",
  "#00c49f",
  "#ffbb28",
  "#ff8042",
  "#a4de6c",
  "#d0ed57",
  "#8dd1e1",
  "#83a6ed",
  "#8e4585",
  "#ff6b6b",
  "#4ecdc4",
];

const SquareLegend = (props: any) => {
  const { payload } = props;
  return (
    <div
      className="flex flex-wrap justify-center gap-4 px-4"
      style={{ paddingLeft: 20, paddingRight: 20 }}
    >
      {payload.map((entry: any, index: number) => (
        <div key={`legend-${index}`} className="flex items-center gap-1.5">
          <div
            style={{
              width: 12,
              height: 12,
              backgroundColor: entry.color,
              borderRadius: 2,
              flexShrink: 0,
            }}
          />
          <span className="text-xs text-neutral-600 dark:text-neutral-400">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

export function Preferences() {
  const { instructors, sections, students, timeslots } = useAppContext();

  const activeDayNames = useMemo(
    () => getActiveDaysFromTimeslots(timeslots).map((d) => d.name),
    [timeslots],
  );
  const activeSlots = useMemo(
    () => getActiveSlotsFromTimeslots(timeslots),
    [timeslots],
  );
  const activeSlotPrefKeys = useMemo(
    () => activeSlots.map((s) => s.prefId),
    [activeSlots],
  );

  const [instructorSearch, setInstructorSearch] = useState("");
  const deferredInstructorSearch = useDeferredValue(instructorSearch);
  const [instructorFilter, setInstructorFilter] = useState("All");
  const [selectedInstructor, setSelectedInstructor] =
    useState<Instructor | null>(null);

  const [selectedSection, setSelectedSection] = useState<Section | null>(null);
  const [isStudentListOpen, setIsStudentListOpen] = useState(false);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(
    null,
  );

  const handleSendReminder = (studentName?: string) => {
    toast.info(
      `Reminder queued${studentName ? ` for ${studentName}` : " for pending members"}.`,
    );
  };

  const filteredInstructors = useMemo(() => {
    const q = deferredInstructorSearch.trim().toLowerCase();
    return instructors.filter((f) => {
      if (
        q &&
        !f.name.toLowerCase().includes(q) &&
        !f.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (instructorFilter !== "All") {
        if (["Full-time", "Part-time"].includes(instructorFilter)) {
          return f.type === instructorFilter;
        }
        return f.category === instructorFilter;
      }
      return true;
    });
  }, [instructors, deferredInstructorSearch, instructorFilter]);

  const sectionStudents = useMemo(
    () =>
      selectedSection
        ? students.filter((s) => s.sectionId === selectedSection.id)
        : [],
    [selectedSection, students],
  );
  const studentsAnswered = useMemo(
    () => sectionStudents.filter((s) => s.preferencesFilled),
    [sectionStudents],
  );

  // Compute score data from actual student preferences
  const scoreData = useMemo(() => {
    if (!selectedSection) return null;
    const answered = studentsAnswered.filter((s) => s.preferences);
    const total = answered.length;
    if (total === 0) return null;

    const workDays = activeDayNames.map((day) => {
      const yes = answered.filter((s) => s.preferences!.workDays[day]).length;
      return { name: day, yes, no: total - yes };
    });

    const timeOfDay = activeSlotPrefKeys.map((time) => {
      const yes = answered.filter((s) => s.preferences!.timeOfDay[time]).length;
      return { name: time, yes, no: total - yes };
    });

    const gapMinimization = ["Minimize Dead Days", "Minimize Dead Hours"].map(
      (gap) => {
        const yes = answered.filter(
          (s) => s.preferences!.gapMinimization[gap],
        ).length;
        return { name: gap, yes, no: total - yes };
      },
    );

    return { workDays, timeOfDay, gapMinimization };
  }, [selectedSection, studentsAnswered, activeDayNames, activeSlotPrefKeys]);

  // Compute weight data - lines for students who answered yes, with 0 for "no" so lines don't break
  const weightData = useMemo(() => {
    if (!selectedSection) return null;
    const answered = studentsAnswered.filter((s) => s.preferences?.weights);
    if (answered.length === 0) return null;

    const buildLineData = (
      keys: string[],
      category: "workDays" | "timeOfDay" | "gapMinimization",
    ) => {
      const yesStudents = answered.filter((s) =>
        keys.some((k) => s.preferences![category][k]),
      );

      const data = keys.map((key) => {
        const point: Record<string, any> = { name: key };
        yesStudents.forEach((s) => {
          // Always include the student so line doesn't break; use weight if yes, 0 if no
          if (s.preferences![category][key]) {
            point[s.name] = s.preferences!.weights![category][key];
          } else {
            point[s.name] = 0;
          }
        });
        return point;
      });

      return { data, students: yesStudents };
    };

    return {
      workDays: buildLineData(activeDayNames, "workDays"),
      timeOfDay: buildLineData(activeSlotPrefKeys, "timeOfDay"),
      gapMinimization: buildLineData(
        ["Minimize Dead Days", "Minimize Dead Hours"],
        "gapMinimization",
      ),
    };
  }, [selectedSection, studentsAnswered, activeDayNames, activeSlotPrefKeys]);

  // Compute summary
  const summaryData = useMemo(() => {
    if (!scoreData || !selectedSection) return null;
    const answered = studentsAnswered.filter((s) => s.preferences?.weights);
    if (answered.length === 0) return null;

    const computeSummary = (
      items: { name: string; yes: number; no: number }[],
      category: "workDays" | "timeOfDay" | "gapMinimization",
    ) => {
      return items
        .filter((item) => item.yes / (item.yes + item.no) >= 0.5)
        .map((item) => {
          const yesStudents = answered.filter(
            (s) => s.preferences![category][item.name],
          );
          const weights = yesStudents.map(
            (s) => s.preferences!.weights![category][item.name] || 0,
          );
          const avg =
            weights.length > 0
              ? (weights.reduce((a, b) => a + b, 0) / weights.length).toFixed(1)
              : "0";
          const pct = ((item.yes / (item.yes + item.no)) * 100).toFixed(0);
          return {
            name: item.name,
            avgWeight: avg,
            yesCount: item.yes,
            total: item.yes + item.no,
            pct,
          };
        });
    };

    return {
      workDays: computeSummary(scoreData.workDays, "workDays"),
      timeOfDay: computeSummary(scoreData.timeOfDay, "timeOfDay"),
      gapMinimization: computeSummary(
        scoreData.gapMinimization,
        "gapMinimization",
      ),
    };
  }, [scoreData, selectedSection, studentsAnswered]);

  const renderInstructorList = () => (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            size={16}
          />
          <Input
            placeholder="Search instructors..."
            className="pl-9 w-full max-w-sm"
            value={instructorSearch}
            onChange={(e) => setInstructorSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3 self-end md:self-auto w-full md:w-auto">
          <Filter className="text-neutral-400" size={16} />
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
            value={instructorFilter}
            onChange={(e) => setInstructorFilter(e.target.value)}
          >
            <option value="All">All Types</option>
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="General Education">General Education</option>
            <option value="Specialized Education">Specialized Education</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredInstructors.map((fac) => (
          <div
            key={fac.id}
            className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:border-[#155DFC] dark:hover:border-[#38BDF8] cursor-pointer transition-colors shadow-sm"
            onClick={() => setSelectedInstructor(fac)}
          >
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-semibold text-lg line-clamp-1">{fac.name}</h3>
              {fac.preferencesFilled ? (
                <CheckCircle size={18} className="text-green-500 shrink-0" />
              ) : (
                <AlertCircle size={18} className="text-amber-500 shrink-0" />
              )}
            </div>
            <p className="text-xs text-neutral-500 mb-3">{fac.email}</p>
            <div className="flex gap-2 flex-wrap">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${fac.type === "Full-time" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"}`}
              >
                {fac.type}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderInstructorPreferences = () => (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <Button
        variant="ghost"
        onClick={() => setSelectedInstructor(null)}
        className="-ml-4 mb-2 text-neutral-500"
      >
        <ChevronLeft size={16} className="mr-1" /> Back to Instructors List
      </Button>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {selectedInstructor?.name}'s Preferences
        </h1>
        <p className="text-neutral-500 dark:text-neutral-400 mt-1">
          {selectedInstructor?.email}
        </p>
      </div>

      {!selectedInstructor?.preferencesFilled ? (
        <Card className="border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-900/10">
          <CardContent className="p-6 flex flex-col items-center text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Mail size={24} />
            </div>
            <div>
              <h3 className="font-semibold text-lg text-amber-800 dark:text-amber-300">
                Preferences Not Submitted
              </h3>
              <p className="text-amber-600/80 dark:text-amber-400/80 max-w-md mx-auto mt-1">
                This instructor has not yet entered their schedule preferences.
                You can send them an email reminder to fill it out.
              </p>
            </div>
            <Button
              onClick={() => handleSendReminder()}
              className="bg-amber-500 hover:bg-amber-600 text-white border-none"
            >
              Send Email Reminder
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6 opacity-70 pointer-events-none">
          <div className="bg-blue-50 text-blue-800 p-4 rounded-lg flex items-center justify-between border border-blue-100">
            <span className="font-medium flex items-center gap-2">
              <CheckCircle size={18} /> Preferences Submitted
            </span>
            <span className="text-sm">Read-only view</span>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Work Day Preference</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeDayNames.map((day) => {
                const isYes = selectedInstructor!.preferences?.workDays?.[day];
                const weight =
                  selectedInstructor!.preferences?.weights?.workDays?.[day];
                return (
                  <div
                    key={day}
                    className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0 last:pb-0"
                  >
                    <span className="font-medium">{day}</span>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold">
                        {isYes ? "Preferred (Yes)" : "Not Preferred (No)"}
                      </span>
                      <span
                        className={`text-sm px-2 py-0.5 rounded ${isYes ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300" : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"}`}
                      >
                        Weight: {isYes ? (weight ?? "N/A") : "N/A"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Time-of-Day Bias</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeSlots.map((slot) => {
                const time = slot.prefId;
                const isYes =
                  selectedInstructor!.preferences?.timeOfDay?.[time];
                const weight =
                  selectedInstructor!.preferences?.weights?.timeOfDay?.[time];
                return (
                  <div
                    key={slot.slotIndex}
                    className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0 last:pb-0"
                  >
                    <span className="font-medium">
                      {time} ({slot.timeLabel})
                    </span>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold">
                        {isYes ? "Preferred (Yes)" : "Not Preferred (No)"}
                      </span>
                      <span
                        className={`text-sm px-2 py-0.5 rounded ${isYes ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300" : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"}`}
                      >
                        Weight: {isYes ? (weight ?? "N/A") : "N/A"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Gap Minimization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {["Minimize Dead Days", "Minimize Dead Hours"].map((gap) => {
                const isYes =
                  selectedInstructor!.preferences?.gapMinimization?.[gap];
                const weight =
                  selectedInstructor!.preferences?.weights?.gapMinimization?.[
                    gap
                  ];
                return (
                  <div
                    key={gap}
                    className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0 last:pb-0"
                  >
                    <span className="font-medium">{gap}</span>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold">
                        {isYes ? "Yes" : "No"}
                      </span>
                      <span
                        className={`text-sm px-2 py-0.5 rounded ${isYes ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300" : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"}`}
                      >
                        Weight: {isYes ? (weight ?? "N/A") : "N/A"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );

  const renderSectionList = () => (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => (
          <div
            key={section.id}
            className="p-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-blue-300 dark:hover:border-blue-700 cursor-pointer transition-colors"
            onClick={() => setSelectedSection(section)}
          >
            <h3 className="font-semibold text-lg">{section.name}</h3>
            <p className="text-sm text-neutral-500 mt-1">{section.course}</p>
            <p className="text-xs text-neutral-400 mt-1">{section.yearLevel}</p>
          </div>
        ))}
      </div>
      {sections.length === 0 && (
        <div className="text-center py-12 text-neutral-500 border rounded-lg border-dashed">
          No sections found.
        </div>
      )}
    </div>
  );

  const renderSummaryTable = (
    title: string,
    columnLabel: string,
    data: { name: string; pct: string; avgWeight: string }[],
  ) => (
    <div>
      <h4 className="font-medium text-sm text-neutral-500 uppercase tracking-wider mb-3">
        {title}
      </h4>
      {data.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border border-slate-200 dark:border-[#1E2E4A] rounded-xl overflow-hidden text-slate-700 dark:text-slate-300">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0B1220] text-slate-500 dark:text-slate-400">
                <th className="text-left px-4 py-2.5 font-semibold">
                  {columnLabel}
                </th>
                <th className="text-left px-4 py-2.5 font-semibold">% Yes</th>
                <th className="text-left px-4 py-2.5 font-semibold">
                  Avg. Weight
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2E4A]">
              {data.map((d) => (
                <tr
                  key={d.name}
                  className="hover:bg-slate-50 dark:hover:bg-[#0B1220]/50"
                >
                  <td className="px-4 py-2.5 font-medium">{d.name}</td>
                  <td className="px-4 py-2.5">{d.pct}%</td>
                  <td className="px-4 py-2.5 font-bold">{d.avgWeight}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-neutral-400">No majority preference</p>
      )}
    </div>
  );

  const renderSectionPreferences = () => (
    <div className="space-y-6 pb-12">
      <Button
        variant="ghost"
        onClick={() => setSelectedSection(null)}
        className="-ml-4 text-neutral-500"
      >
        <ChevronLeft size={16} className="mr-1" /> Back to Sections
      </Button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {selectedSection?.name} Preferences
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1">
            {selectedSection?.course} • {selectedSection?.yearLevel}
          </p>
        </div>

        <Dialog
          open={isStudentListOpen}
          onOpenChange={(open) => {
            setIsStudentListOpen(open);
            if (!open) setExpandedStudentId(null);
          }}
        >
          <div
            onClick={() => setIsStudentListOpen(true)}
            className="w-full md:w-auto"
          >
            <Card className="cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors w-full h-full">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
                  <UsersIcon size={20} />
                </div>
                <div>
                  <div className="text-2xl font-bold">
                    {studentsAnswered.length}{" "}
                    <span className="text-sm font-normal text-neutral-500">
                      / {sectionStudents.length}
                    </span>
                  </div>
                  <div className="text-xs text-neutral-500">
                    Students Answered
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          <DialogContent title="Student List">
            <div className="kairos-scroll max-h-[60vh] overflow-y-auto overflow-x-hidden space-y-2 mt-4 min-w-0">
              {sectionStudents.length > 0 ? (
                sectionStudents.map((student) => (
                  <div key={student.id} className="kairos-offscreen-row">
                    <div
                      className={`flex justify-between items-center gap-3 p-3 rounded cursor-pointer transition-colors ${
                        student.preferencesFilled
                          ? "bg-neutral-50 dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          : "bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/20"
                      }`}
                      onClick={() =>
                        setExpandedStudentId(
                          expandedStudentId === student.id ? null : student.id,
                        )
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm truncate">
                          {student.name}
                        </div>
                        <div className="text-xs text-neutral-500 truncate">
                          {student.email}
                        </div>
                      </div>
                      {student.preferencesFilled ? (
                        <CheckCircle
                          size={16}
                          className="text-green-500 shrink-0"
                        />
                      ) : (
                        <AlertCircle
                          size={16}
                          className="text-red-500 shrink-0"
                        />
                      )}
                    </div>
                    {expandedStudentId === student.id &&
                      !student.preferencesFilled && (
                        <div className="ml-4 mt-1 mb-2 p-3 bg-red-50/50 dark:bg-red-900/5 border border-red-100 dark:border-red-900/20 rounded">
                          <p className="text-xs text-red-600 dark:text-red-400 mb-2">
                            This student has not submitted their preferences
                            yet.
                          </p>
                          <Button
                            className="bg-red-500 hover:bg-red-600 text-white border-none text-xs h-8 px-3"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSendReminder(student.name);
                            }}
                          >
                            <Mail size={14} className="mr-1.5" /> Send Email
                            Reminder
                          </Button>
                        </div>
                      )}
                    {expandedStudentId === student.id &&
                      student.preferencesFilled && (
                        <div className="ml-4 mt-1 mb-2 p-3 bg-green-50/50 dark:bg-green-900/5 border border-green-100 dark:border-green-900/20 rounded">
                          <p className="text-xs text-green-600 dark:text-green-400">
                            Preferences submitted successfully.
                          </p>
                        </div>
                      )}
                  </div>
                ))
              ) : (
                <p className="text-center text-neutral-500 py-4">
                  No students in this section.
                </p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {studentsAnswered.length === 0 ? (
        <Card className="border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-900/10">
          <CardContent className="p-6 text-center">
            <p className="text-amber-700 dark:text-amber-300">
              No students have submitted preferences yet for this section.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Tabs.Root defaultValue="score" className="w-full">
            <Tabs.List className="flex border-b border-neutral-200 dark:border-neutral-800 w-full overflow-x-auto">
              <Tabs.Trigger
                value="score"
                className="px-6 py-3 text-sm font-medium border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 text-neutral-500 hover:text-neutral-700 whitespace-nowrap"
              >
                Preference Score
              </Tabs.Trigger>
              <Tabs.Trigger
                value="weight"
                className="px-6 py-3 text-sm font-medium border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 text-neutral-500 hover:text-neutral-700 whitespace-nowrap"
              >
                Preference Weight
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="score" className="pt-6 space-y-6">
              {scoreData && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Work Day Preferences
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div style={{ width: "100%", height: 320 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={scoreData.workDays}
                            barCategoryGap="40%"
                            barGap={0}
                            margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid
                              key="grid"
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis key="xaxis" dataKey="name" />
                            <YAxis
                              key="yaxis"
                              label={{
                                value: "Number of Students",
                                angle: -90,
                                position: "insideLeft",
                                offset: 10,
                              }}
                              allowDecimals={false}
                            />
                            <Tooltip key="tooltip" />
                            <Legend key="legend" content={<SquareLegend />} />
                            <Bar
                              key="bar-no"
                              dataKey="no"
                              name="No Responses"
                              fill="#ef4444"
                              radius={[4, 4, 0, 0]}
                              isAnimationActive={false}
                            />
                            <Bar
                              key="bar-yes"
                              dataKey="yes"
                              name="Yes Responses"
                              fill="#3b82f6"
                              radius={[4, 4, 0, 0]}
                              isAnimationActive={false}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Time of Day Bias
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div style={{ width: "100%", height: 320 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={scoreData.timeOfDay}
                            barCategoryGap="40%"
                            barGap={0}
                            margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid
                              key="grid"
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis key="xaxis" dataKey="name" />
                            <YAxis
                              key="yaxis"
                              label={{
                                value: "Number of Students",
                                angle: -90,
                                position: "insideLeft",
                                offset: 10,
                              }}
                              allowDecimals={false}
                            />
                            <Tooltip key="tooltip" />
                            <Legend key="legend" content={<SquareLegend />} />
                            <Bar
                              key="bar-no"
                              dataKey="no"
                              name="No Responses"
                              fill="#ef4444"
                              radius={[4, 4, 0, 0]}
                              isAnimationActive={false}
                            />
                            <Bar
                              key="bar-yes"
                              dataKey="yes"
                              name="Yes Responses"
                              fill="#3b82f6"
                              radius={[4, 4, 0, 0]}
                              isAnimationActive={false}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Gap Minimization
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div style={{ width: "100%", height: 320 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={scoreData.gapMinimization}
                            barCategoryGap="40%"
                            barGap={0}
                            margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid
                              key="grid"
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis key="xaxis" dataKey="name" />
                            <YAxis
                              key="yaxis"
                              label={{
                                value: "Number of Students",
                                angle: -90,
                                position: "insideLeft",
                                offset: 10,
                              }}
                              allowDecimals={false}
                            />
                            <Tooltip key="tooltip" />
                            <Legend key="legend" content={<SquareLegend />} />
                            <Bar
                              key="bar-no"
                              dataKey="no"
                              name="No Responses"
                              fill="#ef4444"
                              radius={[4, 4, 0, 0]}
                              isAnimationActive={false}
                            />
                            <Bar
                              key="bar-yes"
                              dataKey="yes"
                              name="Yes Responses"
                              fill="#3b82f6"
                              radius={[4, 4, 0, 0]}
                              isAnimationActive={false}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </Tabs.Content>

            <Tabs.Content value="weight" className="pt-6 space-y-6">
              {weightData && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Work Day Weights
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div style={{ width: "100%", height: 320 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={weightData.workDays.data}
                            margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid
                              key="grid"
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis key="xaxis" dataKey="name" />
                            <YAxis
                              key="yaxis"
                              label={{
                                value: "Priority Weight",
                                angle: -90,
                                position: "insideLeft",
                                offset: 10,
                              }}
                              domain={[0, 10]}
                            />
                            <Tooltip key="tooltip" />
                            <Legend key="legend" content={<SquareLegend />} />
                            {weightData.workDays.students.map((s, i) => (
                              <Line
                                key={`line-${s.id}`}
                                type="monotone"
                                dataKey={s.name}
                                stroke={
                                  STUDENT_COLORS[i % STUDENT_COLORS.length]
                                }
                                dot={{ r: 4 }}
                                strokeWidth={2}
                                isAnimationActive={false}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Time of Day Bias Weights
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div style={{ width: "100%", height: 320 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={weightData.timeOfDay.data}
                            margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid
                              key="grid"
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis key="xaxis" dataKey="name" />
                            <YAxis
                              key="yaxis"
                              label={{
                                value: "Priority Weight",
                                angle: -90,
                                position: "insideLeft",
                                offset: 10,
                              }}
                              domain={[0, 10]}
                            />
                            <Tooltip key="tooltip" />
                            <Legend key="legend" content={<SquareLegend />} />
                            {weightData.timeOfDay.students.map((s, i) => (
                              <Line
                                key={`line-${s.id}`}
                                type="monotone"
                                dataKey={s.name}
                                stroke={
                                  STUDENT_COLORS[i % STUDENT_COLORS.length]
                                }
                                dot={{ r: 4 }}
                                strokeWidth={2}
                                isAnimationActive={false}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Gap Minimization Weights
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div style={{ width: "100%", height: 320 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={weightData.gapMinimization.data}
                            margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                          >
                            <CartesianGrid
                              key="grid"
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis key="xaxis" dataKey="name" />
                            <YAxis
                              key="yaxis"
                              label={{
                                value: "Priority Weight",
                                angle: -90,
                                position: "insideLeft",
                                offset: 10,
                              }}
                              domain={[0, 10]}
                            />
                            <Tooltip key="tooltip" />
                            <Legend key="legend" content={<SquareLegend />} />
                            {weightData.gapMinimization.students.map((s, i) => (
                              <Line
                                key={`line-${s.id}`}
                                type="monotone"
                                dataKey={s.name}
                                stroke={
                                  STUDENT_COLORS[i % STUDENT_COLORS.length]
                                }
                                dot={{ r: 4 }}
                                strokeWidth={2}
                                isAnimationActive={false}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </Tabs.Content>
          </Tabs.Root>

          {/* Summary */}
          {summaryData && (
            <Card className="mt-8 bg-blue-50/50 dark:bg-blue-900/10 border-blue-100 dark:border-blue-900">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Info size={20} className="text-blue-600" /> Majority
                  Consensus Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Options with 50% or more "Yes" responses and their priority
                  weighted average.
                </p>
                {renderSummaryTable(
                  "Preferred Work Days",
                  "Day of the Week",
                  summaryData.workDays,
                )}
                {renderSummaryTable(
                  "Preferred Times",
                  "Time Slot",
                  summaryData.timeOfDay,
                )}
                {renderSummaryTable(
                  "Gap Minimization Rules",
                  "Option",
                  summaryData.gapMinimization,
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-6 h-full">
      <PageHeader
        title="Preference Analytics"
        stageLabel="Stage 2: Per-Term Analytics"
        description="Inspect submitted instructor and student preferences before running optimization."
      />

      <Tabs.Root defaultValue="instructors" className="w-full">
        <Tabs.List className="flex border-b border-slate-200 dark:border-[#1E2E4A] w-full overflow-x-auto mb-6">
          <Tabs.Trigger
            value="instructors"
            className="cursor-pointer px-5 py-2.5 text-sm font-semibold border-b-2 border-transparent data-[state=active]:border-[#155DFC] data-[state=active]:text-[#155DFC] dark:data-[state=active]:border-[#38BDF8] dark:data-[state=active]:text-[#38BDF8] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap transition-colors"
          >
            Instructor Preferences
          </Tabs.Trigger>
          <Tabs.Trigger
            value="students"
            className="cursor-pointer px-5 py-2.5 text-sm font-semibold border-b-2 border-transparent data-[state=active]:border-[#155DFC] data-[state=active]:text-[#155DFC] dark:data-[state=active]:border-[#38BDF8] dark:data-[state=active]:text-[#38BDF8] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap transition-colors"
          >
            Student Preferences
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content
          value="instructors"
          className="animate-in fade-in duration-300"
        >
          {selectedInstructor
            ? renderInstructorPreferences()
            : renderInstructorList()}
        </Tabs.Content>

        <Tabs.Content
          value="students"
          className="animate-in fade-in duration-300"
        >
          {selectedSection ? renderSectionPreferences() : renderSectionList()}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
