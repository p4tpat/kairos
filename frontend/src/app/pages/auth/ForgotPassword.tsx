import { useState } from "react";
import { CheckCircle2, Info, Sun, Moon } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  Button,
  Input,
  Label,
} from "../../components/ui";
import { useNavigate } from "react-router";
import { useAppContext } from "../../context/AppContext";
import { api } from "../../services/api";

export function ForgotPassword() {
  const navigate = useNavigate();
  const { theme, setTheme } = useAppContext();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [serverMessage, setServerMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      const res = await api.forgotPassword(email);
      setServerMessage(res.message);
      setStep(2);
    } catch (err: any) {
      setError(
        err?.message || "Unable to submit password recovery request right now.",
      );
    } finally {
      setIsLoading(false);
    }
  };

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

      <Card className="w-full max-w-[420px] bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl">
        <CardHeader className="text-center pt-7 pb-3">
          <div className="text-2xl font-black tracking-widest mb-1">
            <span className="text-slate-900 dark:text-slate-100">K</span>
            <span className="text-[#155DFC]">AI</span>
            <span className="text-slate-900 dark:text-slate-100">ROS</span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-xs">
            {step === 1
              ? "Enter your account email to request a password reset"
              : "Password Recovery Request Logged"}
          </p>
        </CardHeader>
        <CardContent className="space-y-5 px-7 pb-7">
          {step === 1 && (
            <form onSubmit={handleSendCode} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 rounded-xl text-xs border border-red-200 dark:border-red-800/50">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                <Label
                  htmlFor="forgot-email"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email Address
                </Label>
                <Input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  enterKeyHint="done"
                  required
                  placeholder="user@kairos.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
              </div>
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 text-sm h-10 mt-1 font-semibold"
              >
                {isLoading ? "Sending Setup / Reset Link..." : "Send Password Link"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-4 text-xs">
              <div
                role="status"
                aria-live="polite"
                className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5"
              >
                <CheckCircle2
                  size={18}
                  className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                />
                <p className="leading-relaxed">
                  {serverMessage ||
                    `If an active account matches ${email}, a one-time link has been dispatched.`}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
                <Info size={16} className="text-[#155DFC] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                <p className="leading-relaxed text-slate-600 dark:text-slate-400">
                  Open the single-use hyperlink in your email to activate your
                  account or set a new password. In local console mode (when
                  SMTP is not configured), inspect the backend server logs for the
                  URL.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => navigate("/auth/login")}
                className="w-full py-2.5 text-sm h-10 font-semibold"
              >
                Return to Log In
              </Button>
            </div>
          )}

          <div className="text-center text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-200 dark:border-[#1E2E4A]">
            <button
              type="button"
              className="cursor-pointer text-xs text-[#155DFC] dark:text-[#38BDF8] hover:underline font-normal inline"
              onClick={() => navigate("/auth/login")}
            >
              Back to Log In
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
