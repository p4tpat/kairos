import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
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
import { useAppContext } from "../context/AppContext";
import {
  ALL_DAY_NAMES,
  SHORT_DAY_NAMES,
  DEFAULT_SLOT_TIME_RANGES,
  DraftTimeslot,
  normalizeDraftTimeslots,
  validateScheduleDraft,
} from "../utils/scheduleGrid";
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
  Save,
  RotateCcw,
  Copy,
  Eraser,
} from "lucide-react";

const DAYS_OF_WEEK = ALL_DAY_NAMES.map((label, day) => ({
  day,
  label,
  short: SHORT_DAY_NAMES[day] || label.slice(0, 3),
}));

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

function serializeDraftSignature(slots: DraftTimeslot[]): string {
  return normalizeDraftTimeslots(slots)
    .map(
      (s) =>
        `${s.dayOfWeek}:${s.slotIndex}:${s.startTime.trim().toUpperCase()}-${s.endTime.trim().toUpperCase()}`,
    )
    .join("|");
}

function fromApiTimeslots(
  list: Array<{
    id: string;
    dayOfWeek: number;
    slotIndex: number;
    startTime?: string;
    endTime?: string;
  }>,
): DraftTimeslot[] {
  return normalizeDraftTimeslots(
    list.map((t) => {
      const fallback = DEFAULT_SLOT_TIME_RANGES[t.slotIndex] || {
        start: "08:00 AM",
        end: "11:00 AM",
      };
      return {
        id: t.id,
        dayOfWeek: t.dayOfWeek,
        slotIndex: t.slotIndex,
        startTime: t.startTime || fallback.start,
        endTime: t.endTime || fallback.end,
      };
    }),
  );
}

