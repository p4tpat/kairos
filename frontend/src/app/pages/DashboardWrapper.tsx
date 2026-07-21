import { useAppContext } from "../context/AppContext";
import { AdminDashboard } from "./AdminDashboard";
import { StudentDashboard } from "./StudentDashboard";
import { FacultyDashboard } from "./FacultyDashboard";

export function DashboardWrapper() {
  const { userRole } = useAppContext();

  if (userRole === "student") return <StudentDashboard />;
  if (userRole === "faculty") return <FacultyDashboard />;
  return <AdminDashboard />;
}
