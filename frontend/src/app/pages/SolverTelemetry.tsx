import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Label,
} from "../components/ui";
import { Play, Pause, RotateCcw, Sliders, Activity } from "lucide-react";

export function SolverTelemetry() {
  const [solverStatus, setSolverStatus] = useState<
    "idle" | "running" | "paused" | "completed"
  >("idle");
  const [generation, setGeneration] = useState(145);
  const maxGenerations = 500;

  // Soft Constraint Weight Sliders State
  const [weights, setWeights] = useState({
    instructorPreference: 1.0,
    cohortGap: 2.0,
    roomStability: 0.5,
  });

  const handleStartSolver = () => {
    setSolverStatus("running");
  };

  const handlePauseSolver = () => {
    setSolverStatus("paused");
  };

  const handleResetSolver = () => {
    setSolverStatus("idle");
    setGeneration(0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Solver Telemetry &amp; Guided Rerun
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#155DFC]/10 text-[#155DFC] dark:text-[#38BDF8] border border-[#155DFC]/20">
              C++ OR-Tools Engine
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor real-time energy convergence, configure soft constraint
            penalty weights, and trigger guided schedule re-runs.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {solverStatus === "idle" && (
            <Button
              onClick={handleStartSolver}
              className="bg-[#155DFC] hover:bg-blue-600 text-white font-bold gap-2 text-xs shadow-md"
            >
              <Play size={15} /> Start Solver
            </Button>
          )}
          {solverStatus === "running" && (
            <Button
              onClick={handlePauseSolver}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2 text-xs shadow-md"
            >
              <Pause size={15} /> Pause Execution
            </Button>
          )}
          {solverStatus === "paused" && (
            <Button
              onClick={handleStartSolver}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-xs shadow-md"
            >
              <Play size={15} /> Resume Solver
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleResetSolver}
            className="text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A]"
          >
            <RotateCcw size={14} /> Reset
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Soft Constraint Weight Controls */}
        <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl">
          <CardHeader className="border-b border-slate-200 dark:border-[#1E2E4A] p-6">
            <div className="flex items-center gap-2">
              <Sliders
                size={18}
                className="text-[#155DFC] dark:text-[#38BDF8]"
              />
              <CardTitle className="text-slate-900 dark:text-slate-100 text-base">
                Soft Weight Settings
              </CardTitle>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tune optimization priority weights prior to solver execution.
            </p>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {/* Slider 1: Instructor Preference */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <Label className="font-semibold text-slate-800 dark:text-slate-200">
                  Instructor Preference Weight
                </Label>
                <span className="font-bold text-[#155DFC] dark:text-[#38BDF8]">
                  {weights.instructorPreference.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="0.1"
                value={weights.instructorPreference}
                onChange={(e) =>
                  setWeights({
                    ...weights,
                    instructorPreference: parseFloat(e.target.value),
                  })
                }
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#155DFC]"
              />
              <p className="text-[11px] text-slate-500">
                Penalizes assigning instructors to non-preferred timeslots.
              </p>
            </div>

            {/* Slider 2: Cohort Gap Minimization */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <Label className="font-semibold text-slate-800 dark:text-slate-200">
                  Cohort Gap Minimization
                </Label>
                <span className="font-bold text-[#155DFC] dark:text-[#38BDF8]">
                  {weights.cohortGap.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="0.1"
                value={weights.cohortGap}
                onChange={(e) =>
                  setWeights({
                    ...weights,
                    cohortGap: parseFloat(e.target.value),
                  })
                }
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#155DFC]"
              />
              <p className="text-[11px] text-slate-500">
                Penalizes idle gaps &gt; 1 hour in student cohort schedules.
              </p>
            </div>

            {/* Slider 3: Room Stability */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <Label className="font-semibold text-slate-800 dark:text-slate-200">
                  Room Location Stability
                </Label>
                <span className="font-bold text-[#155DFC] dark:text-[#38BDF8]">
                  {weights.roomStability.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="0.1"
                value={weights.roomStability}
                onChange={(e) =>
                  setWeights({
                    ...weights,
                    roomStability: parseFloat(e.target.value),
                  })
                }
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#155DFC]"
              />
              <p className="text-[11px] text-slate-500">
                Penalizes switching room locations for consecutive lectures.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right Column (2 Spans): Real-Time Telemetry Metrics & Energy Convergence */}
        <div className="lg:col-span-2 space-y-6">
          {/* Telemetry Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 rounded-2xl">
              <div className="text-xs font-semibold text-slate-400">
                Generation
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                {generation}{" "}
                <span className="text-xs font-normal text-slate-500">
                  / {maxGenerations}
                </span>
              </div>
            </Card>

            <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 rounded-2xl">
              <div className="text-xs font-semibold text-slate-400">
                Best Energy
              </div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                12.4{" "}
                <span className="text-xs font-normal text-slate-500">E</span>
              </div>
            </Card>

            <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 rounded-2xl">
              <div className="text-xs font-semibold text-slate-400">
                Hard Violations
              </div>
              <div className="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-1">
                0
              </div>
            </Card>

            <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 rounded-2xl">
              <div className="text-xs font-semibold text-slate-400">
                Stagnation Count
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                12{" "}
                <span className="text-xs font-normal text-slate-500">gens</span>
              </div>
            </Card>
          </div>

          {/* Energy Convergence Graph Simulation Container */}
          <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-[#1E2E4A]">
              <div className="flex items-center gap-2">
                <Activity
                  size={18}
                  className="text-[#155DFC] dark:text-[#38BDF8]"
                />
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  Live Energy Convergence Curve
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                500ms REST Telemetry
              </span>
            </div>

            <div className="h-56 mt-4 flex items-end justify-between gap-2 px-4 py-2 bg-slate-50/50 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200 dark:border-[#1E2E4A]">
              {[
                120, 95, 78, 62, 50, 42, 35, 28, 22, 18, 15, 14, 13.5, 13, 12.4,
              ].map((val, idx) => (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center gap-1 group"
                >
                  <div
                    style={{ height: `${(val / 120) * 100}%` }}
                    className="w-full bg-[#155DFC] dark:bg-[#38BDF8] rounded-t-sm transition-all group-hover:brightness-125"
                  />
                  <span className="text-[9px] text-slate-400 hidden group-hover:block">
                    {val}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
