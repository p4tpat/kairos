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
import { useAppContext } from "../../context/AppContext";

export function Login() {
  const navigate = useNavigate();
  const { setUserRole } = useAppContext();
  const [role, setRole] = useState<"admin" | "student" | "instructor" | null>(
    null,
  );

  if (!role) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Log In to NexusAI</CardTitle>
            <p className="text-neutral-500 mt-2">
              Select your role to continue
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              variant="outline"
              className="w-full justify-start h-14 text-lg"
              onClick={() => setRole("admin")}
            >
              Administrator
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start h-14 text-lg"
              onClick={() => setRole("instructor")}
            >
              Instructor
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start h-14 text-lg"
              onClick={() => setRole("student")}
            >
              Student
            </Button>

            <div className="mt-6 text-center text-sm">
              <Button variant="ghost" onClick={() => navigate("/auth")}>
                Back to Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Log In ({role})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Email Address</Label>
            <Input type="email" placeholder="email@iacademy.edu.ph" />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input type="password" />
          </div>
          <Button
            className="w-full"
            onClick={() => {
              setUserRole(role);
              navigate("/");
            }}
          >
            Log In
          </Button>

          <div className="flex justify-between text-sm pt-4">
            <Button
              variant="link"
              className="px-0 text-neutral-500"
              onClick={() => setRole(null)}
            >
              Change Role
            </Button>
            <Button
              variant="link"
              className="px-0 text-blue-600"
              onClick={() => navigate("/forgot-password")}
            >
              Forgot Password?
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
