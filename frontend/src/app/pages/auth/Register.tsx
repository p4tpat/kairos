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

export function Register() {
  const navigate = useNavigate();
  const [role, setRole] = useState<"student" | "instructor">("student");

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Sign Up</CardTitle>
          <p className="text-neutral-500 mt-2">Create an account for NexusAI</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex gap-2 p-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg">
            <Button
              variant={role === "student" ? "primary" : "ghost"}
              className={`flex-1 ${role === "student" ? "shadow-sm" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"}`}
              onClick={() => setRole("student")}
            >
              Student
            </Button>
            <Button
              variant={role === "instructor" ? "primary" : "ghost"}
              className={`flex-1 ${role === "instructor" ? "shadow-sm" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"}`}
              onClick={() => setRole("instructor")}
            >
              Instructor
            </Button>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Email Address</Label>
              <Input type="email" placeholder="email@iacademy.edu.ph" />
            </div>
            <div className="space-y-2">
              <Label>Password</Label>
              <Input type="password" />
            </div>
            <Button className="w-full" onClick={() => navigate("/")}>
              Register as {role === "student" ? "Student" : "Faculty"}
            </Button>
          </div>

          <div className="text-center text-sm pt-4 border-t border-neutral-100 dark:border-neutral-800">
            Already have an account?{" "}
            <Button
              variant="link"
              className="px-1"
              onClick={() => navigate("/login")}
            >
              Log In
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
