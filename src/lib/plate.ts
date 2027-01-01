import type { FoodItem, FoodLog } from "./types";
import { SEED_BY_ID } from "@/data/foods";

/**
 * Plate Balance — the South African Food-Based Dietary Guidelines, made visual.
 *
 * We group every logged food into one of five everyday groups and count
 * guideline "servings". It is gentle guidance, not a score or a telling-off:
 * veg & fruit are the thing to add, extras are the fun stuff that counts.
 */

export type PlateGroupKey = "veg" | "starch" | "protein" | "dairy" | "extras";

export interface PlateGroupDef {
  key: PlateGroupKey;
  label: string;
  short: string;
  /** Guideline servings per day */
  target: number;
  unit: string;
  color: string;
  soft: string;
  hint: string;
  limit?: boolean;
}

export const PLATE_DEFS: PlateGroupDef[] = [
  {
    key: "veg",
    label: "Veg & fruit",
    short: "Veg",
    target: 5,
    unit: "servings",
    color: "#2ba45f",
    soft: "#c9f0d8",
    hint: "Fill half the plate — fresh, frozen or cooked all count.",
  },
  {
    key: "starch",
    label: "Starch",
    short: "Starch",
    target: 6,
    unit: "servings",
    color: "#f0a41c",
    soft: "#ffe6b0",
    hint: "Pap, rice, bread, potatoes, mielies. Energy with a job.",
  },
  {
    key: "protein",
    label: "Protein",
    short: "Protein",
    target: 3,
    unit: "servings",
    color: "#ff5a36",
    soft: "#ffd2c6",
    hint: "Wors, chicken, fish, eggs, legumes. Keeps you full for longer.",
  },
  {
    key: "dairy",
    label: "Dairy",
    short: "Dairy",
    target: 2,
    unit: "servings",
    color: "#3a8ee6",
    soft: "#cfe5ff",
    hint: "Milk, amasi, yoghurt, cheese — for calcium.",
  },
  {
    key: "extras",
    label: "Extras",
    short: "Extras",
    target: 3,
    unit: "servings",
    color: "#b06cf5",
    soft: "#e6d4ff",
    hint: "The fun stuff: treats, sugary drinks, sauces, takeaways.",
    limit: true,
  },
];

export const PLATE_DEF_BY_KEY: Record<PlateGroupKey, PlateGroupDef> = Object.fromEntries(
  PLATE_DEFS.map((d) => [d.key, d]),
) as Record<PlateGroupKey, PlateGroupDef>;

const EXTRAS_PATTERNS: RegExp[] = [
  /chips|fries|crisps|nik\s?naks|popcorn|kitkat|twix|chocolate|choc\b|candy|sweet|koeksister|koeksister|malva|melktert|milk\s?tart|cake|tart|cookie|biscuit|rusks?\b|doughnut|doughnut/,
  /cola|coca|fanta|sprite|stoney|ginger\s?beer|squash|cooldrink|cold\s?drink|juice|red\s?bull|monster|powerade|energade|milkshake|hot\s?choc|hot\s?chocolate/,
  /beer|lager|wine|cider|gin|vodka|whisky|whiskey|alcohol|brandy|rum\b/,
  /sauce|mayo|mayonnaise|perinaise|chutney|aromat|butter|butro|margarine|\boil\b|atchar|dressing/,
  /pizza|burger|hot\s?dog|\bpie\b|samoosa|samosa|vetkoek|magwinya|bunny|kota|gatsby|fried\s?chicken|nugget|wrap|biryani|curry|oxtail/,
];

const PROTEIN_PATTERNS: RegExp[] = [
  /biltong|droewors|dro[eë]wors|egg|chicken|beef|steak|wors|sausage|lamb|pork|bacon|fish|hake|snoek|pilchard|sardine|tuna|mince|liver|stew|bobotie|prawn|mussel|legume|lentil|chickpea|koo\s?beans|baked\s?beans/,
];

