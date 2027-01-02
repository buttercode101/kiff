import type { BpEntry, FoodLog, Targets, WaterLog, WeightEntry } from "./types";
import { lastNDates } from "./date";
import { adaptiveMaintenance, energyByDay, weightStats } from "./trend";
import { classifyBp } from "./bp";
import { plateBalance } from "./plate";
import { formatEnergy, formatMl } from "./units";

export type CoachIcon = "logging" | "protein" | "water" | "bp" | "trend" | "plate" | "energy";

export interface CoachInsight {
  id: string;
  tone: "good" | "info" | "nudge";
  icon: CoachIcon;
  title: string;
  body: string;
  /** 0–100 sort weight; higher shows first */
  weight: number;
}

export interface CoachInput {
  logs: FoodLog[];
  waters: WaterLog[];
  weights: WeightEntry[];
  bps: BpEntry[];
  targets: Targets;
  today: string;
  unit: "kJ" | "kcal";
}

const DAY = 86_400_000;

function average(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/**
 * Kiff Coach — local, rules-based observations. No cloud, no model, no guilt.
 * Every line is written to inform or nudge, never to shame.
 */
export function buildInsights(input: CoachInput, limit = 3): CoachInsight[] {
  const { logs, waters, weights, bps, targets, today, unit } = input;
  const dates7 = lastNDates(7, today);
  const set7 = new Set(dates7);
  const liveLogs = logs.filter((l) => !l.deleted);
  const days = energyByDay(liveLogs, dates7);
  const loggedDays = days.filter((d) => d.count > 0).length;
  const out: CoachInsight[] = [];

  // ---- Logging consistency ----
  if (loggedDays === 0) {
    out.push({
      id: "logging-start",
      tone: "nudge",
      icon: "logging",
      title: "Start with one thing",
      body: "Nothing logged this week yet. Log your next meal — even a rough one — and Kiff starts joining the dots for you.",
      weight: 70,
    });
  } else if (loggedDays >= 5) {
    out.push({
      id: "logging-good",
      tone: "good",
      icon: "logging",
      title: `${loggedDays} of 7 days logged`,
      body: "That's plenty of signal to spot patterns. Consistency beats perfection every time.",
      weight: 55,
    });
  } else {
    out.push({
      id: "logging-mid",
      tone: "info",
      icon: "logging",
      title: `${loggedDays} day${loggedDays === 1 ? "" : "s"} logged this week`,
      body: "A few more days and the weekly picture gets much clearer. Missing a day changes nothing.",
      weight: 40,
    });
  }

  // ---- Protein ----
  const loggedDayData = days.filter((d) => d.count > 0);
  if (loggedDayData.length >= 2 && targets.proteinG > 0) {
    const avgProtein = average(loggedDayData.map((d) => d.protein));
    const ratio = avgProtein / targets.proteinG;
    if (ratio >= 0.9) {
      out.push({
        id: "protein-good",
        tone: "good",
        icon: "protein",
        title: "Protein is pulling its weight",
        body: `You're averaging ${Math.round(avgProtein)} g a day against a ${Math.round(targets.proteinG)} g target. Fullness and recovery sorted.`,
        weight: 68,
      });
    } else if (ratio < 0.7) {
      out.push({
        id: "protein-low",
        tone: "nudge",
        icon: "protein",
        title: "Protein could use a hand",
        body: `Averaging ${Math.round(avgProtein)} g a day — about ${Math.round(targets.proteinG - avgProtein)} g short of target. Eggs, amasi, biltong or a tin of pilchards gets you there quickly.`,
        weight: 82,
      });
    } else {
      out.push({
        id: "protein-close",
        tone: "info",
        icon: "protein",
        title: "Nearly at your protein target",
        body: `Averaging ${Math.round(avgProtein)} g against ${Math.round(targets.proteinG)} g. One protein-forward snack usually closes that gap.`,
        weight: 45,
      });
    }
  }

  // ---- Water ----
  const liveWaters = waters.filter((w) => !w.deleted && set7.has(w.date));
  const waterByDay = new Map<string, number>();
  for (const w of liveWaters) waterByDay.set(w.date, (waterByDay.get(w.date) || 0) + w.amountMl);
  const goal = targets.waterMl;
  if (goal > 0 && waterByDay.size > 0) {
    const goalDays = [...waterByDay.values()].filter((ml) => ml >= goal).length;
    const avgMl = average([...waterByDay.values()]);
    if (goalDays >= 4) {
      out.push({
        id: "water-good",
        tone: "good",
        icon: "water",
        title: `Water goal hit ${goalDays} day${goalDays === 1 ? "" : "s"}`,
        body: `Averaging ${formatMl(avgMl)} a day. Your kidneys are quietly chuffed.`,
        weight: 64,
      });
    } else if (avgMl < goal * 0.75) {
      out.push({
        id: "water-low",
        tone: "nudge",
        icon: "water",
        title: "Sips are trailing behind",
        body: `Averaging ${formatMl(avgMl)} against a ${formatMl(goal)} goal. A glass with each meal is the easiest way to catch up — no chugging required.`,
        weight: 78,
      });
    } else {
      out.push({
        id: "water-near",
        tone: "info",
        icon: "water",
        title: "Water is close to goal",
        body: `Averaging ${formatMl(avgMl)} of ${formatMl(goal)}. One extra top-up and today's a win.`,
        weight: 42,
      });
    }
  }

  // ---- Blood pressure (7-day average) ----
  const bp7 = bps.filter((b) => !b.deleted && set7.has(b.date) && b.systolic > 0 && b.diastolic > 0);
  if (bp7.length >= 2) {
    const avgSys = Math.round(average(bp7.map((b) => b.systolic)));
    const avgDia = Math.round(average(bp7.map((b) => b.diastolic)));
    const cat = classifyBp(avgSys, avgDia);
    const tone: CoachInsight["tone"] = cat.tone === "good" ? "good" : cat.tone === "mild" ? "info" : "nudge";
    out.push({
      id: "bp-avg",
      tone,
      icon: "bp",
      title: `7-day BP average: ${avgSys}/${avgDia}`,
      body: `${cat.summary} Based on ${bp7.length} reading${bp7.length === 1 ? "" : "s"}. Keep logging at the same time of day for a cleaner trend.`,
      weight: 74,
    });
  }

  // ---- Weight trend & adaptive maintenance ----
  const wStats = weightStats(weights.filter((w) => !w.deleted));
  if (wStats.count >= 3 && wStats.weeklyRate !== null) {
    const rate = wStats.weeklyRate;
    const maint = adaptiveMaintenance(liveLogs, weights, today, { targetKj: targets.energyKj });
    let body = `The trend line is moving ${rate <= 0 ? "down" : "up"} ${Math.abs(rate).toFixed(2)} kg a week. The dotted daily weights are noise — trust the line.`;
    if (maint) {
      body += ` Your recent intake and weight trend suggest you're maintaining around ${formatEnergy(maint.kj, unit)} a day.`;
    }
    out.push({
      id: "weight-trend",
      tone: "info",
      icon: "trend",
      title:
        Math.abs(rate) < 0.1
          ? "Weight trend is holding steady"
          : `Trend: ${rate < 0 ? "−" : "+"}${Math.abs(rate).toFixed(2)} kg per week`,
      body,
      weight: maint ? 60 : 48,
    });
  } else if (targets.energyKj > 0 && loggedDayData.length >= 3) {
    const avgKj = average(loggedDayData.map((d) => d.kj));
    out.push({
      id: "energy-avg",
      tone: "info",
      icon: "energy",
      title: `Averaging ${formatEnergy(avgKj, unit)} a day`,
      body: `Your target is ${formatEnergy(targets.energyKj, unit)}. That's ${avgKj <= targets.energyKj ? "under" : "over"} on average — one day never tells the story.`,
      weight: 35,
    });
  }

  // ---- Plate balance (today) ----
  if (loggedDayData.length > 0) {
    const todayPlate = plateBalance(liveLogs, today);
    if (todayPlate.loggedItems > 0) {
      const veg = todayPlate.groups.find((g) => g.key === "veg")!;
      const protein = todayPlate.groups.find((g) => g.key === "protein")!;
      if (veg.servings >= veg.target) {
        out.push({
          id: "plate-good",
          tone: "good",
          icon: "plate",
          title: "Veg & fruit target met today",
          body: todayPlate.highlight,
          weight: 65,
        });
      } else if (protein.servings >= protein.target && veg.servings < veg.target * 0.5) {
        out.push({
          id: "plate-veg",
          tone: "nudge",
          icon: "plate",
          title: "Protein's sorted — add some colour",
          body: todayPlate.highlight,
          weight: 72,
        });
      }
    }
  }

  // De-duplicate by id, sort by weight, cap.
  const seen = new Set<string>();
  return out
    .sort((a, b) => b.weight - a.weight)
    .filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)))
    .slice(0, limit);
}

