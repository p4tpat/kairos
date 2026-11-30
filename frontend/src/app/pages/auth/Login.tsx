import { useState } from "react";
import {
  Eye,
  EyeOff,
  AlertCircle,
  HelpCircle,
  Sun,
  Moon,
  ShieldCheck,
  Users,
  GraduationCap,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  Button,
  Input,
  Label,
  Dialog,
  DialogContent,
} from "../../components/ui";
import { useNavigate, useSearchParams } from "react-router";
import { useAppContext } from "../../context/AppContext";

export function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUserRole, setCurrentUser, refreshBackendData, theme, setTheme } =
    useAppContext();

  const [role, setRole] = useState<"admin" | "student" | "instructor">("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const redirectParam = searchParams.get("redirect");
  const targetUrl = redirectParam
    ? decodeURIComponent(redirectParam)
    : "/dashboard";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(
          data.detail ||
            "Authentication failed. Please check your credentials.",
        );
        setIsLoading(false);
        return;
      }

      if (!data.access_token) {
        setErrorMessage("Authentication failed: No access token returned.");
        setIsLoading(false);
        return;
      }

      localStorage.setItem("kairos_token", data.access_token);
      if (data.user) {
        const userRole = data.user.role as "admin" | "instructor" | "student";
        setCurrentUser({
          id: String(data.user.id),
          email: data.user.email,
          full_name: data.user.full_name,
          role: userRole,
        });
        setUserRole(userRole);
      }

      await refreshBackendData();
      setIsLoading(false);
      navigate(targetUrl);
    } catch (err) {
      setErrorMessage(
        "Unable to connect to the backend server. Please verify the backend API is running.",
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#090D16] p-4 font-sans text-slate-900 dark:text-slate-100 relative transition-colors">
      <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsGuideOpen(true)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-200 dark:hover:bg-[#1E2E4A] shadow-xs transition-colors"
        >
          <HelpCircle size={15} className="text-[#155DFC] dark:text-[#38BDF8]" />
          <span>How Kairos Works</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-300 dark:hover:bg-[#1E2E4A] shadow-xs transition-colors"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>

      <Card className="w-full max-w-[430px] bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl">
        <CardHeader className="text-center pt-7 pb-3">
          <div className="text-2xl font-black tracking-widest mb-1">
            <span className="text-slate-900 dark:text-slate-100">K</span>
            <span className="text-[#155DFC]">AI</span>
            <span className="text-slate-900 dark:text-slate-100">ROS</span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-xs">
            Sign in to access your scheduling workspace
          </p>
        </CardHeader>
        <CardContent className="space-y-5 px-7 pb-7">
          {/* Role Pill Selector */}
          <div className="flex gap-1.5 p-1 bg-slate-100 dark:bg-[#0B1220] rounded-xl border border-slate-200 dark:border-[#1E2E4A]">
            <button
              type="button"
              className={`flex-1 cursor-pointer py-2 text-xs font-semibold rounded-lg transition-all ${
                role === "admin"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
              onClick={() => {
                setRole("admin");
                setEmail("admin@kairos.edu");
                setPassword("12345678");
                setErrorMessage(null);
              }}
            >
              Admin
            </button>
            <button
              type="button"
              className={`flex-1 cursor-pointer py-2 text-xs font-semibold rounded-lg transition-all ${
                role === "instructor"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
              onClick={() => {
                setRole("instructor");
                setEmail("elena.rostova@kairos.edu");
                setPassword("12345678");
                setErrorMessage(null);
              }}
            >
              Instructor
            </button>
            <button
              type="button"
              className={`flex-1 cursor-pointer py-2 text-xs font-semibold rounded-lg transition-all ${
                role === "student"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
              onClick={() => {
                setRole("student");
                setEmail("hannah.al-mansoor@student.kairos.edu");
                setPassword("12345678");
                setErrorMessage(null);
              }}
            >
              Student
            </button>
          </div>

          {/* Quick Demo Credentials Badge */}
          <button
            type="button"
            onClick={() => {
              if (role === "admin") {
                setEmail("admin@kairos.edu");
                setPassword("12345678");
              } else if (role === "instructor") {
                setEmail("elena.rostova@kairos.edu");
                setPassword("12345678");
              } else {
                setEmail("hannah.al-mansoor@student.kairos.edu");
                setPassword("12345678");
              }
            }}
            className="w-full cursor-pointer flex items-center justify-between gap-2 p-2.5 bg-blue-50/80 hover:bg-blue-100/80 dark:bg-blue-950/40 dark:hover:bg-blue-900/40 border border-blue-200 dark:border-blue-800/40 text-xs rounded-xl text-[#155DFC] dark:text-blue-300 transition-colors text-left"
            title="Click to auto-fill seeded credentials"
          >
            <span className="truncate">
              Seeded {role.toUpperCase()}:{" "}
              <strong className="text-slate-900 dark:text-white">
                {role === "admin"
                  ? "admin@kairos.edu"
                  : role === "instructor"
                    ? "elena.rostova@kairos.edu"
                    : "hannah.al-mansoor@student.kairos.edu"}
              </strong>
            </span>
            <span className="text-[10px] bg-[#155DFC] text-white px-2 py-0.5 rounded-full font-bold shrink-0">
              Auto-fill
            </span>
          </button>

          {/* Error Message Alert */}
          {errorMessage && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 text-xs font-medium rounded-xl">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Email Address
              </Label>
              <Input
                type="email"
                required
                placeholder={
                  role === "admin"
                    ? "admin@kairos.edu"
                    : role === "instructor"
                      ? "elena.rostova@kairos.edu"
                      : "student@kairos.edu"
                }
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Password
                </Label>
                <button
                  type="button"
                  className="cursor-pointer text-[#155DFC] dark:text-[#38BDF8] hover:underline font-normal inline text-xs"
                  onClick={() => navigate("/auth/forgot-password")}
                >
                  Forgot?
                </button>
              </div>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-10 text-slate-900 dark:text-slate-100 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 text-sm h-10 mt-1 font-semibold"
            >
              {isLoading ? "Signing In..." : "Continue"}
            </Button>
          </form>

          <div className="text-center text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-200 dark:border-[#1E2E4A]">
            <span>Need help navigating? </span>
            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className="cursor-pointer text-[#155DFC] dark:text-[#38BDF8] hover:underline font-medium"
            >
              View quick overview
            </button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isGuideOpen} onOpenChange={setIsGuideOpen}>
        <DialogContent
          title="Welcome to Kairos Academic Scheduling"
          description="Understand how Administrator, Instructor, and Student portals connect."
          className="max-w-lg"
        >
          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] p-3">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#155DFC] dark:text-[#38BDF8] mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Administrator Workspace (3-Stage Pipeline)
                </p>
                <p className="mt-0.5 leading-relaxed text-slate-500 dark:text-slate-400">
                  Configure master terms, rooms, subjects, instructors, and timeslots (Stage 1), manage per-term cohorts and availability blocks (Stage 2), then run the C++23 AI Solver &amp; publish schedules (Stage 3).
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] p-3">
              <Users className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Instructor Portal
                </p>
                <p className="mt-0.5 leading-relaxed text-slate-500 dark:text-slate-400">
                  Review teaching loads, set workday and time-slot preferences before solver runs, and inspect assigned schedules once published.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] p-3">
              <GraduationCap className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Student Portal
                </p>
                <p className="mt-0.5 leading-relaxed text-slate-500 dark:text-slate-400">
                  View section enrollments &amp; add/drop overrides, submit gap/time preferences, and view the conflict-free published class schedule.
                </p>
              </div>
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button type="button" onClick={() => setIsGuideOpen(false)}>
              Got it
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
