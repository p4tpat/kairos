import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Switch,
  Label,
  Slider,
} from "../components/ui";
import { PageHeader, EmptyState } from "../components/PagePatterns";
import { useAppContext, Student } from "../context/AppContext";
import {
  Info,
  AlertCircle,
  Save,
  CheckCircle,
  Calendar,
  BookOpen,
  Search,
  Plus,
  Trash2,
  Lock,
} from "lucide-react";
import { SchedulePreview } from "./SchedulePreview";
import * as Tabs from "@radix-ui/react-tabs";
import { api } from "../services/api";
import {
  getActiveDaysFromTimeslots,
  getActiveSlotsFromTimeslots,
  getPreferencePriorityMeta,
} from "../utils/scheduleGrid";

export function StudentDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam === "preferences" || tabParam === "schedule"
      ? tabParam
      : "subjects";

  const {
    subjects,
    instructors,
    isSchedulePublished,
    sections,
    students,
    timeslots,
    studentAdjustments,
    updateStudent,
    enrollIrregularSubject,
    activeTerm,
    currentUser,
  } = useAppContext();

  const MAX_IRREGULAR_SUBJECTS = 8;
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState("All");
  const [busySubjectId, setBusySubjectId] = useState<string | null>(null);

  const ACTIVE_DAYS = useMemo(
    () => getActiveDaysFromTimeslots(timeslots),
    [timeslots],
  );

  const SLOTS = useMemo(
    () =>
      getActiveSlotsFromTimeslots(timeslots).map((s) => ({
        id: s.prefId,
        slotIndex: s.slotIndex,
        label: s.label,
      })),
    [timeslots],
  );

  // Dynamic lookup for logged in student or fallback
  const currentStudent: Student | undefined =
    students.find(
      (stu) =>
        stu.email?.toLowerCase() === currentUser?.email?.toLowerCase() ||
        stu.id === currentUser?.id,
    ) ||
    (currentUser
      ? ({
          id: currentUser.id || "current_student",
          name: currentUser.full_name || "Student User",
          email: currentUser.email || "student@kairos.edu",
          sectionId: "",
          preferencesFilled: false,
        } as Student)
      : students[0]);

  const currentSection = sections.find(
    (s) => s.id === currentStudent?.sectionId,
  );
  const isIrregular = Boolean(
    currentStudent?.isIrregular || currentUser?.is_irregular,
  );
  const myAdjustments = studentAdjustments.filter(
    (a) => a.studentId === currentStudent?.id,
  );
  const droppedIds = new Set(
    myAdjustments.filter((a) => !a.isAddition).map((a) => a.subjectId),
  );
  const addedIds = new Set(
    myAdjustments.filter((a) => a.isAddition).map((a) => a.subjectId),
  );
  const studentSubjects = isIrregular
    ? subjects.filter((s) => addedIds.has(s.id))
    : subjects.filter((s) => {
        if (droppedIds.has(s.id)) return false;
        if (addedIds.has(s.id)) return true;
        if (!currentSection) return false;
        return s.cohortIds !== undefined
          ? s.cohortIds.includes(currentSection.id)
          : s.sectionId === currentSection.id;
      });
  const enrolledSubjectIdSet = new Set(studentSubjects.map((s) => s.id));
  const atIrregularLimit = studentSubjects.length >= MAX_IRREGULAR_SUBJECTS;

  const qualifiedSubjectIds = useMemo(
    () => new Set(instructors.flatMap((inst) => inst.subjectIds || [])),
    [instructors],
  );

  const catalogSubjects = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return subjects
      .filter((s) => {
        if (
          catalogCategoryFilter !== "All" &&
          s.category !== catalogCategoryFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aQual = qualifiedSubjectIds.has(a.id) ? 0 : 1;
        const bQual = qualifiedSubjectIds.has(b.id) ? 0 : 1;
        if (aQual !== bQual) return aQual - bQual;
        return a.code.localeCompare(b.code);
      });
  }, [subjects, catalogSearch, catalogCategoryFilter, qualifiedSubjectIds]);

  const handleToggleIrregularSubject = async (
    subjectId: string,
    enroll: boolean,
  ) => {
    if (!currentStudent) return;
    if (isSchedulePublished) {
      toast.error(
        "Schedule is already published. Contact an admin to adjust subjects.",
      );
      return;
    }
    if (enroll && atIrregularLimit) {
      toast.error(
        `Maximum of ${MAX_IRREGULAR_SUBJECTS} subjects per term reached.`,
      );
      return;
    }
    setBusySubjectId(subjectId);
    try {
      await enrollIrregularSubject(currentStudent.id, subjectId, enroll);
    } catch {
      // toast handled in context
    } finally {
      setBusySubjectId(null);
    }
  };

  const [preferencesFilled, setPreferencesFilled] = useState(
    currentStudent?.preferencesFilled || false,
  );

  // Preference UI state
  const [enabledDays, setEnabledDays] = useState<Record<string, boolean>>(
    currentStudent?.preferences?.workDays || {},
  );
  const renderSlider = (value: number, onChange: (val: number) => void) => {
    const priority = getPreferencePriorityMeta(value);
    return (
      <div className="flex-1 flex flex-col gap-2 pt-2 animate-in fade-in duration-300">
        <div className="flex items-center gap-4">
          <Slider
            value={[value]}
            max={10}
            min={1}
            step={1}
            onValueChange={(val) => onChange(val[0] ?? 0)}
            className="flex-1"
          />
        </div>
        <div className="flex justify-between items-center px-1">
          <span className="text-xs text-neutral-400">1</span>
          <span className={`text-xs font-semibold ${priority.color}`}>
            {value} - {priority.text}
          </span>
          <span className="text-xs text-neutral-400">10</span>
        </div>
      </div>
    );
  };

  const [dayPrefs, setDayPrefs] = useState<Record<string, number>>(
    currentStudent?.preferences?.weights?.workDays || {},
  );

  const [enabledTimes, setEnabledTimes] = useState<Record<string, boolean>>(
    currentStudent?.preferences?.timeOfDay || {},
  );
  const [timePrefs, setTimePrefs] = useState<Record<string, number>>(
    currentStudent?.preferences?.weights?.timeOfDay || {},
  );

  const [minGapHours, setMinGapHours] = useState(
    currentStudent?.preferences?.gapMinimization?.["Minimize Dead Hours"] ||
      false,
  );
  const [gapHoursWeight, setGapHoursWeight] = useState(
    currentStudent?.preferences?.weights?.gapMinimization?.[
      "Minimize Dead Hours"
    ] || 5,
  );

  const [minGapDays, setMinGapDays] = useState(
    currentStudent?.preferences?.gapMinimization?.["Minimize Dead Days"] ||
      false,
  );
  const [gapDaysWeight, setGapDaysWeight] = useState(
    currentStudent?.preferences?.weights?.gapMinimization?.[
      "Minimize Dead Days"
    ] || 5,
  );

  useEffect(() => {
    if (!currentStudent) return;
    setPreferencesFilled(currentStudent.preferencesFilled);
    if (currentStudent.preferences) {
      setEnabledDays(currentStudent.preferences.workDays || {});
      setEnabledTimes(currentStudent.preferences.timeOfDay || {});
      if (currentStudent.preferences.weights?.workDays) {
        setDayPrefs(currentStudent.preferences.weights.workDays);
      }
      if (currentStudent.preferences.weights?.timeOfDay) {
        setTimePrefs(currentStudent.preferences.weights.timeOfDay);
      }
      setMinGapHours(
        Boolean(
          currentStudent.preferences.gapMinimization?.["Minimize Dead Hours"],
        ),
      );
      if (
        currentStudent.preferences.weights?.gapMinimization?.[
          "Minimize Dead Hours"
        ] !== undefined
      ) {
        setGapHoursWeight(
          currentStudent.preferences.weights.gapMinimization[
            "Minimize Dead Hours"
          ],
        );
      }
      setMinGapDays(
        Boolean(
          currentStudent.preferences.gapMinimization?.["Minimize Dead Days"],
        ),
      );
      if (
        currentStudent.preferences.weights?.gapMinimization?.[
          "Minimize Dead Days"
        ] !== undefined
      ) {
        setGapDaysWeight(
          currentStudent.preferences.weights.gapMinimization[
            "Minimize Dead Days"
          ],
        );
      }
    }
  }, [currentStudent]);

  const handleSavePreferences = async () => {
    if (!currentStudent) return;
    try {
      if (activeTerm) {
        const dayRatings = ACTIVE_DAYS.map((dayObj) => ({
          day: dayObj.dayOfWeek,
          score: !enabledDays[dayObj.name] ? 0 : (dayPrefs[dayObj.name] ?? 5),
        }));
        const slotRatings = SLOTS.map((slot) => ({
          slot_id: slot.slotIndex,
          score: !enabledTimes[slot.id] ? 0 : (timePrefs[slot.id] ?? 5),
        }));
        await api.savePreferences(
          activeTerm.id,
          currentStudent.id,
          "student",
          dayRatings,
          slotRatings,
          minGapHours ? gapHoursWeight : 0,
          minGapDays ? gapDaysWeight : 0,
        );
      }

      updateStudent(currentStudent.id, {
        preferencesFilled: true,
        preferences: {
          workDays: enabledDays,
          timeOfDay: enabledTimes,
          gapMinimization: {
            "Minimize Dead Days": minGapDays,
            "Minimize Dead Hours": minGapHours,
          },
          weights: {
            workDays: dayPrefs,
            timeOfDay: timePrefs,
            gapMinimization: {
              "Minimize Dead Days": gapDaysWeight,
              "Minimize Dead Hours": gapHoursWeight,
            },
          },
        },
      });
      setPreferencesFilled(true);
      toast.success("Preferences and weights saved!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save preferences.");
    }
  };

  const renderPreferencesTab = () => (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {!preferencesFilled && (
        <div className="bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300 p-4 rounded-lg flex items-start gap-3 border border-red-200 dark:border-red-800/50 mb-6">
          <AlertCircle
            className="flex-shrink-0 mt-0.5 text-red-600 dark:text-red-400"
            size={20}
          />
          <div>
            <h4 className="font-semibold text-sm">Action Required</h4>
            <p className="text-sm mt-1 opacity-90">
              You have not yet submitted your schedule preferences. Please fill
              out the form below so your constraints can be considered during
              schedule generation.
            </p>
          </div>
        </div>
      )}

      {preferencesFilled && (
        <div className="bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300 p-4 rounded-lg flex items-center gap-3 border border-green-200 dark:border-green-800/50 mb-6">
          <CheckCircle
            className="flex-shrink-0 text-green-600 dark:text-green-400"
            size={20}
          />
          <div>
            <h4 className="font-semibold text-sm">Preferences Submitted</h4>
          </div>
        </div>
      )}

      <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-4 rounded-lg flex gap-3 border border-blue-100 dark:border-blue-800">
        <Info className="flex-shrink-0 mt-0.5" size={20} />
        <div>
          <h4 className="font-semibold text-sm">
            Note regarding Soft Constraints
          </h4>
          <p className="text-sm mt-1 opacity-90">
            These preferences are treated as soft constraints by the scheduling
            system. While the AI will attempt to optimize the schedule according
            to your suggestions, their full implementation is not guaranteed due
            to structural requirements.
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Work Day Preference</CardTitle>
            <p className="text-sm text-neutral-500">
              Specify your request for certain days to have classes assigned.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {ACTIVE_DAYS.map((dayObj) => {
              const day = dayObj.name;
              return (
                <div
                  key={dayObj.dayOfWeek}
                  className="space-y-3 pb-4 border-b border-neutral-100 dark:border-neutral-800 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">{day}</Label>
                    <Switch
                      checked={enabledDays[day] || false}
                      onCheckedChange={(checked) =>
                        setEnabledDays((prev) => ({ ...prev, [day]: checked }))
                      }
                    />
                  </div>
                  {enabledDays[day] &&
                    renderSlider(dayPrefs[day] ?? 5, (val) =>
                      setDayPrefs((prev) => ({ ...prev, [day]: val })),
                    )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Time-of-Day Bias</CardTitle>
            <p className="text-sm text-neutral-500">
              Preference for morning sessions versus afternoon sessions.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {SLOTS.map((slot) => (
              <div
                key={slot.id}
                className="space-y-3 pb-4 border-b border-neutral-100 dark:border-neutral-800 last:border-0 last:pb-0"
              >
                <div className="flex items-center justify-between">
                  <Label className="text-base font-medium">{slot.label}</Label>
                  <Switch
                    checked={enabledTimes[slot.id] || false}
                    onCheckedChange={(checked) =>
                      setEnabledTimes((prev) => ({
                        ...prev,
                        [slot.id]: checked,
                      }))
                    }
                  />
                </div>
                {enabledTimes[slot.id] &&
                  renderSlider(timePrefs[slot.id] ?? 5, (val) =>
                    setTimePrefs((prev) => ({ ...prev, [slot.id]: val })),
                  )}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Gap Minimization (Compactness)
            </CardTitle>
            <p className="text-sm text-neutral-500">
              Control "dead hours" and "dead days" between classes.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base">Minimize Dead Hours</Label>
                  <p className="text-sm text-neutral-500 mt-1">
                    Reduce empty slots between classes on the same day.
                  </p>
                </div>
                <Switch
                  checked={minGapHours}
                  onCheckedChange={setMinGapHours}
                />
              </div>
              {minGapHours && renderSlider(gapHoursWeight, setGapHoursWeight)}
            </div>

            <div className="space-y-4 pt-4 border-t border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base">Minimize Dead Days</Label>
                  <p className="text-sm text-neutral-500 mt-1">
                    Reduce days with no classes scheduled between active days.
                  </p>
                </div>
                <Switch checked={minGapDays} onCheckedChange={setMinGapDays} />
              </div>
              {minGapDays && renderSlider(gapDaysWeight, setGapDaysWeight)}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4">
          <Button
            size="lg"
            onClick={handleSavePreferences}
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Save size={18} />
            Save Preferences
          </Button>
        </div>
      </div>
    </div>
  );

  const totalEnrolledUnits = studentSubjects.reduce(
    (sum, s) => sum + (s.units || 0),
    0,
  );

  return (
    <div className="space-y-6 h-full flex flex-col max-w-5xl mx-auto">
      <PageHeader
        title="Student Dashboard"
        stageLabel={
          isIrregular
            ? `${activeTerm ? `Term: ${activeTerm.name} · ` : ""}Irregular Student`
            : activeTerm
              ? `Term: ${activeTerm.name}`
              : "Student Portal"
        }
        description={
          isIrregular
            ? `Welcome back, ${currentStudent?.name || "Student"}. Self-enroll up to ${MAX_IRREGULAR_SUBJECTS} subjects for this term, set your time preferences, and inspect your published schedule.`
            : `Welcome back, ${currentStudent?.name || "Student"}. Review enrolled subjects, submit time preferences, and inspect your published schedule.`
        }
      />

      {/* Quick Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 rounded-2xl shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Enrolled Load
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {isIrregular ? (
                <>
                  {studentSubjects.length} / {MAX_IRREGULAR_SUBJECTS} Subjects ·{" "}
                  {totalEnrolledUnits} Units
                </>
              ) : (
                <>
                  {studentSubjects.length} Course
                  {studentSubjects.length === 1 ? "" : "s"} ·{" "}
                  {totalEnrolledUnits} Units
                </>
              )}
            </p>
          </div>
          <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-[#0B1220] border border-blue-100 dark:border-[#1E2E4A] flex items-center justify-center text-[#155DFC] dark:text-[#38BDF8]">
            <BookOpen size={17} />
          </div>
        </Card>

        <Card className="p-4 rounded-2xl shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Preferences Status
            </p>
            <p
              className={`text-sm font-bold mt-0.5 ${
                preferencesFilled
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {preferencesFilled ? "Submitted ✓" : "Action Needed"}
            </p>
          </div>
          {preferencesFilled ? (
            <CheckCircle size={18} className="text-emerald-500 shrink-0" />
          ) : (
            <AlertCircle size={18} className="text-amber-500 shrink-0" />
          )}
        </Card>

        <Card className="p-4 rounded-2xl shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Published Schedule
            </p>
            <p
              className={`text-sm font-bold mt-0.5 ${
                isSchedulePublished
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {isSchedulePublished ? "Released Live" : "Pending Admin Release"}
            </p>
          </div>
          <Calendar size={18} className="text-[#155DFC] dark:text-[#38BDF8]" />
        </Card>
      </div>

      <Tabs.Root
        value={activeTab}
        onValueChange={(val) => {
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set("tab", val);
            return next;
          });
        }}
        className="flex-1 flex flex-col"
      >
        <Tabs.List className="flex border-b border-slate-200 dark:border-[#1E2E4A] w-full overflow-x-auto mb-6 shrink-0">
          <Tabs.Trigger
            value="subjects"
            className="cursor-pointer flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border-b-2 border-transparent data-[state=active]:border-[#155DFC] data-[state=active]:text-[#155DFC] dark:data-[state=active]:border-[#38BDF8] dark:data-[state=active]:text-[#38BDF8] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap transition-colors"
          >
            <BookOpen size={16} />{" "}
            {isIrregular ? "Enroll Subjects" : "Enrolled Subjects"}
            {isIrregular && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-[#155DFC] dark:bg-[#1E2E4A] dark:text-[#38BDF8]">
                {studentSubjects.length}/{MAX_IRREGULAR_SUBJECTS}
              </span>
            )}
          </Tabs.Trigger>
          <Tabs.Trigger
            value="preferences"
            className="cursor-pointer flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border-b-2 border-transparent data-[state=active]:border-[#155DFC] data-[state=active]:text-[#155DFC] dark:data-[state=active]:border-[#38BDF8] dark:data-[state=active]:text-[#38BDF8] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap transition-colors"
          >
            <AlertCircle
              size={16}
              className={!preferencesFilled ? "text-amber-500" : ""}
            />{" "}
            Schedule Preferences
          </Tabs.Trigger>
          <Tabs.Trigger
            value="schedule"
            className="cursor-pointer flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border-b-2 border-transparent data-[state=active]:border-[#155DFC] data-[state=active]:text-[#155DFC] dark:data-[state=active]:border-[#38BDF8] dark:data-[state=active]:text-[#38BDF8] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap transition-colors"
          >
            <Calendar size={16} /> My Schedule
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content
          value="subjects"
          className="flex-1 animate-in fade-in duration-300 space-y-6"
        >
          {isIrregular ? (
            <>
              {isSchedulePublished && (
                <div className="bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 p-4 rounded-xl flex items-start gap-3 border border-amber-200 dark:border-amber-800/50">
                  <Lock className="shrink-0 mt-0.5" size={18} />
                  <div className="text-sm">
                    <span className="font-semibold">
                      Enrollment Locked (Schedule Published):
                    </span>{" "}
                    The official timetable is already live. Contact an
                    administrator to add or remove subjects.
                  </div>
                </div>
              )}

              <Card className="rounded-2xl shadow-sm">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      My Enrolled Subjects
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          atIrregularLimit
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                            : "bg-blue-100 text-[#155DFC] dark:bg-[#1E2E4A] dark:text-[#38BDF8]"
                        }`}
                      >
                        {studentSubjects.length} / {MAX_IRREGULAR_SUBJECTS}
                      </span>
                    </CardTitle>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      Irregular students can enroll up to{" "}
                      {MAX_IRREGULAR_SUBJECTS} subjects per term. All selected
                      subjects are automatically included in your personalized
                      conflict-free schedule.
                    </p>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3">
                    {studentSubjects.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold flex items-center gap-2 min-w-0 text-slate-900 dark:text-slate-100">
                            <span className="shrink-0 whitespace-nowrap">
                              {sub.code}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200 dark:bg-[#1E2E4A] text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap">
                              {sub.category}
                            </span>
                          </div>
                          <div
                            className="text-sm text-slate-500 dark:text-slate-400 mt-1 truncate"
                            title={sub.name}
                          >
                            {sub.name}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-xs font-bold bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] px-3 py-1 rounded-lg shadow-xs whitespace-nowrap">
                            {sub.units} Units
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              isSchedulePublished || busySubjectId === sub.id
                            }
                            onClick={() =>
                              handleToggleIrregularSubject(sub.id, false)
                            }
                            className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 border-red-200 dark:border-red-900/40 gap-1"
                          >
                            <Trash2 size={14} /> Drop
                          </Button>
                        </div>
                      </div>
                    ))}
                    {studentSubjects.length === 0 && (
                      <EmptyState
                        icon={<BookOpen size={20} />}
                        title="No Subjects Enrolled Yet"
                        description={`Browse all available subjects below and enroll up to ${MAX_IRREGULAR_SUBJECTS} courses for this term.`}
                      />
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-2xl shadow-sm">
                <CardHeader className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <CardTitle>Available Subject Catalog</CardTitle>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Browse all curriculum subjects and pick your courses for{" "}
                        {activeTerm?.name || "this term"}.
                      </p>
                    </div>
                    {atIrregularLimit && (
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 px-3 py-1.5 rounded-lg">
                        Maximum {MAX_IRREGULAR_SUBJECTS} subjects reached
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <Input
                        placeholder="Search by subject code or title..."
                        className="pl-9"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                      />
                    </div>
                    <select
                      className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                      value={catalogCategoryFilter}
                      onChange={(e) => setCatalogCategoryFilter(e.target.value)}
                    >
                      <option value="All">All Categories</option>
                      <option value="General Education">
                        General Education
                      </option>
                      <option value="Specialized Education">
                        Specialized Education
                      </option>
                    </select>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {catalogSubjects.map((sub) => {
                      const alreadyEnrolled = enrolledSubjectIdSet.has(sub.id);
                      const hasInstructor = qualifiedSubjectIds.has(sub.id);
                      return (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold flex items-center gap-2 min-w-0 text-slate-900 dark:text-slate-100 flex-wrap">
                              <span className="shrink-0">{sub.code}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-[#1E2E4A] text-slate-600 dark:text-slate-300 shrink-0">
                                {sub.category}
                              </span>
                              <span className="text-[11px] font-medium text-slate-400">
                                · {sub.units} Units
                              </span>
                              {!hasInstructor && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 shrink-0">
                                  No Instructor Assigned
                                </span>
                              )}
                            </div>
                            <div
                              className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate"
                              title={sub.name}
                            >
                              {sub.name}
                            </div>
                          </div>
                          {alreadyEnrolled ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 px-3 py-1.5 rounded-lg shrink-0">
                              <CheckCircle size={13} /> Enrolled
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              disabled={
                                !hasInstructor ||
                                atIrregularLimit ||
                                isSchedulePublished ||
                                busySubjectId === sub.id
                              }
                              title={
                                !hasInstructor
                                  ? "No qualified instructor is assigned to teach this subject yet."
                                  : undefined
                              }
                              onClick={() =>
                                handleToggleIrregularSubject(sub.id, true)
                              }
                              className="gap-1 shrink-0"
                            >
                              <Plus size={14} /> Enroll
                            </Button>
                          )}
                        </div>
                      );
                    })}
                    {catalogSubjects.length === 0 && (
                      <EmptyState
                        icon={<Search size={18} />}
                        title="No Matching Subjects"
                        description="Try clearing your search or category filter."
                      />
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle>
                  {currentSection
                    ? `Section ${currentSection.name}`
                    : "No Section Assigned"}
                </CardTitle>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {currentSection
                    ? `${currentSection.course} · ${currentSection.yearLevel}`
                    : "You have not been placed into a cohort section for this term yet. Contact an administrator."}
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3">
                  {studentSubjects.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold flex items-center gap-2 min-w-0 text-slate-900 dark:text-slate-100">
                          <span className="shrink-0 whitespace-nowrap">
                            {sub.code}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200 dark:bg-[#1E2E4A] text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap">
                            {sub.category}
                          </span>
                        </div>
                        <div
                          className="text-sm text-slate-500 dark:text-slate-400 mt-1 truncate"
                          title={sub.name}
                        >
                          {sub.name}
                        </div>
                      </div>
                      <div className="text-xs font-bold bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] px-3 py-1 rounded-lg shadow-xs shrink-0 whitespace-nowrap">
                        {sub.units} Units
                      </div>
                    </div>
                  ))}
                  {studentSubjects.length === 0 && (
                    <EmptyState
                      icon={<BookOpen size={20} />}
                      title="No Enrolled Subjects Found"
                      description="Subjects enrolled for your cohort section will appear here once configured."
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </Tabs.Content>

        <Tabs.Content value="preferences" className="flex-1">
          {renderPreferencesTab()}
        </Tabs.Content>

        <Tabs.Content
          value="schedule"
          className="flex-1 animate-in fade-in duration-300"
        >
          {isSchedulePublished ? (
            <Card className="shadow-sm rounded-2xl overflow-hidden flex flex-col">
              <CardContent className="p-0 flex-1 relative">
                <SchedulePreview
                  stage="3"
                  isModal={false}
                  filterSectionId={currentStudent?.sectionId ?? ""}
                />
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={<Calendar size={24} />}
              title="Schedule Not Released Yet"
              description="The administration has not yet published the official class schedule for the upcoming term. Please check back later."
              className="min-h-[320px]"
            />
          )}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
