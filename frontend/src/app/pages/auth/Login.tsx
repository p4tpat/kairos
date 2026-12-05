import { useEffect, useMemo, useState } from "react";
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

interface TestAccountOption {
  id: string;
  name: string;
  email: string;
  cohort?: string | null;
  is_irregular?: boolean;
}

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

  // TEMPORARY TESTING STATE: Switcher accounts from /api/auth/test-accounts
  const [testInstructors, setTestInstructors] = useState<TestAccountOption[]>(
    [],
  );
  const [testStudents, setTestStudents] = useState<TestAccountOption[]>([]);
  const [studentCohortFilter, setStudentCohortFilter] = useState<string>("All");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/test-accounts")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.enabled) return;
        setTestInstructors(data.instructors || []);
        setTestStudents(data.students || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const studentCohorts = useMemo(() => {
    const unique = Array.from(
      new Set(testStudents.map((s) => s.cohort || "Unassigned")),
    );
    return unique.sort((a, b) => {
      if (a === "Irregular") return -1;
      if (b === "Irregular") return 1;
      return a.localeCompare(b);
    });
  }, [testStudents]);

  const filteredTestStudents = useMemo(() => {
    if (studentCohortFilter === "All") return testStudents;
    return testStudents.filter(
      (s) => (s.cohort || "Unassigned") === studentCohortFilter,
    );
  }, [testStudents, studentCohortFilter]);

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
          is_irregular: Boolean(data.user.is_irregular),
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
          <HelpCircle
            size={15}
            className="text-[#155DFC] dark:text-[#38BDF8]"
          />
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
              className={`flex-1 cursor-pointer py-2 text-xs font-semibold rounded-lg transition-colors ${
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
              className={`flex-1 cursor-pointer py-2 text-xs font-semibold rounded-lg transition-colors ${
                role === "instructor"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
              onClick={() => {
                setRole("instructor");
                const defaultInst =
                  testInstructors[0]?.email || "elena.rostova@kairos.edu";
                setEmail(defaultInst);
                setPassword("12345678");
                setErrorMessage(null);
              }}
            >
              Instructor
            </button>
            <button
              type="button"
              className={`flex-1 cursor-pointer py-2 text-xs font-semibold rounded-lg transition-colors ${
                role === "student"
                  ? "bg-[#155DFC] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
              onClick={() => {
                setRole("student");
                const defaultStud =
                  filteredTestStudents[0]?.email ||
                  testStudents[0]?.email ||
                  "hannah.al-mansoor@student.kairos.edu";
                setEmail(defaultStud);
                setPassword("12345678");
                setErrorMessage(null);
              }}
            >
              Student
            </button>
          </div>

          {/* Quick Demo Credentials / Temporary Multi-User Switcher */}
          {role === "admin" ? (
            <button
              type="button"
              onClick={() => {
                setEmail("admin@kairos.edu");
                setPassword("12345678");
              }}
              className="w-full cursor-pointer flex items-center justify-between gap-2 p-2.5 bg-blue-50/80 hover:bg-blue-100/80 dark:bg-blue-950/40 dark:hover:bg-blue-900/40 border border-blue-200 dark:border-blue-800/40 text-xs rounded-xl text-[#155DFC] dark:text-blue-300 transition-colors text-left"
              title="Click to auto-fill seeded credentials"
            >
              <span className="truncate">
                Seeded ADMIN:{" "}
                <strong className="text-slate-900 dark:text-white">
                  admin@kairos.edu
                </strong>
              </span>
              <span className="text-[10px] bg-[#155DFC] text-white px-2 py-0.5 rounded-full font-bold shrink-0">
                Auto-fill
              </span>
            </button>
          ) : (
            <div className="p-3 bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/40 rounded-xl space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#155DFC] dark:text-[#38BDF8]">
                  Test Account Switcher (Temp)
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-[#155DFC] dark:text-blue-300 font-semibold">
                  {role === "instructor"
                    ? `${testInstructors.length} faculty`
                    : `${filteredTestStudents.length} students`}
                </span>
              </div>

              {role === "student" && studentCohorts.length > 0 && (
                <select
                  aria-label="Filter students by section"
                  value={studentCohortFilter}
                  onChange={(e) => {
                    const nextCohort = e.target.value;
                    setStudentCohortFilter(nextCohort);
                    const matching =
                      nextCohort === "All"
                        ? testStudents
                        : testStudents.filter(
                            (s) => (s.cohort || "Unassigned") === nextCohort,
                          );
                    if (matching[0]) {
                      setEmail(matching[0].email);
                      setPassword("12345678");
                      setErrorMessage(null);
                    }
                  }}
                  className="w-full h-9 rounded-lg border border-blue-200 dark:border-blue-800/50 bg-white dark:bg-[#0B1220] px-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                >
                  <option value="All">
                    All Cohorts ({testStudents.length})
                  </option>
                  {studentCohorts.map((cohort) => (
                    <option key={cohort} value={cohort}>
                      {cohort}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label={`Select test ${role} account`}
                value={
                  (role === "instructor"
                    ? testInstructors
                    : filteredTestStudents
                  ).some((item) => item.email === email)
                    ? email
                    : ""
                }
                onChange={(e) => {
                  const chosen = e.target.value;
                  if (chosen) {
                    setEmail(chosen);
                    setPassword("12345678");
                    setErrorMessage(null);
                  }
                }}
                className="w-full h-9 rounded-lg border border-blue-200 dark:border-blue-800/50 bg-white dark:bg-[#0B1220] px-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
              >
                {role === "instructor" ? (
                  testInstructors.length > 0 ? (
                    testInstructors.map((inst) => (
                      <option key={inst.id} value={inst.email}>
                        {inst.name} ({inst.email})
                      </option>
                    ))
                  ) : (
                    <option value="elena.rostova@kairos.edu">
                      Elena Rostova (elena.rostova@kairos.edu)
                    </option>
                  )
                ) : filteredTestStudents.length > 0 ? (
                  filteredTestStudents.map((stud) => (
                    <option key={stud.id} value={stud.email}>
                      [{stud.cohort || "Unassigned"}] {stud.name} ({stud.email})
                    </option>
                  ))
                ) : (
                  <option value="hannah.al-mansoor@student.kairos.edu">
                    Hannah Al-Mansoor (hannah.al-mansoor@student.kairos.edu)
                  </option>
                )}
              </select>
            </div>
          )}

          {/* Error Message Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="flex flex-col gap-1.5 p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 text-xs font-medium rounded-xl"
            >
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              {errorMessage.toLowerCase().includes("not activated") && (
                <button
                  type="button"
                  onClick={() => navigate("/auth/forgot-password")}
                  className="self-start ml-6 text-[11px] font-semibold underline text-[#155DFC] dark:text-[#38BDF8] cursor-pointer"
                >
                  Request a new activation email
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="login-email"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Email Address
              </Label>
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="none"
                enterKeyHint="next"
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
                <Label
                  htmlFor="login-password"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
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
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-10 text-slate-900 dark:text-slate-100 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-pressed={showPassword}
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
              {isLoading ? "Signing In..." : "Sign In"}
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
                  Configure master terms, rooms, subjects, instructors, and
                  timeslots (Stage 1), manage per-term cohorts and availability
                  blocks (Stage 2), then run the C++23 AI Solver &amp; publish
                  schedules (Stage 3).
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
                  Review teaching loads, set workday and time-slot preferences
                  before solver runs, and inspect assigned schedules once
                  published.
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
                  View section enrollments &amp; add/drop overrides, submit
                  gap/time preferences, and view the conflict-free published
                  class schedule.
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
