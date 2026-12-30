import { NextResponse } from "next/server";
import type { BarcodeCandidate } from "@/lib/food-search";

export const runtime = "nodejs";

function num(v: unknown): number {
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : NaN;
}

function parseServing(product: Record<string, unknown>): { servingG: number; servingLabel: string } {
  const sq = num(product.serving_quantity);
  const unit = typeof product.serving_quantity_unit === "string" ? product.serving_quantity_unit : "";
  if (Number.isFinite(sq) && sq > 0 && sq <= 5000) {
    const isMl = /ml/i.test(unit);
    const g = isMl ? sq : sq;
    return { servingG: g, servingLabel: `1 serving (${Math.round(g)} ${isMl ? "ml" : "g"})` };
  }
  const servingSize = typeof product.serving_size === "string" ? product.serving_size : "";
  const m = servingSize.match(/(\d+(?:[.,]\d+)?)\s*(ml|g)\b/i);
  if (m) {
    const g = parseFloat(m[1].replace(",", "."));
    if (g > 0 && g <= 5000) {
      return { servingG: g, servingLabel: `1 serving (${Math.round(g)} ${m[2].toLowerCase()})` };
    }
  }
  return { servingG: 100, servingLabel: "100 g" };
}

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const clean = String(code || "").replace(/\D/g, "");
  if (clean.length < 6 || clean.length > 14) {
    return NextResponse.json({ found: false, error: "That doesn't look like a barcode (usually 8–13 digits)." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=code,product_name,product_name_en,generic_name,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,nutrition_data_per`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "KiffHealth/1.0 (South African local-first health tracker; github.com/buttercode101)",
        Accept: "application/json",
      },
      next: { revalidate: 86400 },
    });
    if (res.status === 404) return NextResponse.json({ found: false });
    if (!res.ok) {
      return NextResponse.json(
        { found: false, error: "The barcode book is busy right now. Try again, or add it from the label." },
        { status: 502 },
      );
    }
    const json = (await res.json()) as { status?: number; product?: Record<string, unknown> };
    if (json.status !== 1 || !json.product) return NextResponse.json({ found: false });

    const p = json.product;
    const nutriments = (p.nutriments || {}) as Record<string, unknown>;
    const per = String(p.nutrition_data_per || "100g");
    // Only trust values that are per 100 g / 100 ml.
    if (!/100\s?(g|ml)/i.test(per) && per !== "") {
      return NextResponse.json({ found: false, error: "This product's label isn't per 100 g, so we can't use it reliably." });
    }
    let kj = num(nutriments["energy-kj_100g"]);
    const kcal = num(nutriments["energy-kcal_100g"]);
    if (!Number.isFinite(kj) && Number.isFinite(kcal)) kj = kcal * 4.184;
    if (!Number.isFinite(kj)) kj = num(nutriments["energy_100g"]);
    if (!Number.isFinite(kj) || kj < 0) {
      return NextResponse.json({ found: false, error: "That product has no energy value in the barcode book yet. Add it from the label." });
    }
    const name = String(p.product_name_en || p.product_name || p.generic_name || "").trim();
    if (!name) return NextResponse.json({ found: false });
    const brand = String(p.brands || "").split(",")[0].trim() || undefined;
    const serving = parseServing(p);
    const fibre = num(nutriments.fiber_100g);

    const candidate: BarcodeCandidate = {
      name: name.slice(0, 120),
      brand: brand?.slice(0, 80),
      barcode: clean,
      kj: Math.round(kj),
      protein: Math.max(0, Number.isFinite(num(nutriments.proteins_100g)) ? num(nutriments.proteins_100g) : 0),
      carbs: Math.max(0, Number.isFinite(num(nutriments.carbohydrates_100g)) ? num(nutriments.carbohydrates_100g) : 0),
      fat: Math.max(0, Number.isFinite(num(nutriments.fat_100g)) ? num(nutriments.fat_100g) : 0),
      fibre: Number.isFinite(fibre) && fibre >= 0 ? fibre : undefined,
      servingG: serving.servingG,
      servingLabel: serving.servingLabel,
    };
    return NextResponse.json({ found: true, food: candidate });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        found: false,
        error: aborted
          ? "The barcode book took too long to answer. Try again, or add it from the label."
          : "Couldn't reach the barcode book. Check your connection, or add it from the label.",
      },
      { status: aborted ? 504 : 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}
