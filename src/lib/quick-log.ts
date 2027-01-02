import type { FoodItem } from "./types";
import { SEED_FOODS } from "@/data/foods";
import { scaleFood } from "./units";

/**
 * Kiff Quick Log — a tiny on-device natural-language food parser.
 *
 * Type (or dictate) something like:
 *   "2 boerie rolls and a coke"
 *   "pap, wors and 250ml coke"
 *   "1 large bowl of pap with chakalaka"
 * and it resolves each item against your food list (curated SA foods + custom
 * foods), estimates the portion and shows exactly what it is about to log.
 *
 * Everything runs locally: no network, no AI service, no data leaving the phone.
 */

export interface QuickLogMatch {
  raw: string;
  food: FoodItem;
  qty: number;
  /** grams/ml actually logged */
  grams: number;
  kj: number;
  protein: number;
  carbs: number;
  fat: number;
  label: string;
  confidence: number;
  /** How the portion was decided: explicit weight, count × serving, or default serving */
  basis: "weight" | "count" | "serving";
}

export interface QuickLogUnmatched {
  raw: string;
  reason: string;
}

export interface QuickLogResult {
  matches: QuickLogMatch[];
  unmatched: QuickLogUnmatched[];
}

const ALIASES: Record<string, string> = {
  boerie: "sa-boerewors",
  boeries: "sa-boerewors",
  boerewors: "sa-boerewors",
  wors: "sa-boerewors",
  "boerie roll": "sa-boerie-roll",
  "boerie rolls": "sa-boerie-roll",
  pap: "sa-pap-soft",
  "stywe pap": "sa-phutu",
  phutu: "sa-phutu",
  krummelpap: "sa-phutu",
  bunny: "sa-bunny-mutton",
  "bunny chow": "sa-bunny-mutton",
  "bunny mutton": "sa-bunny-mutton",
  "mutton bunny": "sa-bunny-mutton",
  "chicken bunny": "sa-bunny-chicken",
  "bunny chicken": "sa-bunny-chicken",
  kota: "sa-kota",
  gatsby: "sa-gatsby",
  samoosa: "sa-samoosa",
  samoosas: "sa-samoosa",
  samosa: "sa-samoosa",
  samosas: "sa-samoosa",
  coke: "sa-coca-cola",
  "coca cola": "sa-coca-cola",
  "coca-cola": "sa-coca-cola",
  cooldrink: "sa-oranges-squash",
  "cold drink": "sa-oranges-squash",
  coldrink: "sa-oranges-squash",
  biltong: "sa-biltong-beef",
  droewors: "sa-droewors",
  "droëwors": "sa-droewors",
  egg: "sa-egg-boiled",
  eggs: "sa-egg-boiled",
  mielie: "sa-mielie",
  mealie: "sa-mielie",
  mielies: "sa-mielie",
  mealies: "sa-mielie",
  rice: "sa-rice-white",
  bread: "sa-bread-brown",
  "white bread": "sa-bread-white",
  "brown bread": "sa-bread-brown",
  "wholewheat bread": "sa-bread-brown",
  milk: "sa-milk-full",
  tea: "sa-rooibos",
  rooibos: "sa-rooibos",
  coffee: "sa-coffee-black",
  "coffee with milk": "sa-coffee-milk-sugar",
  apple: "sa-apple",
  banana: "sa-banana",
  orange: "sa-orange",
  naartjie: "sa-orange",
  naartjies: "sa-orange",
  yoghurt: "sa-yoghurt-double",
  yogurt: "sa-yoghurt-double",
  cheese: "sa-cheddar",
  chicken: "sa-chicken-breast",
  "chicken breast": "sa-chicken-breast",
  "chicken thigh": "sa-chicken-thigh",
  "chicken drumstick": "sa-chicken-drumstick",
  steak: "sa-beef-steak",
  hake: "sa-hake-grilled",
  snoek: "sa-snoek-grilled",
  pilchards: "sa-pilchards-tin",
  vetkoek: "sa-vetkoek",
  magwinya: "sa-magwinya",
  koeksister: "sa-koeksister",
  koeksisters: "sa-koeksister",
  malva: "sa-malva",
  melktert: "sa-melktert",
  chakalaka: "sa-chakalaka",
  spinach: "sa-spinach-cooked",
  pumpkin: "sa-pumpkin",
  butternut: "sa-butternut",
  potato: "sa-potato-boiled",
  potatoes: "sa-potato-boiled",
  "sweet potato": "sa-sweet-potato",
  samp: "sa-samp-beans",
  "samp and beans": "sa-samp-beans",
  "samp & beans": "sa-samp-beans",
  "pap and wors": "sa-pap-wors",
  "pap & wors": "sa-pap-wors",
  "pap with wors": "sa-pap-wors",
  "pap en wors": "sa-pap-wors",
  "vetkoek and mince": "sa-vetkoek-mince",
  "vetkoek & mince": "sa-vetkoek-mince",
  "russian and chips": "sa-russian-chips",
  "russian & chips": "sa-russian-chips",
  "cheese and tomato sandwich": "sa-cheese-tomato-sandwich",
  "cheese & tomato sandwich": "sa-cheese-tomato-sandwich",
  "cheese sandwich": "sa-cheese-tomato-sandwich",
  "chicken curry and rice": "sa-curry-rice",
  "chicken curry & rice": "sa-curry-rice",
  "curry and rice": "sa-curry-rice",
  "low fat milk": "sa-milk-lowfat",
  "full cream milk": "sa-milk-full",
  water: "sa-water",
  beer: "sa-beer-lager",
  wine: "sa-wine-white",
  pizza: "sa-pizza-slice",
  burger: "sa-cheeseburger",
  cheeseburger: "sa-cheeseburger",
  "fried chicken": "sa-fried-chicken-piece",
  "hot dog": "sa-hot-dog",
  pie: "sa-pie-steak",
  "steak pie": "sa-pie-steak",
  chips: "sa-slap-chips",
  "slap chips": "sa-slap-chips",
  fries: "sa-fries",
  salad: "sa-salad-greens",
  avocado: "sa-avocado",
  tomato: "sa-tomato",
  carrots: "sa-carrot",
  carrot: "sa-carrot",
  grapes: "sa-grapes",
  watermelon: "sa-watermelon",
  "baked beans": "sa-koo-beans",
  "beans on toast": "sa-baked-beans-toast",
  "peanut butter": "sa-black-cat-pb",
  oats: "sa-jungle-oats",
  porridge: "sa-pap-soft",
  "corn flakes": "sa-corn-flakes",
  weetbix: "sa-weet-bix",
  "weet-bix": "sa-weet-bix",
  rusk: "sa-rusks",
  rusks: "sa-rusks",
  "cream crackers": "sa-cream-crackers",
  popcorn: "sa-popcorn",
  kitkat: "sa-kitkat",
  twix: "sa-twix",
  "red bull": "sa-red-bull",
  monster: "sa-monster",
  powerade: "sa-powerade",
  juice: "sa-orange-juice",
  "orange juice": "sa-orange-juice",
  milkshake: "sa-milkshake",
  amasi: "sa-amasi",
  maas: "sa-amasi",
  mageu: "sa-mageu",
  curry: "sa-curry-rice",
  biryani: "sa-biryani",
  bobotie: "sa-bobotie",
  "beef stew": "sa-beef-stew",
  oxtail: "sa-oxtail",
  liver: "sa-liver-fried",
  bacon: "sa-bacon",
  "lamb chops": "sa-lamb-chops",
  "pork chop": "sa-pork-chop",
  roti: "sa-roti",
  pasta: "sa-pasta",
  coleslaw: "sa-coleslaw",
  atchar: "sa-atchar",
  "tomato sauce": "sa-all-gold-tomato",
  "hot chocolate": "sa-hot-choc",
  nuggets: "sa-nuggets",
  wrap: "sa-chicken-wrap",
  "chicken wrap": "sa-chicken-wrap",
  "dried mango": "sa-dried-mango",
};

