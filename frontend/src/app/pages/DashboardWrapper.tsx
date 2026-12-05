import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router";
import { useAppShellState } from "../context/AppContext";
import {
  loadAdminDashboard,
  loadStudentDashboard,
  loadInstructorDashboard,
  loadRooms,
  loadSubjects,
  loadInstructors,
  loadStudents,
  loadModalities,
  loadTimeslots,
  loadSections,
  loadSettings,
  loadTimetableCanvas,
  loadSolverTelemetry,
  loadCreationInstances,
  loadPreferences,
} from "../routePrefetch";

const AdminDashboard = lazy(() =>
  loadAdminDashboard().then((m) => ({ default: m.AdminDashboard })),
);
const StudentDashboard = lazy(() =>
  loadStudentDashboard().then((m) => ({ default: m.StudentDashboard })),
);
const InstructorDashboard = lazy(() =>
  loadInstructorDashboard().then((m) => ({ default: m.InstructorDashboard })),
);
const RoomsList = lazy(() =>
  loadRooms().then((m) => ({ default: m.Rooms })),
);
const Subjects = lazy(() =>
  loadSubjects().then((m) => ({ default: m.Subjects })),
);
const InstructorsList = lazy(() =>
  loadInstructors().then((m) => ({ default: m.InstructorsList })),
);
const StudentsList = lazy(() =>
  loadStudents().then((m) => ({ default: m.StudentsList })),
);
const Modalities = lazy(() =>
  loadModalities().then((m) => ({ default: m.Modalities })),
);
const Timeslots = lazy(() =>
  loadTimeslots().then((m) => ({ default: m.Timeslots })),
);
const Sections = lazy(() =>
  loadSections().then((m) => ({ default: m.Sections })),
);
const Settings = lazy(() =>
  loadSettings().then((m) => ({ default: m.Settings })),
);
const TimetableCanvas = lazy(() =>
  loadTimetableCanvas().then((m) => ({ default: m.TimetableCanvas })),
);
const SolverTelemetry = lazy(() =>
  loadSolverTelemetry().then((m) => ({ default: m.SolverTelemetry })),
);
const CreationInstances = lazy(() =>
  loadCreationInstances().then((m) => ({ default: m.CreationInstances })),
);
const Preferences = lazy(() =>
  loadPreferences().then((m) => ({ default: m.Preferences })),
);

function renderActiveTab(tab: string) {
  switch (tab) {
    case "rooms":
    case "room-blocked":
      return <RoomsList />;
    case "subjects":
    case "subject-adjustments":
      return <Subjects />;
    case "instructors":
    case "instructor-availability":
      return <InstructorsList />;
    case "students":
      return <StudentsList />;
    case "modalities":
      return <Modalities />;
    case "timeslots":
      return <Timeslots />;
    case "sections":
      return <Sections />;
    case "canvas":
      return <TimetableCanvas />;
    case "telemetry":
    case "weights":
    case "rerun":
      return <SolverTelemetry />;
    case "instances":
      return <CreationInstances />;
    case "preferences-analytics":
      return <Preferences />;
    case "settings":
      return <Settings />;
    case "terms":
    default:
      return <AdminDashboard />;
  }
}

export function DashboardWrapper() {
  const { userRole } = useAppShellState();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "terms";

  const content =
    userRole === "student" ? (
      <StudentDashboard />
    ) : userRole === "instructor" ? (
      <InstructorDashboard />
    ) : (
      renderActiveTab(tab)
    );

  return (
    <Suspense
      fallback={
        <div className="min-h-[320px] flex items-center justify-center text-xs font-medium text-slate-400">
          Loading view...
        </div>
      }
    >
      {content}
    </Suspense>
  );
}
