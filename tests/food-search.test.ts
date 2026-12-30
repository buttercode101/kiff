import { describe, expect, it } from "vitest";
import {
  allFoods,
  candidateToFood,
  findFoodByBarcode,
  findFoodById,
  searchFoods,
} from "@/lib/food-search";
import { SEED_FOODS } from "@/data/foods";
import type { FoodItem } from "@/lib/types";

function custom(partial: Partial<FoodItem> & { id: string }): FoodItem {
  return {
    name: "My food",
    category: "classics",
    kj: 500,
    protein: 5,
    carbs: 20,
    fat: 3,
    servingG: 100,
    servingLabel: "1 serving",
    custom: true,
    updatedAt: 1,
    ...partial,
  };
}

describe("SA seed food database", () => {
  it("has a broad SA pantry", () => {
    expect(SEED_FOODS.length).toBeGreaterThanOrEqual(120);
    const names = SEED_FOODS.map((f) => f.name.toLowerCase()).join(" | ");
    for (const term of ["pap", "wors", "bunny chow", "biltong", "koeksister", "chakalaka", "rooibos", "mielie"]) {
      expect(names).toContain(term);
    }
  });

  it("has unique ids and sane nutrition ranges", () => {
    const ids = new Set(SEED_FOODS.map((f) => f.id));
    expect(ids.size).toBe(SEED_FOODS.length);
    for (const f of SEED_FOODS) {
      expect(f.kj, f.name).toBeGreaterThanOrEqual(0);
      expect(f.protein, f.name).toBeGreaterThanOrEqual(0);
      expect(f.carbs, f.name).toBeGreaterThanOrEqual(0);
      expect(f.fat, f.name).toBeGreaterThanOrEqual(0);
    }
  });

  it("includes across-the-board categories including street food and branded", () => {
    const cats = new Set(SEED_FOODS.map((f) => f.category));
    for (const c of ["staples", "braai", "street", "classics", "branded", "drinks", "snacks"]) {
      expect(cats.has(c as never), c).toBe(true);
    }
  });
});

describe("searchFoods", () => {
  const mine = [custom({ id: "my-1", name: "Gogo's Sunday Chicken Curry", barcode: "1234567890123" })];

  it("finds SA foods by fuzzy prefix and token", () => {
    const res = searchFoods("bunny", { custom: [] });
    expect(res[0].name.toLowerCase()).toContain("bunny chow");
    expect(searchFoods("wors", { custom: [] }).some((f) => /wors/i.test(f.name))).toBe(true);
    expect(searchFoods("chakalaka", { custom: [] }).length).toBeGreaterThan(0);
    expect(searchFoods("gogo", { custom: mine })[0]?.id).toBe("my-1");
  });

  it("is diacritic and case insensitive", () => {
    expect(searchFoods("KOEKSISTER", { custom: [] }).length).toBeGreaterThan(0);
    expect(searchFoods("café", { custom: [] })).toEqual(searchFoods("cafe", { custom: [] }));
  });

  it("includes custom foods and lets them win id clashes", () => {
    const clash = custom({ id: SEED_FOODS[0].id, name: "My own pap", kj: 999 });
    const all = allFoods([clash]);
    expect(all.filter((f) => f.id === SEED_FOODS[0].id)).toHaveLength(1);
    expect(findFoodById(SEED_FOODS[0].id, [clash])?.name).toBe("My own pap");
    expect(findFoodById(SEED_FOODS[0].id, [])?.name).toBe(SEED_FOODS[0].name);
  });

  it("ignores soft-deleted custom foods", () => {
    const gone = custom({ id: "my-1", name: "Deleted Food", deleted: true });
    expect(allFoods([gone]).some((f) => f.id === "my-1")).toBe(false);
    expect(searchFoods("Deleted Food", { custom: [gone] })).toEqual([]);
  });

  it("filters by category and favourites, ranking favourites first", () => {
    const drinks = searchFoods("", { custom: [], category: "drinks", limit: 200 });
    expect(drinks.length).toBeGreaterThan(0);
    expect(drinks.every((f) => f.category === "drinks")).toBe(true);

    const favId = SEED_FOODS[SEED_FOODS.length - 1].id;
    const favs = searchFoods("", { custom: [], category: "favourites", favourites: [favId] });
    expect(favs.map((f) => f.id)).toEqual([favId]);

    const ranked = searchFoods("", { custom: [], favourites: [favId], limit: 5 });
    expect(ranked[0].id).toBe(favId);
  });

  it("handles empty queries, no-match and limits", () => {
    expect(searchFoods("", { custom: [], limit: 7 })).toHaveLength(7);
    expect(searchFoods("zzzzznotafood", { custom: [] })).toEqual([]);
    expect(searchFoods("pap", { custom: [], limit: 3 }).length).toBeLessThanOrEqual(3);
  });

  it("ranks an exact name match first", () => {
    const res = searchFoods("Pap, soft (maize porridge)", { custom: [] });
    expect(res[0].name).toBe("Pap, soft (maize porridge)");
  });
});

describe("barcodes and Open Food Facts candidates", () => {
  it("finds seeded barcoded products and custom barcodes", () => {
    const coke = findFoodByBarcode("5449000000453", []);
    expect(coke?.name).toMatch(/Coca-Cola/);
    expect(findFoodByBarcode(" 5449000000453 ", [])?.id).toBe(coke?.id);
    expect(findFoodByBarcode("0000000000000", [])).toBeUndefined();
    expect(findFoodByBarcode("", [])).toBeUndefined();

    const mine = custom({ id: "my-b", name: "My Cereal", barcode: "9999999999999" });
    expect(findFoodByBarcode("9999999999999", [mine])?.name).toBe("My Cereal");
    expect(findFoodByBarcode("9999999999999", [{ ...mine, deleted: true }])).toBeUndefined();
  });

  it("converts an OFF candidate into a clean local food", () => {
    const f = candidateToFood(
      {
        name: "  Oats  ",
        brand: "Jungle",
        barcode: "6001234567890",
        kj: -5,
        protein: 12.3,
        carbs: 60,
        fat: 7,
        fibre: 9,
        servingG: 0,
        servingLabel: "",
      },
      "off-1",
      123,
    );
    expect(f).toMatchObject({
      id: "off-1",
      name: "  Oats  ",
      brand: "Jungle",
      category: "branded",
      kj: 0,
      protein: 12.3,
      servingG: 100,
      servingLabel: "1 serving",
      barcode: "6001234567890",
      custom: true,
      updatedAt: 123,
    });
  });
});
