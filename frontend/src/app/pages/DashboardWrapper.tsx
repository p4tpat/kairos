import { useSearchParams } from "react-router";
import { useAppContext } from "../context/AppContext";
import { AdminDashboard } from "./AdminDashboard";
import { StudentDashboard } from "./StudentDashboard";
import { InstructorDashboard } from "./InstructorDashboard";
import { Rooms as RoomsList } from "./Rooms";
import { Subjects } from "./Subjects";
import { InstructorsList } from "./Instructors";
import { Modalities } from "./Modalities";
import { Timeslots } from "./Timeslots";
import { Sections } from "./Sections";
import { Settings } from "./Settings";
import { TimetableCanvas } from "./TimetableCanvas";
import { SolverTelemetry } from "./SolverTelemetry";
import { CreationInstances } from "./CreationInstances";
import { Preferences } from "./Preferences";

export function DashboardWrapper() {
  const { userRole } = useAppContext();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "terms";

  if (userRole === "student") return <StudentDashboard />;
  if (userRole === "instructor") return <InstructorDashboard />;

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
