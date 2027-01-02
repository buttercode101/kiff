import type { BpEntry } from "./types";
import { addDaysISO, daysBetweenISO } from "./date";

export type BpTone = "good" | "mild" | "warn" | "danger" | "info";

export type BpSideStatus = "low" | "ok" | "elevated" | "high" | "very-high";

export interface BpCategory {
  key: "low" | "target" | "elevated" | "high" | "very-high" | "mixed";
  label: string;
  short: string;
  tone: BpTone;
  summary: string;
  urgent: boolean;
  /** Per-number status, so the UI can say which number is out of range. */
  systolicStatus: BpSideStatus;
  diastolicStatus: BpSideStatus;
  /** Plain labels for whichever numbers sit outside the ideal home range. */
  outOfRange: string[];
}

function systolicStatus(sys: number): BpSideStatus {
  if (sys < 90) return "low";
  if (sys >= 180) return "very-high";
  if (sys >= 135) return "high";
  if (sys >= 120) return "elevated";
  return "ok";
}

function diastolicStatus(dia: number): BpSideStatus {
  if (dia < 60) return "low";
  if (dia >= 120) return "very-high";
  if (dia >= 85) return "high";
  if (dia >= 80) return "elevated";
  return "ok";
}

const SIDE_TEXT: Record<Exclude<BpSideStatus, "ok">, string> = {
  low: "low",
  elevated: "elevated",
  high: "high",
  "very-high": "very high",
};

function outOfRangeLabels(sysStatus: BpSideStatus, diaStatus: BpSideStatus): string[] {
  const labels: string[] = [];
  if (sysStatus !== "ok") labels.push(`Systolic ${SIDE_TEXT[sysStatus]}`);
  if (diaStatus !== "ok") labels.push(`Diastolic ${SIDE_TEXT[diaStatus]}`);
  return labels;
}

function aboveIdeal(status: BpSideStatus): boolean {
  return status === "elevated" || status === "high" || status === "very-high";
}

/**
 * Home-blood-pressure lens for South African users.
 * Home target is below 135/85 mmHg; clinic high starts at 140/90
 * (South African Hypertension Society / ISH guidance). A reading is
 * never a diagnosis — the category is a prompt for a conversation.
 *
 * When one number is low and the other is above the ideal range (for
 * example 160/55), the reading is "mixed" — never quietly filed as low.
 */
export function classifyBp(systolic: number, diastolic: number): BpCategory {
  const sysStatus = systolicStatus(systolic);
  const diaStatus = diastolicStatus(diastolic);
  const outOfRange = outOfRangeLabels(sysStatus, diaStatus);
  const base = { systolicStatus: sysStatus, diastolicStatus: diaStatus, outOfRange };

  if (sysStatus === "very-high" || diaStatus === "very-high") {
    return {
      ...base,
      key: "very-high",
      label: "Very high reading",
      short: "Very high",
      tone: "danger",
      summary:
        "One or both numbers are very high. Recheck after 5 minutes of quiet sitting. If it stays this high, or you have chest pain, breathlessness, a severe headache, vision changes or trouble speaking, get urgent medical help now.",
      urgent: true,
    };
  }

  const lowSide = sysStatus === "low" || diaStatus === "low";
  const highSide = sysStatus === "low" ? aboveIdeal(diaStatus) : diaStatus === "low" ? aboveIdeal(sysStatus) : false;
  if (lowSide && highSide) {
    const which = sysStatus === "low" ? "The top number is low while the bottom number is above the ideal range" : "The bottom number is low while the top number is above the ideal range";
    return {
      ...base,
      key: "mixed",
      label: "Mixed reading — numbers disagree",
      short: "Mixed",
      tone: "warn",
      summary: `${which} (${outOfRange.join(", ").toLowerCase()}). This mixed reading is worth rechecking after 5 minutes of quiet sitting, and showing to a health worker — especially if you feel dizzy or faint.`,
      urgent: false,
    };
  }

  if (lowSide) {
    return {
      ...base,
      key: "low",
      label: "Lower than usual",
      short: "Low",
      tone: "info",
      summary:
        "One of the numbers is lower than the typical range. If you feel dizzy, faint or unwell, sit or lie down, drink some water and chat to a clinic. Some people run low normally.",
      urgent: false,
    };
  }

  if (sysStatus === "high" || diaStatus === "high") {
    return {
      ...base,
      key: "high",
      label: "Above the home target",
      short: "High (home)",
      tone: "warn",
      summary:
        "Home readings at or above 135/85 mmHg are worth checking with a clinic. One reading is not a diagnosis — keep logging and show the pattern to a health worker.",
      urgent: false,
    };
  }

  if (sysStatus === "elevated" || diaStatus === "elevated") {
    return {
      ...base,
      key: "elevated",
      label: "A bit above ideal",
      short: "Elevated",
      tone: "mild",
      summary:
        "Between the ideal home range and the home target. Nothing to panic about — keep logging and mention the pattern at your next check-up.",
      urgent: false,
    };
  }

  return {
    ...base,
    key: "target",
    label: "In the home target range",
    short: "In range",
    tone: "good",
    summary: "Below 135/85 mmHg at home. That's the range clinics like to see for home readings.",
    urgent: false,
  };
}

