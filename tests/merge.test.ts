import { describe, expect, it } from "vitest";
import { assertSnapshot, mergeSettings, mergeSnapshots } from "@/lib/merge";
import { parseSnapshot } from "@/lib/validation";
import { defaultSnapshot, defaultSettings, normaliseSnapshot } from "@/lib/snapshot";
import type { KiffSnapshot, WaterLog } from "@/lib/types";

function water(id: string, updatedAt: number, amountMl: number, deleted = false): WaterLog {
  return { id, date: "2026-12-01", amountMl, createdAt: updatedAt, updatedAt, deleted };
}

describe("mergeSnapshots (last-write-wins, record level)", () => {
  it("is commutative for distinct records and unions them", () => {
    const a = defaultSnapshot();
    const b = defaultSnapshot();
    a.waters = [water("1", 10, 250)];
    b.waters = [water("2", 20, 500)];
    const ab = mergeSnapshots(a, b);
    const ba = mergeSnapshots(b, a);
    expect(ab.waters.map((w) => w.id)).toEqual(["1", "2"]);
    expect(ba.waters.map((w) => w.id)).toEqual(["1", "2"]);
  });

  it("keeps the newer edit and lets local win an exact tie", () => {
    const remote = defaultSnapshot();
    const local = defaultSnapshot();
    remote.waters = [water("1", 10, 250), water("2", 50, 800)];
    local.waters = [water("1", 20, 500), water("2", 50, 200)];
    const merged = mergeSnapshots(remote, local);
    const byId = Object.fromEntries(merged.waters.map((w) => [w.id, w]));
    expect(byId["1"].amountMl).toBe(500);
    expect(byId["2"].amountMl).toBe(200);
  });

  it("propagates soft deletes like any other newer record", () => {
    const remote = defaultSnapshot();
    const local = defaultSnapshot();
    remote.waters = [water("1", 10, 250)];
    local.waters = [water("1", 99, 250, true)];
    const merged = mergeSnapshots(remote, local);
    expect(merged.waters.find((w) => w.id === "1")?.deleted).toBe(true);

    // An older delete must NOT beat a newer local edit.
    const oldDelete = mergeSnapshots(
      { ...defaultSnapshot(), waters: [water("1", 10, 250)] },
      { ...defaultSnapshot(), waters: [water("1", 5, 250, true)] },
    );
    expect(oldDelete.waters.find((w) => w.id === "1")?.deleted).not.toBe(true);
  });

  it("is idempotent", () => {
    const a = defaultSnapshot();
    a.waters = [water("1", 10, 250), water("2", 20, 500)];
    a.logs = [
      { id: "l1", date: "2026-12-01", meal: "lunch", name: "Pap", grams: 200, kj: 560, protein: 4, carbs: 29, fat: 1, createdAt: 5, updatedAt: 5 },
    ];
    const once = mergeSnapshots(a, a);
    expect(mergeSnapshots(once, once)).toEqual(once);
  });

  it("skips malformed records and tolerates missing arrays", () => {
    const a = { ...defaultSnapshot(), waters: undefined as unknown as WaterLog[] };
    const b = { ...defaultSnapshot(), waters: [null as unknown as WaterLog, water("ok", 1, 100)] };
    const merged = mergeSnapshots(a, b);
    expect(merged.waters.map((w) => w.id)).toEqual(["ok"]);
  });

  it("merges settings by newest updatedAt, keeping nested targets/unlock intact", () => {
    const older = defaultSettings();
    older.updatedAt = 10;
    older.name = "Old";
    older.targets = { ...older.targets, energyKj: 7000 };
    older.unlock = { waterHoops: true, littleFishy: false, omNomCount: 3, ringTossPlays: 1 };

    const newer = defaultSettings();
    newer.updatedAt = 20;
    newer.name = "New";
    newer.targets = { ...newer.targets, waterMl: 3000 };
    newer.unlock = { waterHoops: false, littleFishy: true, omNomCount: 5, ringTossPlays: 2 };

    const m = mergeSettings(older, newer);
    expect(m.name).toBe("New");
    expect(m.targets.waterMl).toBe(3000);
    expect(m.unlock.littleFishy).toBe(true);
    expect(m.unlock.omNomCount).toBe(5);
    // Targets from the old record fill any holes in a partial newer record.
    const partial = { ...defaultSettings(), updatedAt: 30, targets: { energyKj: 9000 } as never };
    expect(mergeSettings(older, partial).targets.waterMl).toBe(older.targets.waterMl);
  });
});

