import type { Targets } from "./types";
import { clamp } from "./units";

export interface TargetInput {
  sex: "female" | "male";
  age: number;
  heightCm: number;
  weightKg: number;
  activity: "low" | "light" | "moderate" | "high";
  goal: "lose" | "maintain" | "gain";
}

export const ACTIVITY_FACTORS: Record<TargetInput["activity"], { factor: number; label: string }> = {
  low: { factor: 1.2, label: "Mostly sitting" },
  light: { factor: 1.375, label: "Light movement (1–3 days/week)" },
  moderate: { factor: 1.55, label: "Moderately active (3–5 days/week)" },
  high: { factor: 1.725, label: "Very active (6–7 days/week)" },
};

/** Mifflin–St Jeor basal metabolic rate in kJ/day. */
export function bmrKj(input: Pick<TargetInput, "sex" | "age" | "heightCm" | "weightKg">): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age + (input.sex === "male" ? 5 : -161);
  return base * 4.184;
}

export function tdeeKj(input: TargetInput): number {
  return bmrKj(input) * ACTIVITY_FACTORS[input.activity].factor;
}

/**
 * A sensible starting target, not a prescription. Energy is floored at BMR
 * while losing so the app never suggests an extreme deficit.
 */
export function suggestTargets(input: TargetInput): Targets {
  const tdee = tdeeKj(input);
  const bmr = bmrKj(input);
  let energyKj = tdee;
  if (input.goal === "lose") energyKj = Math.max(bmr, tdee - 2000);
  if (input.goal === "gain") energyKj = tdee + 1250;
  energyKj = Math.round(clamp(energyKj, 4200, 20000) / 10) * 10;

  const proteinPerKg = input.goal === "maintain" ? 1.2 : 1.6;
  const proteinG = Math.round(clamp(input.weightKg * proteinPerKg, 45, 220));
  // Fat ≈ 28% of energy (37 kJ/g), carbs take the rest (17 kJ/g).
  const fatG = Math.round(clamp((energyKj * 0.28) / 37, 30, 160));
  const carbsG = Math.max(50, Math.round((energyKj - proteinG * 17 - fatG * 37) / 17));
  const waterMl = Math.round(clamp(input.weightKg * 30, 1500, 4000) / 50) * 50;
  return {
    energyKj,
    proteinG,
    carbsG,
    fatG,
    waterMl,
    weightKg: input.weightKg,
  };
}

export function macroPercentages(targets: { proteinG: number; carbsG: number; fatG: number }) {
  const p = targets.proteinG * 17;
  const c = targets.carbsG * 17;
  const f = targets.fatG * 37;
  const total = p + c + f || 1;
  return {
    protein: Math.round((p / total) * 100),
    carbs: Math.round((c / total) * 100),
    fat: Math.round((f / total) * 100),
  };
}

/** Cheeky, kind line for the energy ring when the target is passed. */
export function overTargetLine(overKj: number, unit: "kJ" | "kcal"): string {
  const over = unit === "kcal" ? Math.round(overKj / 4.184) : Math.round(overKj / 10) * 10;
  const amount = unit === "kcal" ? `${over} kcal` : `${over.toLocaleString("en-ZA").replace(/,/g, " ")} kJ`;
  return `Over by ${amount}. One meal doesn't define the week — carry on.`;
}
