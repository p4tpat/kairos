import { useAppContext } from "../context/AppContext";
import { AdminDashboard } from "./AdminDashboard";
import { StudentDashboard } from "./StudentDashboard";
import { InstructorDashboard } from "./InstructorDashboard";

export function DashboardWrapper() {
  const { userRole } = useAppContext();

  if (userRole === "student") return <StudentDashboard />;
  if (userRole === "instructor") return <InstructorDashboard />;
  return <AdminDashboard />;
}