describe("snapshot normalisation and validation", () => {
  it("fills defaults for an empty or old snapshot", () => {
    const n = normaliseSnapshot(null);
    expect(n.version).toBe(1);
    expect(n.settings.energyUnit).toBe("kJ");
    expect(n.settings.targets.energyKj).toBe(8400);
    expect(n.logs).toEqual([]);

    const old = normaliseSnapshot({ settings: { name: "Boetie" } as never });
    expect(old.settings.name).toBe("Boetie");
    expect(old.settings.waterLocked).toBe(false);
    expect(old.settings.unlock).toEqual(defaultSettings().unlock);
  });

  it("drops non-array collections gracefully", () => {
    const n = normaliseSnapshot({ logs: "nope" as never, bps: undefined as never });
    expect(n.logs).toEqual([]);
    expect(n.bps).toEqual([]);
  });

  it("assertSnapshot rejects garbage and accepts a real snapshot", () => {
    expect(() => assertSnapshot(null)).toThrow();
    expect(() => assertSnapshot("string")).toThrow();
    expect(() => assertSnapshot({})).toThrow(/settings/i);
    expect(() => assertSnapshot({ settings: {} })).toThrow(/targets/i);
    expect(() => assertSnapshot({ settings: defaultSettings(), logs: {} })).toThrow(/array/i);

    const snap = defaultSnapshot();
    const out = assertSnapshot(JSON.parse(JSON.stringify(snap)) as unknown);
    expect(out.version).toBe(1);
    expect(out.logs).toEqual([]);
    expect(out.settings.targets.energyKj).toBe(8400);
  });

  it("rejects malformed JSON and deeply invalid records", () => {
    expect(() => parseSnapshot(JSON.parse("{not json"))).toThrow();
    expect(() => parseSnapshot([])).toThrow(/object/i);
    expect(() => parseSnapshot({ ...defaultSnapshot(), logs: "nope" })).toThrow(/array/i);

    const base = defaultSnapshot();
    const badLog = {
      id: "l1",
      date: "2026-02-30",
      meal: "lunch",
      name: "Pap",
      grams: 200,
      kj: 500,
      protein: 4,
      carbs: 25,
      fat: 1,
      createdAt: 1,
      updatedAt: 1,
    };
    expect(() => parseSnapshot({ ...base, logs: [badLog] })).toThrow(/real date/i);

    const goodLog = { ...badLog, date: "2026-02-28" };
    expect(() => parseSnapshot({ ...base, logs: [{ ...goodLog, kj: -10 }] })).toThrow(/kj/i);
    expect(() => parseSnapshot({ ...base, logs: [{ ...goodLog, meal: "brunch" }] })).toThrow();
    expect(() => parseSnapshot({ ...base, logs: [{ ...goodLog, grams: Number.NaN }] })).toThrow();
    expect(() => parseSnapshot({ ...base, logs: [{ ...goodLog, id: "" }] })).toThrow(/id/i);

    const badBp = {
      id: "b1",
      date: "2026-12-01",
      time: "08:00",
      systolic: 80,
      diastolic: 90,
      meds: false,
      createdAt: 1,
      updatedAt: 1,
    };
    expect(() => parseSnapshot({ ...base, bps: [badBp] })).toThrow(/diastolic/i);
    expect(() => parseSnapshot({ ...base, bps: [{ ...badBp, systolic: 80, diastolic: 50, time: "25:99" }] })).toThrow(/HH:MM/);

    const badWeight = { id: "w1", date: "2026-12-01", weightKg: 5, createdAt: 1, updatedAt: 1 };
    expect(() => parseSnapshot({ ...base, weights: [badWeight] })).toThrow(/weightKg/);
    expect(() => parseSnapshot({ ...base, waters: [{ id: "x", date: "2026-12-01", amountMl: 0, createdAt: 1, updatedAt: 1 }] })).toThrow(/amountMl/);
    expect(() => parseSnapshot({ ...base, settings: { ...base.settings, energyUnit: "joules" } })).toThrow();
    expect(() => parseSnapshot({ ...base, settings: { ...base.settings, targets: { ...base.settings.targets, energyKj: -1 } } })).toThrow();
  });

  it("strips unknown keys and fills settings defaults on valid snapshots", () => {
    const base = defaultSnapshot();
    const snap = {
      ...base,
      extraTopLevel: "ignore me",
      settings: { targets: { energyKj: 7000 } },
      waters: [{ id: "w1", date: "2026-12-01", amountMl: 250, createdAt: 1, updatedAt: 1, sneaky: true }],
    };
    const out = parseSnapshot(snap);
    expect(out.settings.targets.energyKj).toBe(7000);
    expect(out.settings.targets.waterMl).toBe(base.settings.targets.waterMl);
    expect(out.settings.energyUnit).toBe("kJ");
    expect(out.settings.unlock).toEqual(defaultSettings().unlock);
    expect(out.waters[0].amountMl).toBe(250);
    expect("sneaky" in out.waters[0]).toBe(false);
    expect("extraTopLevel" in out).toBe(false);
  });

  it("defaultSnapshot returns fresh objects each time", () => {
    const a: KiffSnapshot = defaultSnapshot();
    a.settings.targets.energyKj = 1;
    expect(defaultSnapshot().settings.targets.energyKj).toBe(8400);
  });
});
