import { createBrowserRouter, Navigate } from "react-router";
import { Layout } from "./components/Layout";
import { DashboardWrapper } from "./pages/DashboardWrapper";
import { SchedulePreview } from "./pages/SchedulePreview";
import { Login } from "./pages/auth/Login";
import { ForgotPassword } from "./pages/auth/ForgotPassword";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, element: <Navigate to="/dashboard?tab=terms" replace /> },
      { path: "dashboard", Component: DashboardWrapper },
    ],
  },
  {
    path: "/schedule-preview",
    Component: SchedulePreview,
  },
  {
    path: "/auth/login",
    Component: Login,
  },
  {
    path: "/auth",
    element: <Navigate to="/auth/login" replace />,
  },
  {
    path: "/auth/forgot-password",
    Component: ForgotPassword,
  },
]);
