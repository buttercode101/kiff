import { describe, expect, it } from "vitest";
import {
  dedupeWeightsByDate,
  energyByDay,
  loggingStreak,
  smoothWeights,
  waterByDay,
  waterGoalStreak,
  weightStats,
} from "@/lib/trend";
import type { FoodLog, WaterLog, WeightEntry } from "@/lib/types";

function w(id: string, date: string, weightKg: number, updatedAt = 1): WeightEntry {
  return { id, date, weightKg, createdAt: updatedAt, updatedAt };
}

function water(id: string, date: string, amountMl: number): WaterLog {
  return { id, date, amountMl, createdAt: 1, updatedAt: 1 };
}

function log(id: string, date: string, kj: number, meal: FoodLog["meal"] = "lunch"): FoodLog {
  return {
    id,
    date,
    meal,
    name: "Test food",
    grams: 100,
    kj,
    protein: 10,
    carbs: 20,
    fat: 5,
    createdAt: 1,
    updatedAt: 1,
  };
}

describe("weight smoothing", () => {
  it("keeps the latest entry per date and ignores deleted", () => {
    const list = [
      w("1", "2026-12-01", 80, 1),
      w("2", "2026-12-01", 79.5, 5),
      w("3", "2026-12-02", 79, 2),
      { ...w("4", "2026-12-03", 70), deleted: true },
    ];
    expect(dedupeWeightsByDate(list).map((e) => e.weightKg)).toEqual([79.5, 79]);
  });

  it("interpolates across gaps and smooths with an EWMA", () => {
    const smoothed = smoothWeights([w("1", "2026-12-01", 80), w("2", "2026-12-03", 78)]);
    expect(smoothed).toHaveLength(2);
    expect(smoothed[0]).toEqual({ date: "2026-12-01", weightKg: 80, trendKg: 80 });
    // Day 2 interpolates to 79 → trend 0.2*79 + 0.8*80 = 79.8 → day 3: 0.2*78 + 0.8*79.8 = 79.44
    expect(smoothed[1].weightKg).toBe(78);
    expect(smoothed[1].trendKg).toBeCloseTo(79.44, 5);
  });

  it("is empty for no data and returns the single point for one entry", () => {
    expect(smoothWeights([])).toEqual([]);
    expect(smoothWeights([w("1", "2026-12-01", 70)])).toEqual([{ date: "2026-12-01", weightKg: 70, trendKg: 70 }]);
  });
});

describe("weightStats", () => {
  it("computes latest, trend, change and weekly pace", () => {
    const entries = [w("1", "2026-12-01", 80), w("2", "2026-12-08", 79), w("3", "2026-12-15", 78)];
    const stats = weightStats(entries);
    expect(stats.count).toBe(3);
    expect(stats.latest).toBe(78);
    expect(stats.latestDate).toBe("2026-12-15");
    expect(stats.first).toBe(80);
    expect(stats.firstDate).toBe("2026-12-01");
    expect(stats.trend).not.toBeNull();
    expect(stats.trend!).toBeLessThan(80);
    expect(stats.trend!).toBeGreaterThan(78);
    expect(stats.change!).toBeLessThan(0);
    expect(stats.weeklyRate!).toBeLessThan(0);
    expect(stats.min).toBe(78);
    expect(stats.max).toBe(80);
  });

  it("reports nulls with no entries", () => {
    const s = weightStats([]);
    expect(s.count).toBe(0);
    expect(s.latest).toBeNull();
    expect(s.trend).toBeNull();
    expect(s.weeklyRate).toBeNull();
  });

  it("has no weekly pace for a single weigh-in", () => {
    const s = weightStats([w("1", "2026-12-01", 70)]);
    expect(s.count).toBe(1);
    expect(s.weeklyRate).toBeNull();
    expect(s.change).toBe(0);
  });
});

describe("streaks", () => {
  it("counts consecutive water goal days and doesn't break an in-progress today", () => {
    const goal = 2000;
    const logs = [
      water("1", "2026-12-01", 2000),
      water("2", "2026-12-02", 2500),
      water("3", "2026-12-03", 2100),
      water("4", "2026-12-04", 500), // today, still in progress
    ];
    expect(waterGoalStreak(logs, goal, "2026-12-04")).toBe(3);
    expect(waterGoalStreak(logs, goal, "2026-12-03")).toBe(3);
    // Gap breaks the streak.
    expect(waterGoalStreak([water("1", "2026-12-01", 2000), water("2", "2026-12-03", 2000)], goal, "2026-12-03")).toBe(1);
    expect(waterGoalStreak(logs, 0, "2026-12-03")).toBe(0);
  });

  it("counts consecutive food logging days", () => {
    const logs = [log("1", "2026-12-01", 1000), log("2", "2026-12-02", 1000), log("3", "2026-12-04", 1000)];
    expect(loggingStreak(logs, "2026-12-04")).toBe(1);
    expect(loggingStreak(logs, "2026-12-03")).toBe(2); // today empty → counts yesterday's streak
    expect(loggingStreak([log("1", "2026-12-01", 0), { ...log("2", "2026-12-02", 0), deleted: true }], "2026-12-02")).toBe(1);
  });
});

describe("daily aggregations", () => {
  it("aggregates energy and macros per day, ignoring deleted and out-of-range", () => {
    const dates = ["2026-12-01", "2026-12-02"];
    const logs = [
      log("1", "2026-12-01", 1000),
      log("2", "2026-12-01", 500, "dinner"),
      { ...log("3", "2026-12-01", 9999), deleted: true },
      log("4", "2026-12-03", 800),
    ];
    const out = energyByDay(logs, dates);
    expect(out[0]).toMatchObject({ date: "2026-12-01", kj: 1500, count: 2, protein: 20 });
    expect(out[1]).toMatchObject({ date: "2026-12-02", kj: 0, count: 0 });
  });

  it("aggregates water per day, ignoring deleted", () => {
    const dates = ["2026-12-01", "2026-12-02", "2026-12-03"];
    const waters = [
      water("1", "2026-12-01", 250),
      water("2", "2026-12-01", 500),
      { ...water("3", "2026-12-01", 5000), deleted: true },
      water("4", "2026-12-03", 1000),
    ];
    expect(waterByDay(waters, dates)).toEqual([
      { date: "2026-12-01", ml: 750 },
      { date: "2026-12-02", ml: 0 },
      { date: "2026-12-03", ml: 1000 },
    ]);
  });
});
