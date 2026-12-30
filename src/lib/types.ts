export type EnergyUnit = "kJ" | "kcal";
export type Meal = "breakfast" | "lunch" | "dinner" | "snack";
export type ThemePref = "light" | "dark" | "system";

export type FoodCategory =
  | "staples"
  | "braai"
  | "street"
  | "classics"
  | "branded"
  | "snacks"
  | "drinks"
  | "fresh"
  | "dairy"
  | "fastfood"
  | "custom";

/** A food item. Energy and macros are always stored per 100 g (or per 100 ml for drinks). */
export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  category: FoodCategory | string;
  /** kJ per 100 g / 100 ml */
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre?: number;
  /** Typical single serving in grams/ml */
  servingG: number;
  /** Human label, e.g. "1 cup (200 g)" */
  servingLabel: string;
  barcode?: string;
  /** Curated / label-checked entry */
  verified?: boolean;
  custom?: boolean;
  updatedAt: number;
  deleted?: boolean;
}

export interface FoodLog {
  id: string;
  /** Local date YYYY-MM-DD */
  date: string;
  meal: Meal;
  foodId?: string;
  name: string;
  brand?: string;
  grams: number;
  /** Totals for this log entry (already multiplied out) */
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre?: number;
  servingLabel?: string;
  /** Plate builder / custom grouping */
  source?: "search" | "barcode" | "plate" | "quick" | "custom";
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
}

export interface WeightEntry {
  id: string;
  date: string;
  weightKg: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
}

export interface BpEntry {
  id: string;
  date: string;
  time: string;
  systolic: number;
  diastolic: number;
  pulse?: number;
  meds: boolean;
  note?: string;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
}

export interface WaterLog {
  id: string;
  date: string;
  amountMl: number;
  label?: string;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
}

export interface Targets {
  energyKj: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  weightKg?: number;
}

export interface Settings {
  name: string;
  energyUnit: EnergyUnit;
  theme: ThemePref;
  soundOn: boolean;
  targets: Targets;
  favourites: string[];
  onboarded: boolean;
  /** Water screen "tiny hands" lock — synced with settings so a family tablet stays locked. */
  waterLocked: boolean;
  unlock: {
    waterHoops: boolean;
    littleFishy: boolean;
    omNomCount: number;
    ringTossPlays: number;
  };
  updatedAt: number;
}

export interface KiffSnapshot {
  version: 1;
  settings: Settings;
  foods: FoodItem[];
  logs: FoodLog[];
  weights: WeightEntry[];
  bps: BpEntry[];
  waters: WaterLog[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export type NewFoodLog = Omit<FoodLog, "id" | "createdAt" | "updatedAt" | "deleted">;
