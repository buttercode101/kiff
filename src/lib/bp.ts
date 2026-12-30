import type { BpEntry } from "./types";
import { addDaysISO, daysBetweenISO } from "./date";

export type BpTone = "good" | "mild" | "warn" | "danger" | "info";

export interface BpCategory {
  key: "low" | "target" | "elevated" | "high" | "very-high";
  label: string;
  short: string;
  tone: BpTone;
  summary: string;
  urgent: boolean;
}

/**
 * Home-blood-pressure lens for South African users.
 * Home target is below 135/85 mmHg; clinic high starts at 140/90
 * (South African Hypertension Society / ISH guidance). A reading is
 * never a diagnosis — the category is a prompt for a conversation.
 */
export function classifyBp(systolic: number, diastolic: number): BpCategory {
  if (systolic >= 180 || diastolic >= 120) {
    return {
      key: "very-high",
      label: "Very high reading",
      short: "Very high",
      tone: "danger",
      summary:
        "Recheck after 5 minutes of quiet sitting. If it stays this high, or you have chest pain, breathlessness, a severe headache, vision changes or trouble speaking, get urgent medical help now.",
      urgent: true,
    };
  }
  if (systolic < 90 || diastolic < 60) {
    return {
      key: "low",
      label: "Lower than usual",
      short: "Low",
      tone: "info",
      summary:
        "Lower than the typical range. If you feel dizzy, faint or unwell, sit or lie down, drink some water and chat to a clinic. Some people run low normally.",
      urgent: false,
    };
  }
  if (systolic >= 135 || diastolic >= 85) {
    return {
      key: "high",
      label: "Above the home target",
      short: "High (home)",
      tone: "warn",
      summary:
        "Home readings at or above 135/85 mmHg are worth checking with a clinic. One reading is not a diagnosis — keep logging and show the pattern to a health worker.",
      urgent: false,
    };
  }
  if (systolic >= 120 || diastolic >= 80) {
    return {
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
    };
  }
  const sys = live.map((e) => e.systolic);
  const dia = live.map((e) => e.diastolic);
  const pulses = live.map((e) => e.pulse).filter((p): p is number => typeof p === "number" && p > 0);
  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  let highCount = 0;
  let urgentCount = 0;
  let onMeds = 0;
  for (const e of live) {
    const c = classifyBp(e.systolic, e.diastolic);
    if (e.systolic >= 135 || e.diastolic >= 85) highCount++;
    if (c.urgent) urgentCount++;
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
