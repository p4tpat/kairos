import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import {
  LayoutDashboard,
  Users,
  DoorOpen,
  Settings2,
  BookOpen,
  Menu,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useAppContext } from "../context/AppContext";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const generateNavItems = [
  { path: "/sections", icon: BookOpen, label: "Sections" },
  { path: "/subjects", icon: BookOpen, label: "Subjects" },
  { path: "/instructors", icon: Users, label: "Instructors" },
  { path: "/rooms", icon: DoorOpen, label: "Rooms" },
  { path: "/preferences", icon: Settings2, label: "Preferences" },
];

const userNavItems = [{ path: "/", icon: LayoutDashboard, label: "Dashboard" }];

export function Layout() {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const { userRole } = useAppContext();
  const navigate = useNavigate();

  useEffect(() => {
    const handleRunStage = () => setIsGenerateOpen(true);
    window.addEventListener("runStageTriggered", handleRunStage);
    return () =>
      window.removeEventListener("runStageTriggered", handleRunStage);
  }, []);

  return (
    <div className="flex h-screen bg-neutral-50 dark:bg-neutral-950 font-sans text-neutral-900 dark:text-neutral-50">
      {/* Mobile Sidebar Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 transform bg-white dark:bg-neutral-900 border-r border-neutral-200 dark:border-neutral-800 transition-transform duration-200 ease-in-out lg:relative lg:translate-x-0",
          isMobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center select-none">
            <span className="text-xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
              K
            </span>
            <span className="text-xl font-extrabold tracking-tight text-blue-600 dark:text-blue-500">
              AI
            </span>
            <span className="text-xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
              ROS
            </span>
          </div>
          <button
            className="lg:hidden p-1 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            onClick={() => setIsMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="p-4 space-y-1">
          {userRole === "admin" ? (
            <>
              <NavLink
                to="/"
                onClick={() => setIsMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                    isActive && window.location.pathname === "/"
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50",
                  )
                }
              >
                <LayoutDashboard size={18} />
                Dashboard
              </NavLink>

              <AnimatePresence>
                {isGenerateOpen && (
                  <motion.div
                    initial="hidden"
                    animate="visible"
                    exit="hidden"
                    variants={{
                      hidden: { opacity: 0, height: 0, overflow: "hidden" },
                      visible: {
                        opacity: 1,
                        height: "auto",
                        overflow: "hidden",
                        transition: { staggerChildren: 0.1 },
                      },
                    }}
                    className="ml-6 space-y-1 overflow-hidden"
                  >
                    {generateNavItems.map((item) => (
                      <motion.div
                        key={item.path}
                        variants={{
                          hidden: { opacity: 0, y: -10 },
                          visible: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.3 },
                          },
                        }}
                      >
                        <NavLink
                          to={item.path}
                          onClick={() => setIsMobileOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                              isActive
                                ? "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400"
                                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50",
                            )
                          }
                        >
                          <item.icon size={18} />
                          {item.label}
                        </NavLink>
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          ) : (
            userNavItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                    isActive
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50",
                  )
                }
              >
                <item.icon size={18} />
                {item.label}
              </NavLink>
            ))
          )}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3 px-3 py-2 rounded-md bg-neutral-100 dark:bg-neutral-800">
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate capitalize">
                {userRole} User
              </p>
              <p
                className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate"
                title={`nexusai_${userRole}@iacademy.edu.ph`}
              >{`nexusai_${userRole}@iacademy.edu.ph`}</p>
            </div>
            <button
              onClick={() => navigate("/settings")}
              className="p-2 -mr-1 rounded-md text-neutral-500 hover:text-blue-600 hover:bg-neutral-200 dark:hover:text-blue-400 dark:hover:bg-neutral-700 transition-colors"
              title="Settings"
            >
              <Settings2 size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header (Mobile mainly) */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center select-none">
            <span className="text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white">
              K
            </span>
            <span className="text-lg font-extrabold tracking-tight text-blue-600 dark:text-blue-500">
              AI
            </span>
            <span className="text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white">
              ROS
            </span>
          </div>
          <button
            className="p-1 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            onClick={() => setIsMobileOpen(true)}
          >
            <Menu size={24} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl w-full">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
