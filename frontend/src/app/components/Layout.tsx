import { useState } from "react";
import {
  NavLink,
  Outlet,
  useNavigate,
  useLocation,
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
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useAppContext } from "../context/AppContext";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Layout() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { userRole, currentUser, activeTerm } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();

  const userName = currentUser?.full_name || `${userRole} User`;
  const userEmail = currentUser?.email || `${userRole}@kairos.edu`;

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

  const currentTab = new URLSearchParams(location.search).get("tab") || "terms";

  const adminNavItems = [
    {
      tab: "terms",
      path: "/dashboard?tab=terms",
      icon: Calendar,
      label: "Academic Terms",
    },
    {
      tab: "rooms",
      path: "/dashboard?tab=rooms",
      icon: DoorOpen,
      label: "Rooms & Spaces",
    },
    {
      tab: "subjects",
      path: "/dashboard?tab=subjects",
      icon: BookOpen,
      label: "Curriculum & Subjects",
    },
    {
      tab: "instructors",
      path: "/dashboard?tab=instructors",
      icon: Users,
      label: "Instructors",
    },
    {
      tab: "modalities",
      path: "/dashboard?tab=modalities",
      icon: Layers,
      label: "Modalities",
    },
    {
      tab: "sections",
      path: "/dashboard?tab=sections",
      icon: Users,
      label: "Cohorts & Students",
    },
  ];

  const userNavItems = [
    {
      tab: "terms",
      path: "/dashboard?tab=terms",
      icon: LayoutDashboard,
      label: "Dashboard",
    },
    {
      tab: "preferences",
      path: "/dashboard?tab=preferences",
      icon: Settings,
      label: "Preferences",
    },
    {
      tab: "preview",
      path: "/schedule-preview",
      icon: Calendar,
      label: "Schedule Preview",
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
          "fixed inset-y-0 left-0 z-50 w-64 transform bg-white dark:bg-[#111A2E] border-r border-slate-200 dark:border-[#1E2E4A] transition-all duration-200 ease-in-out lg:relative lg:translate-x-0 flex flex-col justify-between",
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

          {/* Navigation Links */}
          <nav className="p-4 space-y-1">
            {userRole === "admin" ? (
              <>
                <div className="px-3 py-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">
                  Institutional Master
                </div>
                {adminNavItems.map((item) => {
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

        {/* Bottom Anchored User Profile Card (Clickable to Settings via ?tab=settings) */}
        <div className="p-4 border-t border-slate-200 dark:border-[#1E2E4A] bg-slate-50/50 dark:bg-[#0B1220]/50">
          <div
            onClick={() => {
              setIsMobileOpen(false);
              navigate("/dashboard?tab=settings");
            }}
            className={cn(
              "flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all group shadow-sm cursor-pointer",
              currentTab === "settings"
                ? "bg-slate-200 dark:bg-[#1E2E4A] border-slate-300 dark:border-blue-500/40"
                : "bg-slate-100 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] hover:bg-slate-200/70 dark:hover:bg-[#1E2E4A]/80",
            )}
            title="Open Account & Appearance Settings"
          >
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate capitalize group-hover:text-[#155DFC] dark:group-hover:text-[#38BDF8] transition-colors">
                {userName}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {userEmail}
              </p>
            </div>
            <button
              onClick={handleSignOut}
              className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-slate-200 dark:hover:text-red-400 dark:hover:bg-[#111A2E] transition-colors"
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
        <header className="flex items-center justify-between px-6 py-4 bg-white dark:bg-[#111A2E] border-b border-slate-200 dark:border-[#1E2E4A]">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#0B1220]"
              onClick={() => setIsMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Academic Terms &amp; Workspace
              </h2>
              {activeTerm && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active Term:{" "}
                  <span className="text-[#155DFC] dark:text-[#38BDF8] font-semibold">
                    {activeTerm.name}
                  </span>
                </p>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 lg:p-8">
          <div className="mx-auto max-w-7xl w-full">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