const DAIRY_PATTERNS: RegExp[] = [
  /yoghurt|yogurt|amasi|maas|milk|cheese|cheddar|feta|maas|dairy/,
];

const STARCH_PATTERNS: RegExp[] = [
  /pap|phutu|rice|samp|mielie|mealie|potato|sweet\s?potato|bread|toast|roti|pasta|noodle|oats|porridge|corn\s?flakes|weet-?bix|cereal|cracker/,
];

const VEG_PATTERNS: RegExp[] = [
  /apple|banana|orange|naartjie|grape|watermelon|mango|pear|peach|strawberry|berry|berries|fruit|salad|spinach|pumpkin|butternut|chakalaka|green\s?bean|carrot|tomato|onion|cabbage|broccoli|cauliflower|peas|beetroot|coleslaw|three-?bean|veg|vegetable|avocado|mushroom|lettuce|cucumber/,
];

/** Hydration-only items don't count toward the plate. */
const FREE_PATTERNS: RegExp[] = [/^water\b|rooibos|black\s?coffee|\btea\b(?!.*milk)|^coffee\b(?!.*milk)/];

export function classifyPlateGroup(food: { id?: string; name?: string; category?: string }): PlateGroupKey | null {
  const name = (food.name ?? "").toLowerCase();
  const id = (food.id ?? "").toLowerCase();
  const hay = `${id.replace(/^sa-/, "").replace(/-/g, " ")} ${name}`.trim();
  if (!hay) return null;
  // Water and unsweetened tea/coffee are free.
  if (/^sa-water$|^water$/.test(id) || id.includes("rooibos") || /^sa-(coffee-black|rooibos)/.test(id)) return null;
  if (food.category === "drinks" && FREE_PATTERNS.some((r) => r.test(hay)) && !/milk|sugar|hot\s?choc|juice|cola|squash/.test(hay)) {
    return null;
  }
  // Explicit protein first (biltong, droëwors, baked beans are not "snacks").
  if (/biltong|droewors|dro[eë]wors|koo\s?beans|baked\s?beans/.test(hay)) return "protein";
  for (const r of EXTRAS_PATTERNS) if (r.test(hay)) return "extras";
  for (const r of DAIRY_PATTERNS) if (r.test(hay)) return "dairy";
  for (const r of PROTEIN_PATTERNS) if (r.test(hay)) return "protein";
  // Eggs live in dairy/breakfast categories sometimes — check after extras/dairy.
  if (/\begg/.test(hay)) return "protein";
  if (food.category === "dairy") {
    if (/oats|cereal|corn|weet|porridge|rusk|cracker/.test(hay)) return "starch";
    return "dairy";
  }
  for (const r of STARCH_PATTERNS) if (r.test(hay)) return "starch";
  if (food.category === "fresh") return "veg";
  for (const r of VEG_PATTERNS) if (r.test(hay)) return "veg";
  return "extras";
}

/** How many grams make one guideline serving for this food. */
export function servingGramsFor(food: { id?: string; name?: string }, group: PlateGroupKey): number {
  const name = (food.name ?? "").toLowerCase();
  const id = (food.id ?? "").toLowerCase();
  if (group === "veg") return /avocado|fruit|apple|banana|orange|naartjie|grape|mango|pear|peach|watermelon|berry/.test(name) ? 100 : 80;
  if (group === "starch") {
    if (/bread|toast/.test(name) || /bread|toast/.test(id)) return 30;
    if (/potato|mielie|mealie/.test(name)) return 100;
    return 100;
  }
  if (group === "protein") {
    if (/\begg/.test(name)) return 50;
    if (/beans|lentil|pilchard|sardine|tuna|three-?bean/.test(name)) return 80;
    return 35;
  }
  if (group === "dairy") {
    if (/milk|amasi|maas/.test(name) && !/powder/.test(name)) return 250;
    if (/cheese/.test(name)) return 30;
    if (/yoghurt|yogurt/.test(name)) return 200;
    return 200;
  }
  // Extras: a "serving" is roughly a treat portion (~700 kJ), computed via energy.
  return 0;
}

