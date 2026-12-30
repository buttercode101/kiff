import type { EnergyUnit } from "./types";

/** 1 kcal = 4.184 kJ (the conversion used on South African nutrition labels). */
export const KJ_PER_KCAL = 4.184;

/** SA labelling energy factors (kJ per gram). */
export const KJ_PER_G_PROTEIN = 17;
export const KJ_PER_G_CARBS = 17;
export const KJ_PER_G_FAT = 37;

export function kcalToKj(kcal: number): number {
  return kcal * KJ_PER_KCAL;
}

export function kjToKcal(kj: number): number {
  return kj / KJ_PER_KCAL;
}

/** Convert a value entered in the user's chosen unit into canonical kJ. */
export function toKj(value: number, unit: EnergyUnit): number {
  return unit === "kcal" ? kcalToKj(value) : value;
}

/** Convert canonical kJ into the user's chosen unit. */
export function fromKj(kj: number, unit: EnergyUnit): number {
  return unit === "kcal" ? kjToKcal(kj) : kj;
}

/** Format a number with spaces as thousands separators (South African convention). */
export function groupNumber(value: number, decimals = 0): string {
  const fixed = Math.abs(value).toFixed(decimals);
  const [whole, frac] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  const sign = value < 0 ? "\u2212" : "";
  return sign + grouped + (frac ? "." + frac : "");
}

/**
 * Display energy. kJ is rounded to the nearest 10 (labels are never
 * meaningful to the single kilojoule); kcal to the nearest whole number.
 */
export function formatEnergy(kj: number, unit: EnergyUnit, opts: { withUnit?: boolean } = {}): string {
  const withUnit = opts.withUnit !== false;
  if (unit === "kcal") {
    const n = Math.round(kjToKcal(kj));
    return withUnit ? `${groupNumber(n)} kcal` : groupNumber(n);
  }
  const rounded = Math.round(kj / 10) * 10;
  return withUnit ? `${groupNumber(rounded)} kJ` : groupNumber(rounded);
}

export function formatEnergyValue(kj: number, unit: EnergyUnit): string {
  return unit === "kcal" ? String(Math.round(kjToKcal(kj))) : String(Math.round(kj / 10) * 10);
}

export function energyUnitLabel(unit: EnergyUnit): string {
  return unit === "kcal" ? "kcal" : "kJ";
}

export function energyFromMacros(protein: number, carbs: number, fat: number): number {
  return protein * KJ_PER_G_PROTEIN + carbs * KJ_PER_G_CARBS + fat * KJ_PER_G_FAT;
}

export function formatMl(ml: number): string {
  if (ml >= 1000) {
    const litres = ml / 1000;
    return `${litres.toFixed(litres % 1 === 0 ? 0 : 2).replace(/0$/, "")} L`;
  }
  return `${Math.round(ml)} ml`;
}

export function formatWeight(kg: number): string {
  return `${kg.toFixed(1)} kg`;
}

export function formatGrams(g: number): string {
  if (g >= 100) return `${Math.round(g)} g`;
  return `${Math.round(g * 10) / 10} g`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function round0(n: number): number {
  return Math.round(n);
}

/** Scale a per-100 g food to a portion. */
export function scaleFood(
  food: { kj: number; protein: number; carbs: number; fat: number; fibre?: number },
  grams: number,
) {
  const f = grams / 100;
  return {
    kj: food.kj * f,
    protein: (food.protein || 0) * f,
    carbs: (food.carbs || 0) * f,
    fat: (food.fat || 0) * f,
    fibre: (food.fibre || 0) * f,
  };
}
