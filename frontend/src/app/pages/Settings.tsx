import { useEffect, useState } from "react";
import { toast } from "sonner";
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
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  Mail,
  RefreshCw,
} from "lucide-react";
import { api } from "../services/api";
import { PageHeader } from "../components/PagePatterns";

export function Settings() {
  const { theme, setTheme, userRole, currentUser, setCurrentUser } =
    useAppContext();
  const navigate = useNavigate();

  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const [emailStatus, setEmailStatus] = useState<{
    mode: "smtp" | "console";
    provider: string;
    smtp_host: string | null;
    smtp_port: number;
    use_tls: boolean;
    use_ssl: boolean;
    from_email: string;
    frontend_url: string;
    credentials_configured: boolean;
  } | null>(null);
  const [testRecipient, setTestRecipient] = useState("");
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{
    status: "sent" | "logged" | "failed";
    to_email: string;
    detail: string;
  } | null>(null);

  const loadEmailDiagnostics = async () => {
    if (userRole !== "admin") return;
    try {
      const status = await api.getAdminEmailStatus();
      setEmailStatus(status);
    } catch {
      // Ignore if unauthorized
    }
  };

  useEffect(() => {
    if (userRole === "admin") {
      loadEmailDiagnostics();
    }
  }, [userRole]);

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingTestEmail(true);
    setTestEmailResult(null);
    try {
      const res = await api.sendAdminTestEmail(testRecipient.trim() || undefined);
      setTestEmailResult({
        status: res.status,
        to_email: res.to_email,
        detail: res.detail,
      });
      await loadEmailDiagnostics();
      if (res.status === "sent") {
        toast.success(`Test email sent to ${res.to_email}.`);
      } else if (res.status === "logged") {
        toast.info(res.detail);
      } else {
        toast.error(res.detail);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to send test email.");
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("kairos_token");
    setCurrentUser(undefined);
    navigate("/auth/login");
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match.");
      return;
    }
    setIsUpdating(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      toast.success(res.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update password.");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl pb-12">
      <PageHeader
        title="Settings"
        description="Manage your account security, signed-in session, and application theme."
      />

      <div className="space-y-6">
        <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]">
          <CardHeader>
            <CardTitle className="text-slate-900 dark:text-slate-100">
              Account Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-3 border-b border-slate-100 dark:border-[#1E2E4A]">
              <div>
                <Label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Signed-in Email ({userRole})
                </Label>
                <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 mt-1">
                  {currentUser?.email || `${userRole}@kairos.edu`}
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-3 border-b border-slate-100 dark:border-[#1E2E4A]">
              <div>
                <Label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Password
                </Label>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Secured with PBKDF2-SHA256 hashing on the backend
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPasswordChange(!showPasswordChange)}
              >
                {showPasswordChange ? "Close" : "Change Password"}
              </Button>
            </div>

            {showPasswordChange && (
              <form
                onSubmit={handleUpdatePassword}
                className="bg-slate-50 dark:bg-[#0B1220] p-4 rounded-xl space-y-4 border border-slate-200 dark:border-[#1E2E4A]"
              >
                <div className="space-y-1.5">
                  <Label
                    htmlFor="settings-current-password"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Current Password
                  </Label>
                  <Input
                    id="settings-current-password"
                    name="current-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="settings-new-password"
                      className="text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      New Password
                    </Label>
                    <Input
                      id="settings-new-password"
                      name="new-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="settings-confirm-password"
                      className="text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Confirm New Password
                    </Label>
                    <Input
                      id="settings-confirm-password"
                      name="confirm-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowPasswordChange(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" disabled={isUpdating}>
                    {isUpdating ? "Updating..." : "Update Password"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]">
          <CardHeader>
            <CardTitle className="text-slate-900 dark:text-slate-100">
              Appearance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between py-3">
              <div>
                <Label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Dark Mode
                </Label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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

        {userRole === "admin" && (
          <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail
                  size={18}
                  className="text-[#155DFC] dark:text-[#38BDF8]"
                />
                <CardTitle className="text-slate-900 dark:text-slate-100">
                  Outbound Email &amp; Brevo SMTP
                </CardTitle>
              </div>
              <div className="flex items-center gap-2">
                {emailStatus && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      emailStatus.mode === "smtp"
                        ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400"
                        : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400"
                    }`}
                  >
                    {emailStatus.mode === "smtp"
                      ? "SMTP Active"
                      : "Console Mode (Dev)"}
                  </span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={loadEmailDiagnostics}
                  title="Reload .env status"
                  className="h-8 px-2"
                >
                  <RefreshCw size={13} />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {emailStatus && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      Transport / Relay
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {emailStatus.provider}
                      {emailStatus.smtp_host
                        ? ` (${emailStatus.smtp_host}:${emailStatus.smtp_port})`
                        : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      SMTP Credentials (.env)
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {emailStatus.credentials_configured
                        ? "Configured"
                        : "Missing (add username & key in .env)"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      Sender Address (From)
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 break-all">
                      {emailStatus.from_email}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      Activation Link Base URL
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 break-all">
                      {emailStatus.frontend_url}
                    </span>
                  </div>
                </div>
              )}

              <form
                onSubmit={handleSendTestEmail}
                className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end"
              >
                <div className="flex-1 space-y-1.5">
                  <Label
                    htmlFor="test-email-recipient"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Send Verification Test Email
                  </Label>
                  <Input
                    id="test-email-recipient"
                    name="to_email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    placeholder={
                      currentUser?.email || "recipient@example.com"
                    }
                    value={testRecipient}
                    onChange={(e) => setTestRecipient(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSendingTestEmail}
                  className="shrink-0 h-10"
                >
                  {isSendingTestEmail ? "Sending..." : "Send Test Email"}
                </Button>
              </form>

              {testEmailResult && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2 p-3 rounded-xl border text-xs ${
                    testEmailResult.status === "sent"
                      ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-200"
                      : testEmailResult.status === "logged"
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-700/40 text-amber-800 dark:text-amber-200"
                        : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-700/40 text-red-700 dark:text-red-300"
                  }`}
                >
                  {testEmailResult.status === "failed" ? (
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold">
                      {testEmailResult.status === "sent"
                        ? `Delivered to ${testEmailResult.to_email}`
                        : testEmailResult.status === "logged"
                          ? "Logged to backend console"
                          : `Delivery failed for ${testEmailResult.to_email}`}
                    </div>
                    <p className="mt-0.5 opacity-90">{testEmailResult.detail}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <div className="pt-4 flex justify-end">
          <Button
            variant="outline"
            className="text-red-600 border-red-200 hover:bg-red-50 dark:border-red-900/50 dark:bg-[#0B1220] dark:text-red-400 dark:hover:bg-red-950/30"
            onClick={handleLogout}
          >
            <LogOut size={16} className="mr-2" />
            Log out
          </Button>
        </div>
      </div>
    </div>
  );
}
