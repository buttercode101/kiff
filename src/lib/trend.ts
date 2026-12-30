import type { BpEntry, FoodLog, WaterLog, WeightEntry } from "./types";
import { addDaysISO, daysBetweenISO, lastNDates, parseISODate, toISODate } from "./date";

export interface SmoothedWeight {
  date: string;
  weightKg: number;
  trendKg: number;
}

/** Keep the latest entry per calendar date, sorted oldest → newest. */
export function dedupeWeightsByDate(entries: WeightEntry[]): WeightEntry[] {
  const byDate = new Map<string, WeightEntry>();
  for (const e of entries) {
    if (e.deleted || !Number.isFinite(e.weightKg) || e.weightKg <= 0) continue;
    const prev = byDate.get(e.date);
    if (!prev || e.updatedAt >= prev.updatedAt) byDate.set(e.date, e);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * A Macrofactor-style gentle weight trend: daily interpolation between
 * weigh-ins, then an exponentially weighted moving average (alpha 0.2/day).
 * The dotted scale readings are noise; this is the quiet line underneath.
 */
export function smoothWeights(entries: WeightEntry[], alpha = 0.2): SmoothedWeight[] {
  const points = dedupeWeightsByDate(entries);
  if (points.length === 0) return [];
  const out: SmoothedWeight[] = [];
  let trend = points[0].weightKg;
  let prevDate = points[0].date;
  out.push({ date: points[0].date, weightKg: points[0].weightKg, trendKg: trend });
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const gap = Math.max(1, daysBetweenISO(prevDate, p.date));
    const startWeight = points[i - 1].weightKg;
    for (let day = 1; day <= gap; day++) {
      const interpolated = startWeight + ((p.weightKg - startWeight) * day) / gap;
      trend = alpha * interpolated + (1 - alpha) * trend;
      if (day === gap) {
        out.push({ date: p.date, weightKg: p.weightKg, trendKg: trend });
      }
    }
    prevDate = p.date;
  }
  return out;
}

export interface WeightStats {
  count: number;
  latest: number | null;
  latestDate: string | null;
  trend: number | null;
  first: number | null;
  firstDate: string | null;
  change: number | null;
  weeklyRate: number | null;
  min: number | null;
  max: number | null;
}

export function weightStats(entries: WeightEntry[]): WeightStats {
  const smoothed = smoothWeights(entries);
  if (smoothed.length === 0) {
    return { count: 0, latest: null, latestDate: null, trend: null, first: null, firstDate: null, change: null, weeklyRate: null, min: null, max: null };
  }
  const first = smoothed[0];
  const last = smoothed[smoothed.length - 1];
  const span = daysBetweenISO(first.date, last.date);
  const raw = dedupeWeightsByDate(entries);
  let weeklyRate: number | null = null;
  if (smoothed.length >= 2 && span >= 2) {
    // Use up to the last 21 days of the smoothed line for a stable weekly rate.
    const windowStart = addDaysISO(last.date, -21);
    let anchor = smoothed[0];
    for (const s of smoothed) {
      if (s.date <= windowStart) anchor = s;
    }
    if (anchor.date < last.date) {
      const days = daysBetweenISO(anchor.date, last.date);
      if (days >= 2) weeklyRate = ((last.trendKg - anchor.trendKg) / days) * 7;
    }
  }
  return {
    count: raw.length,
    latest: last.weightKg,
    latestDate: last.date,
    trend: last.trendKg,
    first: first.weightKg,
    firstDate: first.date,
    change: last.trendKg - first.trendKg,
    weeklyRate,
    min: Math.min(...raw.map((r) => r.weightKg)),
    max: Math.max(...raw.map((r) => r.weightKg)),
  };
}

/** Consecutive days (ending today, or yesterday if today isn't logged yet) where water >= goal. */
export function waterGoalStreak(waters: WaterLog[], goalMl: number, today: string): number {
  const totals = new Map<string, number>();
  for (const w of waters) {
    if (w.deleted) continue;
    totals.set(w.date, (totals.get(w.date) || 0) + w.amountMl);
  }
  if (goalMl <= 0) return 0;
  let cursor = today;
  if ((totals.get(today) || 0) < goalMl) {
    // Today is still in progress: don't break yesterday's streak.
    cursor = addDaysISO(today, -1);
  }
  let streak = 0;
  while ((totals.get(cursor) || 0) >= goalMl && streak < 3660) {
    streak++;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

/** Days in a row (ending today or yesterday) with any food logged. */
export function loggingStreak(logs: FoodLog[], today: string): number {
  const days = new Set(logs.filter((l) => !l.deleted).map((l) => l.date));
  let cursor = today;
  if (!days.has(today)) cursor = addDaysISO(today, -1);
  let streak = 0;
  while (days.has(cursor) && streak < 3660) {
    streak++;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export interface EnergyDay {
  date: string;
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  count: number;
}

export function energyByDay(logs: FoodLog[], dates: string[]): EnergyDay[] {
  const map = new Map<string, EnergyDay>();
  for (const d of dates) map.set(d, { date: d, kj: 0, protein: 0, carbs: 0, fat: 0, count: 0 });
  for (const l of logs) {
    if (l.deleted) continue;
    const day = map.get(l.date);
    if (!day) continue;
    day.kj += l.kj;
    day.protein += l.protein;
    day.carbs += l.carbs;
    day.fat += l.fat;
    day.count += 1;
  }
  return dates.map((d) => map.get(d)!);
}

export function waterByDay(waters: WaterLog[], dates: string[]): { date: string; ml: number }[] {
  const map = new Map<string, number>();
  for (const d of dates) map.set(d, 0);
  for (const w of waters) {
    if (w.deleted) continue;
    if (map.has(w.date)) map.set(w.date, (map.get(w.date) || 0) + w.amountMl);
  }
  return dates.map((date) => ({ date, ml: map.get(date) || 0 }));
}

export function bpInRange(entries: BpEntry[], dates: string[]): BpEntry[] {
  const set = new Set(dates);
  return entries
    .filter((e) => !e.deleted && set.has(e.date))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

export function lastNDatesForRange(days: number, today: string): string[] {
  return lastNDates(days, today);
}

/** Generate date range for a chart ending today. */
export function rangeDates(days: number, today: string): string[] {
  return lastNDates(days, today);
}

/** Pretty label for a date on a compact chart axis. */
export function axisLabel(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export { toISODate };