export function Timeslots() {
  const {
    timeslots,
    timetables,
    rooms,
    instructors,
    refreshTimeslots,
    syncScheduleTimeslots,
  } = useAppContext();

  const [draftSlots, setDraftSlots] = useState<DraftTimeslot[]>(() =>
    fromApiTimeslots(timeslots),
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [isSavingAll, setIsSavingAll] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingSlot, setEditingSlot] = useState<DraftTimeslot | null>(null);

  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [startTime, setStartTime] = useState<string>("08:00 AM");
  const [endTime, setEndTime] = useState<string>("11:00 AM");
  const [applyToAllActiveDays, setApplyToAllActiveDays] =
    useState<boolean>(true);

  const [pendingImpactConfirm, setPendingImpactConfirm] = useState<{
    removedAssignments: number;
    removedBlockedSlots: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const checkerRef = useRef<HTMLDivElement>(null);

  const savedNormalized = useMemo(
    () => fromApiTimeslots(timeslots),
    [timeslots],
  );
  const savedSignature = useMemo(
    () => serializeDraftSignature(savedNormalized),
    [savedNormalized],
  );
  const draftSignature = useMemo(
    () => serializeDraftSignature(draftSlots),
    [draftSlots],
  );
  const isDirty = draftSignature !== savedSignature;

  // Keep local draft synchronized with server state when no unsaved edits exist
  const prevSavedSigRef = useRef<string>(savedSignature);
  useEffect(() => {
    if (savedSignature !== prevSavedSigRef.current) {
      prevSavedSigRef.current = savedSignature;
      setDraftSlots(savedNormalized);
    }
  }, [savedSignature, savedNormalized]);

  const validation = useMemo(
    () => validateScheduleDraft(draftSlots),
    [draftSlots],
  );

  // Group normalized draft timeslots by day
  const { timeslotsByDay, activeDaysCount, maxSlotsInAnyDay, canonicalDayTemplate } =
    useMemo(() => {
      const grouped: Record<number, DraftTimeslot[]> = {};
      DAYS_OF_WEEK.forEach((d) => {
        grouped[d.day] = [];
      });
      for (const ts of draftSlots) {
        const list = grouped[ts.dayOfWeek] || [];
        list.push(ts);
        grouped[ts.dayOfWeek] = list;
      }

      const lists = Object.values(grouped);
      const refDay =
        validation.majorityDay !== null
          ? validation.majorityDay
          : DAYS_OF_WEEK.find((d) => (grouped[d.day] || []).length > 0)?.day ??
            null;
      const template = refDay !== null ? grouped[refDay] || [] : [];

      return {
        timeslotsByDay: grouped,
        activeDaysCount: lists.filter((slots) => slots.length > 0).length,
        maxSlotsInAnyDay: Math.max(0, ...lists.map((s) => s.length)),
        canonicalDayTemplate: template,
      };
    }, [draftSlots, validation.majorityDay]);

  const fetchTimeslots = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      await refreshTimeslots();
    } catch {
      setErrorMsg("Failed to reload timeslots from backend.");
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = (defaultDay?: number) => {
    const firstActiveDay =
      defaultDay !== undefined
        ? defaultDay
        : DAYS_OF_WEEK.find((d) => (timeslotsByDay[d.day] || []).length > 0)
            ?.day ?? 0;
    const existingCount = (timeslotsByDay[firstActiveDay] || []).length;
    const nextPreset = DEFAULT_SLOT_TIME_RANGES[existingCount] || {
      start: "08:00 AM",
      end: "11:00 AM",
    };
    setEditingSlot(null);
    setSelectedDay(firstActiveDay);
    setStartTime(nextPreset.start);
    setEndTime(nextPreset.end);
    setApplyToAllActiveDays(true);
    setIsModalOpen(true);
  };

  const openEditModal = (ts: DraftTimeslot) => {
    setEditingSlot(ts);
    setSelectedDay(ts.dayOfWeek);
    setStartTime(ts.startTime);
    setEndTime(ts.endTime);
    setApplyToAllActiveDays(true);
    setIsModalOpen(true);
  };

  const handleSaveSlotToDraft = () => {
    const cleanStart = startTime.trim();
    const cleanEnd = endTime.trim();
    if (!cleanStart || !cleanEnd) {
      toast.error("Please enter both start and end times.");
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    if (editingSlot) {
      setDraftSlots((prev) => {
        const prevStartUpper = editingSlot.startTime.trim().toUpperCase();
        const prevEndUpper = editingSlot.endTime.trim().toUpperCase();
        return normalizeDraftTimeslots(
          prev.map((slot) => {
            if (slot.id === editingSlot.id) {
              return {
                ...slot,
                dayOfWeek: selectedDay,
                startTime: cleanStart,
                endTime: cleanEnd,
              };
            }
            if (
              applyToAllActiveDays &&
              slot.startTime.trim().toUpperCase() === prevStartUpper &&
              slot.endTime.trim().toUpperCase() === prevEndUpper
            ) {
              return {
                ...slot,
                startTime: cleanStart,
                endTime: cleanEnd,
              };
            }
            return slot;
          }),
        );
      });
    } else {
      setDraftSlots((prev) => {
        const activeDays = Array.from(
          new Set(prev.map((s) => s.dayOfWeek)),
        ).sort((a, b) => a - b);
        const targetDays = applyToAllActiveDays
          ? Array.from(new Set([...activeDays, selectedDay]))
          : [selectedDay];
        const next = [...prev];
        for (const day of targetDays) {
          const daySlots = next.filter((s) => s.dayOfWeek === day);
          const alreadyHas = daySlots.some(
            (s) =>
              s.startTime.trim().toUpperCase() === cleanStart.toUpperCase() &&
              s.endTime.trim().toUpperCase() === cleanEnd.toUpperCase(),
          );
          if (!alreadyHas) {
            next.push({
              id: `draft-${day}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              dayOfWeek: day,
              slotIndex: daySlots.length,
              startTime: cleanStart,
              endTime: cleanEnd,
              isNew: true,
            });
          }
        }
        return normalizeDraftTimeslots(next);
      });
    }

    setIsModalOpen(false);
  };

  const handleDeleteSlotFromDraft = (slot: DraftTimeslot) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDraftSlots((prev) =>
      normalizeDraftTimeslots(prev.filter((item) => item.id !== slot.id)),
    );
  };

  const handleRemoveSlotAcrossWeek = (slot: DraftTimeslot) => {
    const targetStart = slot.startTime.trim().toUpperCase();
    const targetEnd = slot.endTime.trim().toUpperCase();
    setErrorMsg(null);
    setSuccessMsg(null);
    setDraftSlots((prev) =>
      normalizeDraftTimeslots(
        prev.filter(
          (item) =>
            !(
              item.startTime.trim().toUpperCase() === targetStart &&
              item.endTime.trim().toUpperCase() === targetEnd
            ),
        ),
      ),
    );
  };

  const handleClearDayFromDraft = (day: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDraftSlots((prev) =>
      normalizeDraftTimeslots(prev.filter((item) => item.dayOfWeek !== day)),
    );
  };

  const handleActivateDayFromWeek = (day: number) => {
    if (canonicalDayTemplate.length === 0) {
      openAddModal(day);
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setDraftSlots((prev) => {
      const filtered = prev.filter((item) => item.dayOfWeek !== day);
      const cloned = canonicalDayTemplate.map((tpl, idx) => ({
        id: `draft-${day}-${idx}-${Date.now()}`,
        dayOfWeek: day,
        slotIndex: idx,
        startTime: tpl.startTime,
        endTime: tpl.endTime,
        isNew: true,
      }));
      return normalizeDraftTimeslots([...filtered, ...cloned]);
    });
  };

  const handleSyncAllActiveDaysToReference = () => {
    if (canonicalDayTemplate.length === 0) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setDraftSlots((prev) => {
      const activeDays = Array.from(
        new Set(prev.map((s) => s.dayOfWeek)),
      ).sort((a, b) => a - b);
      const rebuilt: DraftTimeslot[] = [];
      for (const day of activeDays) {
        const existingForDay = prev.filter((s) => s.dayOfWeek === day);
        canonicalDayTemplate.forEach((tpl, idx) => {
          const matchedByTime = existingForDay.find(
            (e) =>
              e.startTime.trim().toUpperCase() ===
                tpl.startTime.trim().toUpperCase() &&
              e.endTime.trim().toUpperCase() ===
                tpl.endTime.trim().toUpperCase(),
          );
          rebuilt.push({
            id: matchedByTime?.id || `draft-${day}-${idx}-${Date.now()}`,
            dayOfWeek: day,
            slotIndex: idx,
            startTime: tpl.startTime,
            endTime: tpl.endTime,
            isNew: !matchedByTime,
          });
        });
      }
      return normalizeDraftTimeslots(rebuilt);
    });
    toast.success("Synced all active operating days to identical time windows.");
  };

  const handleApplyPreset = (preset: (typeof PRESET_TIME_RANGES)[0]) => {
    setStartTime(preset.start);
    setEndTime(preset.end);
  };

  const handleBatchGenerate = (daysCount: number, slotsPerDay: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const nextSlots: DraftTimeslot[] = [];
    for (let day = 0; day < daysCount; day++) {
      for (let slot = 0; slot < slotsPerDay; slot++) {
        const preset = PRESET_TIME_RANGES[slot % PRESET_TIME_RANGES.length];
        nextSlots.push({
          id: `draft-${day}-${slot}-${Date.now()}`,
          dayOfWeek: day,
          slotIndex: slot,
          startTime: preset ? preset.start : "08:00 AM",
          endTime: preset ? preset.end : "11:00 AM",
          isNew: true,
        });
      }
    }
    setDraftSlots(normalizeDraftTimeslots(nextSlots));
  };

  const estimateRemovalImpact = () => {
    const normalizedDraft = normalizeDraftTimeslots(draftSlots);
    const matchedIds = new Set<string>();

    for (const item of normalizedDraft) {
      const candById = !item.isNew
        ? savedNormalized.find(
            (s) =>
              s.id === item.id &&
              !matchedIds.has(s.id) &&
              s.dayOfWeek === item.dayOfWeek,
          )
        : undefined;
      if (candById) {
        matchedIds.add(candById.id);
        continue;
      }
      const candByTime = savedNormalized.find(
        (s) =>
          !matchedIds.has(s.id) &&
          s.dayOfWeek === item.dayOfWeek &&
          s.startTime.trim().toUpperCase() ===
            item.startTime.trim().toUpperCase() &&
          s.endTime.trim().toUpperCase() === item.endTime.trim().toUpperCase(),
      );
      if (candByTime) {
        matchedIds.add(candByTime.id);
        continue;
      }
      const candByIdx = savedNormalized.find(
        (s) =>
          !matchedIds.has(s.id) &&
          s.dayOfWeek === item.dayOfWeek &&
          s.slotIndex === item.slotIndex,
      );
      if (candByIdx) {
        matchedIds.add(candByIdx.id);
      }
    }

    const removedTimeslots = savedNormalized.filter(
      (s) => !matchedIds.has(s.id),
    );
    const removedIds = new Set(removedTimeslots.map((s) => s.id));
    if (removedIds.size === 0) {
      return { removedAssignments: 0, removedBlockedSlots: 0 };
    }

    let removedAssignments = 0;
    for (const tt of timetables) {
      for (const asg of tt.assignments || []) {
        if (removedIds.has(asg.timeslotId)) {
          removedAssignments += 1;
        }
      }
    }

    const removedKeys = new Set(
      removedTimeslots.map(
        (s) => `${ALL_DAY_NAMES[s.dayOfWeek]}-${s.slotIndex + 1}`,
      ),
    );
    let removedBlockedSlots = 0;
    for (const room of rooms) {
      for (const [k, blocked] of Object.entries(room.availability || {})) {
        if (blocked && removedKeys.has(k)) removedBlockedSlots += 1;
      }
    }
    for (const inst of instructors) {
      for (const [k, blocked] of Object.entries(inst.availability || {})) {
        if (blocked && removedKeys.has(k)) removedBlockedSlots += 1;
      }
    }

    return { removedAssignments, removedBlockedSlots };
  };

  const commitDraftToBackend = async () => {
    const normalized = normalizeDraftTimeslots(draftSlots);
    try {
      setIsSavingAll(true);
      setErrorMsg(null);
      const res = await syncScheduleTimeslots(
        normalized.map((s) => ({
          ...(s.isNew ? {} : { id: s.id }),
          dayOfWeek: s.dayOfWeek,
          slotIndex: s.slotIndex,
          startTime: s.startTime,
          endTime: s.endTime,
        })),
      );
      const cleanupNotes: string[] = [];
      if (res.removedAssignments > 0) {
        cleanupNotes.push(
          `${res.removedAssignments} stale schedule assignment(s) cleared`,
        );
      }
      if (res.removedBlockedSlots > 0) {
        cleanupNotes.push(
          `${res.removedBlockedSlots} blocked slot override(s) removed`,
        );
      }
      const note =
        cleanupNotes.length > 0 ? ` (${cleanupNotes.join(", ")})` : "";
      setSuccessMsg(`Saved ${normalized.length} weekly timeslots${note}.`);
      toast.success("Operating schedule applied and saved!");
    } catch (err: any) {
      const msg = err?.message || "Failed to apply timeslot changes.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleApplyAndSave = async () => {
    if (!validation.valid) {
      const firstErr =
        validation.errors[0] ||
        "All active operating days must share equal time slots before saving.";
      setErrorMsg(firstErr);
      toast.error(firstErr);
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      checkerRef.current?.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "center",
      });
      return;
    }

    const impact = estimateRemovalImpact();
    if (impact.removedAssignments > 0 || impact.removedBlockedSlots > 0) {
      setPendingImpactConfirm(impact);
      return;
    }

    await commitDraftToBackend();
  };

  const handleDiscardDraft = () => {
    setDraftSlots(savedNormalized);
    setErrorMsg(null);
    setSuccessMsg(null);
    toast.info("Reverted unsaved schedule edits.");
  };

  return (
    <div className={`space-y-6 ${isDirty ? "pb-24" : ""}`}>
      <PageHeader
        title="Timeslots & Operating Schedule"
        stageLabel="Stage 1: Institutional Master Data"
        description="Define operating days and weekly time windows shared across timetables, rooms, and user preferences."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchTimeslots}
              disabled={loading || isSavingAll}
              className="gap-2"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button
              onClick={() => openAddModal()}
              className="gap-2 shadow-sm"
              disabled={isSavingAll}
            >
              <Plus className="w-4 h-4" />
              Add Timeslot
            </Button>
          </>
        }
      />

      {/* Consistency Error Checker & Server Notifications */}
      {!validation.valid && (
        <div
          ref={checkerRef}
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-200 space-y-2.5 text-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>
                Schedule Consistency Check: Equal Time Slots Required Across
                Active Days
              </span>
            </div>
            {validation.mismatchedDays.length > 0 &&
              canonicalDayTemplate.length > 0 &&
              validation.majorityDay !== null && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSyncAllActiveDaysToReference}
                  className="text-xs h-8 border-rose-300 dark:border-rose-500/40 bg-white dark:bg-[#0B1220] text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 shrink-0"
                >
                  Sync All Active Days to{" "}
                  {ALL_DAY_NAMES[validation.majorityDay]}
                </Button>
              )}
          </div>
          <ul className="list-disc pl-5 space-y-1 opacity-95">
            {validation.errors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {validation.valid && errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 flex items-center gap-3 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && !isDirty && (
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
                {draftSlots.length}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isDirty ? "Draft schedule windows" : "Defined schedule windows"}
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
              Load weekly template:
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(5, 3)}
              disabled={isSavingAll}
              className="text-xs"
            >
              Mon–Fri 3-Period Standard (15)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(5, 5)}
              disabled={isSavingAll}
              className="text-xs"
            >
              Mon–Fri 5-Slot Grid (25)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleBatchGenerate(6, 4)}
              disabled={isSavingAll}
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
          const slotsForDay = timeslotsByDay[day] || [];
          const hasMismatch = validation.mismatchedDays.includes(day);
          return (
            <Card
              key={day}
              className={`rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors ${
                hasMismatch
                  ? "border-rose-400 dark:border-rose-500/60"
                  : ""
              }`}
            >
              <CardHeader className="p-3 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220]">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                    {label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <Badge
                      variant={hasMismatch ? "destructive" : "secondary"}
                      className="text-[10px] px-1.5 py-0 font-mono"
                    >
                      {slotsForDay.length}
                    </Badge>
                    {slotsForDay.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleClearDayFromDraft(day)}
                        title={`Clear all slots on ${label}`}
                        aria-label={`Clear all slots on ${label}`}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-white hover:text-rose-500 dark:hover:bg-[#111A2E] dark:hover:text-rose-400"
                      >
                        <Eraser className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-2.5 flex-1 space-y-2 flex flex-col justify-between">
                {slotsForDay.length === 0 ? (
                  <div className="flex-1 min-h-24 flex flex-col items-center justify-center text-center gap-2 p-2 text-slate-400 border border-dashed border-slate-200 dark:border-[#1E2E4A] rounded-xl">
                    <span className="text-[11px]">No slots (Closed)</span>
                    <button
                      type="button"
                      onClick={() => handleActivateDayFromWeek(day)}
                      className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] px-2 py-1 text-[10px] font-semibold text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                    >
                      <Copy className="w-2.5 h-2.5" />
                      {canonicalDayTemplate.length > 0
                        ? "Match Week"
                        : "Add Slot"}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {slotsForDay.map((ts) => (
                      <div
                        key={ts.id}
                        className="group p-2.5 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#0B1220] hover:border-[#155DFC]/60 dark:hover:border-[#38BDF8]/50 transition-colors flex items-center justify-between gap-1.5"
                      >
                        <div className="min-w-0 flex flex-col">
                          <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 leading-snug truncate">
                            {ts.startTime}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-snug truncate">
                            to {ts.endTime}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(ts)}
                            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white hover:text-[#155DFC] dark:hover:bg-[#111A2E] dark:hover:text-[#38BDF8]"
                            title="Edit time range"
                            aria-label={`Edit ${label} ${ts.startTime} to ${ts.endTime}`}
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSlotFromDraft(ts)}
                            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white hover:text-red-500 dark:hover:bg-[#111A2E] dark:hover:text-red-400"
                            title={`Remove from ${label} only`}
                            aria-label={`Delete ${label} ${ts.startTime} to ${ts.endTime}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          {activeDaysCount > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSlotAcrossWeek(ts)}
                              className="cursor-pointer rounded-md px-1 py-0.5 text-[9px] font-bold text-rose-500 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                              title={`Remove ${ts.startTime} - ${ts.endTime} from all active days`}
                            >
                              All
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Viewport-Anchored Bottom-Right Apply & Save Bar (visible only while unsaved edits exist) */}
      {isDirty && (
        <div
          role="region"
          aria-label="Unsaved schedule changes"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom,0px))] right-[max(1.25rem,env(safe-area-inset-right,0px))] z-40 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white/95 dark:bg-[#111A2E]/95 backdrop-blur-md shadow-2xl px-4 py-3 flex flex-wrap items-center gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-150"
        >
          <div className="flex items-center gap-2 min-w-0 pr-1">
            <span
              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                validation.valid ? "bg-emerald-500" : "bg-rose-500"
              }`}
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                Unsaved Schedule Changes
              </p>
              <p
                className={`text-[11px] truncate ${
                  validation.valid
                    ? "text-slate-500 dark:text-slate-400"
                    : "text-rose-600 dark:text-rose-400 font-medium"
                }`}
              >
                {validation.valid
                  ? `${activeDaysCount} active days · ${maxSlotsInAnyDay} slots/day`
                  : `${validation.errors.length} consistency issue(s) to resolve`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDiscardDraft}
              disabled={isSavingAll}
              className="gap-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Discard
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleApplyAndSave}
              disabled={isSavingAll}
              className="gap-1.5 text-xs shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingAll ? "Saving..." : "Apply & Save"}
            </Button>
          </div>
        </div>
      )}

      {/* Accessible Add / Edit Timeslot Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent
          title={editingSlot ? "Edit Time Range" : "Add Timeslot"}
          description="Modify time ranges locally, then click Apply & Save in the bottom-right bar to commit."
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
                disabled={Boolean(editingSlot)}
                className="w-full h-10 px-3 py-2 text-sm bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#155DFC] disabled:opacity-60"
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

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={applyToAllActiveDays}
                onChange={(e) => setApplyToAllActiveDays(e.target.checked)}
                className="rounded border-slate-300 text-[#155DFC] focus:ring-[#155DFC]"
              />
              <span>
                {editingSlot
                  ? "Apply updated time window across all active operating days"
                  : "Also add this time window to every currently active day"}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </Button>
              <Button size="sm" type="button" onClick={handleSaveSlotToDraft}>
                {editingSlot ? "Update Draft" : "Add to Draft"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingImpactConfirm)}
        onOpenChange={(open) => {
          if (!open) setPendingImpactConfirm(null);
        }}
        title="Schedule Change Removes Existing References"
        description={
          pendingImpactConfirm
            ? `Applying this change will permanently remove ${pendingImpactConfirm.removedAssignments} timetable assignment(s) and ${pendingImpactConfirm.removedBlockedSlots} blocked timeslot override(s) mapped to removed days or periods. Continue?`
            : ""
        }
        confirmLabel="Apply & Save"
        onConfirm={async () => {
          setPendingImpactConfirm(null);
          await commitDraftToBackend();
        }}
        isLoading={isSavingAll}
      />
    </div>
  );
}
