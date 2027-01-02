import { describe, expect, it } from "vitest";
import { parseQuickLog, QUICK_LOG_EXAMPLES } from "@/lib/quick-log";
import { classifyPlateComponents, classifyPlateGroup, plateBalance } from "@/lib/plate";
import { buildInsights, weeklyDigest } from "@/lib/insights";
import { adaptiveMaintenance, isCompleteLoggingDay } from "@/lib/trend";
import { SEED_BY_ID } from "@/data/foods";
import { addDaysISO, lastNDates } from "@/lib/date";
import type { FoodLog, Targets, WaterLog, WeightEntry } from "@/lib/types";

function log(id: string, date: string, over: Partial<FoodLog> = {}): FoodLog {
  return {
    id,
    date,
    meal: "lunch",
    name: "Test food",
    grams: 100,
    kj: 800,
    protein: 10,
    carbs: 20,
    fat: 5,
    createdAt: 1,
    updatedAt: 1,
    ...over,
  };
}

function seedLog(id: string, date: string, foodId: string, grams: number, over: Partial<FoodLog> = {}): FoodLog {
  const f = SEED_BY_ID.get(foodId)!;
  const scale = grams / 100;
  return log(id, date, {
    foodId,
    name: f.name,
    grams,
    kj: f.kj * scale,
    protein: f.protein * scale,
    carbs: f.carbs * scale,
    fat: f.fat * scale,
    ...over,
  });
}

const TARGETS: Targets = { energyKj: 8500, proteinG: 110, carbsG: 250, fatG: 65, waterMl: 2000 };

describe("Kiff Quick Log parser", () => {
  it("parses a multi-item SA meal with quantities", () => {
    const res = parseQuickLog("2 boerie rolls and a Coke");
    expect(res.matches).toHaveLength(2);
    expect(res.matches[0].food.id).toBe("sa-boerie-roll");
    expect(res.matches[0].qty).toBe(2);
    expect(res.matches[0].grams).toBe(400);
    expect(res.matches[1].food.id).toBe("sa-coca-cola");
    expect(res.unmatched).toHaveLength(0);
  });

  it("handles a comma and 'and' list of SA classics", () => {
    const res = parseQuickLog("pap, wors and chakalaka");
    expect(res.matches.map((m) => m.food.id)).toEqual(["sa-pap-soft", "sa-boerewors", "sa-chakalaka"]);
  });

  it("understands millilitres and weight units", () => {
    const water = parseQuickLog("500 ml water");
    expect(water.matches).toHaveLength(1);
    expect(water.matches[0].food.id).toBe("sa-water");
    expect(water.matches[0].grams).toBe(500);
    expect(water.matches[0].basis).toBe("weight");

    const coke = parseQuickLog("1 coke 330ml");
    expect(coke.matches[0].food.id).toBe("sa-coca-cola");
    expect(coke.matches[0].grams).toBe(330);
  });

  it("counts multiple items and word numbers", () => {
    const res = parseQuickLog("two eggs and brown bread");
    expect(res.matches).toHaveLength(2);
    expect(res.matches[0].food.id).toBe("sa-egg-boiled");
    expect(res.matches[0].qty).toBe(2);
    expect(res.matches[1].food.id).toBe("sa-bread-brown");
  });

  it("reports unknown foods kindly instead of guessing", () => {
    const res = parseQuickLog("1 zxqv plomb");
    expect(res.matches).toHaveLength(0);
    expect(res.unmatched).toHaveLength(1);
    expect(res.unmatched[0].reason).toMatch(/doesn.t know/i);
  });

  it("handles an empty string without throwing", () => {
    expect(parseQuickLog("   ").matches).toHaveLength(0);
  });

  it("expands a peanut butter sandwich into bread and peanut butter (not a cheese sandwich)", () => {
    const one = parseQuickLog("peanut butter sandwich");
    expect(one.matches.map((m) => m.food.id)).toEqual(["sa-bread-brown", "sa-black-cat-pb"]);
    expect(one.matches[0].grams).toBe(60);
    expect(one.matches[1].grams).toBe(30);

    const two = parseQuickLog("2 peanut butter sandwiches");
    expect(two.matches.map((m) => m.food.id)).toEqual(["sa-bread-brown", "sa-black-cat-pb"]);
    expect(two.matches[0].grams).toBe(120);
    expect(two.matches[1].grams).toBe(60);
  });

  it("treats milk in tea or coffee as a splash, not a full glass", () => {
    const res = parseQuickLog("1 cup rooibos with milk");
    expect(res.matches.map((m) => m.food.id)).toEqual(["sa-rooibos", "sa-milk-full"]);
    expect(res.matches[1].grams).toBe(30);
    expect(res.matches[1].basis).toBe("weight");
  });

  it("keeps known compound dishes together instead of splitting them", () => {
    expect(parseQuickLog("pap and wors").matches.map((m) => m.food.id)).toEqual(["sa-pap-wors"]);
    expect(parseQuickLog("pap & wors").matches.map((m) => m.food.id)).toEqual(["sa-pap-wors"]);
    expect(parseQuickLog("samp and beans").matches.map((m) => m.food.id)).toEqual(["sa-samp-beans"]);
    expect(parseQuickLog("cheese and tomato sandwich").matches.map((m) => m.food.id)).toEqual(["sa-cheese-tomato-sandwich"]);
    expect(parseQuickLog("coffee with milk").matches.map((m) => m.food.id)).toEqual(["sa-coffee-milk-sugar"]);
    expect(parseQuickLog("vetkoek and mince").matches.map((m) => m.food.id)).toEqual(["sa-vetkoek-mince"]);
    expect(parseQuickLog("russian and chips").matches.map((m) => m.food.id)).toEqual(["sa-russian-chips"]);
  });

  it("handles decimal commas without splitting a portion in two", () => {
    const res = parseQuickLog("1,5 cups pap");
    expect(res.matches).toHaveLength(1);
    expect(res.matches[0].food.id).toBe("sa-pap-soft");
    expect(res.matches[0].grams).toBe(300);
  });

  it("shows low confidence for broad/ambiguous words", () => {
    const cool = parseQuickLog("cooldrink");
    expect(cool.matches).toHaveLength(1);
    expect(cool.matches[0].confidence).toBeLessThan(0.7);

    const bunny = parseQuickLog("bunny chow");
    expect(bunny.matches[0].confidence).toBeLessThanOrEqual(0.6);

    const chicken = parseQuickLog("chicken");
    expect(chicken.matches[0].confidence).toBeLessThan(0.8);

    const coke = parseQuickLog("coke");
    expect(coke.matches[0].confidence).toBeGreaterThan(0.9);
  });

  it("parses every advertised example without leaving items unmatched", () => {
    for (const example of QUICK_LOG_EXAMPLES) {
      const res = parseQuickLog(example);
      expect(res.matches.length, example).toBeGreaterThan(0);
      expect(res.unmatched, example).toHaveLength(0);
    }
  });
});

