import { z } from "zod";
import type { BpEntry, FoodItem, FoodLog, KiffSnapshot, Settings, WaterLog, WeightEntry } from "./types";
import { defaultSettings } from "./snapshot";

/**
 * Deep validation for untrusted snapshots (JSON backups and the sync API).
 * Every individual record is checked: required fields, ids, ISO dates, enums,
 * string lengths and numeric ranges. Unknown extra keys are stripped.
 */

const idString = z.string().min(1, "id is required").max(120, "id is too long");

function isRealISODate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

const isoDate = z
  .string()
  .max(10)
  .refine(isRealISODate, "must be a real date in YYYY-MM-DD format");

const timestamp = z.number().finite().min(0).max(8_640_000_000_000_000);
const flag = z.boolean().optional();
const optionalText = (max: number) => z.string().max(max).optional();
const nonNegative = (max: number) => z.number().finite().min(0).max(max);

export const foodItemSchema = z.object({
  id: idString,
  name: z.string().trim().min(1, "name is required").max(200),
  brand: optionalText(120),
  category: z.string().min(1).max(60),
  kj: nonNegative(20_000),
  protein: nonNegative(1_000),
  carbs: nonNegative(1_000),
  fat: nonNegative(1_000),
  fibre: nonNegative(1_000).optional(),
  servingG: nonNegative(100_000),
  servingLabel: z.string().max(120),
  barcode: optionalText(64),
  verified: flag,
  custom: flag,
  updatedAt: timestamp,
  deleted: flag,
});

export const foodLogSchema = z.object({
  id: idString,
  date: isoDate,
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  foodId: optionalText(120),
  name: z.string().trim().min(1, "name is required").max(200),
  brand: optionalText(120),
  grams: nonNegative(100_000),
  kj: nonNegative(200_000),
  protein: nonNegative(10_000),
  carbs: nonNegative(10_000),
  fat: nonNegative(10_000),
  fibre: nonNegative(10_000).optional(),
  servingLabel: optionalText(120),
  source: z.enum(["search", "barcode", "plate", "quick", "custom"]).optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
  deleted: flag,
});

export const weightEntrySchema = z.object({
  id: idString,
  date: isoDate,
  weightKg: z.number().finite().min(20).max(500),
  note: optionalText(300),
  createdAt: timestamp,
  updatedAt: timestamp,
  deleted: flag,
});

export const bpEntrySchema = z
  .object({
    id: idString,
    date: isoDate,
    time: z
      .string()
      .refine((t) => t === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(t), "must be empty or HH:MM"),
    systolic: z.number().finite().min(40).max(320),
    diastolic: z.number().finite().min(20).max(220),
    pulse: z.number().finite().min(10).max(250).optional(),
    meds: z.boolean(),
    note: optionalText(300),
    createdAt: timestamp,
    updatedAt: timestamp,
    deleted: flag,
  })
  .refine((b) => b.diastolic < b.systolic, { message: "diastolic must be lower than systolic", path: ["diastolic"] });

export const waterLogSchema = z.object({
  id: idString,
  date: isoDate,
  amountMl: z.number().finite().min(1).max(20_000),
  label: optionalText(80),
  createdAt: timestamp,
  updatedAt: timestamp,
  deleted: flag,
});

const targetsSchema = z.object({
  energyKj: z.number().finite().min(0).max(60_000).optional(),
  proteinG: z.number().finite().min(0).max(1_000).optional(),
  carbsG: z.number().finite().min(0).max(1_000).optional(),
  fatG: z.number().finite().min(0).max(1_000).optional(),
  waterMl: z.number().finite().min(0).max(10_000).optional(),
  weightKg: z.number().finite().min(20).max(400).optional(),
});

const unlockSchema = z.object({
  waterHoops: z.boolean().optional(),
  littleFishy: z.boolean().optional(),
  omNomCount: z.number().finite().int().min(0).max(1_000_000_000).optional(),
  ringTossPlays: z.number().finite().int().min(0).max(1_000_000_000).optional(),
});

const settingsSchema = z.object({
  name: z.string().max(120).optional(),
  energyUnit: z.enum(["kJ", "kcal"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  soundOn: z.boolean().optional(),
  targets: targetsSchema,
  favourites: z.array(z.string().max(120)).max(1_000).optional(),
  onboarded: z.boolean().optional(),
  waterLocked: z.boolean().optional(),
  unlock: unlockSchema.optional(),
  updatedAt: timestamp.optional(),
});

export const snapshotSchema = z.object({
  version: z.literal(1).optional(),
  settings: settingsSchema,
  foods: z.array(foodItemSchema).max(50_000),
  logs: z.array(foodLogSchema).max(50_000),
  weights: z.array(weightEntrySchema).max(50_000),
  bps: z.array(bpEntrySchema).max(50_000),
  waters: z.array(waterLogSchema).max(50_000),
});

function formatIssue(path: PropertyKey[], message: string): string {
  const joined = path.map(String).join(".");
  return joined ? `${joined}: ${message}` : message;
}

export function parseSnapshot(value: unknown): KiffSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Snapshot must be an object");
  }
  const v = value as Record<string, unknown>;
  for (const k of ["foods", "logs", "weights", "bps", "waters"] as const) {
    if (v[k] !== undefined && !Array.isArray(v[k])) throw new Error(`Snapshot.${k} must be an array`);
    if (Array.isArray(v[k]) && (v[k] as unknown[]).length > 50_000) throw new Error(`Snapshot.${k} is too large`);
  }
  if (!v.settings || typeof v.settings !== "object" || Array.isArray(v.settings)) {
    throw new Error("Snapshot.settings is required");
  }
  const rawSettings = v.settings as Record<string, unknown>;
  if (!rawSettings.targets || typeof rawSettings.targets !== "object" || Array.isArray(rawSettings.targets)) {
    throw new Error("Snapshot.settings.targets is required");
  }

  const candidate = {
    ...v,
    version: 1,
    settings: rawSettings,
    foods: v.foods ?? [],
    logs: v.logs ?? [],
    weights: v.weights ?? [],
    bps: v.bps ?? [],
    waters: v.waters ?? [],
  };
  const result = snapshotSchema.safeParse(candidate);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path?.length ? `Snapshot.${formatIssue(issue.path, "")}` : "Snapshot";
    throw new Error(`${where}${issue ? ` ${issue.message}` : "is invalid"}`.replace(/\s+/g, " ").trim());
  }
  const parsed = result.data;
  const base = defaultSettings();
  const raw = parsed.settings;
  const settings: Settings = {
    ...base,
    ...raw,
    targets: { ...base.targets, ...raw.targets },
    unlock: { ...base.unlock, ...(raw.unlock ?? {}) },
    favourites: raw.favourites ?? base.favourites,
  } as Settings;

  return {
    version: 1,
    settings,
    foods: parsed.foods as FoodItem[],
    logs: parsed.logs as FoodLog[],
    weights: parsed.weights as WeightEntry[],
    bps: parsed.bps as BpEntry[],
    waters: parsed.waters as WaterLog[],
  };
}
