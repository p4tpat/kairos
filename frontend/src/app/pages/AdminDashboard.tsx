import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
} from "../components/ui";
import { useAppContext } from "../context/AppContext";
import { Calendar, Plus, CheckCircle2, ArrowRight, X } from "lucide-react";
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
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Recorded Academic Terms
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage academic terms and track schedule generation runs. The latest
            term is automatically the active planning scope.
          </p>
        </div>
        <Button
          onClick={() => setShowModal(true)}
          className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium gap-2 text-sm shadow-md"
        >
          <Plus size={16} />
          Create Term
        </Button>
      </div>

      {/* Active Term Highlight Card (Latest Term) */}
      {activeTerm && (
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-[#0B1220] dark:to-[#111A2E] border-2 border-[#155DFC] shadow-xl rounded-2xl overflow-hidden">
          <CardContent className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-400 text-xs font-bold rounded-full">
                <CheckCircle2 size={14} />
                <span>ACTIVE PLANNING SCOPE</span>
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                  {activeTerm.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Schedule Range: {activeTerm.startDate} – {activeTerm.endDate}{" "}
                  • Creation Runs: {activeTerm.instancesCount} Draft Instances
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
              className="bg-[#155DFC] hover:bg-blue-600 text-white font-semibold gap-2 text-sm px-5 py-2.5 rounded-xl shadow-lg shrink-0"
            >
              <span>Manage Term Instances</span>
              <ArrowRight size={16} />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Terms History Table Grid */}
      <Card className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl">
        <CardContent className="p-6 space-y-4">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Academic Term History
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-[#0B1220] text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider rounded-lg">
                <tr>
                  <th scope="col" className="px-4 py-3.5 rounded-l-lg">
                    Term Name
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Start Date
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    End Date
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Draft Instances
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3.5 text-right rounded-r-lg"
                  >
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2E4A]">
                {terms.length > 0 ? (
                  terms.map((term, index) => {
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
                        className={`cursor-pointer transition-colors hover:bg-slate-100 dark:hover:bg-[#0B1220] ${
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
                              ● Active Planning Scope
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-full">
                              Archived
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No academic terms found in the database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Create Term Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <Card className="w-full max-w-md bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-2xl rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Create Academic Term
              </CardTitle>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateTerm} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Term Name
                  </Label>
                  <Input
                    required
                    placeholder="e.g. 2027-Term 1"
                    value={termName}
                    onChange={(e) => setTermName(e.target.value)}
                    className="bg-white dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-10 text-slate-900 dark:text-slate-100 focus:border-[#155DFC]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Start Date
                    </Label>
                    <Input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-white dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-10 text-slate-900 dark:text-slate-100 focus:border-[#155DFC]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      End Date
                    </Label>
                    <Input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-white dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm h-10 text-slate-900 dark:text-slate-100 focus:border-[#155DFC]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowModal(false)}
                    className="bg-slate-100 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1E2E4A]"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium"
                  >
                    Create Term
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