describe("Plate Balance", () => {
  it("classifies everyday SA foods into food groups", () => {
    expect(classifyPlateGroup(SEED_BY_ID.get("sa-pap-soft")!)).toBe("starch");
    expect(classifyPlateGroup(SEED_BY_ID.get("sa-boerewors")!)).toBe("protein");
    expect(classifyPlateGroup(SEED_BY_ID.get("sa-coca-cola")!)).toBe("extras");
    expect(classifyPlateGroup(SEED_BY_ID.get("sa-milk-full")!)).toBe("dairy");
    expect(classifyPlateGroup(SEED_BY_ID.get("sa-apple")!)).toBe("veg");
    expect(classifyPlateGroup(SEED_BY_ID.get("sa-water")!)).toBeNull();
    expect(classifyPlateGroup(SEED_BY_ID.get("sa-koo-beans")!)).toBe("protein");
  });

  it("counts servings and gives a non-shaming highlight", () => {
    const today = "2027-01-01";
    const logs = [
      seedLog("a", today, "sa-pap-soft", 250),
      seedLog("b", today, "sa-boerewors", 120),
      seedLog("c", today, "sa-apple", 150),
      seedLog("d", today, "sa-coca-cola", 330),
    ];
    const plate = plateBalance(logs, today);
    const by = Object.fromEntries(plate.groups.map((g) => [g.key, g]));
    expect(by.starch.servings).toBeCloseTo(2.5, 1);
    expect(by.protein.servings).toBeGreaterThan(3);
    expect(by.veg.servings).toBeGreaterThan(1);
    expect(by.extras.servings).toBeGreaterThan(0);
    expect(by.extras.limit).toBe(true);
    expect(plate.score).toBeGreaterThan(0);
    expect(plate.highlight.length).toBeGreaterThan(10);
  });

  it("counts mixed dishes toward every group they belong to", () => {
    const papWors = classifyPlateComponents({ id: "sa-pap-wors", name: "Pap & wors" });
    expect(papWors.map((c) => c.group).sort()).toEqual(["protein", "starch"]);
    expect(papWors.reduce((n, c) => n + c.share, 0)).toBeCloseTo(1, 5);

    const curry = classifyPlateComponents({ id: "sa-curry-rice", name: "Chicken curry & rice (home)" });
    expect(curry.map((c) => c.group).sort()).toEqual(["protein", "starch"]);
    expect(curry.some((c) => c.group === "extras")).toBe(false);

    const bunny = classifyPlateComponents({ id: "sa-bunny-mutton", name: "Bunny chow, mutton" });
    expect(bunny.map((c) => c.group).sort()).toEqual(["protein", "starch"]);

    const russian = classifyPlateComponents({ id: "sa-russian-chips", name: "Russian & chips" });
    expect(russian.map((c) => c.group).sort()).toEqual(["extras", "protein"]);

    // Custom-food spelling without a seed id still splits.
    expect(classifyPlateComponents({ name: "Pap & wors" }).map((c) => c.group).sort()).toEqual(["protein", "starch"]);
  });

  it("feeds a mixed dish into both starch and protein totals", () => {
    const today = "2027-01-01";
    const plate = plateBalance([seedLog("a", today, "sa-pap-wors", 300)], today);
    const by = Object.fromEntries(plate.groups.map((g) => [g.key, g]));
    expect(by.starch.servings).toBeGreaterThan(0);
    expect(by.protein.servings).toBeGreaterThan(0);
    expect(by.extras.servings).toBe(0);
  });

  it("returns an inviting empty state with zero logs", () => {
    const plate = plateBalance([], "2027-01-01");
    expect(plate.loggedItems).toBe(0);
    expect(plate.score).toBe(0);
    expect(plate.highlight).toMatch(/Nothing logged yet/i);
  });
});