export interface BpSummary {
  count: number;
  avgSys: number | null;
  avgDia: number | null;
  avgPulse: number | null;
  minSys: number | null;
  maxSys: number | null;
  minDia: number | null;
  maxDia: number | null;
  onMeds: number;
  highCount: number;
  urgentCount: number;
  mixedCount: number;
}

export function summariseBp(entries: BpEntry[]): BpSummary {
  const live = entries.filter((e) => !e.deleted);
  if (live.length === 0) {
    return {
      count: 0,
      avgSys: null,
      avgDia: null,
      avgPulse: null,
      minSys: null,
      maxSys: null,
      minDia: null,
      maxDia: null,
      onMeds: 0,
      highCount: 0,
      urgentCount: 0,
      mixedCount: 0,
    };
  }
  const sys = live.map((e) => e.systolic);
  const dia = live.map((e) => e.diastolic);
  const pulses = live.map((e) => e.pulse).filter((p): p is number => typeof p === "number" && p > 0);
  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  let highCount = 0;
  let urgentCount = 0;
  let mixedCount = 0;
  let onMeds = 0;
  for (const e of live) {
    const c = classifyBp(e.systolic, e.diastolic);
    // Mixed/discordant readings get their own count; they never sit in the
    // high bucket while being labelled low (or vice versa) somewhere else.
    if (c.key === "high" || c.key === "very-high") highCount++;
    if (c.urgent) urgentCount++;
    if (c.key === "mixed") mixedCount++;
    if (e.meds) onMeds++;
  }
  return {
    count: live.length,
    avgSys: Math.round(avg(sys)),
    avgDia: Math.round(avg(dia)),
    avgPulse: pulses.length ? Math.round(avg(pulses)) : null,
    minSys: Math.min(...sys),
    maxSys: Math.max(...sys),
    minDia: Math.min(...dia),
    maxDia: Math.max(...dia),
    onMeds,
    highCount,
    urgentCount,
    mixedCount,
  };
}

export function bpInLastDays(entries: BpEntry[], days: number, today: string): BpEntry[] {
  const cutoff = addDaysISO(today, -(days - 1));
  return entries.filter((e) => !e.deleted && e.date >= cutoff && e.date <= today);
}

export function sortBpByTime(entries: BpEntry[]): BpEntry[] {
  return [...entries].sort((a, b) => {
    const da = `${a.date} ${a.time || "00:00"}`;
    const db = `${b.date} ${b.time || "00:00"}`;
    return db.localeCompare(da);
  });
}

export function validateReading(sys: number, dia: number, pulse?: number): string | null {
  if (!Number.isFinite(sys) || !Number.isFinite(dia)) return "Systolic and diastolic numbers are needed.";
  if (sys < 50 || sys > 300) return "Systolic should be between 50 and 300 mmHg. Check the monitor.";
  if (dia < 30 || dia > 200) return "Diastolic should be between 30 and 200 mmHg. Check the monitor.";
  if (dia >= sys) return "The bottom number (diastolic) should be lower than the top number (systolic).";
  if (pulse !== undefined && Number.isFinite(pulse) && pulse !== 0) {
    if (pulse < 25 || pulse > 250) return "Pulse should be between 25 and 250 bpm.";
  }
  return null;
}

export { addDaysISO, daysBetweenISO };
