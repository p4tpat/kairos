import { useState } from "react";
import {
  Card,
  CardContent,
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
} from "../components/ui";
import { PageHeader, EmptyState } from "../components/PagePatterns";
import { useAppContext } from "../context/AppContext";
import { Calendar, Plus, CheckCircle2, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router";

export function AdminDashboard() {
  const { terms, activeTerm, addTerm } = useAppContext();
  const navigate = useNavigate();

  const [showModal, setShowModal] = useState(false);
  const [termName, setTermName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const handleCreateTerm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termName || !startDate || !endDate) return;
    addTerm({
      name: termName,
      startDate,
      endDate,
    });
    setTermName("");
    setStartDate("");
    setEndDate("");
    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recorded Academic Terms"
        stageLabel="Stage 1: Institutional Master Data"
        description="Manage academic terms and track schedule generation runs. The latest term automatically sets your active planning scope."
        actions={
          <Button
            onClick={() => setShowModal(true)}
            className="gap-2 text-sm shadow-sm"
          >
            <Plus size={16} />
            Create Term
          </Button>
        }
      />

      {/* Active Term Highlight Card (Latest Term) */}
      {activeTerm && (
        <Card className="bg-gradient-to-r from-blue-50/90 to-indigo-50/70 dark:from-[#0B1220] dark:to-[#111A2E] border-2 border-[#155DFC] shadow-lg rounded-2xl overflow-hidden">
          <CardContent className="p-6 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2.5 min-w-0">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-400 text-xs font-bold rounded-full">
                <CheckCircle2 size={14} />
                <span>ACTIVE PLANNING SCOPE</span>
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                  {activeTerm.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Range: {activeTerm.startDate} – {activeTerm.endDate} ·{" "}
                  {activeTerm.instancesCount} Draft Instance
                  {activeTerm.instancesCount === 1 ? "" : "s"}
                </p>
              </div>
            </div>

            <Button
              onClick={() =>
                navigate(
                  `/dashboard?tab=instances&termId=${encodeURIComponent(
                    activeTerm.id,
                  )}&term=${encodeURIComponent(activeTerm.name)}`,
                )
              }
              className="font-semibold gap-2 text-sm px-5 py-2.5 rounded-xl shadow-md shrink-0"
            >
              <span>Proceed to Term Operations</span>
              <ArrowRight size={16} />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Terms History Table Grid */}
      <Card className="rounded-2xl shadow-md">
        <CardContent className="p-6 space-y-4">
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Academic Term History
          </div>

          {terms.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-[#0B1220] text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-4 py-3 rounded-l-lg">
                      Term Name
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Start Date
                    </th>
                    <th scope="col" className="px-4 py-3">
                      End Date
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Draft Instances
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right rounded-r-lg"
                    >
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2E4A]">
                  {terms.map((term, index) => {
                    const isLatest = index === 0;
                    return (
                      <tr
                        key={term.id}
                        onClick={() =>
                          navigate(
                            `/dashboard?tab=instances&termId=${encodeURIComponent(
                              term.id,
                            )}&term=${encodeURIComponent(term.name)}`,
                          )
                        }
                        className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-[#0B1220] ${
                          isLatest ? "bg-blue-50/40 dark:bg-[#0B1220]/70" : ""
                        }`}
                      >
                        <td className="px-4 py-4 font-bold text-slate-900 dark:text-slate-100 flex items-center gap-3">
                          <Calendar
                            size={16}
                            className={
                              isLatest ? "text-[#155DFC]" : "text-slate-400"
                            }
                          />
                          <span>{term.name}</span>
                        </td>
                        <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                          {term.startDate}
                        </td>
                        <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                          {term.endDate}
                        </td>
                        <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                          {term.instancesCount} Drafts
                        </td>
                        <td className="px-4 py-4 text-right">
                          {isLatest ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-400 rounded-full">
                              Active Scope
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-full">
                              Archived
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<Calendar size={20} />}
              title="No Academic Terms Yet"
              description="Create your first academic term to start configuring Stage 2 cohorts, rooms, and AI schedules."
              action={
                <Button onClick={() => setShowModal(true)} size="sm">
                  <Plus size={14} className="mr-1.5" />
                  Create First Term
                </Button>
              }
            />
          )}
        </CardContent>
      </Card>

      {/* Accessible Create Term Dialog */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent
          title="Create Academic Term"
          description="Set the term name and date span for scheduling operations."
          className="max-w-md"
        >
          <form onSubmit={handleCreateTerm} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Term Name</Label>
              <Input
                required
                placeholder="e.g. 2027-Term 1"
                value={termName}
                onChange={(e) => setTermName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Start Date</Label>
                <Input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">End Date</Label>
                <Input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Create Term</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
