import { lazy, Suspense, useState } from "react";
import {
  NavLink,
  Outlet,
  useNavigate,
  useLocation,
  useSearchParams,
  Navigate,
} from "react-router";
import {
  Calendar,
  Users,
  DoorOpen,
  BookOpen,
  Layers,
  LayoutDashboard,
  Menu,
  X,
  LogOut,
  Settings,
  Grid,
  Activity,
  Clock,
  Sliders,
  GraduationCap,
  HelpCircle,
  Sun,
  Moon,
  ChevronRight,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useAppShellState, useAppTheme } from "../context/AppContext";
import {
  loadHelpGuideDrawerModule,
  prefetchHelpGuideDrawer,
  prefetchTabModule,
} from "../routePrefetch";
import { AiAssistantDrawer } from "./AiAssistantDrawer";

const HelpGuideDrawer = lazy(() =>
  loadHelpGuideDrawerModule().then((m) => ({ default: m.HelpGuideDrawer })),
);

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Layout() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [hasMountedGuide, setHasMountedGuide] = useState(false);
  const [hasOpenedGuide, setHasOpenedGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem("kairos_guide_seen") === "1";
    } catch {
      return false;
    }
  });
  const { userRole, currentUser, activeTerm, timetables, isSchedulePublished } =
    useAppShellState();
  const { theme, setTheme } = useAppTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const handleOpenGuide = () => {
    setHasMountedGuide(true);
    setIsGuideOpen(true);
    if (!hasOpenedGuide) {
      setHasOpenedGuide(true);
      try {
        localStorage.setItem("kairos_guide_seen", "1");
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  const displayRoleName =
    userRole === "admin"
      ? "Admin User"
      : userRole === "instructor"
        ? "Instructor Staff"
        : currentUser?.is_irregular
          ? "Irregular Student"
          : "Student Account";
  const userName = currentUser?.full_name || displayRoleName;

  const token =
    typeof window !== "undefined" ? localStorage.getItem("kairos_token") : null;

  if (!token) {
    const fullPath = location.pathname + location.search;
    return (
      <Navigate
        to={`/auth/login?redirect=${encodeURIComponent(fullPath)}`}
        replace
      />
    );
  }

  const currentTab = searchParams.get("tab") || "terms";

  const STAGE2_TABS = new Set([
    "instances",
    "sections",
    "room-blocked",
    "instructor-availability",
    "subject-adjustments",
    "preferences-analytics",
  ]);
  const STAGE3_TABS = new Set(["canvas", "telemetry", "weights", "rerun"]);

  // Build stage-consistent dashboard tab URLs while stripping stale sub-view parameters.
  const buildTabPath = (tabName: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", tabName);
    params.delete("rosterTab");
    params.delete("studentId");
    params.delete("sectionId");

    if (STAGE3_TABS.has(tabName)) {
      if (!params.get("termId") && activeTerm?.id) {
        params.set("termId", activeTerm.id);
        params.set("term", activeTerm.name);
      }
    } else if (STAGE2_TABS.has(tabName)) {
      params.delete("instanceId");
      if (!params.get("termId") && activeTerm?.id) {
        params.set("termId", activeTerm.id);
        params.set("term", activeTerm.name);
      }
    } else if (tabName !== "settings") {
      params.delete("instanceId");
      params.delete("termId");
      params.delete("term");
    }
    return `/dashboard?${params.toString()}`;
  };

  const searchTermId = searchParams.get("termId");
  const searchInstanceId = searchParams.get("instanceId");

  let currentStage: "screen1" | "screen2" | "screen3" = "screen1";
  if (
    ["canvas", "telemetry", "weights", "rerun"].includes(currentTab) ||
    (currentTab === "settings" && searchInstanceId)
  ) {
    currentStage = "screen3";
  } else if (
    [
      "instances",
      "sections",
      "room-blocked",
      "instructor-availability",
      "subject-adjustments",
      "preferences-analytics",
    ].includes(currentTab) ||
    (currentTab === "settings" && searchTermId)
  ) {
    currentStage = "screen2";
  }

  // Screen 1: Institutional Level Nav Items
  const screen1NavItems = [
    {
      tab: "terms",
      path: buildTabPath("terms"),
      icon: Calendar,
      label: "Academic Terms",
    },
    {
      tab: "rooms",
      path: buildTabPath("rooms"),
      icon: DoorOpen,
      label: "Rooms & Spaces",
    },
    {
      tab: "subjects",
      path: buildTabPath("subjects"),
      icon: BookOpen,
      label: "Curriculum & Subjects",
    },
    {
      tab: "instructors",
      path: buildTabPath("instructors"),
      icon: Users,
      label: "Instructors",
    },
    {
      tab: "students",
      path: buildTabPath("students"),
      icon: GraduationCap,
      label: "Students",
    },
    {
      tab: "modalities",
      path: buildTabPath("modalities"),
      icon: Layers,
      label: "Modalities",
    },
    {
      tab: "timeslots",
      path: buildTabPath("timeslots"),
      icon: Clock,
      label: "Timeslots & Schedule",
    },
  ];

  // Screen 2: Per-Term Level Nav Items
  const screen2NavItems = [
    {
      tab: "instances",
      path: buildTabPath("instances"),
      icon: Layers,
      label: "Creation Instances",
    },
    {
      tab: "sections",
      path: buildTabPath("sections"),
      icon: Users,
      label: "Cohorts & Sections",
    },
    {
      tab: "room-blocked",
      path: buildTabPath("room-blocked"),
      icon: DoorOpen,
      label: "Room Blocked Slots",
    },
    {
      tab: "instructor-availability",
      path: buildTabPath("instructor-availability"),
      icon: Users,
      label: "Instructor Availability",
    },
    {
      tab: "subject-adjustments",
      path: buildTabPath("subject-adjustments"),
      icon: BookOpen,
      label: "Subject Adjustments",
    },
    {
      tab: "preferences-analytics",
      path: buildTabPath("preferences-analytics"),
      icon: Sliders,
      label: "Preference Analytics",
    },
  ];

  // Screen 3: Timetable Canvas & Solver Nav Items
  const viewedTimetable = searchInstanceId
    ? timetables.find((t) => t.id === searchInstanceId)
    : timetables.find((t) => t.isActive);
  const isViewedPublished = searchInstanceId
    ? Boolean(viewedTimetable?.isActive)
    : isSchedulePublished;

  const screen3NavItems = [
    {
      tab: "canvas",
      path: buildTabPath("canvas"),
      icon: isViewedPublished ? Calendar : Grid,
      label: isViewedPublished ? "View Timetable" : "Timetable Canvas",
    },
    {
      tab: "telemetry",
      path: buildTabPath("telemetry"),
      icon: Activity,
      label: "Solver Telemetry",
    },
  ];

  const isIrregularStudent =
    userRole === "student" && Boolean(currentUser?.is_irregular);

  const userNavItems = [
    {
      tab: "terms",
      path: buildTabPath("terms"),
      icon: isIrregularStudent ? BookOpen : LayoutDashboard,
      label: isIrregularStudent ? "Enroll Subjects" : "Dashboard",
    },
    {
      tab: "preferences",
      path: buildTabPath("preferences"),
      icon: Settings,
      label: "Preferences",
    },
    {
      tab: "schedule",
      path: buildTabPath("schedule"),
      icon: Calendar,
      label: "My Schedule",
    },
  ];

  const handleSignOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    localStorage.removeItem("kairos_token");
    navigate("/auth/login");
  };

  return (
    <div className="flex h-screen bg-[#F8FAFC] dark:bg-[#090D16] font-sans text-slate-900 dark:text-slate-100 transition-colors">
      {/* Mobile Sidebar Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Vertical Sidebar (260px) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 transform bg-white dark:bg-[#0E1627] border-r border-slate-200 dark:border-[#1E2E4A] transition-transform duration-200 ease-in-out lg:relative lg:translate-x-0 flex flex-col justify-between overflow-y-auto overscroll-contain",
          isMobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div>
          {/* Header & Logo */}
          <div className="flex items-center justify-between px-6 h-16 border-b border-slate-200 dark:border-[#1E2E4A]">
            <div className="flex items-center select-none font-black text-xl tracking-widest">
              <span className="text-slate-900 dark:text-slate-100">K</span>
              <span className="text-[#155DFC]">AI</span>
              <span className="text-slate-900 dark:text-slate-100">ROS</span>
            </div>
            <button
              className="lg:hidden p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#0B1220]"
              onClick={() => setIsMobileOpen(false)}
            >
              <X size={20} />
            </button>
          </div>

          {/* Navigation Links Grouped strictly by Active Screen Stage */}
          <nav className="p-4 space-y-4">
            {userRole === "admin" ? (
              <>
                {/* Mobile Compact Workflow Stage Switcher */}
                <div className="md:hidden grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1220] p-1 border border-slate-200 dark:border-[#1E2E4A]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileOpen(false);
                      navigate(buildTabPath("terms"));
                    }}
                    className={cn(
                      "cursor-pointer py-1.5 rounded-lg text-[11px] font-semibold transition-colors",
                      currentStage === "screen1"
                        ? "bg-white text-[#155DFC] shadow-xs dark:bg-[#111A2E] dark:text-[#38BDF8]"
                        : "text-slate-600 dark:text-slate-400",
                    )}
                  >
                    1. Master
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileOpen(false);
                      navigate(buildTabPath("instances"));
                    }}
                    className={cn(
                      "cursor-pointer py-1.5 rounded-lg text-[11px] font-semibold transition-colors",
                      currentStage === "screen2"
                        ? "bg-white text-[#155DFC] shadow-xs dark:bg-[#111A2E] dark:text-[#38BDF8]"
                        : "text-slate-600 dark:text-slate-400",
                    )}
                  >
                    2. Term
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileOpen(false);
                      navigate(buildTabPath("canvas"));
                    }}
                    className={cn(
                      "cursor-pointer py-1.5 rounded-lg text-[11px] font-semibold transition-colors",
                      currentStage === "screen3"
                        ? "bg-white text-[#155DFC] shadow-xs dark:bg-[#111A2E] dark:text-[#38BDF8]"
                        : "text-slate-600 dark:text-slate-400",
                    )}
                  >
                    3. Solver
                  </button>
                </div>

                {/* SCREEN 1: INSTITUTIONAL LEVEL SIDEBAR */}
                {currentStage === "screen1" && (
                  <div>
                    <div className="px-3 py-1 text-[10px] font-extrabold text-[#155DFC] dark:text-[#38BDF8] tracking-wider uppercase">
                      Institutional Scope
                    </div>
                    <div className="space-y-1 mt-2">
                      {screen1NavItems.map((item) => {
                        const isActive = currentTab === item.tab;
                        return (
                          <NavLink
                            key={item.tab}
                            to={item.path}
                            onClick={() => setIsMobileOpen(false)}
                            onMouseEnter={() => prefetchTabModule(item.tab)}
                            onFocus={() => prefetchTabModule(item.tab)}
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors",
                              isActive
                                ? "bg-[#155DFC] text-white shadow-md font-semibold"
                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#0B1220] dark:hover:text-slate-200",
                            )}
                          >
                            <item.icon size={16} />
                            {item.label}
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* SCREEN 2: PER-TERM DATA SIDEBAR */}
                {currentStage === "screen2" && (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileOpen(false);
                        navigate(buildTabPath("terms"));
                      }}
                      className="cursor-pointer w-full flex items-center gap-1.5 px-3 py-1.5 mb-2 text-xs font-bold text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors"
                    >
                      <span>← Back to Terms</span>
                    </button>
                    <div className="px-3 py-1 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 tracking-wider uppercase">
                      Per-Term Scope
                    </div>
                    <div className="space-y-1 mt-2">
                      {screen2NavItems.map((item) => {
                        const isActive = currentTab === item.tab;
                        return (
                          <NavLink
                            key={item.tab}
                            to={item.path}
                            onClick={() => setIsMobileOpen(false)}
                            onMouseEnter={() => prefetchTabModule(item.tab)}
                            onFocus={() => prefetchTabModule(item.tab)}
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors",
                              isActive
                                ? "bg-[#155DFC] text-white shadow-md font-semibold"
                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#0B1220] dark:hover:text-slate-200",
                            )}
                          >
                            <item.icon size={16} />
                            {item.label}
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* SCREEN 3: TIMETABLE & SOLVER SIDEBAR */}
                {currentStage === "screen3" && (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileOpen(false);
                        navigate(buildTabPath("instances"));
                      }}
                      onMouseEnter={() => prefetchTabModule("instances")}
                      onFocus={() => prefetchTabModule("instances")}
                      className="cursor-pointer w-full flex items-center gap-1.5 px-3 py-1.5 mb-2 text-xs font-bold text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors"
                    >
                      <span>← Back to Term Instances</span>
                    </button>
                    <div className="px-3 py-1 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 tracking-wider uppercase">
                      Draft Timetable Scope
                    </div>
                    <div className="space-y-1 mt-2">
                      {screen3NavItems.map((item) => {
                        const isActive = currentTab === item.tab;
                        return (
                          <NavLink
                            key={item.tab}
                            to={item.path}
                            onClick={() => setIsMobileOpen(false)}
                            onMouseEnter={() => prefetchTabModule(item.tab)}
                            onFocus={() => prefetchTabModule(item.tab)}
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors",
                              isActive
                                ? "bg-[#155DFC] text-white shadow-md font-semibold"
                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#0B1220] dark:hover:text-slate-200",
                            )}
                          >
                            <item.icon size={16} />
                            {item.label}
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              userNavItems.map((item) => {
                const isActive = currentTab === item.tab;
                return (
                  <NavLink
                    key={item.tab}
                    to={item.path}
                    onClick={() => setIsMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors",
                      isActive
                        ? "bg-[#155DFC] text-white shadow-md font-semibold"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#0B1220] dark:hover:text-slate-200",
                    )}
                  >
                    <item.icon size={16} />
                    {item.label}
                  </NavLink>
                );
              })
            )}
          </nav>
        </div>

        {/* Bottom Anchored User Settings Card */}
        <div className="p-4 border-t border-slate-200 dark:border-[#1E2E4A] bg-slate-50/50 dark:bg-[#0B1220]/50">
          <div
            onClick={() => {
              setIsMobileOpen(false);
              navigate(buildTabPath("settings"));
            }}
            onMouseEnter={() => prefetchTabModule("settings")}
            className={cn(
              "flex items-center justify-between p-2.5 rounded-xl border transition-colors group shadow-sm cursor-pointer",
              currentTab === "settings"
                ? "bg-blue-50 dark:bg-blue-950/40 border-[#155DFC] dark:border-[#38BDF8] text-[#155DFC] dark:text-[#38BDF8]"
                : "bg-slate-100 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] hover:bg-slate-200/70 dark:hover:bg-[#1E2E4A]/80",
            )}
            title="Open Account & Appearance Settings"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="p-1.5 rounded-lg bg-slate-200 dark:bg-[#1E2E4A] text-slate-600 dark:text-slate-300 group-hover:text-[#155DFC] dark:group-hover:text-[#38BDF8] transition-colors shrink-0">
                <Settings size={15} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-[#155DFC] dark:group-hover:text-[#38BDF8] transition-colors">
                  {userName}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  Settings &amp; Preferences
                </p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-slate-200 dark:hover:text-red-400 dark:hover:bg-[#111A2E] transition-colors ml-1 shrink-0"
              title="Sign Out"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header (Single-row, compact, accessible controls) */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 px-4 sm:px-6 bg-white dark:bg-[#111A2E] border-b border-slate-200 dark:border-[#1E2E4A]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden cursor-pointer p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#0B1220] shrink-0"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {userRole === "admin"
                    ? currentStage === "screen1"
                      ? "Institutional Master Workspace"
                      : currentStage === "screen2"
                        ? "Per-Term Operational Setup"
                        : "Timetable Solver Instance"
                    : userRole === "instructor"
                      ? "Faculty Teaching Portal"
                      : "Student Schedule Portal"}
                </h2>
                {activeTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      if (userRole === "admin") navigate(buildTabPath("terms"));
                    }}
                    title={
                      userRole === "admin"
                        ? "Manage academic terms"
                        : `Active Term: ${activeTerm.name}`
                    }
                    className={cn(
                      "hidden sm:inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#155DFC] dark:border-blue-800/50 dark:bg-blue-950/40 dark:text-[#38BDF8] shrink-0",
                      userRole === "admin"
                        ? "cursor-pointer hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                        : "cursor-default",
                    )}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span className="truncate max-w-[140px]">
                      {activeTerm.name}
                    </span>
                  </button>
                )}
              </div>
              {activeTerm && (
                <p className="sm:hidden text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Term:{" "}
                  <span className="text-[#155DFC] dark:text-[#38BDF8] font-semibold">
                    {activeTerm.name}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Interactive 3-Stage Workflow Stepper (Admin Desktop) */}
            {userRole === "admin" && (
              <nav
                aria-label="Admin workflow stages"
                className="hidden md:flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1220] p-1 border border-slate-200 dark:border-[#1E2E4A]"
              >
                <button
                  type="button"
                  onClick={() => navigate(buildTabPath("terms"))}
                  onMouseEnter={() => prefetchTabModule("terms")}
                  onFocus={() => prefetchTabModule("terms")}
                  className={cn(
                    "cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors",
                    currentStage === "screen1"
                      ? "bg-white text-[#155DFC] shadow-xs dark:bg-[#111A2E] dark:text-[#38BDF8]"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200",
                  )}
                >
                  1. Master
                </button>
                <ChevronRight
                  size={12}
                  className="text-slate-400 dark:text-slate-600 shrink-0"
                />
                <button
                  type="button"
                  onClick={() => navigate(buildTabPath("instances"))}
                  onMouseEnter={() => prefetchTabModule("instances")}
                  onFocus={() => prefetchTabModule("instances")}
                  className={cn(
                    "cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors",
                    currentStage === "screen2"
                      ? "bg-white text-[#155DFC] shadow-xs dark:bg-[#111A2E] dark:text-[#38BDF8]"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200",
                  )}
                >
                  2. Term
                </button>
                <ChevronRight
                  size={12}
                  className="text-slate-400 dark:text-slate-600 shrink-0"
                />
                <button
                  type="button"
                  onClick={() => navigate(buildTabPath("canvas"))}
                  onMouseEnter={() => prefetchTabModule("canvas")}
                  onFocus={() => prefetchTabModule("canvas")}
                  className={cn(
                    "cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors",
                    currentStage === "screen3"
                      ? "bg-white text-[#155DFC] shadow-xs dark:bg-[#111A2E] dark:text-[#38BDF8]"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200",
                  )}
                >
                  3. Solver
                </button>
              </nav>
            )}

            {/* Quick Theme Switch */}
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-300 dark:hover:bg-[#1E2E4A] dark:hover:text-white transition-colors"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Primary Top-Header System Tutorial Button */}
            <button
              type="button"
              onClick={handleOpenGuide}
              onMouseEnter={() => prefetchHelpGuideDrawer()}
              onFocus={() => prefetchHelpGuideDrawer()}
              onPointerDown={() => prefetchHelpGuideDrawer()}
              aria-label="Open Kairos System Guide and Tutorial"
              title="Open System Guide & Interactive Tutorial"
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-semibold transition-colors",
                !hasOpenedGuide
                  ? "border-[#155DFC]/60 bg-blue-50 text-[#155DFC] shadow-xs hover:bg-blue-100 dark:border-[#38BDF8]/50 dark:bg-blue-950/40 dark:text-[#38BDF8] dark:hover:bg-blue-900/50"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 dark:hover:bg-[#1E2E4A]",
              )}
            >
              <HelpCircle size={16} className="shrink-0" />
              <span className="hidden sm:inline">Guide</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto kairos-scroll p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl w-full min-w-0">
            <Outlet />
          </div>
        </div>
      </main>

      {hasMountedGuide && (
        <Suspense fallback={null}>
          <HelpGuideDrawer
            open={isGuideOpen}
            onOpenChange={setIsGuideOpen}
            buildTabPath={buildTabPath}
          />
        </Suspense>
      )}

      <AiAssistantDrawer userRole={userRole} activeTermId={activeTerm?.id} />
    </div>
  );
}
