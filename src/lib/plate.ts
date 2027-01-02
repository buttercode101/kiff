import type { FoodItem, FoodLog } from "./types";
import { SEED_BY_ID } from "@/data/foods";

/**
 * Plate Balance — a practical, SA-inspired plate guide, made visual.
 *
 * Kiff's own practical guide (not an official prescription) groups logged food
 * into five everyday groups and counts servings, split across groups when a
 * dish genuinely spans more than one (pap & wors = starch + protein). It is
 * gentle guidance, not a score or a telling-off: veg & fruit are the thing to
 * add, extras are the fun stuff that counts.
 */

export type PlateGroupKey = "veg" | "starch" | "protein" | "dairy" | "extras";

export interface PlateGroupDef {
  key: PlateGroupKey;
  label: string;
  short: string;
  /** Practical daily serving aim in Kiff's guide */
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

export interface PlateComponent {
  group: PlateGroupKey;
  /** Share of the dish belonging to this group (shares for a dish sum to 1). */
  share: number;
}

/**
 * Dishes that genuinely span groups. Splitting them means "pap & wors" feeds
 * both starch and protein instead of being filed under one (or as an extra).
 */
const MIXED_DISHES: Record<string, PlateComponent[]> = {
  "pap-wors": [
    { group: "starch", share: 0.6 },
    { group: "protein", share: 0.4 },
  ],
  "samp-beans": [
    { group: "starch", share: 0.6 },
    { group: "protein", share: 0.4 },
  ],
  "baked-beans-toast": [
    { group: "starch", share: 0.5 },
    { group: "protein", share: 0.5 },
  ],
  "boerie-roll": [
    { group: "starch", share: 0.45 },
    { group: "protein", share: 0.55 },
  ],
  "bunny-mutton": [
    { group: "starch", share: 0.55 },
    { group: "protein", share: 0.45 },
  ],
  "bunny-chicken": [
    { group: "starch", share: 0.55 },
    { group: "protein", share: 0.45 },
  ],
  kota: [
    { group: "starch", share: 0.45 },
    { group: "protein", share: 0.35 },
    { group: "extras", share: 0.2 },
  ],
  gatsby: [
    { group: "starch", share: 0.45 },
    { group: "protein", share: 0.4 },
    { group: "extras", share: 0.15 },
  ],
  "vetkoek-mince": [
    { group: "starch", share: 0.5 },
    { group: "protein", share: 0.5 },
  ],
  "russian-chips": [
    { group: "protein", share: 0.4 },
    { group: "extras", share: 0.6 },
  ],
  "curry-rice": [
    { group: "starch", share: 0.5 },
    { group: "protein", share: 0.5 },
  ],
  "durban-curry": [
    { group: "protein", share: 0.75 },
    { group: "extras", share: 0.25 },
  ],
  biryani: [
    { group: "starch", share: 0.5 },
    { group: "protein", share: 0.5 },
  ],
  "cheese-tomato-sandwich": [
    { group: "starch", share: 0.45 },
    { group: "dairy", share: 0.3 },
    { group: "veg", share: 0.25 },
  ],
  braaibroodjie: [
    { group: "starch", share: 0.5 },
    { group: "dairy", share: 0.25 },
    { group: "veg", share: 0.25 },
  ],
  "chicken-wrap": [
    { group: "starch", share: 0.4 },
    { group: "protein", share: 0.45 },
    { group: "veg", share: 0.15 },
  ],
  "hot-dog": [
    { group: "starch", share: 0.45 },
    { group: "protein", share: 0.35 },
    { group: "extras", share: 0.2 },
  ],
  cheeseburger: [
    { group: "starch", share: 0.4 },
    { group: "protein", share: 0.4 },
    { group: "dairy", share: 0.2 },
  ],
  "chicken-burger": [
    { group: "starch", share: 0.45 },
    { group: "protein", share: 0.4 },
    { group: "extras", share: 0.15 },
  ],
  "pizza-slice": [
    { group: "starch", share: 0.55 },
    { group: "dairy", share: 0.25 },
    { group: "protein", share: 0.2 },
  ],
  "pie-steak": [
    { group: "starch", share: 0.5 },
    { group: "protein", share: 0.5 },
  ],
  samoosa: [
    { group: "starch", share: 0.5 },
    { group: "extras", share: 0.5 },
  ],
  vetkoek: [
    { group: "starch", share: 0.6 },
    { group: "extras", share: 0.4 },
  ],
  "fried-chicken-piece": [
    { group: "protein", share: 0.75 },
    { group: "extras", share: 0.25 },
  ],
  nuggets: [
    { group: "protein", share: 0.6 },
    { group: "extras", share: 0.4 },
  ],
  "three-bean": [
    { group: "protein", share: 0.6 },
    { group: "veg", share: 0.4 },
  ],
};

function mixedDishFor(food: { id?: string; name?: string }): PlateComponent[] | null {
  const idKey = (food.id ?? "").toLowerCase().replace(/^sa-/, "");
  if (MIXED_DISHES[idKey]) return MIXED_DISHES[idKey];
  const name = (food.name ?? "").toLowerCase();
  for (const key of Object.keys(MIXED_DISHES)) {
    const words = key.replace(/-/g, "[\\s-]+");
    if (new RegExp(`(^|[^a-z])${words}([^a-z]|$)`).test(name)) return MIXED_DISHES[key];
  }
  // Common custom-food phrasings that aren't exact seed names.
  if (/\bpap\b.*\bwors\b|\bwors\b.*\bpap\b/.test(name)) return MIXED_DISHES["pap-wors"];
  if (/\bsamp\b.*\bbeans\b/.test(name)) return MIXED_DISHES["samp-beans"];
  if (/\bboerie\b.*\broll\b/.test(name)) return MIXED_DISHES["boerie-roll"];
  if (/\bcheese\b.*\btomato\b.*\bsandwich\b/.test(name)) return MIXED_DISHES["cheese-tomato-sandwich"];
  if (/\bbunny\b/.test(name)) return MIXED_DISHES["bunny-mutton"];
  if (/\bcurry\b.*\brice\b|\brice\b.*\bcurry\b/.test(name)) return MIXED_DISHES["curry-rice"];
  return null;
}

/** Classify a food into every plate group it contributes to. */
export function classifyPlateComponents(food: { id?: string; name?: string; category?: string }): PlateComponent[] {
  const name = (food.name ?? "").toLowerCase();
  const id = (food.id ?? "").toLowerCase();
  const hay = `${id.replace(/^sa-/, "").replace(/-/g, " ")} ${name}`.trim();
  if (!hay) return [];
  // Water and unsweetened tea/coffee are free.
  if (/^sa-water$|^water$/.test(id) || id.includes("rooibos") || /^sa-(coffee-black|rooibos)/.test(id)) return [];
  if (food.category === "drinks" && FREE_PATTERNS.some((r) => r.test(hay)) && !/milk|sugar|hot\s?choc|juice|cola|squash/.test(hay)) {
    return [];
  }

  const mixed = mixedDishFor(food);
  if (mixed) return mixed;

  // Explicit protein first (biltong, droëwors, baked beans are not "snacks").
  if (/biltong|droewors|dro[eë]wors|koo\s?beans|baked\s?beans/.test(hay)) return [{ group: "protein", share: 1 }];
  for (const r of EXTRAS_PATTERNS) if (r.test(hay)) return [{ group: "extras", share: 1 }];
  for (const r of DAIRY_PATTERNS) if (r.test(hay)) return [{ group: "dairy", share: 1 }];
  for (const r of PROTEIN_PATTERNS) if (r.test(hay)) return [{ group: "protein", share: 1 }];
  if (/\begg/.test(hay)) return [{ group: "protein", share: 1 }];
  if (food.category === "dairy") {
    if (/oats|cereal|corn|weet|porridge|rusk|cracker/.test(hay)) return [{ group: "starch", share: 1 }];
    return [{ group: "dairy", share: 1 }];
  }
  for (const r of STARCH_PATTERNS) if (r.test(hay)) return [{ group: "starch", share: 1 }];
  if (food.category === "fresh") return [{ group: "veg", share: 1 }];
  for (const r of VEG_PATTERNS) if (r.test(hay)) return [{ group: "veg", share: 1 }];
  return [{ group: "extras", share: 1 }];
}

/**
 * Primary group for simple labels/back-compat. Use classifyPlateComponents()
 * when a dish can span multiple groups.
 */
export function classifyPlateGroup(food: { id?: string; name?: string; category?: string }): PlateGroupKey | null {
  const comps = classifyPlateComponents(food);
  if (!comps.length) return null;
  return comps.reduce((best, c) => (c.share > best.share ? c : best), comps[0]).group;
}

/** How many grams make one serving in Kiff's practical guide for this food. */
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

function servingsForLog(log: FoodLog, knownFood?: FoodItem): { group: PlateGroupKey; servings: number }[] {
  const src = knownFood ?? SEED_BY_ID.get(log.foodId ?? "");
  const food = src ?? { id: log.foodId, name: log.name };
  const comps = classifyPlateComponents(food);
  if (!comps.length) return [];
  const grams = log.grams > 0 ? log.grams : 0;
  return comps.map(({ group, share }) => {
    if (group === "extras") {
      const servings = grams > 0 ? Math.max(0.1, (log.kj * share) / DEFAULT_KJ_PER_SERVING.extras) : Math.max(0.25 * share, (log.kj * share) / DEFAULT_KJ_PER_SERVING.extras);
      return { group, servings };
    }
    if (grams > 0) {
      const per = servingGramsFor(food, group);
      return { group, servings: (grams * share) / Math.max(1, per) };
    }
    // Quick-add with no grams: estimate from energy so it still counts.
    return { group, servings: Math.max(0.25 * share, (log.kj * share) / DEFAULT_KJ_PER_SERVING[group]) };
  });
}

export function plateBalance(logs: FoodLog[], date: string, foods: FoodItem[] = []): PlateBalance {
  const custom = new Map(foods.filter((f) => !f.deleted).map((f) => [f.id, f]));
  const dayLogs = logs.filter((l) => !l.deleted && l.date === date);
  const totals: Record<PlateGroupKey, number> = { veg: 0, starch: 0, protein: 0, dairy: 0, extras: 0 };
  for (const l of dayLogs) {
    for (const part of servingsForLog(l, custom.get(l.foodId ?? ""))) {
      totals[part.group] += part.servings;
    }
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
