import { useState, useMemo } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Badge,
  Dialog,
  DialogContent,
  Input,
  Label,
} from "../components/ui";
import { PageHeader, ConfirmDialog } from "../components/PagePatterns";
import { api, ApiTimeslot } from "../services/api";
import { useAppContext } from "../context/AppContext";
import {
  Clock,
  Plus,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Grid,
  Edit2,
} from "lucide-react";

const DAYS_OF_WEEK = [
  { day: 0, label: "Monday", short: "Mon" },
  { day: 1, label: "Tuesday", short: "Tue" },
  { day: 2, label: "Wednesday", short: "Wed" },
  { day: 3, label: "Thursday", short: "Thu" },
  { day: 4, label: "Friday", short: "Fri" },
  { day: 5, label: "Saturday", short: "Sat" },
  { day: 6, label: "Sunday", short: "Sun" },
];

const DEFAULT_SLOT_TIME_RANGES: Record<number, { start: string; end: string }> =
  {
    0: { start: "08:00 AM", end: "11:00 AM" },
    1: { start: "01:00 PM", end: "04:00 PM" },
    2: { start: "05:00 PM", end: "08:00 PM" },
    3: { start: "08:00 AM", end: "10:00 AM" },
    4: { start: "10:00 AM", end: "12:00 PM" },
    5: { start: "01:00 PM", end: "03:00 PM" },
    6: { start: "03:00 PM", end: "05:00 PM" },
  };

const PRESET_TIME_RANGES = [
  {
    label: "Morning Period 1 (08:00 AM - 11:00 AM)",
    start: "08:00 AM",
    end: "11:00 AM",
  },
  {
    label: "Afternoon Period 2 (01:00 PM - 04:00 PM)",
    start: "01:00 PM",
    end: "04:00 PM",
  },
  {
    label: "Evening Period 3 (05:00 PM - 08:00 PM)",
    start: "05:00 PM",
    end: "08:00 PM",
  },
  {
    label: "Morning A (08:00 AM - 10:00 AM)",
    start: "08:00 AM",
    end: "10:00 AM",
  },
  {
    label: "Morning B (10:00 AM - 12:00 PM)",
    start: "10:00 AM",
    end: "12:00 PM",
  },
  {
    label: "Afternoon A (01:00 PM - 03:00 PM)",
    start: "01:00 PM",
    end: "03:00 PM",
  },
  {
    label: "Afternoon B (03:00 PM - 05:00 PM)",
    start: "03:00 PM",
    end: "05:00 PM",
  },
];

