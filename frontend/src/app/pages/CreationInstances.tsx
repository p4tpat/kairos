import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Card, Button } from "../components/ui";
import {
  PageHeader,
  EmptyState,
  ConfirmDialog,
} from "../components/PagePatterns";
import { useAppContext } from "../context/AppContext";
import { api, ApiTimetable } from "../services/api";
import {
  ArrowRight,
  Sparkles,
  Plus,
  Calendar,
  Trash2,
  Copy,
  Eye,
  Layers,
  CheckCircle2,
  Activity,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";

export function CreationInstances() {
  const {
    activeTerm,
    timetables: contextTimetables,
    isLoadingBackend,
    refreshTimetables,
  } = useAppContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const termId = searchParams.get("termId") || activeTerm?.id || "";
  const termName =
    searchParams.get("term") || activeTerm?.name || "No Term Selected";

  const matchesActiveContext = Boolean(termId && termId === activeTerm?.id);
  const [dbTimetables, setDbTimetables] = useState<ApiTimetable[]>(() =>
    matchesActiveContext ? contextTimetables : [],
  );
  const [loading, setLoading] = useState<boolean>(() =>
    matchesActiveContext ? isLoadingBackend && contextTimetables.length === 0 : true,
  );
  const [creating, setCreating] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiTimetable | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (!termId) {
      setLoading(false);
      return;
    }

    if (termId === activeTerm?.id) {
      setDbTimetables(contextTimetables);
      setLoading(isLoadingBackend && contextTimetables.length === 0);
      return;
    }

    async function loadTimetables() {
      try {
        setLoading(true);
        const fetched = await api.getTimetables(termId);
        if (isMounted) {
          setDbTimetables(fetched || []);
        }
      } catch (err) {
        console.warn("Could not load timetables from DB:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadTimetables();
    return () => {
      isMounted = false;
    };
  }, [termId, activeTerm?.id, contextTimetables, isLoadingBackend]);

  const buildCanvasUrl = (instId: string) => {
    return `/dashboard?tab=canvas&termId=${encodeURIComponent(
      termId,
    )}&term=${encodeURIComponent(termName)}&instanceId=${encodeURIComponent(
      instId,
    )}`;
  };

  const buildTelemetryUrl = (instId?: string) => {
    const params = new URLSearchParams({
      tab: "telemetry",
      termId,
      term: termName,
    });
    if (instId) {
      params.set("instanceId", instId);
    }
    return `/dashboard?${params.toString()}`;
  };

  const handleCreateInstance = async () => {
    if (!termId) return;
    setCreating(true);
    try {
      const newTimetable = await api.createTimetable(termId);
      await refreshTimetables().catch(() => {});
      toast.success("Blank draft timetable created.");
      navigate(buildCanvasUrl(newTimetable.id));
    } catch (err) {
      console.error("Failed to create timetable instance:", err);
      toast.error("Failed to create timetable instance.");
    } finally {
      setCreating(false);
    }
  };

  const handleCloneInstance = async (id: string) => {
    setCloningId(id);
    try {
      const cloned = await api.cloneTimetable(id);
      setDbTimetables((prev) => [...prev, cloned]);
      await refreshTimetables().catch(() => {});
      toast.success("Cloned into new editable draft.");
    } catch (err) {
      console.error("Failed to clone timetable instance:", err);
      toast.error("Failed to clone timetable instance.");
    } finally {
      setCloningId(null);
    }
  };

  const handleDeleteInstance = async (id: string) => {
    setDeletingId(id);
    try {
      await api.deleteTimetable(id);
      setDbTimetables((prev) => prev.filter((t) => t.id !== id));
      await refreshTimetables().catch(() => {});
      toast.success("Timetable instance deleted.");
    } catch (err) {
      console.error("Failed to delete timetable instance:", err);
      toast.error("Failed to delete timetable instance.");
    } finally {
      setDeletingId(null);
    }
  };

  const activePublished = dbTimetables.find((t) => t.isActive);
  const latestDraft = [...dbTimetables].reverse().find((t) => !t.isActive);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable Creation Instances"
        stageLabel={`Stage 2 · Term: ${termName}`}
        description="Manage draft runs, solve into a draft using Solver Telemetry, or publish an approved schedule."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => navigate(buildTelemetryUrl(latestDraft?.id))}
              className="gap-2 text-xs font-semibold"
              title={
                latestDraft
                  ? "Open Solver Telemetry targeting your latest draft"
                  : "Open Solver Telemetry to create & solve a new draft"
              }
            >
              <Activity size={15} />
              Open Solver Telemetry
            </Button>
            <Button
              onClick={handleCreateInstance}
              disabled={creating}
              className="font-bold gap-2 text-xs shadow-sm"
            >
              <Sparkles size={15} />
              {creating ? "Creating..." : "Create New Instance"}
            </Button>
          </>
        }
      />

      {/* Quick Readiness Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Saved Drafts
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {dbTimetables.length}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-[#0B1220] border border-blue-100 dark:border-[#1E2E4A] flex items-center justify-center text-[#155DFC] dark:text-[#38BDF8]">
            <Layers size={18} />
          </div>
        </Card>
        <Card className="rounded-2xl p-4 shadow-sm flex items-center justify-between sm:col-span-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Publication Status
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
              {activePublished
                ? `Published timetable live (${activePublished.assignments?.length || 0} class assignments)`
                : "No schedule published yet — run the Solver or open a draft Canvas"}
            </p>
          </div>
          <div
            className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
              activePublished
                ? "bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-950/40 dark:border-emerald-800/40 dark:text-emerald-400"
                : "bg-amber-50 border-amber-200 text-amber-600 dark:bg-amber-950/30 dark:border-amber-800/40 dark:text-amber-400"
            }`}
          >
            <CheckCircle2 size={18} />
          </div>
        </Card>
      </div>

      {loading ? (
        <Card className="p-12 text-center rounded-2xl">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loading persisted timetable instances...
          </p>
        </Card>
      ) : dbTimetables.length === 0 ? (
        <EmptyState
          icon={<Calendar size={22} />}
          title="No Timetable Instances Yet"
          description={`Create a new draft timetable for ${termName}, or open Solver Telemetry to generate a schedule automatically.`}
          action={
            <Button onClick={handleCreateInstance} disabled={creating} size="sm">
              <Plus size={15} className="mr-1.5" />
              {creating ? "Creating Instance..." : "Create First Instance"}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {dbTimetables.map((inst, index) => (
            <Card
              key={inst.id}
              className={`flex flex-col justify-between rounded-2xl p-6 shadow-sm transition-colors hover:border-[#155DFC] ${
                inst.isActive
                  ? "border-2 border-[#155DFC] bg-blue-50/20 dark:bg-[#0B1220]/50"
                  : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-slate-400">
                    #{inst.id.slice(0, 8)}
                  </span>
                  {inst.isActive ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30">
                      PUBLISHED ACTIVE
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-[#0B1220] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[#1E2E4A]">
                      DRAFT
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base mt-3">
                  {inst.isActive
                    ? `Published Timetable #${index + 1}`
                    : `Draft Timetable #${index + 1}`}
                </h3>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-[#1E2E4A] grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                      Assigned Classes
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                      {inst.assignments?.length || 0} Slots
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                      Visibility
                    </span>
                    <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                      {inst.isActive ? "Live for Users" : "Admin Only"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-6">
                <Button
                  onClick={() => navigate(buildCanvasUrl(inst.id))}
                  variant="outline"
                  className={`flex-1 text-xs font-semibold gap-2 ${
                    inst.isActive
                      ? "border-emerald-300 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      : ""
                  }`}
                >
                  {inst.isActive ? <Eye size={14} /> : null}
                  <span>
                    {inst.isActive ? "View Timetable" : "Open Canvas"}
                  </span>
                  {!inst.isActive && <ArrowRight size={14} />}
                </Button>
                {!inst.isActive && (
                  <Button
                    onClick={() => navigate(buildTelemetryUrl(inst.id))}
                    variant="outline"
                    className="text-xs font-semibold px-2.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    title="Run AI Solver targeting this draft"
                    aria-label="Run AI Solver targeting this draft"
                  >
                    <Activity size={14} />
                  </Button>
                )}
                <Button
                  onClick={() => handleCloneInstance(inst.id)}
                  disabled={cloningId === inst.id}
                  variant="outline"
                  className="text-xs font-semibold px-2.5 text-[#155DFC] dark:text-[#38BDF8]"
                  title="Clone Draft Timetable"
                  aria-label="Clone Draft Timetable"
                >
                  <Copy size={14} />
                </Button>
                <Button
                  onClick={() => setPendingDelete(inst)}
                  disabled={deletingId === inst.id}
                  variant="outline"
                  className="text-xs font-semibold px-2.5 border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Delete Draft Timetable Instance"
                  aria-label="Delete Draft Timetable Instance"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete Timetable Instance?"
        description={`Permanently delete draft #${pendingDelete?.id.slice(0, 8) || ""} (${pendingDelete?.assignments?.length || 0} scheduled assignments)?`}
        confirmLabel="Delete Instance"
        onConfirm={async () => {
          if (pendingDelete) {
            await handleDeleteInstance(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
