import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  Button,
  Input,
  Label,
} from "../../components/ui";
import { useNavigate } from "react-router";

export function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await new Promise((res) => setTimeout(res, 400));
      setStep(2);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length >= 4) {
      setStep(3);
    }
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please try again.");
      return;
    }
    setError("");
    alert("Password updated successfully!");
    navigate("/auth/login");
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
            {step === 1 && "Enter your email to receive a reset code"}
            {step === 2 && "Enter the 6-digit verification code"}
            {step === 3 && "Create a new password"}
          </p>
        </CardHeader>
        <CardContent className="space-y-5 px-7 pb-7">
          {step === 1 && (
            <form onSubmit={handleSendCode} className="space-y-4">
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
                {isLoading ? "Sending Code..." : "Send Reset Code"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="space-y-1.5 text-center">
                <Label className="text-xs font-medium text-slate-300">
                  Verification Code
                </Label>
                <Input
                  type="text"
                  required
                  placeholder="000000"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="bg-[#0B1220] border-[#1E2E4A] text-slate-100 text-center tracking-[0.5em] font-mono text-xl py-2.5 h-12 focus:border-[#155DFC]"
                />
              </div>
              <Button
                type="submit"
                disabled={code.length < 4}
                className="w-full bg-[#155DFC] hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-all text-sm h-10 mt-1"
              >
                Verify Code
              </Button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-950/40 text-red-400 rounded-lg text-xs border border-red-800/50">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-300">
                  New Password
                </Label>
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
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-300">
                  Confirm New Password
                </Label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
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
                className="w-full bg-[#155DFC] hover:bg-blue-600 text-white font-semibold py-2.5 rounded-lg transition-all text-sm h-10 mt-1"
              >
                Reset Password
              </Button>
            </form>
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
