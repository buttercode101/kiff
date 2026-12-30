import { SEED_FOODS, SEED_BY_ID } from "@/data/foods";
import type { FoodItem } from "./types";

export interface BarcodeCandidate {
  name: string;
  brand?: string;
  barcode: string;
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre?: number;
  servingG: number;
  servingLabel: string;
}

function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** All available foods: curated seed + non-deleted user foods (custom ones win id clashes). */
export function allFoods(custom: FoodItem[]): FoodItem[] {
  const mine = custom.filter((f) => !f.deleted);
  const mineIds = new Set(mine.map((f) => f.id));
  return [...mine, ...SEED_FOODS.filter((f) => !mineIds.has(f.id))];
}

export function findFoodById(id: string, custom: FoodItem[]): FoodItem | undefined {
  return custom.find((f) => f.id === id && !f.deleted) || SEED_BY_ID.get(id);
}

export function findFoodByBarcode(code: string, custom: FoodItem[]): FoodItem | undefined {
  const clean = code.trim();
  if (!clean) return undefined;
  return (
    custom.find((f) => !f.deleted && f.barcode === clean) ||
    SEED_FOODS.find((f) => f.barcode === clean)
  );
}

export interface SearchOptions {
  custom: FoodItem[];
  favourites?: string[];
  category?: string;
  limit?: number;
}

export function searchFoods(query: string, opts: SearchOptions): FoodItem[] {
  const { custom, favourites = [], category = "all", limit = 80 } = opts;
  const foods = allFoods(custom);
  const favSet = new Set(favourites);
  const q = normalise(query);
  const tokens = q ? q.split(" ").filter(Boolean) : [];

  let pool = foods;
  if (category === "favourites") pool = foods.filter((f) => favSet.has(f.id));
  else if (category === "custom") pool = foods.filter((f) => f.custom);
  else if (category !== "all") pool = foods.filter((f) => f.category === category);

  if (!tokens.length) {
    return [...pool]
      .sort((a, b) => {
        const favDiff = Number(favSet.has(b.id)) - Number(favSet.has(a.id));
        if (favDiff !== 0) return favDiff;
        return a.name.localeCompare(b.name);
      })
      .slice(0, limit);
  }

  const scored: { food: FoodItem; score: number }[] = [];
  for (const f of pool) {
    const name = normalise(f.name);
    const brand = normalise(f.brand || "");
    const cat = normalise(f.category);
    const hay = `${name} ${brand} ${cat}`;
    if (!tokens.every((t) => hay.includes(t))) continue;
    let score = 0;
    if (name === q) score += 100;
    if (name.startsWith(q)) score += 50;
    for (const t of tokens) {
      if (name.split(" ").some((w) => w.startsWith(t))) score += 14;
      if (name.includes(t)) score += 8;
      if (brand.includes(t)) score += 6;
    }
    if (favSet.has(f.id)) score += 20;
    if (f.verified && !f.custom) score += 2;
    // Slightly prefer shorter, closer names.
    score -= Math.min(8, name.length / 12);
    scored.push({ food: f, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name))
    .slice(0, limit)
    .map((s) => s.food);
}

/** Convert an Open Food Facts candidate into a FoodItem ready to store locally. */
export function candidateToFood(c: BarcodeCandidate, id: string, updatedAt: number): FoodItem {
  return {
    id,
    name: c.name,
    brand: c.brand,
    category: "branded",
    kj: Math.max(0, Math.round(c.kj)),
    protein: Math.max(0, c.protein),
    carbs: Math.max(0, c.carbs),
    fat: Math.max(0, c.fat),
    fibre: c.fibre,
    servingG: c.servingG > 0 ? c.servingG : 100,
    servingLabel: c.servingLabel || "1 serving",
    barcode: c.barcode,
    verified: false,
    custom: true,
    updatedAt,
  };
}
