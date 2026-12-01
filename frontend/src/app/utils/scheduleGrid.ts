import type { ApiTimeslot } from "../services/api";

export const ALL_DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const SHORT_DAY_NAMES = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const DEFAULT_DAY_INDICES = [0, 1, 2, 3, 4] as const;

export const SLOT_NAMES = ["Morning", "Afternoon", "Evening"] as const;

export const DEFAULT_SLOT_TIME_RANGES: Record<
  number,
  { start: string; end: string }
> = {
  0: { start: "08:00 AM", end: "11:00 AM" },
  1: { start: "01:00 PM", end: "04:00 PM" },
  2: { start: "05:00 PM", end: "08:00 PM" },
  3: { start: "08:00 AM", end: "10:00 AM" },
  4: { start: "10:00 AM", end: "12:00 PM" },
  5: { start: "01:00 PM", end: "03:00 PM" },
  6: { start: "03:00 PM", end: "05:00 PM" },
};

export interface ActiveDayInfo {
  dayOfWeek: number;
  name: string;
  short: string;
}

export interface ActiveSlotInfo {
  slotIndex: number;
  blockKeyId: string;
  prefId: string;
  label: string;
  timeLabel: string;
}

export interface DraftTimeslot {
  id: string;
  dayOfWeek: number;
  slotIndex: number;
  startTime: string;
  endTime: string;
  isNew?: boolean;
}

export interface ScheduleValidationResult {
  valid: boolean;
  errors: string[];
  mismatchedDays: number[];
  majorityDay: number | null;
}

const CLOCK_RE = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*$/i;

export function parseClockMinutes(value: string): number | null {
  const match = CLOCK_RE.exec(value || "");
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (Number.isNaN(hour) || Number.isNaN(minute) || minute < 0 || minute > 59) {
    return null;
  }
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === "AM") {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
  } else if (hour < 0 || hour > 23) {
    return null;
  }
  return hour * 60 + minute;
}

export function getPreferencePriorityMeta(value: number): {
  text: string;
  color: string;
} {
  if (value <= 4) {
    return {
      text: "Low Priority",
      color: "text-amber-600 dark:text-amber-400",
    };
  }
  if (value <= 7) {
    return {
      text: "Medium Priority",
      color: "text-blue-600 dark:text-blue-400",
    };
  }
  return {
    text: "High Priority",
    color: "text-emerald-600 dark:text-emerald-400",
  };
}

export function getDayName(dayOfWeek: number): string {
  return ALL_DAY_NAMES[dayOfWeek] || `Day ${dayOfWeek}`;
}

export function getDayIndexByName(dayName: string): number {
  return ALL_DAY_NAMES.indexOf(dayName as (typeof ALL_DAY_NAMES)[number]);
}

export function formatTimeslotRange(
  startTime?: string | null,
  endTime?: string | null,
  slotIndex = 0,
): string {
  if (startTime && endTime) {
    return `${startTime} - ${endTime}`;
  }
  if (startTime || endTime) {
    return startTime || endTime || "Unscheduled";
  }
  const fallback = DEFAULT_SLOT_TIME_RANGES[slotIndex];
  return fallback ? `${fallback.start} - ${fallback.end}` : `Slot ${slotIndex + 1}`;
}

export function getActiveDaysFromTimeslots(
  timeslots: Pick<ApiTimeslot, "dayOfWeek">[],
): ActiveDayInfo[] {
  const indices =
    timeslots.length > 0
      ? Array.from(new Set(timeslots.map((t) => t.dayOfWeek))).sort(
          (a, b) => a - b,
        )
      : [...DEFAULT_DAY_INDICES];
  return indices.map((dayOfWeek) => ({
    dayOfWeek,
    name: ALL_DAY_NAMES[dayOfWeek] || `Day ${dayOfWeek}`,
    short: SHORT_DAY_NAMES[dayOfWeek] || `D${dayOfWeek}`,
  }));
}

export function getActiveSlotsFromTimeslots(
  timeslots: Pick<ApiTimeslot, "slotIndex" | "startTime" | "endTime">[],
): ActiveSlotInfo[] {
  const indices =
    timeslots.length > 0
      ? Array.from(new Set(timeslots.map((t) => t.slotIndex))).sort(
          (a, b) => a - b,
        )
      : [0, 1, 2];

  return indices.map((slotIndex) => {
    const sample = timeslots.find((t) => t.slotIndex === slotIndex);
    const prefName = SLOT_NAMES[slotIndex];
    const prefId = prefName || `Slot ${slotIndex + 1}`;
    const timeLabel = formatTimeslotRange(
      sample?.startTime,
      sample?.endTime,
      slotIndex,
    );
    const label =
      timeslots.length > 0
        ? timeLabel
        : prefName
          ? `${timeLabel} (${prefName})`
          : timeLabel;

    return {
      slotIndex,
      blockKeyId: String(slotIndex + 1),
      prefId,
      label,
      timeLabel,
    };
  });
}