const DEFAULT_KJ_PER_SERVING: Record<PlateGroupKey, number> = {
  veg: 150,
  starch: 600,
  protein: 420,
  dairy: 650,
  extras: 700,
};

export interface PlateGroupResult extends PlateGroupDef {
  servings: number;
  pct: number;
  met: boolean;
  overLimit: boolean;
}

export interface PlateBalance {
  date: string;
  groups: PlateGroupResult[];
  /** Share of everyday targets met, 0–100 (extras are a limit, not a goal). */
  score: number;
  loggedItems: number;
  /** One useful, kind line about the day's plate. */
  highlight: string;
}

function servingsForLog(log: FoodLog, knownFood?: FoodItem): { group: PlateGroupKey; servings: number } | null {
  const src = knownFood ?? SEED_BY_ID.get(log.foodId ?? "");
  const group = classifyPlateGroup(src ?? { id: log.foodId, name: log.name });
  if (!group) return null;
  const grams = log.grams > 0 ? log.grams : 0;
  if (group === "extras") {
    const servings = Math.max(0.25, log.kj / DEFAULT_KJ_PER_SERVING.extras);
    return { group, servings };
  }
  if (grams > 0) {
    const per = servingGramsFor(src ?? { id: log.foodId, name: log.name }, group);
    return { group, servings: grams / Math.max(1, per) };
  }
  // Quick-add with no grams: estimate from energy so it still counts.
  const servings = Math.max(0.25, log.kj / DEFAULT_KJ_PER_SERVING[group]);
  return { group, servings };
}

export function plateBalance(logs: FoodLog[], date: string, foods: FoodItem[] = []): PlateBalance {
  const custom = new Map(foods.filter((f) => !f.deleted).map((f) => [f.id, f]));
  const dayLogs = logs.filter((l) => !l.deleted && l.date === date);
  const totals: Record<PlateGroupKey, number> = { veg: 0, starch: 0, protein: 0, dairy: 0, extras: 0 };
  for (const l of dayLogs) {
    const res = servingsForLog(l, custom.get(l.foodId ?? ""));
    if (!res) continue;
    totals[res.group] += res.servings;
  }
  const groups: PlateGroupResult[] = PLATE_DEFS.map((def) => {
    const raw = totals[def.key];
    const servings = Math.round(raw * 10) / 10;
    const pct = def.target > 0 ? Math.min(100, Math.round((raw / def.target) * 100)) : 0;
    if (def.limit) {
      return { ...def, servings, pct, met: raw <= def.target, overLimit: raw > def.target };
    }
    return { ...def, servings, pct, met: raw >= def.target, overLimit: false };
  });
  const goals = groups.filter((g) => !g.limit);
  const score = Math.round((goals.reduce((a, g) => a + g.pct, 0) / (goals.length * 100)) * 100);
  const veg = groups.find((g) => g.key === "veg")!;
  const protein = groups.find((g) => g.key === "protein")!;
  const extras = groups.find((g) => g.key === "extras")!;

  let highlight: string;
  if (dayLogs.length === 0) {
    highlight = "Nothing logged yet. Add a meal and Kiff will show how your plate is balanced.";
  } else if (veg.met && protein.met) {
    highlight = "Veg and protein are both on target today. That's a properly balanced plate.";
  } else if (veg.servings < 1) {
    highlight = "No veg or fruit yet today. A handful of spinach, a tomato, or an apple closes the gap without drama.";
  } else if (protein.servings < 1.5) {
    highlight = "Protein is running low today. Eggs, amasi, biltong or pilchards are quick ways to top it up.";
  } else if (extras.overLimit) {
    highlight = "Extras are above the everyday guide. It's one day — balance is a weekly picture, not a test.";
  } else if (veg.met) {
    highlight = "Veg & fruit are sorted. Keep going — you're most of the way to a balanced plate.";
  } else {
    highlight = "A decent start. Colour and protein are the easiest things to add next.";
  }

  return { date, groups, score, loggedItems: dayLogs.length, highlight };
}