export function Timeslots() {
  const { timeslots, refreshTimeslots } = useAppContext();
  const [loading, setLoading] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingTimeslot, setEditingTimeslot] = useState<ApiTimeslot | null>(
    null,
  );

  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [startTime, setStartTime] = useState<string>("08:00 AM");
  const [endTime, setEndTime] = useState<string>("11:00 AM");

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteTs, setPendingDeleteTs] = useState<ApiTimeslot | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchTimeslots = async () => {
    try {
      setLoading(true);
      await refreshTimeslots();
    } catch {
      setErrorMsg("Failed to load timeslots from backend");
    } finally {
      setLoading(false);
    }
  };

  const getNextSlotIndexForDay = (day: number) => {
    const slotsForDay = timeslots.filter((t) => t.dayOfWeek === day);
    if (slotsForDay.length === 0) return 0;
    const maxIdx = Math.max(...slotsForDay.map((t) => t.slotIndex));
    return maxIdx + 1;
  };

  const openAddModal = () => {
    setEditingTimeslot(null);
    setSelectedDay(0);
    setStartTime("08:00 AM");
    setEndTime("11:00 AM");
    setIsModalOpen(true);
  };

  const openEditModal = (ts: ApiTimeslot) => {
    setEditingTimeslot(ts);
    setSelectedDay(ts.dayOfWeek);
    const defaultRange = DEFAULT_SLOT_TIME_RANGES[ts.slotIndex] || {
      start: "08:00 AM",
      end: "11:00 AM",
    };
    setStartTime(ts.startTime || defaultRange.start);
    setEndTime(ts.endTime || defaultRange.end);
    setIsModalOpen(true);
  };

  const handleSaveTimeslot = async () => {
    try {
      setIsSubmitting(true);
      setErrorMsg(null);

      if (editingTimeslot) {
        await api.updateTimeslot(
          editingTimeslot.id,
          selectedDay,
          editingTimeslot.slotIndex,
          startTime,
          endTime,
        );
        setSuccessMsg(`Updated time range (${startTime} - ${endTime})`);
      } else {
        const nextSlotIndex = getNextSlotIndexForDay(selectedDay);
        await api.createTimeslot(
          selectedDay,
          nextSlotIndex,
          startTime,
          endTime,
        );
        const dayName =
          DAYS_OF_WEEK.find((d) => d.day === selectedDay)?.label || "Day";
        setSuccessMsg(
          `Added time range (${startTime} - ${endTime}) to ${dayName}`,
        );
      }

      setIsModalOpen(false);
      await refreshTimeslots();
    } catch (err: any) {
      setErrorMsg("Error saving timeslot: " + (err.message || err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTimeslot = async (id: string) => {
    try {
      setDeletingId(id);
      setErrorMsg(null);
      await api.deleteTimeslot(id);
      setSuccessMsg("Timeslot removed successfully");
      await refreshTimeslots();
    } catch (err: any) {
      setErrorMsg("Error deleting timeslot");
    } finally {
      setDeletingId(null);
    }
  };

  const handleApplyPreset = (preset: (typeof PRESET_TIME_RANGES)[0]) => {
    setStartTime(preset.start);
    setEndTime(preset.end);
  };

  const handleBatchGenerate = async (
    daysCount: number,
    slotsPerDay: number,
  ) => {
    try {
      setLoading(true);
      setErrorMsg(null);
      for (let day = 0; day < daysCount; day++) {
        for (let slot = 0; slot < slotsPerDay; slot++) {
          const preset = PRESET_TIME_RANGES[slot % PRESET_TIME_RANGES.length];
          await api.createTimeslot(
            day,
            slot,
            preset ? preset.start : "08:00 AM",
            preset ? preset.end : "11:00 AM",
          );
        }
      }
      setSuccessMsg(
        `Batch created ${daysCount} days × ${slotsPerDay} slots grid!`,
      );
      await refreshTimeslots();
    } catch (err: any) {
      setErrorMsg("Batch creation error: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  // Group timeslots by day
  const { timeslotsByDay, activeDaysCount, maxSlotsInAnyDay } = useMemo(() => {
    const grouped: Record<number, ApiTimeslot[]> = {};
    DAYS_OF_WEEK.forEach((d) => {
      grouped[d.day] = [];
    });
    timeslots.forEach((ts) => {
      const list = grouped[ts.dayOfWeek] || [];
      list.push(ts);
      grouped[ts.dayOfWeek] = list;
    });

    const lists = Object.values(grouped);
    return {
      timeslotsByDay: grouped,
      activeDaysCount: lists.filter((slots) => slots.length > 0).length,
      maxSlotsInAnyDay: Math.max(0, ...lists.map((s) => s.length)),
    };
  }, [timeslots]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timeslots & Operating Schedule"
        stageLabel="Stage 1: Institutional Master Data"
        description="Define operating days and weekly time windows shared across all academic terms."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchTimeslots}
              disabled={loading}
              className="gap-2"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button onClick={openAddModal} className="gap-2 shadow-sm">
              <Plus className="w-4 h-4" />
              Add Timeslot
            </Button>
          </>
        }
      />

      {/* Notifications */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 flex items-center gap-3 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 flex items-center gap-3 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Total Timeslots
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {timeslots.length}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Defined schedule windows
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-[#0B1220] border border-blue-100 dark:border-[#1E2E4A] flex items-center justify-center text-[#155DFC] dark:text-[#38BDF8]">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Active Operating Days
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {activeDaysCount} / 7
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Days with time blocks
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-[#0B1220] border border-emerald-100 dark:border-[#1E2E4A] flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Calendar className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Max Slots per Day
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {maxSlotsInAnyDay}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Daily teaching periods
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-[#0B1220] border border-purple-100 dark:border-[#1E2E4A] flex items-center justify-center text-purple-600 dark:text-purple-400">
              <Grid className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Batch Generator Preset Card */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Grid className="w-4 h-4 text-[#155DFC] dark:text-[#38BDF8]" />
            Quick Grid Presets
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
              Batch add weekly blocks:
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(5, 3)}
              disabled={loading}
              className="text-xs"
            >
              Mon–Fri 3-Period Standard (15)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(5, 5)}
              disabled={loading}
              className="text-xs"
            >
              Mon–Fri 5-Slot Grid (25)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(6, 4)}
              disabled={loading}
              className="text-xs"
            >
              Mon–Sat 4-Slot Grid (24)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Weekly Grid View */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {DAYS_OF_WEEK.map(({ day, label }) => {
          const slotsForDay = (timeslotsByDay[day] || []).sort(
            (a, b) => a.slotIndex - b.slotIndex,
          );
          return (
            <Card key={day} className="rounded-2xl flex flex-col shadow-sm overflow-hidden">
              <CardHeader className="p-3 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                    {label}
                  </span>
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-1.5 py-0 font-mono"
                  >
                    {slotsForDay.length}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-2.5 flex-1 space-y-2">
                {slotsForDay.length === 0 ? (
                  <div className="h-20 flex flex-col items-center justify-center text-center p-2 text-slate-400 border border-dashed border-slate-200 dark:border-[#1E2E4A] rounded-xl">
                    <span className="text-[11px]">No slots</span>
                  </div>
                ) : (
                  slotsForDay.map((ts) => {
                    const defaultRange = DEFAULT_SLOT_TIME_RANGES[
                      ts.slotIndex
                    ] || { start: "08:00 AM", end: "11:00 AM" };
                    const startDisp = ts.startTime || defaultRange.start;
                    const endDisp = ts.endTime || defaultRange.end;

                    return (
                      <div
                        key={ts.id}
                        className="group p-2.5 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#0B1220] hover:border-[#155DFC]/60 dark:hover:border-[#38BDF8]/50 transition-colors flex items-center justify-between gap-1.5"
                      >
                        <div className="min-w-0 flex flex-col">
                          <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 leading-snug truncate">
                            {startDisp}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-snug truncate">
                            to {endDisp}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(ts)}
                            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white hover:text-[#155DFC] dark:hover:bg-[#111A2E] dark:hover:text-[#38BDF8]"
                            title="Edit time range"
                            aria-label={`Edit ${label} ${startDisp} to ${endDisp}`}
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteTs(ts)}
                            disabled={deletingId === ts.id}
                            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white hover:text-red-500 dark:hover:bg-[#111A2E] dark:hover:text-red-400"
                            title="Delete timeslot"
                            aria-label={`Delete ${label} ${startDisp} to ${endDisp}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Accessible Add / Edit Timeslot Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent
          title={editingTimeslot ? "Edit Time Range" : "Add Timeslot"}
          description="Select an operating day and define start/end clock boundaries."
          className="max-w-md"
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Operating Day of the Week
              </Label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(Number(e.target.value))}
                className="w-full h-10 px-3 py-2 text-sm bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d.day} value={d.day}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Quick Time Presets</Label>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TIME_RANGES.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="cursor-pointer px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] hover:border-[#155DFC] hover:text-[#155DFC] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8] text-slate-700 dark:text-slate-300 transition-colors"
                  >
                    {preset.start} - {preset.end}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Start Time</Label>
                <Input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  placeholder="e.g. 08:00 AM"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">End Time</Label>
                <Input
                  type="text"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  placeholder="e.g. 11:00 AM"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                type="button"
                onClick={handleSaveTimeslot}
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Saving..."
                  : editingTimeslot
                    ? "Update Time Range"
                    : "Add Timeslot"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDeleteTs)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteTs(null);
        }}
        title="Delete Timeslot?"
        description={`Remove time window ${pendingDeleteTs?.startTime || ""} - ${pendingDeleteTs?.endTime || ""} from your weekly schedule grid?`}
        confirmLabel="Delete Timeslot"
        onConfirm={async () => {
          if (pendingDeleteTs) {
            await handleDeleteTimeslot(pendingDeleteTs.id);
          }
          setPendingDeleteTs(null);
        }}
      />
    </div>
  );
}