export interface WeeklyDigest {
  from: string;
  to: string;
  loggedDays: number;
  avgEnergyKj: number;
  avgProteinG: number;
  waterGoalDays: number;
  avgWaterMl: number;
  bpCount: number;
  avgSys: number | null;
  avgDia: number | null;
  weightDeltaKg: number | null;
  topFood: { name: string; count: number } | null;
}

/** Seven-day summary used by the Trends page and the shareable progress card. */
export function weeklyDigest(input: Omit<CoachInput, "unit" | "targets"> & { targets?: Targets }): WeeklyDigest {
  const { logs, waters, weights, bps, today } = input;
  const dates = lastNDates(7, today);
  const set = new Set(dates);
  const liveLogs = logs.filter((l) => !l.deleted && set.has(l.date));
  const perDay = energyByDay(liveLogs, dates).filter((d) => d.count > 0);
  const loggedDays = perDay.length;
  const waterMap = new Map<string, number>();
  for (const w of waters) {
    if (w.deleted || !set.has(w.date)) continue;
    waterMap.set(w.date, (waterMap.get(w.date) || 0) + w.amountMl);
  }
  const waterValues = [...waterMap.values()];
  const goal = input.targets?.waterMl ?? 2000;
  const waterGoalDays = waterValues.filter((ml) => ml >= goal).length;
  const bpWeek = bps.filter((b) => !b.deleted && set.has(b.date) && b.systolic > 0 && b.diastolic > 0);
  const avgSys = bpWeek.length ? Math.round(average(bpWeek.map((b) => b.systolic))) : null;
  const avgDia = bpWeek.length ? Math.round(average(bpWeek.map((b) => b.diastolic))) : null;

  // Weight change across the week from the smoothed trend.
  const cleanWeights = weights.filter((w) => !w.deleted);
  let weightDeltaKg: number | null = null;
  const wBefore = cleanWeights.filter((w) => w.date <= dates[0]).sort((a, b) => a.date.localeCompare(b.date));
  const wAfter = cleanWeights.filter((w) => w.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  if (wBefore.length >= 1 && wAfter.length >= 2) {
    weightDeltaKg = Math.round((wAfter[wAfter.length - 1].weightKg - wBefore[wBefore.length - 1].weightKg) * 10) / 10;
  }

  const counts = new Map<string, number>();
  for (const l of liveLogs) counts.set(l.name, (counts.get(l.name) || 0) + 1);
  let topFood: WeeklyDigest["topFood"] = null;
  for (const [name, count] of counts) {
    if (!topFood || count > topFood.count) topFood = { name, count };
  }

  return {
    from: dates[0],
    to: dates[dates.length - 1],
    loggedDays,
    avgEnergyKj: perDay.length ? Math.round(average(perDay.map((d) => d.kj))) : 0,
    avgProteinG: perDay.length ? Math.round(average(perDay.map((d) => d.protein))) : 0,
    waterGoalDays,
    avgWaterMl: waterValues.length ? Math.round(average(waterValues)) : 0,
    bpCount: bpWeek.length,
    avgSys,
    avgDia,
    weightDeltaKg,
    topFood,
  };
}

/** Stable "days since epoch" for rotating daily one-liners. */
export function dayIndex(today: string): number {
  return Math.floor(Date.parse(`${today}T12:00:00Z`) / DAY);
}
