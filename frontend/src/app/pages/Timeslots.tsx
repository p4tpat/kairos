import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Badge,
} from "../components/ui";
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
  const { refreshTimeslots } = useAppContext();
  const [timeslots, setTimeslots] = useState<ApiTimeslot[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingTimeslot, setEditingTimeslot] = useState<ApiTimeslot | null>(
    null,
  );

  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [startTime, setStartTime] = useState<string>("08:00 AM");
  const [endTime, setEndTime] = useState<string>("11:00 AM");

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchTimeslots = async () => {
    try {
      setLoading(true);
      const data = await api.getTimeslots();
      setTimeslots(data || []);
    } catch (err: any) {
      setErrorMsg("Failed to load timeslots from backend");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTimeslots();
  }, []);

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
      await fetchTimeslots();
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
      await fetchTimeslots();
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
      await fetchTimeslots();
      await refreshTimeslots();
    } catch (err: any) {
      setErrorMsg("Batch creation error: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  // Group timeslots by day
  const timeslotsByDay: Record<number, ApiTimeslot[]> = {};
  DAYS_OF_WEEK.forEach((d) => {
    timeslotsByDay[d.day] = [];
  });
  timeslots.forEach((ts) => {
    const list = timeslotsByDay[ts.dayOfWeek] || [];
    list.push(ts);
    timeslotsByDay[ts.dayOfWeek] = list;
  });

  const activeDaysCount = Object.values(timeslotsByDay).filter(
    (slots) => slots.length > 0,
  ).length;
  const maxSlotsInAnyDay = Math.max(
    0,
    ...Object.values(timeslotsByDay).map((s) => s.length),
  );

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Timeslots & Operating Schedule
            </h1>
            <Badge
              variant="outline"
              className="bg-primary/10 text-primary border-primary/20"
            >
              Institutional Scope
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Define operating days and custom time ranges for all academic terms.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchTimeslots}
            disabled={loading}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={openAddModal}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Timeslot
          </Button>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive flex items-center gap-3 text-sm animate-in fade-in">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center gap-3 text-sm animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-card/50 backdrop-blur border-border/60">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Timeslots
              </p>
              <h3 className="text-2xl font-bold text-foreground mt-1">
                {timeslots.length}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Defined schedule windows
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-border/60">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Active Operating Days
              </p>
              <h3 className="text-2xl font-bold text-foreground mt-1">
                {activeDaysCount} / 7
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Days with defined time windows
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
              <Calendar className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-border/60">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Max Slots per Day
              </p>
              <h3 className="text-2xl font-bold text-foreground mt-1">
                {maxSlotsInAnyDay}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Dynamic time windows
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-500">
              <Grid className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Batch Generator Preset Card */}
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Grid className="w-4 h-4 text-primary" />
            Quick Grid Presets
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-muted-foreground">
              Batch create standard time windows:
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(5, 3)}
              disabled={loading}
              className="text-xs"
            >
              Mon–Fri 3-Period Standard (15 slots)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(5, 5)}
              disabled={loading}
              className="text-xs"
            >
              Mon–Fri 5-Slot Grid (25 slots)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(6, 4)}
              disabled={loading}
              className="text-xs"
            >
              Mon–Sat 4-Slot Grid (24 slots)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Weekly Grid View */}
      <div className="grid grid-cols-1 md:grid-cols-5 lg:grid-cols-7 gap-3">
        {DAYS_OF_WEEK.map(({ day, label }) => {
          const slotsForDay = (timeslotsByDay[day] || []).sort(
            (a, b) => a.slotIndex - b.slotIndex,
          );
          return (
            <Card
              key={day}
              className="border-border/60 flex flex-col bg-card/60"
            >
              <CardHeader className="p-2.5 pb-2 border-b border-border/40 bg-muted/30">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs sm:text-sm text-foreground">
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
              <CardContent className="p-2 flex-1 space-y-2">
                {slotsForDay.length === 0 ? (
                  <div className="h-20 flex flex-col items-center justify-center text-center p-2 text-muted-foreground/60 border border-dashed border-border/50 rounded-md">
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
                        className="group p-2 rounded-lg border border-border/50 bg-background hover:border-primary/40 hover:shadow-xs transition-all flex items-center justify-between gap-1.5"
                      >
                        <div className="min-w-0 flex flex-col">
                          <span className="text-[11px] font-semibold text-foreground leading-snug">
                            {startDisp}
                          </span>
                          <span className="text-[10px] text-muted-foreground font-medium leading-snug">
                            to {endDisp}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(ts)}
                            className="h-5 w-5 p-0 text-muted-foreground hover:text-primary"
                            title="Edit time range"
                          >
                            <Edit2 className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteTimeslot(ts.id)}
                            disabled={deletingId === ts.id}
                            className="h-5 w-5 p-0 text-muted-foreground hover:text-destructive"
                            title="Delete timeslot"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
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

      {/* Add / Edit Timeslot Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="w-full max-w-md border-border/80 shadow-lg animate-in zoom-in-95">
            <CardHeader>
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary" />
                {editingTimeslot ? "Edit Time Range" : "Add Timeslot"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Operating Day of the Week
                </label>
                <select
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d.day} value={d.day}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Time Presets Buttons */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                  Quick Time Presets
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_TIME_RANGES.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="px-2 py-1 text-[11px] rounded border border-border/60 bg-muted/30 hover:bg-primary/10 hover:border-primary/40 text-foreground transition-colors"
                    >
                      {preset.start} - {preset.end}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Time Range Inputs */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder="e.g. 08:00 AM"
                    className="w-full px-3 py-2 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    placeholder="e.g. 11:00 AM"
                    className="w-full px-3 py-2 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveTimeslot}
                  disabled={isSubmitting}
                  className="bg-primary text-primary-foreground"
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingTimeslot
                      ? "Update Time Range"
                      : "Add Timeslot"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
