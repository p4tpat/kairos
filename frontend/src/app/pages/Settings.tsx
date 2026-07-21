import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
  Switch,
} from "../components/ui";
import { useAppContext } from "../context/AppContext";
import { useNavigate } from "react-router";
import { CheckCircle2, AlertCircle, LogOut } from "lucide-react";

export function Settings() {
  const { theme, setTheme, userRole } = useAppContext();
  const navigate = useNavigate();

  const [isVerified, setIsVerified] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyStep, setVerifyStep] = useState<1 | 2>(1);
  const [code, setCode] = useState("");

  const [showPasswordChange, setShowPasswordChange] = useState(false);

  const handleLogout = () => {
    navigate("/auth"); // To the landing page
  };

  const handleVerifyNow = () => {
    setShowVerifyModal(true);
    setVerifyStep(1);
  };

  const handleSendCode = () => {
    // mock send code
    setVerifyStep(2);
  };

  const handleVerifyCode = () => {
    if (code.length > 3) {
      setIsVerified(true);
      setShowVerifyModal(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl pb-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-neutral-500 dark:text-neutral-400 mt-1">
          Manage your account and application preferences.
        </p>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Account Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <Label className="text-sm font-medium text-neutral-500">
                  Email Address
                </Label>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-medium text-base">
                    nexusai_{userRole}@iacademy.edu.ph
                  </span>
                  {isVerified ? (
                    <span className="flex items-center text-green-600 bg-green-50 dark:bg-green-900/20 px-2 py-0.5 rounded text-xs font-semibold">
                      <CheckCircle2 size={14} className="mr-1" /> Verified
                    </span>
                  ) : (
                    <span className="flex items-center text-amber-600 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded text-xs font-semibold">
                      <AlertCircle size={14} className="mr-1" /> Unverified
                    </span>
                  )}
                </div>
              </div>
              {!isVerified && (
                <Button variant="outline" size="sm" onClick={handleVerifyNow}>
                  Verify now
                </Button>
              )}
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <Label className="text-sm font-medium text-neutral-500">
                  Password
                </Label>
                <div className="font-mono text-lg mt-1 tracking-widest">
                  A*******l2
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPasswordChange(!showPasswordChange)}
              >
                Change Password
              </Button>
            </div>

            {showPasswordChange && (
              <div className="bg-neutral-50 dark:bg-neutral-900/50 p-4 rounded-lg space-y-4 border border-neutral-200 dark:border-neutral-800 animate-in fade-in slide-in-from-top-4">
                <div className="space-y-2">
                  <Label>Current Password</Label>
                  <Input type="password" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>New Password</Label>
                    <Input type="password" />
                  </div>
                  <div className="space-y-2">
                    <Label>Confirm New Password</Label>
                    <Input type="password" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="secondary"
                    onClick={() => setShowPasswordChange(false)}
                  >
                    Cancel
                  </Button>
                  <Button variant="primary">Update Password</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between py-3">
              <div>
                <Label className="text-base font-medium">Dark Mode</Label>
                <p className="text-sm text-neutral-500 mt-1">
                  Switch between light and dark color themes.
                </p>
              </div>
              <Switch
                checked={theme === "dark"}
                onCheckedChange={(checked) =>
                  setTheme(checked ? "dark" : "light")
                }
              />
            </div>
          </CardContent>
        </Card>

        <div className="pt-4 flex justify-end">
          <Button
            variant="outline"
            className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-red-900/30 dark:hover:bg-red-900/20"
            onClick={handleLogout}
          >
            <LogOut size={16} className="mr-2" />
            Log out
          </Button>
        </div>
      </div>

      {/* Verify Modal Overlay */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 w-full max-w-md rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold mb-2">Verify Email Address</h3>
              {verifyStep === 1 ? (
                <>
                  <p className="text-neutral-500 mb-6">
                    We will send a verification code to{" "}
                    <strong>nexusai_{userRole}@iacademy.edu.ph</strong>.
                  </p>
                  <div className="flex justify-end gap-3">
                    <Button
                      variant="secondary"
                      onClick={() => setShowVerifyModal(false)}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleSendCode}>Send Code</Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-neutral-500 mb-4">
                    Enter the 6-digit code sent to your email.
                  </p>
                  <div className="space-y-4 mb-6">
                    <div className="space-y-2">
                      <Label>Verification Code</Label>
                      <Input
                        placeholder="000000"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        className="text-center tracking-widest font-mono text-lg"
                        maxLength={6}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-3">
                    <Button
                      variant="secondary"
                      onClick={() => setShowVerifyModal(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleVerifyCode}
                      disabled={code.length < 4}
                    >
                      Verify
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
