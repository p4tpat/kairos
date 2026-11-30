import { useState } from "react";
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
import { LogOut } from "lucide-react";
import { api } from "../services/api";

export function Settings() {
  const { theme, setTheme, userRole, currentUser, setCurrentUser } =
    useAppContext();
  const navigate = useNavigate();

  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("kairos_token");
    setCurrentUser(undefined);
    navigate("/auth/login");
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters.");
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          Manage your account and application preferences.
        </p>
      </div>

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
                  <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Current Password
                  </Label>
                  <Input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      New Password
                    </Label>
                    <Input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Confirm New Password
                    </Label>
                    <Input
                      type="password"
                      required
                      minLength={6}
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