/**
 * Broad, generic words (a "cooldrink" could be Coke, Fanta or squash) are
 * still matched as a best guess so logging stays quick, but never with the
 * confidence of a specific brand or dish.
 */
const AMBIGUOUS_ALIAS_CONFIDENCE: Record<string, number> = {
  cooldrink: 0.55,
  "cold drink": 0.55,
  coldrink: 0.55,
  bunny: 0.6,
  "bunny chow": 0.6,
  curry: 0.62,
  salad: 0.64,
  chicken: 0.68,
  steak: 0.7,
  pie: 0.72,
  cheese: 0.8,
  milk: 0.82,
  tea: 0.85,
  coffee: 0.85,
  "peanut butter": 0.85,
};

function aliasConfidence(key: string): number {
  return AMBIGUOUS_ALIAS_CONFIDENCE[key] ?? 0.98;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  half: 0.5,
  quarter: 0.25,
  "a half": 0.5,
};

const STOP = new Set([
  "a",
  "an",
  "the",
  "and",
  "with",
  "of",
  "some",
  "i",
  "ate",
  "had",
  "drank",
  "log",
  "add",
  "please",
  "for",
  "my",
  "me",
  "was",
  "were",
  "today",
  "this",
  "morning",
  "afternoon",
  "evening",
  "night",
  "breakfast",
  "lunch",
  "dinner",
  "supper",
  "snack",
  "snacks",
  "large",
  "small",
  "medium",
  "big",
  "little",
  "regular",
  "fresh",
  "cold",
  "hot",
]);

