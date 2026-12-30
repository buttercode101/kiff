import { describe, expect, it } from "vitest";
import {
  bpInLastDays,
  classifyBp,
  sortBpByTime,
  summariseBp,
  validateReading,
} from "@/lib/bp";
import type { BpEntry } from "@/lib/types";

function entry(partial: Partial<BpEntry> & { id: string }): BpEntry {
  return {
    date: "2026-12-01",
    time: "08:00",
    systolic: 120,
    diastolic: 80,
    pulse: 70,
    meds: false,
    createdAt: 1,
    updatedAt: 1,
    ...partial,
  };
}

describe("classifyBp — home-BP lens", () => {
  it("uses target below 135/85", () => {
    expect(classifyBp(119, 79).key).toBe("target");
    expect(classifyBp(115, 75).key).toBe("target");
    expect(classifyBp(134, 84).key).toBe("elevated");
    expect(classifyBp(120, 75).key).toBe("elevated");
    expect(classifyBp(110, 80).key).toBe("elevated");
  });

  it("flags elevated 120–134 / 80–84", () => {
    expect(classifyBp(120, 80).key).toBe("elevated");
    expect(classifyBp(134, 84).key).toBe("elevated");
    expect(classifyBp(125, 70).key).toBe("elevated");
    expect(classifyBp(115, 82).key).toBe("elevated");
  });

  it("flags high at 135/85 and above (home threshold)", () => {
    expect(classifyBp(135, 84).key).toBe("high");
    expect(classifyBp(130, 85).key).toBe("high");
    expect(classifyBp(140, 90).key).toBe("high");
    expect(classifyBp(179, 119).key).toBe("high");
  });

  it("flags very high at 180/120 and above as urgent", () => {
    expect(classifyBp(180, 80).key).toBe("very-high");
    expect(classifyBp(150, 120).key).toBe("very-high");
    expect(classifyBp(180, 120).urgent).toBe(true);
    expect(classifyBp(179, 119).urgent).toBe(false);
  });

  it("flags low below 90/60", () => {
    expect(classifyBp(89, 70).key).toBe("low");
    expect(classifyBp(100, 59).key).toBe("low");
    expect(classifyBp(90, 60).key).toBe("target");
  });

  it("returns a non-empty summary and short label for every category", () => {
    for (const [s, d] of [
      [180, 120],
      [140, 90],
      [125, 82],
      [115, 75],
      [85, 55],
    ]) {
      const c = classifyBp(s, d);
      expect(c.summary.length).toBeGreaterThan(20);
      expect(c.short.length).toBeGreaterThan(1);
      expect(c.label.length).toBeGreaterThan(3);
    }
  });
});

describe("validateReading", () => {
  it("accepts sensible readings", () => {
    expect(validateReading(120, 80)).toBeNull();
    expect(validateReading(120, 80, 72)).toBeNull();
    expect(validateReading(120, 80, 0)).toBeNull();
  });

  it("rejects non-numeric and out-of-range numbers", () => {
    expect(validateReading(NaN, 80)).toMatch(/needed/i);
    expect(validateReading(120, NaN)).toMatch(/needed/i);
    expect(validateReading(40, 80)).toMatch(/Systolic/i);
    expect(validateReading(310, 80)).toMatch(/Systolic/i);
    expect(validateReading(120, 20)).toMatch(/Diastolic/i);
    expect(validateReading(120, 210)).toMatch(/Diastolic/i);
    expect(validateReading(120, 80, 10)).toMatch(/Pulse/i);
    expect(validateReading(120, 80, 260)).toMatch(/Pulse/i);
  });

  it("rejects diastolic >= systolic", () => {
    expect(validateReading(80, 80)).toMatch(/lower than/i);
    expect(validateReading(80, 90)).toMatch(/lower than/i);
  });
});

describe("summaries and ordering", () => {
  const entries = [
    entry({ id: "a", date: "2026-12-01", time: "08:00", systolic: 120, diastolic: 78, pulse: 70 }),
    entry({ id: "b", date: "2026-12-02", time: "20:00", systolic: 140, diastolic: 90, pulse: 80, meds: true }),
    entry({ id: "c", date: "2026-12-03", time: "07:30", systolic: 185, diastolic: 121, pulse: 95 }),
    entry({ id: "d", date: "2026-12-03", time: "08:00", systolic: 130, diastolic: 85, deleted: true }),
  ];

  it("summarises only live readings", () => {
    const sum = summariseBp(entries);
    expect(sum.count).toBe(3);
    expect(sum.avgSys).toBe(Math.round((120 + 140 + 185) / 3));
    expect(sum.avgDia).toBe(Math.round((78 + 90 + 121) / 3));
    expect(sum.avgPulse).toBe(Math.round((70 + 80 + 95) / 3));
    expect(sum.minSys).toBe(120);
    expect(sum.maxSys).toBe(185);
    expect(sum.onMeds).toBe(1);
    expect(sum.highCount).toBe(2);
    expect(sum.urgentCount).toBe(1);
  });

  it("handles an empty list", () => {
    const sum = summariseBp([]);
    expect(sum.count).toBe(0);
    expect(sum.avgSys).toBeNull();
    expect(sum.avgPulse).toBeNull();
  });

  it("sorts newest first by date then time", () => {
    const sorted = sortBpByTime(entries.filter((e) => !e.deleted));
    expect(sorted.map((e) => e.id)).toEqual(["c", "b", "a"]);
  });

  it("filters to the last N days inclusively", () => {
    const inRange = bpInLastDays(entries, 2, "2026-12-03");
    expect(inRange.map((e) => e.id).sort()).toEqual(["b", "c"]);
    expect(bpInLastDays(entries, 1, "2026-12-03").map((e) => e.id)).toEqual(["c"]);
  });
});