export function normalizeDraftTimeslots(
  slots: DraftTimeslot[],
): DraftTimeslot[] {
  const grouped = new Map<number, DraftTimeslot[]>();
  for (const slot of slots) {
    const list = grouped.get(slot.dayOfWeek) || [];
    list.push(slot);
    grouped.set(slot.dayOfWeek, list);
  }

  const normalized: DraftTimeslot[] = [];
  const days = Array.from(grouped.keys()).sort((a, b) => a - b);
  for (const day of days) {
    const dayList = [...(grouped.get(day) || [])].sort((a, b) => {
      const aMin = parseClockMinutes(a.startTime);
      const bMin = parseClockMinutes(b.startTime);
      if (aMin !== null && bMin !== null && aMin !== bMin) {
        return aMin - bMin;
      }
      return a.slotIndex - b.slotIndex;
    });
    dayList.forEach((slot, idx) => {
      normalized.push({
        ...slot,
        slotIndex: idx,
        startTime: slot.startTime.trim(),
        endTime: slot.endTime.trim(),
      });
    });
  }
  return normalized;
}

export function validateScheduleDraft(
  rawSlots: DraftTimeslot[],
): ScheduleValidationResult {
  const slots = normalizeDraftTimeslots(rawSlots);
  if (slots.length === 0) {
    return {
      valid: false,
      errors: ["At least one operating day and time slot must remain active."],
      mismatchedDays: [],
      majorityDay: null,
    };
  }

  const errors: string[] = [];
  const byDay = new Map<number, DraftTimeslot[]>();
  for (const slot of slots) {
    const list = byDay.get(slot.dayOfWeek) || [];
    list.push(slot);
    byDay.set(slot.dayOfWeek, list);
  }

  const daySignatures = new Map<number, string>();
  const sigCounts = new Map<string, { count: number; sampleDay: number }>();

  const activeDays = Array.from(byDay.keys()).sort((a, b) => a - b);
  for (const day of activeDays) {
    const dayName = getDayName(day);
    const daySlots = byDay.get(day) || [];
    let prevEnd = -1;
    const sigParts: string[] = [];

    for (const s of daySlots) {
      const startMin = parseClockMinutes(s.startTime);
      const endMin = parseClockMinutes(s.endTime);
      if (startMin === null || endMin === null) {
        errors.push(
          `${dayName} has an invalid time format ('${s.startTime} - ${s.endTime}'). Use HH:MM AM/PM.`,
        );
        continue;
      }
      if (startMin >= endMin) {
        errors.push(
          `${dayName} slot '${s.startTime} - ${s.endTime}' must end after it starts.`,
        );
      } else if (startMin < prevEnd) {
        errors.push(
          `${dayName} has overlapping time windows (${s.startTime} - ${s.endTime}).`,
        );
      }
      prevEnd = Math.max(prevEnd, endMin);
      sigParts.push(`${startMin}-${endMin}`);
    }

    const sig = sigParts.join("|");
    daySignatures.set(day, sig);
    const existing = sigCounts.get(sig);
    if (existing) {
      existing.count += 1;
    } else {
      sigCounts.set(sig, { count: 1, sampleDay: day });
    }
  }

  let majoritySig = "";
  let majorityCount = -1;
  let majorityDay: number | null = activeDays[0] ?? null;
  for (const [sig, info] of sigCounts.entries()) {
    if (info.count > majorityCount) {
      majorityCount = info.count;
      majoritySig = sig;
      majorityDay = info.sampleDay;
    }
  }

  const mismatchedDays: number[] = [];
  if (sigCounts.size > 1 && majorityDay !== null) {
    const refName = getDayName(majorityDay);
    const refWindows = new Set(
      (byDay.get(majorityDay) || []).map(
        (s) => `${parseClockMinutes(s.startTime)}-${parseClockMinutes(s.endTime)}`,
      ),
    );
    for (const day of activeDays) {
      if (daySignatures.get(day) !== majoritySig) {
        mismatchedDays.push(day);
        const dayName = getDayName(day);
        const daySlots = byDay.get(day) || [];
        const dayMap = new Map(
          daySlots.map((s) => [
            `${parseClockMinutes(s.startTime)}-${parseClockMinutes(s.endTime)}`,
            `${s.startTime} - ${s.endTime}`,
          ]),
        );
        const extra = Array.from(dayMap.entries())
          .filter(([k]) => !refWindows.has(k))
          .map(([, label]) => label);
        const refSlots = byDay.get(majorityDay) || [];
        const missing = refSlots
          .filter(
            (s) =>
              !dayMap.has(
                `${parseClockMinutes(s.startTime)}-${parseClockMinutes(s.endTime)}`,
              ),
          )
          .map((s) => `${s.startTime} - ${s.endTime}`);

        const detailParts: string[] = [];
        if (missing.length > 0) detailParts.push(`missing ${missing.join(", ")}`);
        if (extra.length > 0) detailParts.push(`extra ${extra.join(", ")}`);
        errors.push(
          `${dayName} does not match ${refName} (${detailParts.join("; ") || "different time slots"}). Every active operating day must have equal time slots.`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    mismatchedDays,
    majorityDay,
  };
}
