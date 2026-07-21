import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { DashboardWrapper } from "./pages/DashboardWrapper";
import { Sections } from "./pages/Sections";
import { Subjects } from "./pages/Subjects";
import { InstructorsList } from "./pages/Instructors";
import { RoomsList } from "./pages/Rooms";
import { Preferences } from "./pages/Preferences";
import { Settings } from "./pages/Settings";
import { SchedulePreview } from "./pages/SchedulePreview";
import { Landing } from "./pages/auth/Landing";
import { Login } from "./pages/auth/Login";
import { Register } from "./pages/auth/Register";
import { ForgotPassword } from "./pages/auth/ForgotPassword";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: DashboardWrapper },
      { path: "sections", Component: Sections },
      { path: "subjects", Component: Subjects },
      { path: "instructors", Component: InstructorsList },
      { path: "rooms", Component: RoomsList },
      { path: "preferences", Component: Preferences },
      { path: "settings", Component: Settings },
    ],
  },
  {
    path: "/schedule-preview",
    Component: SchedulePreview,
  },
  {
    path: "/auth",
    Component: Landing,
  },
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/register",
    Component: Register,
  },
  {
    path: "/forgot-password",
    Component: ForgotPassword,
  },
]);