const COUNT_UNITS: Record<string, { grams?: number; label: string }> = {
  piece: { label: "piece" },
  pieces: { label: "piece" },
  slice: { grams: 30, label: "slice" },
  slices: { grams: 30, label: "slice" },
  cup: { grams: 200, label: "cup" },
  cups: { grams: 200, label: "cup" },
  can: { grams: 330, label: "can" },
  cans: { grams: 330, label: "can" },
  bottle: { grams: 500, label: "bottle" },
  bottles: { grams: 500, label: "bottle" },
  glass: { grams: 250, label: "glass" },
  glasses: { grams: 250, label: "glass" },
  bowl: { grams: 250, label: "bowl" },
  bowls: { grams: 250, label: "bowl" },
  plate: { grams: 300, label: "plate" },
  plates: { grams: 300, label: "plate" },
  spoon: { grams: 15, label: "spoon" },
  spoons: { grams: 15, label: "spoon" },
  tbsp: { grams: 15, label: "tbsp" },
  tsp: { grams: 5, label: "tsp" },
  roll: { grams: 90, label: "roll" },
  rolls: { grams: 90, label: "roll" },
  bun: { grams: 60, label: "bun" },
  buns: { grams: 60, label: "bun" },
  portion: { label: "portion" },
  portions: { label: "portion" },
  serving: { label: "serving" },
  servings: { label: "serving" },
  packet: { label: "packet" },
  packets: { label: "packet" },
  pack: { label: "pack" },
  packs: { label: "pack" },
  tub: { label: "tub" },
  tubs: { label: "tub" },
  handful: { grams: 30, label: "handful" },
  handfuls: { grams: 30, label: "handful" },
  scoop: { grams: 50, label: "scoop" },
  scoops: { grams: 50, label: "scoop" },
};

const WEIGHT_UNITS: Record<string, { factor: number; kind: "g" | "ml" }> = {
  g: { factor: 1, kind: "g" },
  gr: { factor: 1, kind: "g" },
  gram: { factor: 1, kind: "g" },
  grams: { factor: 1, kind: "g" },
  kg: { factor: 1000, kind: "g" },
  kilo: { factor: 1000, kind: "g" },
  kilos: { factor: 1000, kind: "g" },
  ml: { factor: 1, kind: "ml" },
  millilitre: { factor: 1, kind: "ml" },
  millilitres: { factor: 1, kind: "ml" },
  milliliter: { factor: 1, kind: "ml" },
  milliliters: { factor: 1, kind: "ml" },
  l: { factor: 1000, kind: "ml" },
  litre: { factor: 1000, kind: "ml" },
  litres: { factor: 1000, kind: "ml" },
  liter: { factor: 1000, kind: "ml" },
  liters: { factor: 1000, kind: "ml" },
};

function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[(),;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseQtyWord(token: string): number | null {
  if (/^\d+(?:[.,]\d+)?$/.test(token)) return parseFloat(token.replace(",", "."));
  const frac = token.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const v = Number(frac[1]) / Number(frac[2]);
    return Number.isFinite(v) && v > 0 ? v : null;
  }
  if (token in NUMBER_WORDS) return NUMBER_WORDS[token];
  return null;
}

