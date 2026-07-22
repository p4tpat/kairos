import { Card, Button } from "../components/ui";
import { useAppContext } from "../context/AppContext";
import { ArrowRight, Sparkles } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";

export function CreationInstances() {
  const { activeTerm } = useAppContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const termId = searchParams.get("termId") || activeTerm?.id || "";
  const termName = searchParams.get("term") || activeTerm?.name || "2026-Fall";

  const buildCanvasUrl = (instId: string) => {
    return `/dashboard?tab=canvas&termId=${encodeURIComponent(
      termId,
    )}&term=${encodeURIComponent(termName)}&instanceId=${encodeURIComponent(
      instId,
    )}`;
  };

  const instances = [
    {
      id: "inst-1",
      name: "Draft Instance #1",
      createdAt: "2026-07-22 05:30",
      status: "COMPLETED",
      energy: "12.4 E",
      hardViolations: 0,
      isPrimary: true,
    },
    {
      id: "inst-2",
      name: "Draft Instance #2 (High Preference Weight)",
      createdAt: "2026-07-22 04:15",
      status: "COMPLETED",
      energy: "16.8 E",
      hardViolations: 0,
      isPrimary: false,
    },
    {
      id: "inst-3",
      name: "Draft Instance #3 (Seeded Rerun)",
      createdAt: "2026-07-21 18:40",
      status: "COMPLETED",
      energy: "19.2 E",
      hardViolations: 0,
      isPrimary: false,
    },
  ];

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
            Per-Term Level: Review generated draft schedule runs, compare energy
            scores, and select instances for canvas editing.
          </p>
        </div>

        <Button
          onClick={() => navigate(buildCanvasUrl("inst-1"))}
          className="bg-[#155DFC] hover:bg-blue-600 text-white font-bold gap-2 text-xs shadow-md"
        >
          <Sparkles size={16} /> Create New Instance
        </Button>
      </div>

      {/* Instances Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {instances.map((inst) => (
          <Card
            key={inst.id}
            className={`flex flex-col justify-between bg-white dark:bg-[#111A2E] border rounded-2xl p-6 shadow-xl transition-all hover:border-[#155DFC] ${
              inst.isPrimary
                ? "border-2 border-[#155DFC] bg-blue-50/20 dark:bg-[#0B1220]/40"
                : "border-slate-200 dark:border-[#1E2E4A]"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-400">
                  {inst.createdAt}
                </span>
                {inst.isPrimary && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30">
                    PRIMARY CANDIDATE
                  </span>
                )}
              </div>

              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base mt-2">
                {inst.name}
              </h3>

              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-[#1E2E4A] grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">
                    Best Energy
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    {inst.energy}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">
                    Hard Violations
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                    {inst.hardViolations}
                  </span>
                </div>
              </div>
            </div>

            <Button
              onClick={() => navigate(buildCanvasUrl(inst.id))}
              variant="outline"
              className="w-full mt-6 text-xs font-semibold gap-2 border-slate-300 dark:border-[#1E2E4A]"
            >
              <span>Open in Canvas</span>
              <ArrowRight size={14} />
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
