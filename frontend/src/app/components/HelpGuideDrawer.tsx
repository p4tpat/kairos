import { memo, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Cpu,
  DoorOpen,
  GraduationCap,
  Grid,
  HelpCircle,
  Layers,
  Lock,
  MousePointerClick,
  Sliders,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { useAppContext } from "../context/AppContext";
import { cn } from "./ui/utils";

interface HelpGuideDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buildTabPath: (tabName: string) => string;
}

interface ChecklistStep {
  title: string;
  description: string;
  tab: string;
  countLabel: string;
  isReady: boolean;
  icon: LucideIcon;
}

/**
 * Non-blocking slide-over System Tutorial & Workflow Reference drawer.
 */
export const HelpGuideDrawer = memo(function HelpGuideDrawer({
  open,
  onOpenChange,
  buildTabPath,
}: HelpGuideDrawerProps) {
  const navigate = useNavigate();
  const {
    userRole,
    terms,
    activeTerm,
    modalities,
    rooms,
    subjects,
    instructors,
    timeslots,
    sections,
    students,
    timetables,
    isSchedulePublished,
  } = useAppContext();

  const defaultTab = userRole === "admin" ? "workflow" : "portals";
  const [activeGuideTab, setActiveGuideTab] = useState(defaultTab);

  useEffect(() => {
    setActiveGuideTab(userRole === "admin" ? "workflow" : "portals");
  }, [userRole]);

  const jumpTo = (tab: string) => {
    onOpenChange(false);
    navigate(buildTabPath(tab));
  };

  const stage1Steps = useMemo<ChecklistStep[]>(
    () => [
      {
        title: "1. Academic Terms",
        description:
          "Create terms and mark one Active Term as your working context.",
        tab: "terms",
        countLabel: `${terms.length} term${terms.length === 1 ? "" : "s"}`,
        isReady: Boolean(activeTerm),
        icon: Calendar,
      },
      {
        title: "2. Modalities & Timeslots",
        description:
          "Define room compatibility modes (Lecture/Lab) and weekly time blocks.",
        tab: "timeslots",
        countLabel: `${modalities.length} mod · ${timeslots.length} slots`,
        isReady: modalities.length > 0 && timeslots.length > 0,
        icon: Clock,
      },
      {
        title: "3. Rooms & Spaces",
        description:
          "Register physical classrooms, labs, and gyms matched to modalities.",
        tab: "rooms",
        countLabel: `${rooms.length} room${rooms.length === 1 ? "" : "s"}`,
        isReady: rooms.length > 0,
        icon: DoorOpen,
      },
      {
        title: "4. Curriculum & Subjects",
        description: "Add courses, units, and enroll target student cohorts.",
        tab: "subjects",
        countLabel: `${subjects.length} subject${subjects.length === 1 ? "" : "s"}`,
        isReady: subjects.length > 0,
        icon: BookOpen,
      },
      {
        title: "5. Instructors & Qualifications",
        description:
          "Add faculty, provision onboarding links, set max units, and assign eligible subjects.",
        tab: "instructors",
        countLabel: `${instructors.length} instructor${instructors.length === 1 ? "" : "s"}`,
        isReady:
          instructors.length > 0 &&
          instructors.some((inst) => inst.subjectIds.length > 0),
        icon: Users,
      },
      {
        title: "6. Students & Portal Accounts",
        description:
          "Manage master student profiles, Regular vs. Irregular status, and Brevo portal invitations.",
        tab: "students",
        countLabel: `${students.length} student${students.length === 1 ? "" : "s"}`,
        isReady: students.length > 0,
        icon: GraduationCap,
      },
    ],
    [
      terms.length,
      activeTerm,
      modalities.length,
      timeslots.length,
      rooms.length,
      subjects.length,
      instructors,
      students.length,
    ],
  );

  const stage2Steps = useMemo<ChecklistStep[]>(
    () => [
      {
        title: "7. Cohorts & Section Placement",
        description:
          "Create classroom sections, enroll regular Stage 1 students, and manage irregular loads (max 8 subjects).",
        tab: "sections",
        countLabel: `${sections.filter((s) => !s.name.startsWith("IRR-")).length} section${sections.filter((s) => !s.name.startsWith("IRR-")).length === 1 ? "" : "s"} · ${students.filter((s) => s.sectionId || s.isIrregular).length} placed`,
        isReady: sections.length > 0,
        icon: GraduationCap,
      },
      {
        title: "8. Availability & Blocks (Optional)",
        description:
          "Block unavailable room or faculty timeslots and review preference submissions.",
        tab: "room-blocked",
        countLabel: activeTerm ? activeTerm.name : "No term",
        isReady: Boolean(activeTerm),
        icon: Sliders,
      },
    ],
    [sections.length, students, activeTerm],
  );

  const stage3Steps = useMemo<ChecklistStep[]>(
    () => [
      {
        title: "9. Run AI Solver & Telemetry",
        description:
          "Tune preference weights and run the C++23 optimizer until Hard Violations reach 0.",
        tab: "telemetry",
        countLabel: `${timetables.length} draft${timetables.length === 1 ? "" : "s"}`,
        isReady: timetables.length > 0,
        icon: Activity,
      },
      {
        title: "10. Inspect Canvas & Publish",
        description:
          "Review classes, drag-and-drop tweaks, pin fixed classes, then Publish Schedule.",
        tab: "canvas",
        countLabel: isSchedulePublished ? "Published" : "Draft Mode",
        isReady: isSchedulePublished,
        icon: Grid,
      },
    ],
    [timetables.length, isSchedulePublished],
  );

  const renderStepList = (steps: ChecklistStep[]) => (
    <div className="space-y-2">
      {steps.map((step) => {
        const Icon = step.icon;
        return (
          <div
            key={step.title}
            className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#1E2E4A] dark:bg-[#0B1220]/70"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {step.isReady ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {step.title}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200 dark:bg-[#111A2E] dark:text-slate-300 dark:border-[#1E2E4A]">
                    <Icon size={10} />
                    {step.countLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {step.description}
                </p>
              </div>
            </div>
            {userRole === "admin" && (
              <button
                type="button"
                onClick={() => jumpTo(step.tab)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#155DFC] hover:bg-blue-100 dark:border-blue-800/50 dark:bg-blue-950/40 dark:text-[#38BDF8] dark:hover:bg-blue-900/50 transition-colors"
              >
                Open
                <ArrowRight size={11} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl p-0 flex flex-col bg-white dark:bg-[#111A2E] border-l border-slate-200 dark:border-[#1E2E4A]"
      >
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-slate-200 dark:border-[#1E2E4A] pr-12">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#155DFC] border border-blue-200/70 dark:bg-[#0B1220] dark:text-[#38BDF8] dark:border-[#1E2E4A]">
              <HelpCircle size={17} />
            </div>
            <div>
              <SheetTitle className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kairos System Guide
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-500 dark:text-slate-400">
                Interactive walkthrough for setup, AI scheduling, pinning, and
                role portals.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto kairos-scroll px-6 py-5 space-y-5">
          <Tabs value={activeGuideTab} onValueChange={setActiveGuideTab}>
            <TabsList className="grid w-full grid-cols-3 bg-slate-100 dark:bg-[#0B1220] p-1 rounded-xl border border-slate-200 dark:border-[#1E2E4A] h-auto">
              <TabsTrigger
                value="workflow"
                className="text-xs py-1.5 rounded-lg data-[state=active]:bg-[#155DFC] data-[state=active]:text-white cursor-pointer"
              >
                3-Stage Setup
              </TabsTrigger>
              <TabsTrigger
                value="canvas"
                className="text-xs py-1.5 rounded-lg data-[state=active]:bg-[#155DFC] data-[state=active]:text-white cursor-pointer"
              >
                Canvas &amp; AI
              </TabsTrigger>
              <TabsTrigger
                value="portals"
                className="text-xs py-1.5 rounded-lg data-[state=active]:bg-[#155DFC] data-[state=active]:text-white cursor-pointer"
              >
                Role Portals
              </TabsTrigger>
            </TabsList>

            <TabsContent value="workflow" className="mt-4 space-y-5">
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-3.5 text-xs text-slate-700 dark:border-blue-800/40 dark:bg-[#0B1220] dark:text-slate-300">
                <p className="font-semibold text-[#155DFC] dark:text-[#38BDF8] flex items-center gap-1.5">
                  <Layers size={14} />
                  Recommended Setup Order
                </p>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                  Complete <strong>Stage 1 (Master)</strong> once for your
                  institution, configure <strong>Stage 2 (Per-Term)</strong>{" "}
                  constraints and student/faculty preferences, then generate and
                  publish schedules in <strong>Stage 3 (Solver)</strong>.
                </p>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Stage 1 — Institutional Master Data
                </h4>
                {renderStepList(stage1Steps)}
              </div>

              <div className="space-y-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Stage 2 — Active Term Operations
                </h4>
                {renderStepList(stage2Steps)}
              </div>

              <div className="space-y-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Stage 3 — Optimization &amp; Publishing
                </h4>
                {renderStepList(stage3Steps)}
              </div>
            </TabsContent>

            <TabsContent value="canvas" className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/80 dark:bg-[#0B1220] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Cpu
                    size={15}
                    className="text-[#155DFC] dark:text-[#38BDF8]"
                  />
                  Understanding Solver Metrics
                </div>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <li>
                    <strong className="text-slate-900 dark:text-slate-200">
                      Hard Violations (must reach 0):
                    </strong>{" "}
                    Represents double-booked rooms, instructors, student
                    sections, missing qualifications, or exceeded faculty unit
                    limits. Conflict-free schedules only persist to the active
                    timetable table when violations are{" "}
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      0
                    </span>
                    .
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-200">
                      Best Energy (lower is better):
                    </strong>{" "}
                    Weighted soft-constraint penalty balancing instructor
                    preferences, student gap minimization, room consistency, and
                    workload balance.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-200">
                      What if Hard Violations &gt; 0?
                    </strong>{" "}
                    Check that every enrolled subject has at least one qualified
                    instructor, sufficient matching rooms, and enough unblocked
                    timeslots.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/80 dark:bg-[#0B1220] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <MousePointerClick
                    size={15}
                    className="text-[#155DFC] dark:text-[#38BDF8]"
                  />
                  Interactive Timetable Canvas Actions
                </div>
                <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <Lock
                      size={14}
                      className="mt-0.5 shrink-0 text-amber-500"
                    />
                    <span>
                      <strong className="text-slate-900 dark:text-slate-200">
                        Pinning &amp; Guided Rerun:
                      </strong>{" "}
                      Click the Lock icon (or use the card{" "}
                      <code className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-[#111A2E]">
                        ⋯
                      </code>{" "}
                      menu) to pin classes in amber. Clicking{" "}
                      <strong>Guided Rerun</strong> freezes pinned slots and
                      re-solves everything else around them.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Grid
                      size={14}
                      className="mt-0.5 shrink-0 text-[#155DFC] dark:text-[#38BDF8]"
                    />
                    <span>
                      <strong className="text-slate-900 dark:text-slate-200">
                        Drag, Assign &amp; Inspect:
                      </strong>{" "}
                      Drag cards across cells to move or swap timeslots cleanly.
                      Click <strong>+ Empty Slot</strong> to place a class
                      manually, or switch between Cohort, Room, and Instructor
                      perspectives above the grid.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles
                      size={14}
                      className="mt-0.5 shrink-0 text-emerald-500"
                    />
                    <span>
                      <strong className="text-slate-900 dark:text-slate-200">
                        Drafts vs. Publish:
                      </strong>{" "}
                      Use <strong>Clone Draft</strong> to experiment safely,
                      then click <strong>Publish Schedule</strong> to make the
                      timetable visible to Instructors and Students.
                    </span>
                  </li>
                </ul>
              </div>
            </TabsContent>

            <TabsContent value="portals" className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/80 dark:bg-[#0B1220] p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Instructor &amp; Student Experience
                </h4>
                <ol className="list-decimal list-inside space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <li>
                    <strong className="text-slate-900 dark:text-slate-200">
                      Review Courses / Enroll Subjects:
                    </strong>{" "}
                    Regular students see their section&apos;s enrolled subjects
                    on the Dashboard tab. Irregular students get an{" "}
                    <strong>Enroll Subjects</strong> tab to pick up to{" "}
                    <strong>8 subjects per term</strong> before the schedule is
                    published.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-200">
                      Submit Preferences Before Solving:
                    </strong>{" "}
                    Open the <strong>Preferences</strong> tab, toggle preferred
                    days/timeslots, adjust priority sliders, and click{" "}
                    <strong>Save Preferences</strong> so the AI solver weighs
                    your input.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-200">
                      View Published Timetable:
                    </strong>{" "}
                    Once the Administrator finishes optimization and publishes
                    the active term schedule, your personalized timetable
                    appears in <strong>My Schedule</strong>.
                  </li>
                </ol>
                {userRole !== "admin" && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => jumpTo("preferences")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#155DFC] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 transition-colors"
                    >
                      Go to Preferences
                      <ArrowRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpTo("schedule")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-200 dark:hover:bg-[#1E2E4A] transition-colors"
                    >
                      View My Schedule
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0B1220] p-3.5 text-xs text-slate-500 dark:text-slate-400">
                <strong className="text-slate-800 dark:text-slate-200">
                  Tip:
                </strong>{" "}
                Switch between Dark and Light appearance anytime using the theme
                button in the top header bar, or manage your password under{" "}
                <span
                  className={cn(
                    "font-semibold text-[#155DFC] dark:text-[#38BDF8]",
                  )}
                >
                  Settings &amp; Preferences
                </span>
                .
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
});
