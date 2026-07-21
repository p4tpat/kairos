import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
} from "../../components/ui";
import { useNavigate } from "react-router";
import { Calendar, Layers, Clock, Zap } from "lucide-react";

export function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex flex-col font-sans">
      <header className="flex items-center justify-between px-6 py-4 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <Calendar size={24} />
          <span className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
            NexusAI
          </span>
        </div>
        <div className="flex items-center gap-4"></div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6 md:p-12">
        <div className="max-w-4xl w-full text-center space-y-8">
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 pb-2">
            Intelligent Academic Scheduling
          </h1>
          <p className="text-xl text-neutral-600 dark:text-neutral-400 max-w-2xl mx-auto">
            NexusAI leverages advanced algorithms including Constraint
            Programming, Genetic Algorithms, and Simulated Annealing to generate
            optimal conflict-free schedules in seconds.
          </p>

          <div className="flex items-center justify-center gap-4 pt-4">
            <Button
              size="lg"
              className="h-12 px-8 text-lg"
              onClick={() => navigate("/login")}
            >
              Get Started
            </Button>
          </div>

          <div className="grid md:grid-cols-3 gap-6 pt-16 text-left">
            <Card className="border-none shadow-sm bg-white/50 dark:bg-neutral-900/50 backdrop-blur-sm">
              <CardHeader>
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center mb-4">
                  <Layers size={24} />
                </div>
                <CardTitle className="text-xl">
                  Constraint Programming
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-neutral-500">
                  Generates initial feasible schedules strictly adhering to hard
                  constraints like room capacities and instructor availability.
                </p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-sm bg-white/50 dark:bg-neutral-900/50 backdrop-blur-sm">
              <CardHeader>
                <div className="w-12 h-12 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center mb-4">
                  <Zap size={24} />
                </div>
                <CardTitle className="text-xl">Genetic Algorithm</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-neutral-500">
                  Evolves populations of schedules evaluating fitness functions
                  based on soft constraints and preferences.
                </p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-sm bg-white/50 dark:bg-neutral-900/50 backdrop-blur-sm">
              <CardHeader>
                <div className="w-12 h-12 bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 rounded-lg flex items-center justify-center mb-4">
                  <Clock size={24} />
                </div>
                <CardTitle className="text-xl">Simulated Annealing</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-neutral-500">
                  High-precision local refinement utilizing probabilistic
                  acceptance to escape local optima for the perfect timetable.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center text-sm text-neutral-500 dark:text-neutral-400 border-t border-neutral-200 dark:border-neutral-800">
        &copy; {new Date().getFullYear()} NexusAI. All rights reserved.
      </footer>
    </div>
  );
}
