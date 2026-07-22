import { useState, useEffect } from "react";
import { Card, Button } from "../components/ui";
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
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";

export function CreationInstances() {
  const { activeTerm } = useAppContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const termId = searchParams.get("termId") || activeTerm?.id || "";
  const termName =
    searchParams.get("term") || activeTerm?.name || "No Term Selected";

  const [dbTimetables, setDbTimetables] = useState<ApiTimetable[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [creating, setCreating] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadTimetables() {
      if (!termId) {
        setLoading(false);
        return;
      }
      try {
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
  }, [termId]);

  const buildCanvasUrl = (instId: string) => {
    return `/dashboard?tab=canvas&termId=${encodeURIComponent(
      termId,
    )}&term=${encodeURIComponent(termName)}&instanceId=${encodeURIComponent(
      instId,
    )}`;
  };

  const handleCreateInstance = async () => {
    if (!termId) return;
    setCreating(true);
    try {
      const newTimetable = await api.createTimetable(termId);
      navigate(buildCanvasUrl(newTimetable.id));
    } catch (err) {
      console.error("Failed to create timetable instance:", err);
    } finally {
      setCreating(false);
    }
  };

  const handleCloneInstance = async (id: string) => {
    setCloningId(id);
    try {
      const cloned = await api.cloneTimetable(id);
      setDbTimetables((prev) => [...prev, cloned]);
    } catch (err) {
      console.error("Failed to clone timetable instance:", err);
    } finally {
      setCloningId(null);
    }
  };

  const handleDeleteInstance = async (id: string) => {
    setDeletingId(id);
    try {
      await api.deleteTimetable(id);
      setDbTimetables((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error("Failed to delete timetable instance:", err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Timetable Creation Instances
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] border border-blue-200 dark:border-blue-800/40">
              Scope: {termName}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Per-Term Level: Review persisted database schedule runs and select
            instances for canvas editing.
          </p>
        </div>

        <Button
          onClick={handleCreateInstance}
          disabled={creating}
          className="bg-[#155DFC] hover:bg-blue-600 text-white font-bold gap-2 text-xs shadow-md"
        >
          <Sparkles size={16} />{" "}
          {creating ? "Creating..." : "Create New Instance"}
        </Button>
      </div>

      {loading ? (
        <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] p-12 text-center rounded-2xl">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loading DB instances...
          </p>
        </Card>
      ) : dbTimetables.length === 0 ? (
        <Card className="bg-white dark:bg-[#111A2E] border border-dashed border-slate-300 dark:border-[#1E2E4A] p-12 text-center rounded-2xl shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-full bg-blue-50 dark:bg-[#0B1220] flex items-center justify-center text-[#155DFC] dark:text-[#38BDF8] mb-4">
            <Calendar size={24} />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            No Timetable Instances in DB
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-6">
            There are currently no saved draft timetables in the database for
            term{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {termName}
            </span>
            .
          </p>
          <Button
            onClick={handleCreateInstance}
            disabled={creating}
            className="bg-[#155DFC] hover:bg-blue-600 text-white font-bold gap-2 text-xs shadow-md"
          >
            <Plus size={16} />{" "}
            {creating
              ? "Creating Instance..."
              : "Create First Timetable Instance"}
          </Button>
        </Card>
      ) : (
        /* Instances Grid */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {dbTimetables.map((inst, index) => (
            <Card
              key={inst.id}
              className={`flex flex-col justify-between bg-white dark:bg-[#111A2E] border rounded-2xl p-6 shadow-xl transition-all hover:border-[#155DFC] ${
                inst.isActive
                  ? "border-2 border-[#155DFC] bg-blue-50/20 dark:bg-[#0B1220]/40"
                  : "border-slate-200 dark:border-[#1E2E4A]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-400">
                    ID: {inst.id.slice(0, 8)}...
                  </span>
                  {inst.isActive && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30">
                      PUBLISHED ACTIVE
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base mt-2">
                  {inst.isActive
                    ? "Published Timetable #"
                    : "Draft Timetable #"}
                  {index + 1}
                </h3>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-[#1E2E4A] grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">
                      Assignments Count
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                      {inst.assignments?.length || 0} Slots
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">
                      Status
                    </span>
                    <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                      {inst.isActive ? "Published" : "Draft"}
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
                      : "border-slate-300 dark:border-[#1E2E4A]"
                  }`}
                >
                  {inst.isActive ? <Eye size={14} /> : null}
                  <span>
                    {inst.isActive ? "View Timetable" : "Open in Canvas"}
                  </span>
                  {!inst.isActive && <ArrowRight size={14} />}
                </Button>
                <Button
                  onClick={() => handleCloneInstance(inst.id)}
                  disabled={cloningId === inst.id}
                  variant="outline"
                  className="text-xs font-semibold p-2 border-slate-300 dark:border-[#1E2E4A] text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  title="Clone Draft Timetable"
                >
                  <Copy size={14} />
                </Button>
                <Button
                  onClick={() => handleDeleteInstance(inst.id)}
                  disabled={deletingId === inst.id}
                  variant="outline"
                  className="text-xs font-semibold p-2 border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Delete Draft Timetable Instance"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
