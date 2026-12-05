/**
 * Dynamic chunk loaders and intent-based prefetch helpers.
 * Keeping imports here lets Vite emit focused per-tab chunks while preloading on hover/focus.
 */

export const loadLayoutModule = () => import("./components/Layout");
export const loadDashboardWrapperModule = () =>
  import("./pages/DashboardWrapper");
export const loadLoginModule = () => import("./pages/auth/Login");
export const loadForgotPasswordModule = () =>
  import("./pages/auth/ForgotPassword");
export const loadActivateAccountModule = () =>
  import("./pages/auth/ActivateAccount");
export const loadHelpGuideDrawerModule = () =>
  import("./components/HelpGuideDrawer");

export const loadAdminDashboard = () => import("./pages/AdminDashboard");
export const loadStudentDashboard = () => import("./pages/StudentDashboard");
export const loadInstructorDashboard = () =>
  import("./pages/InstructorDashboard");
export const loadRooms = () => import("./pages/Rooms");
export const loadSubjects = () => import("./pages/Subjects");
export const loadInstructors = () => import("./pages/Instructors");
export const loadStudents = () => import("./pages/Students");
export const loadModalities = () => import("./pages/Modalities");
export const loadTimeslots = () => import("./pages/Timeslots");
export const loadSections = () => import("./pages/Sections");
export const loadSettings = () => import("./pages/Settings");
export const loadTimetableCanvas = () => import("./pages/TimetableCanvas");
export const loadSolverTelemetry = () => import("./pages/SolverTelemetry");
export const loadCreationInstances = () => import("./pages/CreationInstances");
export const loadPreferences = () => import("./pages/Preferences");

const TAB_PREFETCHERS: Record<string, () => Promise<unknown>> = {
  terms: loadAdminDashboard,
  rooms: loadRooms,
  "room-blocked": loadRooms,
  subjects: loadSubjects,
  "subject-adjustments": loadSubjects,
  instructors: loadInstructors,
  "instructor-availability": loadInstructors,
  students: loadStudents,
  modalities: loadModalities,
  timeslots: loadTimeslots,
  sections: loadSections,
  canvas: loadTimetableCanvas,
  telemetry: loadSolverTelemetry,
  weights: loadSolverTelemetry,
  rerun: loadSolverTelemetry,
  instances: loadCreationInstances,
  "preferences-analytics": loadPreferences,
  settings: loadSettings,
};

export function prefetchTabModule(tabName: string): void {
  const loader = TAB_PREFETCHERS[tabName];
  if (loader) {
    loader().catch(() => {});
  }
}

export function prefetchHelpGuideDrawer(): void {
  loadHelpGuideDrawerModule().catch(() => {});
}