describe("Kiff Coach insights", () => {
  const today = "2027-01-01";

  it("nudges gently when there is no data yet", () => {
    const tips = buildInsights({
      logs: [],
      waters: [],
      weights: [],
      bps: [],
      targets: TARGETS,
      today,
      unit: "kJ",
    });
    expect(tips.length).toBeGreaterThan(0);
    expect(tips[0].id).toBe("logging-start");
  });

  it("spots low protein and low water across a week", () => {
    const dates = lastNDates(7, today);
    const logs = dates.map((d, i) => log(`l${i}`, d, { protein: 45, kj: 6000 }));
    const waters = dates.map((d, i): WaterLog => ({ id: `w${i}`, date: d, amountMl: 800, createdAt: 1, updatedAt: 1 }));
    const tips = buildInsights({ logs, waters, weights: [], bps: [], targets: TARGETS, today, unit: "kJ" });
    expect(tips.length).toBeLessThanOrEqual(3);
    expect(tips.some((t) => t.id === "protein-low")).toBe(true);
    expect(tips.some((t) => t.id === "water-low")).toBe(true);
    for (const t of tips) expect(t.body).not.toMatch(/bad|guilty|failed|cheat/i);
  });

  it("celebrates good weeks and summarises BP", () => {
    const dates = lastNDates(7, today);
    const logs = dates.map((d, i) => log(`l${i}`, d, { protein: 120, kj: 8000 }));
    const waters = dates.map((d, i): WaterLog => ({ id: `w${i}`, date: d, amountMl: 2200, createdAt: 1, updatedAt: 1 }));
    const bps = dates.slice(-3).map((d, i) => ({
      id: `b${i}`,
      date: d,
      time: "08:00",
      systolic: 118,
      diastolic: 76,
      meds: false,
      createdAt: 1,
      updatedAt: 1,
    }));
    const tips = buildInsights({ logs, waters, weights: [], bps, targets: TARGETS, today, unit: "kJ" });
    expect(tips.some((t) => t.id === "protein-good")).toBe(true);
    expect(tips.some((t) => t.id === "water-good")).toBe(true);
    expect(tips.some((t) => t.id === "bp-avg")).toBe(true);
  });

  it("builds a weekly digest with top food and BP average", () => {
    const dates = lastNDates(7, today);
    const logs = [
      ...dates.map((d, i) => log(`l${i}`, d, { name: i < 4 ? "Pap & wors" : "Toast", kj: 7000, protein: 80 })),
    ];
    const bps = [{ id: "b1", date: today, time: "08:00", systolic: 126, diastolic: 82, meds: false, createdAt: 1, updatedAt: 1 }];
    const digest = weeklyDigest({ logs, waters: [], weights: [], bps, today, targets: TARGETS });
    expect(digest.loggedDays).toBe(7);
    expect(digest.avgEnergyKj).toBe(7000);
    expect(digest.topFood?.name).toBe("Pap & wors");
    expect(digest.avgSys).toBe(126);
    expect(digest.bpCount).toBe(1);
  });
});

