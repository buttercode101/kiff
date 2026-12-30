import { describe, expect, it } from "vitest";
import {
  KJ_PER_KCAL,
  formatEnergy,
  formatEnergyValue,
  formatGrams,
  formatMl,
  formatWeight,
  fromKj,
  groupNumber,
  kcalToKj,
  kjToKcal,
  round1,
  scaleFood,
  toKj,
} from "@/lib/units";

describe("energy conversions", () => {
  it("uses 4.184 kJ per kcal", () => {
    expect(KJ_PER_KCAL).toBe(4.184);
    expect(kjToKcal(4184)).toBeCloseTo(1000, 6);
    expect(kcalToKj(100)).toBeCloseTo(418.4, 6);
  });

  it("round-trips through the user's unit", () => {
    expect(toKj(500, "kcal")).toBeCloseTo(2092, 6);
    expect(toKj(2092, "kJ")).toBe(2092);
    expect(fromKj(2092, "kj" as "kJ")).toBe(2092);
    expect(fromKj(2092, "kcal")).toBeCloseTo(500, 1);
  });
});

describe("formatting", () => {
  it("groups thousands with non-breaking spaces", () => {
    expect(groupNumber(8400)).toBe("8\u00a0400");
    expect(groupNumber(1234567)).toBe("1\u00a0234\u00a0567");
    expect(groupNumber(-1234)).toBe("\u22121\u00a0234");
    expect(groupNumber(12.345, 1)).toBe("12.3");
  });

  it("formats kJ to the nearest 10 and kcal to the nearest whole", () => {
    expect(formatEnergy(8404, "kJ")).toBe("8\u00a0400 kJ");
    expect(formatEnergy(8396, "kJ")).toBe("8\u00a0400 kJ");
    expect(formatEnergy(8400, "kcal")).toBe("2\u00a0008 kcal");
    expect(formatEnergy(8400, "kcal", { withUnit: false })).toBe("2\u00a0008");
    expect(formatEnergy(0, "kJ")).toBe("0 kJ");
  });

  it("energy values for inputs are plain digits", () => {
    expect(formatEnergyValue(8400, "kJ")).toBe("8400");
    expect(formatEnergyValue(4184, "kcal")).toBe("1000");
  });

  it("formats ml, litres, weights and grams", () => {
    expect(formatMl(250)).toBe("250 ml");
    expect(formatMl(1000)).toBe("1 L");
    expect(formatMl(1500)).toBe("1.5 L");
    expect(formatMl(1250)).toBe("1.25 L");
    expect(formatMl(2000)).toBe("2 L");
    expect(formatWeight(72.36)).toBe("72.4 kg");
    expect(formatGrams(150)).toBe("150 g");
    expect(formatGrams(12.34)).toBe("12.3 g");
    expect(formatGrams(99.9)).toBe("99.9 g");
  });
});

describe("portion scaling", () => {
  it("scales per-100 g values", () => {
    const t = scaleFood({ kj: 500, protein: 10, carbs: 20, fat: 2, fibre: 3 }, 250);
    expect(t.kj).toBe(1250);
    expect(t.protein).toBe(25);
    expect(t.carbs).toBe(50);
    expect(t.fat).toBe(5);
    expect(t.fibre).toBe(7.5);
  });

  it("handles zero grams and missing fibre", () => {
    const t = scaleFood({ kj: 500, protein: 10, carbs: 20, fat: 2 }, 0);
    expect(t).toEqual({ kj: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 });
  });

  it("rounds to one decimal", () => {
    expect(round1(72.36)).toBe(72.4);
    expect(round1(72.34)).toBe(72.3);
  });
});
