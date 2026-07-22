import { useSearchParams } from "react-router";
import { useAppContext } from "../context/AppContext";
import { AdminDashboard } from "./AdminDashboard";
import { StudentDashboard } from "./StudentDashboard";
import { InstructorDashboard } from "./InstructorDashboard";
import { Rooms as RoomsList } from "./Rooms";
import { Subjects } from "./Subjects";
import { InstructorsList } from "./Instructors";
import { Modalities } from "./Modalities";
import { Sections } from "./Sections";
import { Settings } from "./Settings";

export function DashboardWrapper() {
  const { userRole } = useAppContext();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "terms";

  if (userRole === "student") return <StudentDashboard />;
  if (userRole === "instructor") return <InstructorDashboard />;

  switch (tab) {
    case "rooms":
      return <RoomsList />;
    case "subjects":
      return <Subjects />;
    case "instructors":
      return <InstructorsList />;
    case "modalities":
      return <Modalities />;
    case "sections":
      return <Sections />;
    case "settings":
      return <Settings />;
    case "terms":
    default:
      return <AdminDashboard />;
  }
}
