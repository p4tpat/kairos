import { RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { router } from "./routes";
import { AppProvider, useAppTheme } from "./context/AppContext";

function AppShell() {
  const { theme } = useAppTheme();
  return (
    <>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" richColors theme={theme} />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
