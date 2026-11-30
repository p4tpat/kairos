import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Label,
} from "../components/ui";
import {
  Play,
  Pause,
  RotateCcw,
  Sliders,
  Activity,
  Square,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { api } from "../services/api";
import { useAppContext } from "../context/AppContext";

interface TelemetryPoint {
  generation: number;
  energy: number;
  hardViolations: number;
}

export function SolverTelemetry() {
  const navigate = useNavigate();
  const { activeTerm, refreshTimetables } = useAppContext();
  const [searchParams] = useSearchParams();
  const [solverStatus, setSolverStatus] = useState<
    "idle" | "running" | "paused" | "completed" | "failed"
  >("idle");
  const [generation, setGeneration] = useState<number>(0);
  const [bestEnergy, setBestEnergy] = useState<number | null>(null);
  const [stagnationCount, setStagnationCount] = useState<number>(0);
  const [hardViolations, setHardViolations] = useState<number>(0);
  const [activeSolverId, setActiveSolverId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [persistenceWarning, setPersistenceWarning] = useState<string | null>(
    null,
  );
  const [solvedTimetableId, setSolvedTimetableId] = useState<string | null>(
    null,
  );
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryPoint[]>(
    [],
  );

  const maxGenerations = 500;
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Soft Constraint Weight Sliders State
  const [weights, setWeights] = useState({
    instructorPreference: 1.0,
    cohortGap: 2.0,
    roomStability: 0.5,
    instructorWorkloadBalance: 3.0,
  });

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  // Cleanup polling interval on unmount
  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const startPolling = useCallback(
    (solverId: string) => {
      stopPolling();
      pollIntervalRef.current = setInterval(async () => {
        try {
          const progress = await api.getSolverProgress(solverId);
          const gen = progress.current_generation ?? 0;
          const eng = progress.best_energy;
          const hv = progress.hard_violations ?? 0;

          if (progress.current_generation !== undefined) {
            setGeneration(progress.current_generation);
          }
          if (eng !== undefined) {
            setBestEnergy(eng);
            setTelemetryHistory((prev) => {
              const last = prev[prev.length - 1];
              if (
                last &&
                last.generation === gen &&
                last.energy === Number(eng.toFixed(2))
              ) {
                return prev;
              }
              return [
                ...prev.slice(-199),
                {
                  generation: gen,
                  energy: Number(eng.toFixed(2)),
                  hardViolations: hv,
                },
              ];
            });
          }
          if (progress.stagnation !== undefined) {
            setStagnationCount(progress.stagnation);
          }
          if (progress.hard_violations !== undefined) {
            setHardViolations(progress.hard_violations);
          }

          if (progress.status === "completed") {
            setSolverStatus("completed");
            stopPolling();
            if (progress.persistence_warning) {
              setPersistenceWarning(progress.persistence_warning);
              toast.warning(progress.persistence_warning);
            } else if (progress.timetable_id) {
              setSolvedTimetableId(progress.timetable_id);
              toast.success("Optimization complete! Schedule saved.");
            }
            refreshTimetables().catch(() => {});
          } else if (progress.status === "paused") {
            setSolverStatus("paused");
            stopPolling();
          } else if (progress.status === "failed") {
            setSolverStatus("failed");
            setErrorMessage(
              progress.error_message || "Solver run encountered an error.",
            );
            stopPolling();
          }
        } catch (pollErr: unknown) {
          console.warn("Polling error:", pollErr);
        }
      }, 250);
    },
    [stopPolling, refreshTimetables],
  );

  const handleStartSolver = async () => {
    setErrorMessage(null);
    setPersistenceWarning(null);
    setSolvedTimetableId(null);
    setTelemetryHistory([]);
    setGeneration(0);
    setBestEnergy(null);
    setStagnationCount(0);
    setHardViolations(0);
    setSolverStatus("running");

    const termId = searchParams.get("termId") || activeTerm?.id || "";
    const instanceId = searchParams.get("instanceId") || undefined;

    try {
      const createRes = await api.createSolverRun(termId, {
        max_generations: maxGenerations,
        target_timetable_id: instanceId,
        instructor_preference_weight: weights.instructorPreference,
        cohort_gap_weight: weights.cohortGap,
        room_stability_weight: weights.roomStability,
        instructor_workload_balance_weight: weights.instructorWorkloadBalance,
      });

      const solverId = createRes.solver_id;
      setActiveSolverId(solverId);
      await api.startSolverRun(solverId);
      startPolling(solverId);
    } catch (err: any) {
      setSolverStatus("failed");
      const msg = err?.message || "Failed to initialize C++ solver run.";
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  const handlePauseSolver = async () => {
    if (!activeSolverId) return;
    try {
      await api.pauseSolverRun(activeSolverId);
      stopPolling();
      setSolverStatus("paused");
      toast.info("Solver paused.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to pause solver.");
    }
  };

  const handleResumeSolver = async () => {
    if (!activeSolverId) {
      await handleStartSolver();
      return;
    }
    try {
      setErrorMessage(null);
      await api.resumeSolverRun(activeSolverId);
      setSolverStatus("running");
      startPolling(activeSolverId);
      toast.info("Solver resumed.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to resume solver.");
    }
  };

  const handleCancelSolver = async () => {
    if (!activeSolverId) return;
    try {
      await api.cancelSolverRun(activeSolverId);
      stopPolling();
      setSolverStatus("idle");
      toast.info("Solver run cancelled.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to cancel solver.");
    }
  };

  const handleResetSolver = async () => {
    stopPolling();
    setSolverStatus("idle");
    setGeneration(0);
    setBestEnergy(null);
    setStagnationCount(0);
    setHardViolations(0);
    setTelemetryHistory([]);
    setErrorMessage(null);
    setPersistenceWarning(null);
    setSolvedTimetableId(null);

    if (activeSolverId) {
      try {
        await api.deleteSolverRun(activeSolverId);
      } catch {
        // ignore delete error on reset
      }
      setActiveSolverId(null);
    }
  };

  const handleViewCanvas = () => {
    const termId = searchParams.get("termId") || activeTerm?.id || "";
    const instanceId =
      solvedTimetableId || searchParams.get("instanceId") || "";
    const params = new URLSearchParams({ tab: "canvas" });
    if (termId) params.set("termId", termId);
    if (activeTerm?.name) params.set("term", activeTerm.name);
    if (instanceId) params.set("instanceId", instanceId);
    navigate(`/dashboard?${params.toString()}`);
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
              C++23 Engine Integration
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Term: {activeTerm?.name || "No Active Term"} • Connected to FastAPI
            C++ Solver Manager &amp; Live REST Telemetry.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {(solverStatus === "idle" ||
            solverStatus === "completed" ||
            solverStatus === "failed") && (
            <Button
              onClick={handleStartSolver}
              className="bg-[#155DFC] hover:bg-blue-600 text-white font-bold gap-2 text-xs shadow-md"
            >
              <Play size={15} />{" "}
              {solverStatus === "completed" ? "Rerun Solver" : "Start Solver"}
            </Button>
          )}
          {solverStatus === "running" && (
            <>
              <Button
                onClick={handlePauseSolver}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2 text-xs shadow-md"
              >
                <Pause size={15} /> Pause Execution
              </Button>
              <Button
                variant="outline"
                onClick={handleCancelSolver}
                className="text-xs font-semibold gap-1.5 border-rose-300 dark:border-rose-800/50 text-rose-600 dark:text-rose-400"
              >
                <Square size={13} /> Stop
              </Button>
            </>
          )}
          {solverStatus === "paused" && (
            <>
              <Button
                onClick={handleResumeSolver}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-xs shadow-md"
              >
                <Play size={15} /> Resume Solver
              </Button>
              <Button
                variant="outline"
                onClick={handleCancelSolver}
                className="text-xs font-semibold gap-1.5 border-rose-300 dark:border-rose-800/50 text-rose-600 dark:text-rose-400"
              >
                <Square size={13} /> Cancel Run
              </Button>
            </>
          )}
          {solverStatus === "completed" && !persistenceWarning && (
            <Button
              variant="outline"
              onClick={handleViewCanvas}
              className="text-xs font-semibold gap-1.5 border-[#155DFC]/40 text-[#155DFC] dark:text-[#38BDF8]"
            >
              View on Canvas <ArrowRight size={14} />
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

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-semibold">
          {errorMessage}
        </div>
      )}

      {persistenceWarning && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-medium flex items-start gap-2.5">
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-500" />
          <span>{persistenceWarning}</span>
        </div>
      )}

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
                Penalizes idle gaps between classes in student cohort schedules.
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
                Penalizes switching room locations for same-day cohort classes.
              </p>
            </div>

            {/* Slider 4: Instructor Workload Balancing */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <Label className="font-semibold text-slate-800 dark:text-slate-200">
                  Instructor Workload Balance
                </Label>
                <span className="font-bold text-[#155DFC] dark:text-[#38BDF8]">
                  {weights.instructorWorkloadBalance.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="0.1"
                value={weights.instructorWorkloadBalance}
                onChange={(e) =>
                  setWeights({
                    ...weights,
                    instructorWorkloadBalance: parseFloat(e.target.value),
                  })
                }
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#155DFC]"
              />
              <p className="text-[11px] text-slate-500">
                Penalizes uneven variance in total teaching units allocated
                across faculty.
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
                {generation === 0 ? "--" : generation}{" "}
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
                {bestEnergy === null ? "--" : bestEnergy.toFixed(2)}{" "}
                <span className="text-xs font-normal text-slate-500">E</span>
              </div>
            </Card>

            <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 rounded-2xl">
              <div className="text-xs font-semibold text-slate-400">
                Hard Violations
              </div>
              <div className="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-1">
                {hardViolations}
              </div>
            </Card>

            <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-4 rounded-2xl">
              <div className="text-xs font-semibold text-slate-400">
                Stagnation Count
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
                {stagnationCount}{" "}
                <span className="text-xs font-normal text-slate-500">gens</span>
              </div>
            </Card>
          </div>

          {/* Live Recharts Convergence Curve */}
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
              <span className="text-xs text-slate-500 font-semibold">
                {solverStatus === "idle"
                  ? "Ready to run"
                  : solverStatus === "paused"
                    ? "Paused on backend"
                    : solverStatus === "completed"
                      ? "Execution Completed ✓"
                      : solverStatus === "failed"
                        ? "Execution Stopped"
                        : "Live Backend Telemetry (250ms)"}
              </span>
            </div>

            <div className="h-64 mt-4 p-3 bg-slate-50/50 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200 dark:border-[#1E2E4A]">
              {telemetryHistory.length === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
                  <Activity
                    size={24}
                    className="opacity-40 animate-pulse text-[#155DFC]"
                  />
                  <span>
                    Click &ldquo;Start Solver&rdquo; to plot live energy
                    convergence from C++23 engine
                  </span>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={telemetryHistory}
                    margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148,163,184,0.2)"
                    />
                    <XAxis
                      dataKey="generation"
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      label={{
                        value: "Generation",
                        position: "insideBottomRight",
                        offset: -2,
                        fontSize: 11,
                        fill: "#94a3b8",
                      }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      width={52}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#1e2e4a",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "#f8fafc",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="energy"
                      name="Best Energy"
                      stroke="#155DFC"
                      strokeWidth={2.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