describe("Adaptive maintenance", () => {
  const today = "2027-01-31";

  it("needs enough data before estimating", () => {
    expect(adaptiveMaintenance([], [], today)).toBeNull();
    const logs = [log("a", today, { kj: 8000 }), log("b", addDaysISO(today, -1), { kj: 8000 })];
    expect(adaptiveMaintenance(logs, [], today)).toBeNull();
  });

  it("leaves partial days out of the intake average and lowers confidence", () => {
    const dates = lastNDates(21, today);
    const logs = dates.map((d, i) => log(`l${i}`, d, { kj: i < 14 ? 8000 : 2000 }));
    for (let i = 14; i < 21; i++) logs.push(log(`p${i}`, dates[i], { kj: 1000, meal: "snack" }));
    const weights: WeightEntry[] = [
      { id: "w1", date: dates[0], weightKg: 80, createdAt: 1, updatedAt: 1 },
      { id: "w2", date: dates[10], weightKg: 79.7, createdAt: 1, updatedAt: 1 },
      { id: "w3", date: dates[20], weightKg: 79.4, createdAt: 1, updatedAt: 1 },
    ];
    const est = adaptiveMaintenance(logs, weights, today, { targetKj: 8400 });
    expect(est).not.toBeNull();
    expect(est!.completeDays).toBe(14);
    expect(est!.partialDays).toBe(7);
    expect(est!.loggedDays).toBe(21);
    expect(est!.avgIntakeKj).toBe(8000); // partial 3 000 kJ days excluded
    expect(est!.coverage).toBeCloseTo(14 / 21, 5);
    expect(est!.confidence).toBe("medium"); // coverage below 0.7

    // Fewer than 5 complete days is not enough to estimate, even if 21 days were logged.
    const tokenLogs = dates.map((d, i) => log(`t${i}`, d, { kj: 2000 }));
    expect(adaptiveMaintenance(tokenLogs, weights, today, { targetKj: 8400 })).toBeNull();
  });

  it("flags high confidence only when enough full days cover the window", () => {
    const dates = lastNDates(21, today);
    const logs = dates.map((d, i) => log(`l${i}`, d, { kj: i < 16 ? 8000 : 2500 }));
    const weights: WeightEntry[] = [
      { id: "w1", date: dates[0], weightKg: 80, createdAt: 1, updatedAt: 1 },
      { id: "w2", date: dates[10], weightKg: 79.7, createdAt: 1, updatedAt: 1 },
      { id: "w3", date: dates[20], weightKg: 79.4, createdAt: 1, updatedAt: 1 },
    ];
    const est = adaptiveMaintenance(logs, weights, today, { targetKj: 8400 });
    expect(est).not.toBeNull();
    expect(est!.completeDays).toBe(16);
    expect(est!.partialDays).toBe(5);
    expect(est!.avgIntakeKj).toBe(8000);
    expect(est!.confidence).toBe("high");
  });

  it("sets the complete-day threshold from the target, clamped", () => {
    expect(isCompleteLoggingDay(4200, 8400)).toBe(true);
    expect(isCompleteLoggingDay(4199, 8400)).toBe(false);
    expect(isCompleteLoggingDay(2500, 2000)).toBe(true); // floor 2 500
    expect(isCompleteLoggingDay(2499, 2000)).toBe(false);
    expect(isCompleteLoggingDay(6999, 20000)).toBe(false); // ceiling 7 000
    expect(isCompleteLoggingDay(7000, 20000)).toBe(true);
    expect(isCompleteLoggingDay(4200, NaN)).toBe(true); // falls back to 8 400
  });

  it("estimates maintenance from intake and weight trend", () => {
    const dates = lastNDates(21, today);
    const logs = dates.map((d, i) => log(`l${i}`, d, { kj: 8000 }));
    const weights: WeightEntry[] = [
      { id: "w1", date: dates[0], weightKg: 80, createdAt: 1, updatedAt: 1 },
      { id: "w2", date: dates[10], weightKg: 79.7, createdAt: 1, updatedAt: 1 },
      { id: "w3", date: dates[20], weightKg: 79.4, createdAt: 1, updatedAt: 1 },
    ];
    const est = adaptiveMaintenance(logs, weights, today);
    expect(est).not.toBeNull();
    expect(est!.avgIntakeKj).toBe(8000);
    expect(est!.weightRateKgPerWeek).toBeLessThan(-0.15);
    // Losing weight on 8 000 kJ means maintenance is higher than intake.
    expect(est!.kj).toBeGreaterThan(8500);
    expect(est!.kj).toBeLessThan(9500);
    expect(est!.confidence).toBe("high");
  });
});
