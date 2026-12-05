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
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "../components/ui/tooltip";
import { PageHeader, DismissibleTip } from "../components/PagePatterns";
import {
  Play,
  Pause,
  RotateCcw,
  Sliders,
  Activity,
  Square,
  AlertTriangle,
  ArrowRight,
  HelpCircle,
  Sparkles,
  Layers,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { api } from "../services/api";
import { useAppContext } from "../context/AppContext";
import { AiMessageText } from "../components/AiMessageText";

interface TelemetryPoint {
  generation: number;
  energy: number;
  hardViolations: number;
}

export function SolverTelemetry() {
  const navigate = useNavigate();
  const { activeTerm, timetables, refreshTimetables } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [targetInstanceId, setTargetInstanceId] = useState<string>(
    () => searchParams.get("instanceId") || "__new__",
  );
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
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [isAiDiagnosing, setIsAiDiagnosing] = useState(false);

  const maxGenerations = 500;
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Soft Constraint Weight Sliders State
  const [weights, setWeights] = useState({
    instructorPreference: 1.0,
    cohortPreference: 1.0,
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

  // Sync selector when URL instanceId changes or disappears
  useEffect(() => {
    const paramId = searchParams.get("instanceId");
    if (paramId) {
      setTargetInstanceId(paramId);
    } else {
      setTargetInstanceId("__new__");
    }
  }, [searchParams]);

  const handleStartSolver = async () => {
    setErrorMessage(null);
    setPersistenceWarning(null);
    setSolvedTimetableId(null);
    setAiAnalysis(null);
    setTelemetryHistory([]);
    setGeneration(0);
    setBestEnergy(null);
    setStagnationCount(0);
    setHardViolations(0);
    setSolverStatus("running");

    const termId = searchParams.get("termId") || activeTerm?.id || "";

    try {
      let resolvedTargetId =
        targetInstanceId === "__new__" ? undefined : targetInstanceId;

      if (!resolvedTargetId && termId) {
        const createdDraft = await api.createTimetable(termId);
        resolvedTargetId = createdDraft.id;
        setTargetInstanceId(createdDraft.id);
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("instanceId", createdDraft.id);
          return next;
        });
        await refreshTimetables().catch(() => {});
      }

      const createRes = await api.createSolverRun(termId, {
        max_generations: maxGenerations,
        ...(resolvedTargetId ? { target_timetable_id: resolvedTargetId } : {}),
        instructor_preference_weight: weights.instructorPreference,
        cohort_preference_weight: weights.cohortPreference,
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
      toast.error(msg.split("\n")[0]);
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
    setAiAnalysis(null);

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
      solvedTimetableId ||
      (targetInstanceId !== "__new__" ? targetInstanceId : "") ||
      searchParams.get("instanceId") ||
      "";
    const params = new URLSearchParams({ tab: "canvas" });
    if (termId) params.set("termId", termId);
    if (activeTerm?.name) params.set("term", activeTerm.name);
    if (instanceId) params.set("instanceId", instanceId);
    navigate(`/dashboard?${params.toString()}`);
  };

  const handleAiDiagnose = async () => {
    setIsAiDiagnosing(true);
    try {
      const termId = searchParams.get("termId") || activeTerm?.id || undefined;
      const res = await api.aiDiagnose({
        term_id: termId,
        error_message: errorMessage || persistenceWarning || undefined,
        generation,
        best_energy: bestEnergy ?? undefined,
        hard_violations: hardViolations,
        stagnation: stagnationCount,
        weights: {
          instructor_preference_weight: weights.instructorPreference,
          cohort_preference_weight: weights.cohortPreference,
          cohort_gap_weight: weights.cohortGap,
          room_stability_weight: weights.roomStability,
          instructor_workload_balance_weight: weights.instructorWorkloadBalance,
        },
      });
      setAiAnalysis(res.analysis);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate AI diagnosis.");
    } finally {
      setIsAiDiagnosing(false);
    }
  };

  const selectedTimetable = timetables.find((t) => t.id === targetInstanceId);

  const weightPresets = [
    {
      label: "Balanced",
      values: {
        instructorPreference: 1.0,
        cohortPreference: 1.0,
        cohortGap: 2.0,
        roomStability: 0.5,
        instructorWorkloadBalance: 3.0,
      },
    },
    {
      label: "Faculty Comfort",
      values: {
        instructorPreference: 4.0,
        cohortPreference: 1.0,
        cohortGap: 1.5,
        roomStability: 0.5,
        instructorWorkloadBalance: 4.0,
      },
    },
    {
      label: "Compact Student",
      values: {
        instructorPreference: 1.0,
        cohortPreference: 3.5,
        cohortGap: 4.5,
        roomStability: 2.0,
        instructorWorkloadBalance: 2.0,
      },
    },
    {
      label: "Room Stability",
      values: {
        instructorPreference: 1.0,
        cohortPreference: 1.0,
        cohortGap: 1.5,
        roomStability: 4.0,
        instructorWorkloadBalance: 2.0,
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Solver Telemetry & Guided Rerun"
        stageLabel="Stage 3 · C++23 Optimization Engine"
        description={`Active Term: ${activeTerm?.name || "No Active Term"} · Tune soft priority weights and stream live evolutionary convergence.`}
        actions={
          <>
            {(solverStatus === "idle" ||
              solverStatus === "completed" ||
              solverStatus === "failed") && (
              <Button
                onClick={handleStartSolver}
                className="font-bold gap-2 text-xs shadow-sm"
              >
                <Play size={15} />
                {solverStatus === "completed" ? "Rerun Solver" : "Start Solver"}
              </Button>
            )}
            {solverStatus === "running" && (
              <>
                <Button
                  onClick={handlePauseSolver}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2 text-xs shadow-sm"
                >
                  <Pause size={15} /> Pause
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
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 text-xs shadow-sm"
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
              className="text-xs font-semibold gap-2"
            >
              <RotateCcw size={14} /> Reset
            </Button>
          </>
        }
      />

      <DismissibleTip storageKey="stage3_solver_telemetry">
        A schedule saves to the selected target timetable automatically only
        when <strong>Hard Violations = 0</strong>. Lower{" "}
        <strong>Best Energy</strong> reflects better adherence to your
        preference sliders.
      </DismissibleTip>

      {/* Explicit Target Instance Bar */}
      <Card className="p-4 rounded-2xl shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-[#0B1220] border border-blue-100 dark:border-[#1E2E4A] text-[#155DFC] dark:text-[#38BDF8] shrink-0">
              <Layers size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Target Timetable Instance
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Choose which timetable draft receives generated assignments when
                solving completes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={targetInstanceId}
              disabled={solverStatus === "running" || solverStatus === "paused"}
              onChange={(e) => {
                const nextId = e.target.value;
                setTargetInstanceId(nextId);
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  if (nextId === "__new__") {
                    next.delete("instanceId");
                  } else {
                    next.set("instanceId", nextId);
                  }
                  return next;
                });
              }}
              aria-label="Target Timetable Instance"
              className="h-9 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC] disabled:opacity-50"
            >
              <option value="__new__">
                + Create &amp; Solve into New Draft (Safe Default)
              </option>
              {timetables.map((tt, idx) => (
                <option key={tt.id} value={tt.id}>
                  {tt.isActive
                    ? `Published #${idx + 1} (${tt.assignments?.length || 0} slots) — Overwrites live`
                    : `Draft #${idx + 1} (${tt.assignments?.length || 0} slots)`}
                </option>
              ))}
            </select>

            {selectedTimetable?.isActive ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                <AlertTriangle size={12} />
                Targets Published Schedule
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {targetInstanceId === "__new__"
                  ? "Creates Safe Blank Draft"
                  : "Safe Draft Target"}
              </span>
            )}
          </div>
        </div>
      </Card>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-semibold whitespace-pre-line leading-relaxed flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={handleAiDiagnose}
            disabled={isAiDiagnosing}
            className="shrink-0 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#155DFC] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <Sparkles size={12} />
            {isAiDiagnosing ? "Analyzing..." : "Diagnose with AI"}
          </button>
        </div>
      )}

      {persistenceWarning && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-medium flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 whitespace-pre-line leading-relaxed">
            <AlertTriangle
              size={16}
              className="shrink-0 mt-0.5 text-amber-500"
            />
            <span>{persistenceWarning}</span>
          </div>
          <button
            type="button"
            onClick={handleAiDiagnose}
            disabled={isAiDiagnosing}
            className="shrink-0 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#155DFC] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <Sparkles size={12} />
            {isAiDiagnosing ? "Analyzing..." : "Diagnose with AI"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Soft Constraint Weight Controls */}
        <Card className="shadow-md rounded-2xl">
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
              Choose a quick preset or fine-tune optimization sliders before
              starting.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {weightPresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setWeights(preset.values)}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-[#155DFC] hover:text-[#155DFC] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8] transition-colors"
                >
                  <Sparkles size={10} />
                  {preset.label}
                </button>
              ))}
            </div>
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
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Penalizes assigning instructors to non-preferred days/timeslots
                or idle gaps.
              </p>
            </div>

            {/* Slider 2: Student Cohort Preference */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <Label className="font-semibold text-slate-800 dark:text-slate-200">
                  Student Preference Weight
                </Label>
                <span className="font-bold text-[#155DFC] dark:text-[#38BDF8]">
                  {weights.cohortPreference.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="0.1"
                value={weights.cohortPreference}
                onChange={(e) =>
                  setWeights({
                    ...weights,
                    cohortPreference: parseFloat(e.target.value),
                  })
                }
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#155DFC]"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Honors section-averaged student day and time-of-day ratings.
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
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
            <Card className="p-4 rounded-2xl shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Generation</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Generation metric info"
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <HelpCircle size={13} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Current evolutionary cycle out of {maxGenerations} maximum
                    generations.
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1.5">
                {generation === 0 ? "--" : generation}{" "}
                <span className="text-xs font-normal text-slate-500">
                  / {maxGenerations}
                </span>
              </div>
            </Card>

            <Card className="p-4 rounded-2xl shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Best Energy</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Best Energy metric info"
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <HelpCircle size={13} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Weighted penalty score of the top timetable candidate. Lower
                    is better.
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1.5">
                {bestEnergy === null ? "--" : bestEnergy.toFixed(2)}{" "}
                <span className="text-xs font-normal text-slate-500">E</span>
              </div>
            </Card>

            <Card className="p-4 rounded-2xl shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Hard Violations</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Hard Violations metric info"
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <HelpCircle size={13} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Room/faculty/cohort conflicts or exceeded max units. Must
                    reach 0 to save cleanly.
                  </TooltipContent>
                </Tooltip>
              </div>
              <div
                className={`text-xl font-extrabold mt-1.5 ${
                  solverStatus === "idle"
                    ? "text-slate-700 dark:text-slate-200"
                    : hardViolations === 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {hardViolations}
              </div>
            </Card>

            <Card className="p-4 rounded-2xl shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Stagnation</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Stagnation metric info"
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <HelpCircle size={13} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Consecutive generations without improving Best Energy.
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1.5">
                {stagnationCount}{" "}
                <span className="text-xs font-normal text-slate-500">gens</span>
              </div>
            </Card>
          </div>

          {/* Live Recharts Convergence Curve */}
          <Card className="shadow-md rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-[#1E2E4A]">
              <div className="flex items-center gap-2">
                <Activity
                  size={18}
                  className="text-[#155DFC] dark:text-[#38BDF8]"
                />
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  Live Energy Convergence Curve
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {(solverStatus === "completed" ||
                  solverStatus === "failed") && (
                  <button
                    type="button"
                    onClick={handleAiDiagnose}
                    disabled={isAiDiagnosing}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#155DFC]/30 bg-[#155DFC]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#155DFC] dark:text-[#38BDF8] hover:bg-[#155DFC]/20 disabled:opacity-50 transition-colors"
                  >
                    <Sparkles size={11} />
                    {isAiDiagnosing ? "Analyzing..." : "Review with AI"}
                  </button>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    solverStatus === "completed" && hardViolations === 0
                      ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400"
                      : solverStatus === "running"
                        ? "bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8]"
                        : solverStatus === "paused"
                          ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400"
                          : "bg-slate-100 dark:bg-[#0B1220] text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {solverStatus === "idle"
                    ? "Ready to run"
                    : solverStatus === "paused"
                      ? "Paused"
                      : solverStatus === "completed"
                        ? hardViolations === 0
                          ? "Converged ✓ (0 Conflicts)"
                          : "Completed with Conflicts"
                        : solverStatus === "failed"
                          ? "Execution Stopped"
                          : "Optimizing (250ms stream)"}
                </span>
              </div>
            </div>

            <div className="h-64 mt-4 p-3 bg-slate-50/70 dark:bg-[#0B1220]/60 rounded-xl border border-slate-200 dark:border-[#1E2E4A]">
              {telemetryHistory.length === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 text-xs gap-2 text-center px-4">
                  <Activity
                    size={24}
                    className="opacity-50 animate-pulse text-[#155DFC] dark:text-[#38BDF8]"
                  />
                  <span>
                    Select soft weight priorities on the left, then click{" "}
                    <strong>Start Solver</strong> to plot convergence.
                  </span>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={telemetryHistory}
                    margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient
                        id="kairosEnergyFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#155DFC"
                          stopOpacity={0.28}
                        />
                        <stop
                          offset="95%"
                          stopColor="#155DFC"
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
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
                    <Area
                      type="monotone"
                      dataKey="energy"
                      name="Best Energy"
                      stroke="#155DFC"
                      strokeWidth={2.5}
                      fill="url(#kairosEnergyFill)"
                      dot={false}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          {aiAnalysis && (
            <Card className="shadow-sm rounded-2xl p-5 border-[#155DFC]/30 bg-blue-50/40 dark:bg-[#111A2E]">
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200 dark:border-[#1E2E4A]">
                <div className="flex items-center gap-2 text-xs font-bold text-[#155DFC] dark:text-[#38BDF8]">
                  <Sparkles size={14} />
                  <span>Kairos AI Scheduling Diagnosis</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAiAnalysis(null)}
                  className="cursor-pointer text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Dismiss
                </button>
              </div>
              <div className="text-xs text-slate-700 dark:text-slate-300">
                <AiMessageText text={aiAnalysis} userRole="admin" />
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
