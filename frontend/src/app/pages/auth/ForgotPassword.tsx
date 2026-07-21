import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
} from "../../components/ui";
import { useNavigate } from "react-router";

export function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSendCode = () => {
    setStep(2);
  };

  const handleVerifyCode = () => {
    setStep(3);
  };

  const handleResetPassword = () => {
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please try again.");
      return;
    }
    setError("");
    alert("Password updated successfully!");
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Reset Password</CardTitle>
          <p className="text-neutral-500 mt-2">
            {step === 1 && "Enter your email to receive a code"}
            {step === 2 && "Enter the verification code"}
            {step === 3 && "Create a new password"}
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Email Address</Label>
                <Input type="email" placeholder="your@email.com" />
              </div>
              <Button className="w-full" onClick={handleSendCode}>
                Send Reset Code
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-2 text-center">
                <Label>Verification Code</Label>
                <Input
                  placeholder="000000"
                  className="text-center tracking-[0.5em] font-mono text-xl py-6"
                  maxLength={6}
                />
              </div>
              <Button className="w-full" onClick={handleVerifyCode}>
                Verify Code
              </Button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400 rounded-md text-sm border border-red-200 dark:border-red-900/50">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <Label>New Password</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Confirm New Password</Label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <Button className="w-full mt-2" onClick={handleResetPassword}>
                Reset Password
              </Button>
            </div>
          )}

          <div className="text-center text-sm pt-4 border-t border-neutral-100 dark:border-neutral-800">
            <Button
              variant="link"
              className="px-1"
              onClick={() => navigate("/login")}
            >
              Back to Log In
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
