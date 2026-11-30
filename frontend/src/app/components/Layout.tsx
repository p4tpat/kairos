import { useState } from "react";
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
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useAppContext } from "../context/AppContext";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Layout() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { userRole, currentUser, activeTerm, isSchedulePublished } =
    useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const displayRoleName =
    userRole === "admin"
      ? "Admin User"
      : userRole === "instructor"
        ? "Instructor Staff"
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

  // Helper to switch tab while preserving all active search params (termId, term, instanceId, etc.)
  const buildTabPath = (tabName: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", tabName);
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
      label: "Cohorts & Students",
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
  const screen3NavItems = [
    {
      tab: "canvas",
      path: buildTabPath("canvas"),
      icon: isSchedulePublished ? Calendar : Grid,
      label: isSchedulePublished ? "View Timetable" : "Timetable Canvas",
    },
    {
      tab: "telemetry",
      path: buildTabPath("telemetry"),
      icon: Activity,
      label: "Solver Telemetry",
    },
  ];

  const userNavItems = [
    {
      tab: "terms",
      path: buildTabPath("terms"),
      icon: LayoutDashboard,
      label: "Dashboard",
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
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Vertical Sidebar (260px) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 transform bg-white dark:bg-[#111A2E] border-r border-slate-200 dark:border-[#1E2E4A] transition-all duration-200 ease-in-out lg:relative lg:translate-x-0 flex flex-col justify-between overflow-y-auto",
          isMobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div>
          {/* Header & Logo */}
          <div className="flex items-center justify-between px-6 h-18 border-b border-slate-200 dark:border-[#1E2E4A]">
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
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all",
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
                      onClick={() => navigate("/dashboard?tab=terms")}
                      className="w-full flex items-center gap-1.5 px-3 py-1.5 mb-2 text-xs font-bold text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors"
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
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all",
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
                      onClick={() => navigate("/dashboard?tab=instances")}
                      className="w-full flex items-center gap-1.5 px-3 py-1.5 mb-2 text-xs font-bold text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors"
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
                            className={cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all",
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
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all",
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
            className={cn(
              "flex items-center justify-between p-2.5 rounded-xl border transition-all group shadow-sm cursor-pointer",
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
        {/* Top Header (Mobile & Title Context) */}
        <header className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-white dark:bg-[#111A2E] border-b border-slate-200 dark:border-[#1E2E4A]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#0B1220] shrink-0"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentStage === "screen1"
                  ? "Institutional Master Workspace"
                  : currentStage === "screen2"
                    ? "Per-Term Operational Setup"
                    : "Timetable Solver Instance"}
              </h2>
              {activeTerm && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Active Term:{" "}
                  <span className="text-[#155DFC] dark:text-[#38BDF8] font-semibold">
                    {activeTerm.name}
                  </span>
                </p>
              )}
            </div>
          </div>
          <div
            className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1E2E4A] shrink-0"
            title="Pipeline workflow: Stage 1 (Institutional Master Data) -> Stage 2 (Per-Term Setup) -> Stage 3 (Timetable Solver Instance)"
          >
            <span
              className={
                currentStage === "screen1"
                  ? "text-[#155DFC] dark:text-[#38BDF8]"
                  : ""
              }
            >
              1. Master
            </span>
            <span className="text-slate-400">→</span>
            <span
              className={
                currentStage === "screen2"
                  ? "text-[#155DFC] dark:text-[#38BDF8]"
                  : ""
              }
            >
              2. Term
            </span>
            <span className="text-slate-400">→</span>
            <span
              className={
                currentStage === "screen3"
                  ? "text-[#155DFC] dark:text-[#38BDF8]"
                  : ""
              }
            >
              3. Solver
            </span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl w-full">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
