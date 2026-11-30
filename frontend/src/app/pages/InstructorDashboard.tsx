import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Switch,
  Label,
  Slider,
} from "../components/ui";
import { PageHeader, EmptyState } from "../components/PagePatterns";
import { useAppContext, Instructor } from "../context/AppContext";
import {
  Info,
  AlertCircle,
  Save,
  CheckCircle,
  Calendar,
  BookOpen,
} from "lucide-react";
import { SchedulePreview } from "./SchedulePreview";
import * as Tabs from "@radix-ui/react-tabs";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const DEFAULT_SLOT_CONFIG = [
  { id: "Morning", slotIndex: 0, label: "08:00 AM - 11:00 AM (Morning)" },
  { id: "Afternoon", slotIndex: 1, label: "01:00 PM - 04:00 PM (Afternoon)" },
  { id: "Evening", slotIndex: 2, label: "05:00 PM - 08:00 PM (Evening)" },
];

import { api } from "../services/api";

export function InstructorDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam === "preferences" || tabParam === "schedule"
      ? tabParam
      : "subjects";

  const {
    subjects,
    isSchedulePublished,
    instructors,
    timeslots,
    updateInstructor,
    activeTerm,
    currentUser,
  } = useAppContext();

  const SLOTS = useMemo(() => {
    if (timeslots.length === 0) return DEFAULT_SLOT_CONFIG;
    const uniqueIndices = Array.from(
      new Set(timeslots.map((t) => t.slotIndex)),
    ).sort((a, b) => a - b);
    return uniqueIndices.map((idx) => {
      const sample = timeslots.find((t) => t.slotIndex === idx);
      const fallback = DEFAULT_SLOT_CONFIG[idx];
      const slotKey = fallback?.id || `Slot ${idx + 1}`;
      const label =
        sample?.startTime && sample?.endTime
          ? `${sample.startTime} - ${sample.endTime}`
          : fallback?.label || slotKey;
      return { id: slotKey, slotIndex: idx, label };
    });
  }, [timeslots]);

  // Dynamic lookup for logged in instructor or fallback
  const currentInstructor: Instructor | undefined =
    instructors.find(
      (inst) =>
        inst.email?.toLowerCase() === currentUser?.email?.toLowerCase() ||
        inst.id === currentUser?.id,
    ) ||
    (currentUser
      ? ({
          id: currentUser.id || "current_instructor",
          name: currentUser.full_name || "Instructor User",
          email: currentUser.email || "instructor@kairos.edu",
          type: "Full-time" as const,
          category: "Specialized Education" as const,
          subjectIds: [],
          preferencesFilled: false,
        } as Instructor)
      : instructors[0]);

  const instructorSubjects = subjects.filter((s) =>
    currentInstructor?.subjectIds.includes(s.id),
  );

  const [preferencesFilled, setPreferencesFilled] = useState(
    currentInstructor?.preferencesFilled || false,
  );

  // Preference UI state
  const [enabledDays, setEnabledDays] = useState<Record<string, boolean>>(
    currentInstructor?.preferences?.workDays || {},
  );
  const renderSlider = (value: number, onChange: (val: number) => void) => {
    const priority =
      value <= 4
        ? { text: "Low Priority", color: "text-green-600 dark:text-green-400" }
        : value <= 7
          ? {
              text: "Medium Priority",
              color: "text-yellow-600 dark:text-yellow-400",
            }
          : { text: "High Priority", color: "text-red-600 dark:text-red-400" };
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
    currentInstructor?.preferences?.weights?.workDays || {
      Monday: 5,
      Tuesday: 5,
      Wednesday: 5,
      Thursday: 5,
      Friday: 5,
    },
  );

  const [enabledTimes, setEnabledTimes] = useState<Record<string, boolean>>(
    currentInstructor?.preferences?.timeOfDay || {},
  );
  const [timePrefs, setTimePrefs] = useState<Record<string, number>>(
    currentInstructor?.preferences?.weights?.timeOfDay || {
      Morning: 5,
      Afternoon: 5,
      Evening: 5,
    },
  );

  const [minGapHours, setMinGapHours] = useState(
    currentInstructor?.preferences?.gapMinimization?.["Minimize Dead Hours"] ||
      false,
  );
  const [gapHoursWeight, setGapHoursWeight] = useState(
    currentInstructor?.preferences?.weights?.gapMinimization?.[
      "Minimize Dead Hours"
    ] || 5,
  );

  const [minGapDays, setMinGapDays] = useState(
    currentInstructor?.preferences?.gapMinimization?.["Minimize Dead Days"] ||
      false,
  );
  const [gapDaysWeight, setGapDaysWeight] = useState(
    currentInstructor?.preferences?.weights?.gapMinimization?.[
      "Minimize Dead Days"
    ] || 5,
  );

  // Sync async hydrated preferences when AppContext resolves
  useEffect(() => {
    if (!currentInstructor) return;
    setPreferencesFilled(currentInstructor.preferencesFilled);
    if (currentInstructor.preferences) {
      setEnabledDays(currentInstructor.preferences.workDays || {});
      setEnabledTimes(currentInstructor.preferences.timeOfDay || {});
      if (currentInstructor.preferences.weights?.workDays) {
        setDayPrefs(currentInstructor.preferences.weights.workDays);
      }
      if (currentInstructor.preferences.weights?.timeOfDay) {
        setTimePrefs(currentInstructor.preferences.weights.timeOfDay);
      }
      setMinGapHours(
        Boolean(
          currentInstructor.preferences.gapMinimization?.["Minimize Dead Hours"],
        ),
      );
      if (
        currentInstructor.preferences.weights?.gapMinimization?.[
          "Minimize Dead Hours"
        ] !== undefined
      ) {
        setGapHoursWeight(
          currentInstructor.preferences.weights.gapMinimization[
            "Minimize Dead Hours"
          ],
        );
      }
    }
  }, [currentInstructor]);

  const handleSavePreferences = async () => {
    if (!currentInstructor) return;
    try {
      if (activeTerm) {
        const dayRatings = DAYS.map((day, idx) => ({
          day: idx,
          score: enabledDays[day] === false ? 1 : (dayPrefs[day] ?? 5),
        }));
        const slotRatings = SLOTS.map((slot) => ({
          slot_id: slot.slotIndex,
          score: enabledTimes[slot.id] === false ? 1 : (timePrefs[slot.id] ?? 5),
        }));
        await api.savePreferences(
          activeTerm.id,
          currentInstructor.id,
          "instructor",
          dayRatings,
          slotRatings,
          minGapHours ? gapHoursWeight : 1,
        );
      }

      updateInstructor(currentInstructor.id, {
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
      toast.success("Preferences and weights saved to solver profile!");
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
            {DAYS.map((day) => (
              <div
                key={day}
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
            ))}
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

  const totalAssignedUnits = instructorSubjects.reduce(
    (sum, s) => sum + (s.units || 0),
    0,
  );

  return (
    <div className="space-y-6 h-full flex flex-col max-w-5xl mx-auto">
      <PageHeader
        title="Instructor Dashboard"
        stageLabel={activeTerm ? `Term: ${activeTerm.name}` : "Faculty Portal"}
        description={`Welcome back, ${currentInstructor?.name || "Instructor"}. Review your teaching load, submit scheduling preferences, and inspect your published timetable.`}
      />

      {/* Quick Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 rounded-2xl shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Qualified Load
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {instructorSubjects.length} Course
              {instructorSubjects.length === 1 ? "" : "s"} ·{" "}
              {totalAssignedUnits} Units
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
            <BookOpen size={16} /> Assigned Subjects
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
          className="flex-1 animate-in fade-in duration-300"
        >
          {isSchedulePublished ? (
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle>Assigned Subjects</CardTitle>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Subjects assigned to you for this term.
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3">
                  {instructorSubjects.map((sub) => (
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
                  {instructorSubjects.length === 0 && (
                    <EmptyState
                      icon={<BookOpen size={20} />}
                      title="No Subjects Assigned"
                      description="Contact an administrator to map qualified teaching subjects to your faculty profile."
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={<BookOpen size={24} />}
              title="Subjects Not Published Yet"
              description="The administration has not yet published official assignments and schedules for the upcoming term. You can still submit your time preferences under Schedule Preferences."
              className="min-h-[320px]"
            />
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
                <SchedulePreview stage="3" isModal={false} />
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={<Calendar size={24} />}
              title="Schedule Not Released Yet"
              description="The administration has not yet published the official class schedule for the upcoming term. Check back after solver optimization finishes."
              className="min-h-[320px]"
            />
          )}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
