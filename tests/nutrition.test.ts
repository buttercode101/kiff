import { describe, expect, it } from "vitest";
import {
  ACTIVITY_FACTORS,
  bmrKj,
  macroPercentages,
  overTargetLine,
  suggestTargets,
  tdeeKj,
  type TargetInput,
} from "@/lib/nutrition";

const base: TargetInput = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 70,
  activity: "light",
  goal: "maintain",
};

describe("Mifflin–St Jeor", () => {
  it("matches the textbook formula converted to kJ", () => {
    // 10*70 + 6.25*165 - 5*30 - 161 = 1420.25 kcal
    expect(bmrKj(base)).toBeCloseTo(1420.25 * 4.184, 6);
    expect(bmrKj({ ...base, sex: "male" })).toBeCloseTo((700 + 1031.25 - 150 + 5) * 4.184, 6);
  });

  it("multiplies by activity factor", () => {
    expect(tdeeKj(base)).toBeCloseTo(bmrKj(base) * ACTIVITY_FACTORS.light.factor, 6);
  });
});

describe("suggestTargets", () => {
  it("returns realistic integer-ish targets", () => {
    const t = suggestTargets(base);
    expect(t.energyKj).toBeGreaterThan(4200);
    expect(t.energyKj % 10).toBe(0);
    expect(t.proteinG).toBeGreaterThanOrEqual(45);
    expect(t.carbsG).toBeGreaterThanOrEqual(50);
    expect(t.fatG).toBeGreaterThanOrEqual(30);
    expect(t.waterMl % 50).toBe(0);
    expect(t.waterMl).toBeGreaterThanOrEqual(1500);
    expect(t.weightKg).toBe(70);
  });

  it("keeps a lose goal at or above BMR (never an extreme deficit)", () => {
    const lose = suggestTargets({ ...base, goal: "lose" });
    const tdee = tdeeKj(base);
    const bmr = bmrKj(base);
    expect(lose.energyKj).toBeGreaterThanOrEqual(Math.round(bmr / 10) * 10 - 10);
    expect(lose.energyKj).toBeLessThanOrEqual(Math.round(tdee / 10) * 10);
  });

  it("adds a surplus for gain and matches TDEE for maintain", () => {
    const gain = suggestTargets({ ...base, goal: "gain" });
    const maintain = suggestTargets({ ...base, goal: "maintain" });
    const tdee = tdeeKj(base);
    expect(gain.energyKj).toBeGreaterThan(maintain.energyKj);
    expect(Math.abs(maintain.energyKj - tdee)).toBeLessThanOrEqual(10);
    expect(gain.energyKj - tdee).toBeGreaterThan(1000);
  });

  it("clamps extreme inputs", () => {
    const tiny = suggestTargets({ ...base, weightKg: 35, heightCm: 120, age: 80, activity: "low", goal: "lose" });
    expect(tiny.energyKj).toBeGreaterThanOrEqual(4200);
    expect(tiny.waterMl).toBe(1500);
    const huge = suggestTargets({ ...base, weightKg: 250, heightCm: 210, activity: "high", goal: "gain" });
    expect(huge.energyKj).toBeLessThanOrEqual(20000);
    expect(huge.waterMl).toBeLessThanOrEqual(4000);
    expect(huge.proteinG).toBeLessThanOrEqual(220);
  });
});

describe("macros and copy", () => {
  it("calculates macro percentages from kJ factors", () => {
    const pct = macroPercentages({ proteinG: 100, carbsG: 250, fatG: 70 });
    // 1700 + 4250 + 2590 = 8540
    expect(pct.protein).toBe(Math.round((1700 / 8540) * 100));
    expect(pct.carbs).toBe(Math.round((4250 / 8540) * 100));
    expect(pct.fat).toBe(Math.round((2590 / 8540) * 100));
    expect(pct.protein + pct.carbs + pct.fat).toBeGreaterThanOrEqual(99);
  });

  it("handles zero targets without NaN", () => {
    expect(macroPercentages({ proteinG: 0, carbsG: 0, fatG: 0 })).toEqual({ protein: 0, carbs: 0, fat: 0 });
  });

  it("over-target copy is kind, not shame-based", () => {
    const line = overTargetLine(500, "kJ");
    expect(line).toContain("Over by 500 kJ");
    expect(line.toLowerCase()).toContain("doesn't define the week");
    expect(overTargetLine(836.8, "kcal")).toContain("Over by 200 kcal");
  });
});
