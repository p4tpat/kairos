import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import {
  loadLayoutModule,
  loadDashboardWrapperModule,
  loadLoginModule,
  loadForgotPasswordModule,
  loadActivateAccountModule,
} from "./routePrefetch";

const Layout = lazy(() =>
  loadLayoutModule().then((m) => ({ default: m.Layout })),
);
const DashboardWrapper = lazy(() =>
  loadDashboardWrapperModule().then((m) => ({ default: m.DashboardWrapper })),
);
const Login = lazy(() =>
  loadLoginModule().then((m) => ({ default: m.Login })),
);
const ForgotPassword = lazy(() =>
  loadForgotPasswordModule().then((m) => ({ default: m.ForgotPassword })),
);
const ActivateAccount = lazy(() =>
  loadActivateAccountModule().then((m) => ({ default: m.ActivateAccount })),
);

function RouteLoadingShell() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] text-xs font-medium text-slate-500 dark:text-slate-400">
      Loading Kairos...
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <Suspense fallback={<RouteLoadingShell />}>
        <Layout />
      </Suspense>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard?tab=terms" replace /> },
      {
        path: "dashboard",
        element: (
          <Suspense fallback={<div className="min-h-[280px]" />}>
            <DashboardWrapper />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: "/schedule-preview",
    element: <Navigate to="/dashboard?tab=schedule" replace />,
  },
  {
    path: "/auth/login",
    element: (
      <Suspense fallback={<RouteLoadingShell />}>
        <Login />
      </Suspense>
    ),
  },
  {
    path: "/auth",
    element: <Navigate to="/auth/login" replace />,
  },
  {
    path: "/auth/forgot-password",
    element: (
      <Suspense fallback={<RouteLoadingShell />}>
        <ForgotPassword />
      </Suspense>
    ),
  },
  {
    path: "/auth/activate",
    element: (
      <Suspense fallback={<RouteLoadingShell />}>
        <ActivateAccount />
      </Suspense>
    ),
  },
]);
