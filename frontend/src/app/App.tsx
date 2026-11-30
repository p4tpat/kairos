import { RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { router } from "./routes";
import { AppProvider, useAppContext } from "./context/AppContext";

function AppShell() {
  const { theme } = useAppContext();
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