function tokensOf(s: string): string[] {
  return normalise(s)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(" ")
    .filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

function foodSearchBlob(food: FoodItem): string[] {
  return tokensOf(`${food.name} ${food.brand ?? ""} ${food.servingLabel ?? ""}`);
}

function tokenMatches(q: string, target: string): boolean {
  if (q === target) return true;
  if (q.length >= 3 && target.startsWith(q)) return true;
  if (target.length >= 3 && q.startsWith(target)) return true;
  if (q.length >= 4 && target.length >= 4 && levenshtein(q, target) <= 1) return true;
  return false;
}

function matchFood(name: string, foods: FoodItem[]): { food: FoodItem; confidence: number } | null {
  const clean = normalise(name)
    .replace(/[^a-z0-9\s&-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;

  // 1. Exact alias (longest alias first so "boerie roll" beats "boerie").
  const byId = new Map(foods.map((f) => [f.id, f]));
  const aliasKeys = Object.keys(ALIASES).sort((a, b) => b.length - a.length);
  for (const key of aliasKeys) {
    if (clean === key || clean === `${key}s`) {
      const f = byId.get(ALIASES[key]);
      if (f) return { food: f, confidence: aliasConfidence(key) };
    }
  }
  // Alias contained as a whole phrase ("coffee with milk" inside a longer phrase).
  for (const key of aliasKeys) {
    if (key.length < 4) continue;
    const re = new RegExp(`(^|\\s)${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`);
    if (re.test(clean) && key.split(" ").length >= 2) {
      const f = byId.get(ALIASES[key]);
      if (f) return { food: f, confidence: Math.min(0.85, aliasConfidence(key)) };
    }
  }

  const qTokens = tokensOf(clean).filter((t) => !STOP.has(t));
  if (!qTokens.length) return null;

  // 2. Alias after filler words are removed ("large coke" → "coke").
  const core = qTokens.join(" ");
  if (core !== clean) {
    for (const key of aliasKeys) {
      if (core === key || core === `${key}s`) {
        const f = byId.get(ALIASES[key]);
        if (f) return { food: f, confidence: Math.min(0.85, aliasConfidence(key)) };
      }
    }
  }

  // 3. Fuzzy / partial match against the food table. Capped below "high"
  // confidence so a guess always reads as a guess in the preview.
  let best: { food: FoodItem; score: number; coverage: number; exactName: boolean } | null = null;
  for (const food of foods) {
    const fTokens = foodSearchBlob(food).filter((t) => !STOP.has(t));
    if (!fTokens.length) continue;
    let matched = 0;
    for (const qt of qTokens) {
      if (fTokens.some((ft) => tokenMatches(qt, ft))) matched++;
    }
    if (matched === 0) continue;
    const coverage = matched / qTokens.length;
    const nameNorm = normalise(food.name);
    const exactName = nameNorm === clean;
    const exact = exactName || nameNorm.startsWith(clean + " ") || clean.startsWith(nameNorm);
    const brandHit = food.brand && tokensOf(food.brand).some((bt) => qTokens.some((qt) => tokenMatches(qt, bt)));
    const extra = fTokens.length > 0 ? matched / Math.max(qTokens.length, fTokens.length) : 0;
    const score = coverage * 0.72 + extra * 0.18 + (exact ? 0.2 : 0) + (brandHit ? 0.06 : 0);
    if (coverage < 0.5) continue;
    if (!best || score > best.score) best = { food, score, coverage, exactName };
  }
  if (!best || best.score < 0.42) return null;
  const ceiling = best.exactName ? 0.95 : 0.85;
  return { food: best.food, confidence: Math.min(ceiling, Math.max(0.45, best.score)) };
}

function cleanName(raw: string): string {
  return normalise(raw)
    .replace(/^(?:i\s+)?(?:ate|had|drank|logged|add|log)\s+/, "")
    .replace(/\b(?:please|thanks|thank you)\b/g, "")
    .trim();
}

interface Chunk {
  raw: string;
  name: string;
  qty: number | null;
  unit?: string;
  unitKind?: "weight" | "count";
  unitGrams?: number;
  unitKindWeight?: "g" | "ml";
  explicitWeight?: number;
}

function parseChunk(raw: string): Chunk {
  let text = normalise(raw);
  text = text.replace(/^[-•*]\s*/, "");
  let qty: number | null = null;
  let unit: string | undefined;
  let unitKind: "weight" | "count" | undefined;
  let unitGrams: number | undefined;
  let unitKindWeight: "g" | "ml" | undefined;
  let explicitWeight: number | undefined;

  // Trailing weight/volume: "coke 330ml", "pap 200 g"
  const trailing = text.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grams?|ml|l|litres?|liters?)\b\.?$/);
  if (trailing) {
    const w = WEIGHT_UNITS[trailing[2]];
    if (w) {
      explicitWeight = parseFloat(trailing[1].replace(",", ".")) * w.factor;
      unit = trailing[2];
      unitKind = "weight";
      unitKindWeight = w.kind;
      text = text.slice(0, trailing.index).trim();
    }
  }

  // Leading quantity + optional unit: "2 boerie rolls", "500 ml water", "250ml coke"
  const parts = text.split(" ").filter(Boolean);
  let idx = 0;
  const n0 = parseQtyWord(parts[0] ?? "");
  if (parts[0] === "half" && parts[1] === "a") {
    qty = 0.5;
    idx = 2;
  } else if (n0 !== null) {
    qty = n0;
    idx = 1;
  }
  if (idx < parts.length) {
    const attached = parts[idx].match(/^(\d+(?:[.,]\d+)?)(kg|g|gr|grams?|ml|l|litres?|liters?)$/);
    if (attached) {
      const w = WEIGHT_UNITS[attached[2]];
      if (w) {
        if (explicitWeight === undefined) {
          explicitWeight = parseFloat(attached[1].replace(",", ".")) * w.factor;
          if (qty === null) qty = 1;
          unit = attached[2];
          unitKind = "weight";
          unitKindWeight = w.kind;
        }
        idx++;
      }
    } else {
      const next = parts[idx];
      if (next in WEIGHT_UNITS) {
        if (explicitWeight === undefined) {
          const w = WEIGHT_UNITS[next];
          explicitWeight = (qty ?? 1) * w.factor;
          unit = next;
          unitKind = "weight";
          unitKindWeight = w.kind;
          // A weight/volume amount is the portion itself, not a count of servings.
          qty = 1;
        } else if (qty === null) {
          qty = 1;
        }
        idx++;
      } else if (next in COUNT_UNITS) {
        if (qty === null) qty = 1;
        unit = next;
        unitKind = "count";
        unitGrams = COUNT_UNITS[next].grams;
        idx++;
      }
    }
  }
  // "2 x boerie rolls"
  if (parts[idx] === "x" || parts[idx] === "×") idx++;

  const name = cleanName(parts.slice(idx).join(" "));
  return { raw, name, qty, unit, unitKind, unitGrams, unitKindWeight, explicitWeight };
}

function toItem(chunk: Chunk, food: FoodItem): QuickLogMatch {
  const qty = chunk.qty ?? 1;
  let grams: number;
  let basis: QuickLogMatch["basis"];
  if (chunk.explicitWeight !== undefined && chunk.explicitWeight > 0) {
    grams = chunk.explicitWeight;
    basis = "weight";
  } else if (chunk.unitKind === "count") {
    // Prefer a serving when the unit loosely matches the serving label (e.g. "1 can").
    grams = qty * (chunk.unitGrams ?? food.servingG);
    basis = "count";
  } else {
    grams = qty * food.servingG;
    basis = qty === 1 ? "serving" : "count";
  }
  // Drinks and solids both use ~1 g/ml; clamp to something sane.
  grams = Math.max(1, Math.min(5000, Math.round(grams)));
  const scaled = scaleFood(food, grams);
  return {
    raw: chunk.raw,
    food,
    qty,
    grams,
    kj: Math.round(scaled.kj),
    protein: Math.round(scaled.protein * 10) / 10,
    carbs: Math.round(scaled.carbs * 10) / 10,
    fat: Math.round(scaled.fat * 10) / 10,
    label: `${qty !== 1 ? `${qty} × ` : ""}${food.name}${grams > 0 ? ` (${grams} g)` : ""}`,
    confidence: 0,
    basis,
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normaliseKey(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Protect known compound dish names (for example "pap and wors",
 * "cheese & tomato sandwich", "coffee with milk") from being torn apart by the
 * generic "and"/"&"/with splitters. Returns placeholder text plus the phrases.
 */
function protectKnownPhrases(text: string): { text: string; placeholders: string[] } {
  let out = text;
  const placeholders: string[] = [];
  const keys = Object.keys(ALIASES)
    .map(normaliseKey)
    .filter((k) => /(^|\s)(?:and|with|&)(\s|$)/.test(k) && !k.includes(","))
    .sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const flexible = key.split(" ").map(escapeRegExp).join("\\s+");
    const re = new RegExp(`(^|[^a-z0-9])(${flexible})(?=$|[^a-z0-9])`, "gi");
    out = out.replace(re, (_match, lead: string) => {
      const idx = placeholders.length;
      placeholders.push(key);
      return `${lead}zzk${idx}zz`;
    });
  }
  return { text: out, placeholders };
}

function restorePhrases(text: string, placeholders: string[]): string {
  return text.replace(/zzk(\d+)zz/g, (match, idx) => placeholders[Number(idx)] ?? match);
}

function leadingQuantity(text: string): number {
  const toks = normalise(text).split(" ").filter(Boolean);
  if (toks[0] === "half" && toks[1] === "a") return 0.5;
  const n = parseQtyWord(toks[0] ?? "");
  return n !== null && n > 0 ? n : 1;
}

/** Turn a composite phrase into its component foods so nutrition isn't guessed as one dish. */
function expandCompoundRecipe(chunk: string): string[] {
  const norm = normalise(chunk);
  const pb = norm.match(/^(?:(\d+(?:[.,]\d+)?|[a-z]+)\s+)?(?:a\s+)?peanut butter sandwich(?:es)?$/);
  if (pb) {
    const qty = pb[1] ? parseQtyWord(pb[1]) ?? 1 : 1;
    return [`${qty * 2} slices brown bread`, `${qty * 2} tbsp peanut butter`];
  }
  return [chunk];
}

function splitChunks(input: string): string[] {
  // Keep decimal commas ("1,5 cups") intact before treating commas as separators.
  const decimalFixed = input.replace(/(\d),(\d)/g, "$1.$2");
  const base = decimalFixed
    .replace(/\r/g, "\n")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
  if (!base) return [];

  const protectedText = protectKnownPhrases(base);
  const text = protectedText.text
    .replace(/\+/g, ",")
    .replace(/[;\n]/g, ",")
    .replace(/\band\b/gi, ",")
    .replace(/\bplus\b/gi, ",")
    .replace(/\s*&\s*/g, ",");

  const chunks: string[] = [];
  for (const rawPart of text.split(",")) {
    const part = rawPart.replace(/^(?:and|also|then)\s+/, "").trim();
    if (!part) continue;
    // "with" splits into an accompaniment unless the whole phrase is a known
    // compound. A splash of milk in tea/rooibos/coffee is ~30 ml per cup, not
    // a full 250 ml glass of milk.
    if (/\bwith\b/i.test(part)) {
      const bits = part.split(/\bwith\b/i).map((b) => b.trim());
      const first = bits[0];
      const right = bits.slice(1).join(" ").trim();
      if (first && right) {
        const restoredFirst = restorePhrases(first, protectedText.placeholders);
        const rightNorm = normalise(right);
        const baseIsHotDrink = /\b(rooibos|tea|coffee)\b/i.test(restoredFirst);
        if (baseIsHotDrink && /^(?:a\s+|some\s+)?(?:milk|low fat milk|full cream milk|fresh milk)$/.test(rightNorm)) {
          const qty = leadingQuantity(restoredFirst);
          const ml = Math.round(Math.max(15, Math.min(250, 30 * qty)));
          chunks.push(first, `${ml} ml ${rightNorm}`);
        } else {
          chunks.push(first, right);
        }
        continue;
      }
    }
    chunks.push(part);
  }

  const expanded: string[] = [];
  for (const chunk of chunks) {
    const restored = restorePhrases(chunk, protectedText.placeholders).replace(/\s+/g, " ").trim();
    if (restored) expanded.push(...expandCompoundRecipe(restored));
  }
  return expanded;
}

/** Parse free text into matched foods and unmatched fragments. */
export function parseQuickLog(input: string, foods: FoodItem[] = SEED_FOODS): QuickLogResult {
  const matches: QuickLogMatch[] = [];
  const unmatched: QuickLogUnmatched[] = [];
  const pool = foods.filter((f) => !f.deleted);
  const chunks = splitChunks(input);
  if (chunks.length === 0) return { matches, unmatched };
  for (const raw of chunks) {
    const chunk = parseChunk(raw);
    if (!chunk.name && chunk.explicitWeight) {
      // e.g. "500ml water" where unit came first? handled below; else skip
      unmatched.push({ raw, reason: "Tell Kiff what it was (e.g. 500 ml water)." });
      continue;
    }
    if (!chunk.name) {
      unmatched.push({ raw, reason: "No food name found." });
      continue;
    }
    const found = matchFood(chunk.name, pool);
    if (!found) {
      unmatched.push({ raw, reason: `Kiff doesn't know “${chunk.name}” yet — try a simpler name or add it as My food.` });
      continue;
    }
    const item = toItem(chunk, found.food);
    item.confidence = found.confidence;
    matches.push(item);
  }
  // Fold duplicate matches? Keep as typed (two portions of the same thing are valid).
  return { matches, unmatched };
}

/** Human example prompts shown in the Quick Log UI. */
export const QUICK_LOG_EXAMPLES = [
  "2 boerie rolls and a Coke",
  "Pap, wors and chakalaka",
  "1 cup rooibos with milk",
  "500 ml water",
  "2 eggs and brown bread",
];
