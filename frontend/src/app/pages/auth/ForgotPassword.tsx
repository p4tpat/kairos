import { useState } from "react";
import { CheckCircle2, Info } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  Button,
  Input,
  Label,
} from "../../components/ui";
import { useNavigate } from "react-router";
import { api } from "../../services/api";

export function ForgotPassword() {
  const navigate = useNavigate();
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
    <div className="min-h-screen flex items-center justify-center bg-[#090D16] p-4 font-sans text-slate-100">
      <Card className="w-full max-w-[420px] bg-[#111A2E] stroke-[#1E2E4A] border border-[#1E2E4A] shadow-2xl rounded-2xl">
        <CardHeader className="text-center pt-7 pb-3">
          <div className="text-2xl font-black tracking-widest mb-1">
            <span className="text-slate-100">K</span>
            <span className="text-[#155DFC]">AI</span>
            <span className="text-slate-100">ROS</span>
          </div>
          <p className="text-slate-400 text-xs">
            {step === 1
              ? "Enter your account email to request a password reset"
              : "Password Recovery Request Logged"}
          </p>
        </CardHeader>
        <CardContent className="space-y-5 px-7 pb-7">
          {step === 1 && (
            <form onSubmit={handleSendCode} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-950/40 text-red-400 rounded-lg text-xs border border-red-800/50">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-300">
                  Email Address
                </Label>
                <Input
                  type="email"
                  required
                  placeholder="user@iacademy.edu.ph"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-[#0B1220] border-[#1E2E4A] text-sm h-10 text-slate-100 placeholder:text-slate-600 focus:border-[#155DFC]"
                />
              </div>
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-[#155DFC] hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-all text-sm h-10 mt-1"
              >
                {isLoading ? "Submitting Request..." : "Request Password Reset"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-700/40 text-emerald-200 flex items-start gap-2.5">
                <CheckCircle2
                  size={18}
                  className="text-emerald-400 shrink-0 mt-0.5"
                />
                <p className="leading-relaxed">
                  {serverMessage ||
                    `Recovery request submitted for ${email}.`}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1220] border border-[#1E2E4A] text-slate-300 flex items-start gap-2.5">
                <Info size={16} className="text-[#38BDF8] shrink-0 mt-0.5" />
                <p className="leading-relaxed text-slate-400">
                  Self-hosted development mode does not include an outbound SMTP
                  server. Ask your system administrator to reset credentials, or
                  sign in and update your password inside{" "}
                  <span className="text-slate-200 font-semibold">Settings</span>
                  .
                </p>
              </div>
              <Button
                type="button"
                onClick={() => navigate("/auth/login")}
                className="w-full bg-[#155DFC] hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg text-sm h-10"
              >
                Return to Log In
              </Button>
            </div>
          )}

          <div className="text-center text-xs text-slate-400 pt-3 border-t border-[#1E2E4A]">
            <button
              type="button"
              className="text-xs text-[#38BDF8] hover:underline font-normal inline"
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
