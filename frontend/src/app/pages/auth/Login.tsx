import { useState } from "react";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  Button,
  Input,
  Label,
} from "../../components/ui";
import { useNavigate, useSearchParams } from "react-router";
import { useAppContext } from "../../context/AppContext";

export function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUserRole, setCurrentUser, refreshBackendData } = useAppContext();

  const [role, setRole] = useState<"admin" | "student" | "instructor">("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
    <div className="min-h-screen flex items-center justify-center bg-[#090D16] p-4 font-sans text-slate-100">
      <Card className="w-full max-w-[420px] bg-[#111A2E] stroke-[#1E2E4A] border border-[#1E2E4A] shadow-2xl rounded-2xl">
        <CardHeader className="text-center pt-7 pb-3">
          <div className="text-2xl font-black tracking-widest mb-1">
            <span className="text-slate-100">K</span>
            <span className="text-[#155DFC]">AI</span>
            <span className="text-slate-100">ROS</span>
          </div>
          <p className="text-slate-400 text-xs">
            Sign in to access your workspace
          </p>
        </CardHeader>
        <CardContent className="space-y-5 px-7 pb-7">
          {/* Role Pill Selector */}
          <div className="flex gap-1.5 p-1 bg-[#0B1220] rounded-xl border border-[#1E2E4A]">
            <button
              type="button"
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                role === "admin"
                  ? "bg-[#155DFC] text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200"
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
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                role === "instructor"
                  ? "bg-[#155DFC] text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200"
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
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                role === "student"
                  ? "bg-[#155DFC] text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200"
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
          <div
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
            className="cursor-pointer flex items-center justify-between p-2.5 bg-blue-950/40 hover:bg-blue-900/40 border border-blue-800/40 text-xs rounded-xl text-blue-300 transition-all"
            title="Click to auto-fill seeded credentials"
          >
            <span>
              Seeded {role.toUpperCase()}:{" "}
              <strong className="text-white">
                {role === "admin"
                  ? "admin@kairos.edu"
                  : role === "instructor"
                    ? "elena.rostova@kairos.edu"
                    : "hannah.al-mansoor@student.kairos.edu"}
              </strong>
            </span>
            <span className="text-[10px] bg-blue-600 text-white px-2 py-0.5 rounded-full font-bold">
              Auto-fill
            </span>
          </div>

          {/* Error Message Alert */}
          {errorMessage && (
            <div className="flex items-center gap-2 p-3 bg-red-950/60 border border-red-500/30 text-red-400 text-xs font-medium rounded-xl">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-300">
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
                className="bg-[#0B1220] border-[#1E2E4A] text-sm h-10 text-slate-100 placeholder:text-slate-600 focus:border-[#155DFC]"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-medium text-slate-300">
                  Password
                </Label>
                <button
                  type="button"
                  className="text-[#38BDF8] hover:underline font-normal inline text-xs"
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
                  className="bg-[#0B1220] border-[#1E2E4A] text-sm h-10 text-slate-100 pr-10 focus:border-[#155DFC]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#155DFC] hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-all text-sm h-10 mt-1"
            >
              {isLoading ? "Signing In..." : "Continue"}
            </Button>
          </form>

          <div className="text-center text-xs text-slate-400 pt-3 border-t border-[#1E2E4A]">
            <span>Don't have an account? </span>
            <span className="text-[#38BDF8] font-normal">
              Contact your administrator
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
