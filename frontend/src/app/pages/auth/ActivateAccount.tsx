import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Label,
} from "../../components/ui";
import { useAppContext } from "../../context/AppContext";
import { api } from "../../services/api";

export function ActivateAccount() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setCurrentUser, setUserRole, refreshBackendData, theme, setTheme } =
    useAppContext();

  const token = searchParams.get("token") || "";
  const isResetMode = searchParams.get("mode") === "reset";

  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenDetail, setTokenDetail] = useState("");
  const [accountMeta, setAccountMeta] = useState<{
    email: string;
    fullName: string;
    role: string;
    purpose: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touchedPassword, setTouchedPassword] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      setChecking(false);
      setTokenValid(false);
      setTokenDetail("Missing activation token in link URL.");
      return;
    }

    setChecking(true);
    api
      .validateActionToken(token)
      .then((res) => {
        if (!active) return;
        if (res.valid) {
          setTokenValid(true);
          setAccountMeta({
            email: res.email || "",
            fullName: res.full_name || "Kairos User",
            role: res.role || "student",
            purpose: res.purpose || (isResetMode ? "reset_password" : "activate"),
          });
        } else {
          setTokenValid(false);
          setTokenDetail(
            res.detail || "This link is invalid, expired, or has already been used.",
          );
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setTokenValid(false);
        setTokenDetail(err?.message || "Unable to verify link right now.");
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [token, isResetMode]);

  const trimmedPasswordValid =
    newPassword.trim().length > 0 &&
    newPassword.length >= 8 &&
    newPassword.length <= 128 &&
    (!accountMeta?.email ||
      newPassword.trim().toLowerCase() !== accountMeta.email.trim().toLowerCase());

  const passwordClientError =
    touchedPassword && !trimmedPasswordValid
      ? newPassword.length < 8
        ? "Use at least 8 characters."
        : !newPassword.trim()
          ? "Password cannot be blank."
          : "Password cannot match your email address."
      : "";

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedPassword(true);
    setSubmitError("");

    if (!trimmedPasswordValid) {
      document.getElementById("activate-new-password")?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.activateAccount(token, newPassword);
      localStorage.setItem("kairos_token", res.access_token);
      const userRole = res.user.role as "admin" | "instructor" | "student";
      setCurrentUser({
        id: String(res.user.id),
        email: res.user.email,
        full_name: res.user.full_name,
        role: userRole,
      });
      setUserRole(userRole);
      await refreshBackendData();
      toast.success(
        accountMeta?.purpose === "reset_password"
          ? "Password reset successful. Welcome back to Kairos!"
          : "Account activated! Welcome to Kairos.",
      );
      navigate("/dashboard", { replace: true });
    } catch (err: any) {
      setSubmitError(
        err?.message || "Could not complete password setup. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isReset = accountMeta?.purpose === "reset_password" || isResetMode;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#090D16] p-4 font-sans text-slate-900 dark:text-slate-100 relative transition-colors">
      <div className="fixed top-4 right-4 z-10">
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-300 dark:hover:bg-[#1E2E4A] shadow-xs transition-colors"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>

      <Card className="w-full max-w-[440px] bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl">
        <CardHeader className="text-center pt-7 pb-3">
          <div className="text-2xl font-black tracking-widest mb-1">
            <span className="text-slate-900 dark:text-slate-100">K</span>
            <span className="text-[#155DFC]">AI</span>
            <span className="text-slate-900 dark:text-slate-100">ROS</span>
          </div>
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {isReset ? "Set a New Password" : "Activate Your Account"}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs mt-1">
            {isReset
              ? "Choose a new password to regain access to Kairos"
              : "Set your personal password before signing in"}
          </p>
        </CardHeader>

        <CardContent className="space-y-5 px-7 pb-7">
          {checking ? (
            <div
              role="status"
              aria-live="polite"
              className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
            >
              Verifying your one-time setup link...
            </div>
          ) : !tokenValid ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-xs"
              >
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <p className="leading-relaxed">{tokenDetail}</p>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  onClick={() => navigate("/auth/forgot-password")}
                  className="w-full py-2.5 text-sm h-10 font-semibold"
                >
                  Request a New Link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/auth/login")}
                  className="w-full py-2.5 text-sm h-10"
                >
                  Back to Sign In
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleActivateSubmit} className="space-y-4" noValidate>
              <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/40 text-xs space-y-1">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                  <KeyRound
                    size={15}
                    className="text-[#155DFC] dark:text-[#38BDF8] shrink-0"
                  />
                  <span>{accountMeta?.fullName}</span>
                  <span className="ml-auto uppercase text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-[#155DFC] dark:text-blue-300 font-bold">
                    {accountMeta?.role}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 truncate">
                  {accountMeta?.email}
                </p>
              </div>

              {/* Hidden/read-only username context for browser password managers */}
              <input
                type="email"
                name="username"
                autoComplete="username"
                value={accountMeta?.email || ""}
                readOnly
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 text-xs font-medium rounded-xl"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label
                  htmlFor="activate-new-password"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Create Password <span aria-hidden="true">*</span>
                </Label>
                <ul
                  id="activate-password-rules"
                  className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 pl-4 list-disc mb-1.5"
                >
                  <li
                    className={
                      newPassword.length >= 8
                        ? "text-emerald-600 dark:text-emerald-400 font-medium"
                        : ""
                    }
                  >
                    At least 8 characters
                  </li>
                  <li>Different from your email address</li>
                </ul>
                <div className="relative">
                  <Input
                    id="activate-new-password"
                    name="new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    required
                    minLength={8}
                    aria-invalid={passwordClientError ? "true" : "false"}
                    aria-describedby={
                      passwordClientError
                        ? "activate-password-rules activate-password-error"
                        : "activate-password-rules"
                    }
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (submitError) setSubmitError("");
                    }}
                    onBlur={() => setTouchedPassword(true)}
                    className="bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-11 text-slate-900 dark:text-slate-100 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordClientError && (
                  <p
                    id="activate-password-error"
                    role="status"
                    aria-live="polite"
                    className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1 mt-1"
                  >
                    <AlertCircle size={12} aria-hidden="true" />
                    <span>{passwordClientError}</span>
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 text-sm h-10 font-semibold gap-2"
              >
                <CheckCircle2 size={16} />
                {isSubmitting
                  ? "Saving Password..."
                  : isReset
                    ? "Save New Password & Sign In"
                    : "Activate Account & Sign In"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
