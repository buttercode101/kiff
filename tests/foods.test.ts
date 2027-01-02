import { describe, expect, it } from "vitest";
import { SEED_BY_ID, SEED_FOODS } from "@/data/foods";

const ALCOHOL = /beer|lager|wine|cider|alcohol|gin|vodka|whisky|whiskey|brandy|rum\b/i;

describe("SA food database consistency", () => {
  it("keeps the curated seed table complete", () => {
    expect(SEED_FOODS.length).toBeGreaterThanOrEqual(120);
    expect(SEED_BY_ID.get("sa-chakalaka")).toBeTruthy();
    expect(SEED_BY_ID.get("sa-pilchards-tin")).toBeTruthy();
    expect(SEED_BY_ID.get("sa-cheese-tomato-sandwich")).toBeTruthy();
  });

  it("has every non-alcohol entry's energy within a sensible margin of its macros", () => {
    // 17 kJ/g protein & carbs, 37 kJ/g fat (Atwater). Fibre and rounding
    // explain small differences, but a big gap means a data-entry error.
    const failures: string[] = [];
    for (const food of SEED_FOODS) {
      if (ALCOHOL.test(food.name) || ALCOHOL.test(food.id)) continue; // alcohol contributes energy not listed as a macro
      const derived = food.protein * 17 + food.carbs * 17 + food.fat * 37;
      if (derived < 50) continue; // near-zero items (black coffee, water) are noise
      const diff = Math.abs(food.kj - derived);
      const tolerance = Math.max(30, derived * 0.12);
      if (diff > tolerance) {
        failures.push(`${food.id}: kj ${food.kj} vs macros ${Math.round(derived)} (${Math.round((diff / derived) * 100)}% off)`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("has the reviewed corrected energy values", () => {
    expect(SEED_BY_ID.get("sa-chakalaka")!.kj).toBe(280);
    expect(SEED_BY_ID.get("sa-pilchards-tin")!.kj).toBe(550);
    expect(SEED_BY_ID.get("sa-cheese-tomato-sandwich")!.kj).toBe(1080);
    expect(SEED_BY_ID.get("sa-lamb-chops")!.kj).toBe(1260);
    expect(SEED_BY_ID.get("sa-kota")!.kj).toBe(1390);
  });
});
