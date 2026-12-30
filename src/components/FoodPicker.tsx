"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Barcode, Camera, Check, Pencil, Plus, Search, Star, Trash2, X } from "lucide-react";
import { useKiff, newId } from "@/lib/store";
import { Modal, Segmented, ErrorNote } from "./ui";
import { CATEGORY_META, CATEGORY_ORDER, PLATE_GROUPS, SEED_BY_ID } from "@/data/foods";
import { findFoodByBarcode, searchFoods, candidateToFood, type BarcodeCandidate } from "@/lib/food-search";
import { formatEnergy, formatEnergyValue, energyUnitLabel, toKj, scaleFood, formatGrams } from "@/lib/units";
import { playOmNom, playPop } from "@/lib/sounds";
import type { FoodCategory, FoodItem, FoodLog, Meal } from "@/lib/types";
import { formatDateShort } from "@/lib/date";

export const MEALS: { value: Meal; label: string; emoji: string }[] = [
  { value: "breakfast", label: "Breakfast", emoji: "🌅" },
  { value: "lunch", label: "Lunch", emoji: "🥪" },
  { value: "dinner", label: "Dinner", emoji: "🍲" },
  { value: "snack", label: "Snacks", emoji: "🍏" },
];

type PickerTab = "search" | "barcode" | "plate" | "quick" | "custom";
type Source = "search" | "barcode" | "plate" | "quick" | "custom";

interface Selection {
  food: FoodItem;
  source: Source;
  defaultGrams?: number;
}

function mealLabel(m: Meal): string {
  return MEALS.find((x) => x.value === m)?.label ?? m;
}

/* ----------------------------- Camera scanner ----------------------------- */

function CameraScanner({ onDetected, onCancel }: { onDetected: (code: string) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let stopped = false;

    const start = async () => {
      type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
      type DetectorCtor = new (opts?: { formats?: string[] }) => Detector;
      const w = window as unknown as { BarcodeDetector?: DetectorCtor };
      if (!w.BarcodeDetector) {
        setError("This browser can't scan barcodes live. Type the digits under the barcode instead — they're all there.");
        setStarting(false);
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("No camera available here. Type the barcode digits instead.");
        setStarting(false);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        let detector: Detector;
        try {
          detector = new w.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
        } catch {
          detector = new w.BarcodeDetector();
        }
        setStarting(false);
        let busy = false;
        timer = setInterval(async () => {
          if (busy || stopped || !videoRef.current) return;
          busy = true;
          try {
            const codes = await detector.detect(videoRef.current);
            const code = codes.find((c) => /\d{6,14}/.test(c.rawValue.replace(/\D/g, "")))?.rawValue;
            if (code) {
              stopped = true;
              onDetected(code.replace(/\D/g, ""));
            }
          } catch {
            // keep trying silently
          } finally {
            busy = false;
          }
        }, 280);
      } catch {
        setError("Couldn't open the camera. Allow camera access or type the barcode digits instead.");
        setStarting(false);
      }
    };
    void start();
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [onDetected]);

  return (
    <div className="rounded-2xl border-2 border-line bg-paper p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold">{starting ? "Waking up the camera…" : "Point at the barcode"}</p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Close camera
        </button>
      </div>
      {error ? (
        <div className="mt-2">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : (
        <div className="relative mt-2 overflow-hidden rounded-xl border-2 border-line bg-black">
          <video ref={videoRef} muted playsInline className="h-44 w-full object-cover" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-[#ffc83d] shadow-[0_0_0_2px_#17130f]" />
        </div>
      )}
    </div>
  );
}

/* -------------------------------- FoodPicker ------------------------------- */

export default function FoodPicker({
  open,
  onClose,
  date,
  defaultMeal = "breakfast",
  initialTab = "search",
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  defaultMeal?: Meal;
  initialTab?: PickerTab;
}) {
  const foods = useKiff((s) => s.data.foods);
  const favourites = useKiff((s) => s.data.settings.favourites);
  const unit = useKiff((s) => s.data.settings.energyUnit);
  const soundOn = useKiff((s) => s.data.settings.soundOn);
  const logFood = useKiff((s) => s.logFood);
  const saveCustomFood = useKiff((s) => s.saveCustomFood);
  const toggleFavourite = useKiff((s) => s.toggleFavourite);
  const notify = useKiff((s) => s.notify);

  const [tab, setTab] = useState<PickerTab>(initialTab);
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [grams, setGrams] = useState("100");

  // barcode
  const [code, setCode] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupNote, setLookupNote] = useState<string | null>(null);

  // plate
  const [plate, setPlate] = useState<Record<string, { foodId: string; size: "s" | "m" | "l" } | null>>({});

  // quick add
  const [quickName, setQuickName] = useState("");
  const [quickEnergy, setQuickEnergy] = useState("");
  const [quickProtein, setQuickProtein] = useState("");
  const [quickCarbs, setQuickCarbs] = useState("");
  const [quickFat, setQuickFat] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);

  // custom food
  const [editId, setEditId] = useState<string | null>(null);
  const [cfName, setCfName] = useState("");
  const [cfBrand, setCfBrand] = useState("");
  const [cfServingLabel, setCfServingLabel] = useState("1 serving");
  const [cfServingG, setCfServingG] = useState("100");
  const [cfEnergy, setCfEnergy] = useState("");
  const [cfProtein, setCfProtein] = useState("");
  const [cfCarbs, setCfCarbs] = useState("");
  const [cfFat, setCfFat] = useState("");
  const [cfFibre, setCfFibre] = useState("");
  const [cfBarcode, setCfBarcode] = useState("");
  const [cfError, setCfError] = useState<string | null>(null);

  const results = useMemo(
    () => searchFoods(query, { custom: foods, favourites, category }),
    [query, foods, favourites, category],
  );

  const selectFood = (food: FoodItem, source: Source, defaultG = food.servingG || 100) => {
    setSelection({ food, source, defaultGrams: defaultG });
    setGrams(String(Math.round(defaultG * 10) / 10));
    playPop(soundOn);
  };

  // ---- barcode lookup ----
  const lookupBarcode = async (raw: string) => {
    const clean = raw.replace(/\D/g, "");
    setCameraOn(false);
    setLookupNote(null);
    if (clean.length < 6 || clean.length > 14) {
      setLookupError("A barcode is usually 8 to 13 digits. Check the numbers under the lines.");
      return;
    }
    setLookupError(null);
    setCode(clean);
    const local = findFoodByBarcode(clean, foods);
    if (local) {
      setLookupNote("Found it in your local barcode book — works offline.");
      selectFood(local, "barcode");
      return;
    }
    setLookupBusy(true);
    try {
      const res = await fetch(`/api/barcode/${clean}`);
      const json = (await res.json().catch(() => ({}))) as { found?: boolean; food?: BarcodeCandidate; error?: string };
      if (json.found && json.food) {
        const food = candidateToFood(json.food, newId("c"), Date.now());
        saveCustomFood({ ...food, id: food.id });
        setLookupNote("Found in Open Food Facts — saved to My foods so it's instant next time.");
        selectFood(food, "barcode");
      } else {
        setLookupError(json.error || "Not in the barcode book yet. Add it from the label — it takes 20 seconds and helps the next person too.");
      }
    } catch {
      setLookupError("Couldn't reach the barcode book. Check your connection, or add it from the label.");
    } finally {
      setLookupBusy(false);
    }
  };

  // ---- portion ----
  const selectedTotals = selection ? scaleFood(selection.food, Math.max(0, Number(grams) || 0)) : null;

  const addSelection = () => {
    if (!selection || !selectedTotals) return;
    const g = Math.max(1, Number(grams) || 0);
    if (!Number.isFinite(g) || g <= 0 || g > 5000) {
      notify("That portion looks wild. Try between 1 and 5000 g/ml.", "warn");
      return;
    }
    const f = selection.food;
    logFood({
      date,
      meal,
      foodId: f.id,
      name: f.name,
      brand: f.brand,
      grams: g,
      kj: selectedTotals.kj,
      protein: selectedTotals.protein,
      carbs: selectedTotals.carbs,
      fat: selectedTotals.fat,
      fibre: selectedTotals.fibre,
      servingLabel: f.servingLabel,
      source: selection.source,
    });
    const count = useKiff.getState().data.settings.unlock.omNomCount;
    playOmNom(soundOn);
    if (count > 0 && count % 1000 === 0) {
      notify(`om nom nom × ${count}. You absolute machine.`, "good");
    } else {
      notify(`Added: ${f.name} · ${formatEnergy(selectedTotals.kj, unit)}`, "good");
    }
    onClose();
  };

  // ---- plate ----
  const plateTotals = useMemo(() => {
    let kj = 0,
      protein = 0,
      carbs = 0,
      fat = 0,
      fibre = 0,
      gramsTotal = 0;
    const names: string[] = [];
    for (const group of PLATE_GROUPS) {
      const sel = plate[group.key];
      if (!sel) continue;
      const option = group.options.find((o) => o.foodId === sel.foodId);
      const food = SEED_BY_ID.get(sel.foodId);
      if (!option || !food) continue;
      const g = option[sel.size];
      const t = scaleFood(food, g);
      kj += t.kj;
      protein += t.protein;
      carbs += t.carbs;
      fat += t.fat;
      fibre += t.fibre;
      gramsTotal += g;
      names.push(`${option.label} (${group.key === "sauce" ? sel.size.toUpperCase() : Math.round(g) + " g"})`);
    }
    return { kj, protein, carbs, fat, fibre, gramsTotal, names };
  }, [plate]);

  const addPlate = () => {
    if (plateTotals.names.length === 0) {
      notify("Pick at least one thing for the plate.", "warn");
      return;
    }
    logFood({
      date,
      meal,
      name: `Plate: ${plateTotals.names.join(", ")}`,
      grams: Math.round(plateTotals.gramsTotal),
      kj: plateTotals.kj,
      protein: plateTotals.protein,
      carbs: plateTotals.carbs,
      fat: plateTotals.fat,
      fibre: plateTotals.fibre,
      servingLabel: "1 plate",
      source: "plate",
    });
    playOmNom(soundOn);
    notify(`Plate added · ${formatEnergy(plateTotals.kj, unit)}`, "good");
    onClose();
  };

  // ---- quick add ----
  const addQuick = () => {
    const energy = Number(quickEnergy);
    if (!Number.isFinite(energy) || energy <= 0) {
      setQuickError("Give it an energy number — even a rough one is fine.");
      return;
    }
    const p = Math.max(0, Number(quickProtein) || 0);
    const c = Math.max(0, Number(quickCarbs) || 0);
    const f = Math.max(0, Number(quickFat) || 0);
    logFood({
      date,
      meal,
      name: quickName.trim() || "Quick add",
      grams: 0,
      kj: toKj(energy, unit),
      protein: p,
      carbs: c,
      fat: f,
      source: "quick",
    });
    playOmNom(soundOn);
    notify(`Logged: ${quickName.trim() || "Quick add"} · ${formatEnergy(toKj(energy, unit), unit)}`, "good");
    onClose();
  };

  // ---- custom food ----
  const startCustom = (prefill?: Partial<{ barcode: string; name: string }>) => {
    setEditId(null);
    setCfName(prefill?.name ?? "");
    setCfBrand("");
    setCfServingLabel("1 serving");
    setCfServingG("100");
    setCfEnergy("");
    setCfProtein("");
    setCfCarbs("");
    setCfFat("");
    setCfFibre("");
    setCfBarcode(prefill?.barcode ?? "");
    setCfError(null);
    setTab("custom");
  };

  const startEditCustom = (food: FoodItem) => {
    setEditId(food.id);
    setCfName(food.name);
    setCfBrand(food.brand ?? "");
    setCfServingLabel(food.servingLabel || "1 serving");
    setCfServingG(String(food.servingG || 100));
    setCfEnergy(formatEnergyValue(food.kj, unit));
    setCfProtein(String(food.protein));
    setCfCarbs(String(food.carbs));
    setCfFat(String(food.fat));
    setCfFibre(food.fibre !== undefined ? String(food.fibre) : "");
    setCfBarcode(food.barcode ?? "");
    setCfError(null);
    setTab("custom");
  };

  const saveCustom = (mode: "log" | "save") => {
    const name = cfName.trim();
    const energy = Number(cfEnergy);
    const servingG = Number(cfServingG) || 100;
    if (!name) {
      setCfError("What's it called?");
      return;
    }
    if (!Number.isFinite(energy) || energy < 0) {
      setCfError(`Enter the energy per 100 g/ml in ${energyUnitLabel(unit)} (0 is allowed for water/tea).`);
      return;
    }
    if (servingG <= 0 || servingG > 5000) {
      setCfError("Serving size should be between 1 and 5000 g/ml.");
      return;
    }
    const food = saveCustomFood({
      id: editId ?? undefined,
      name,
      brand: cfBrand.trim() || undefined,
      category: "custom" as FoodCategory,
      kj: toKj(energy, unit),
      protein: Math.max(0, Number(cfProtein) || 0),
      carbs: Math.max(0, Number(cfCarbs) || 0),
      fat: Math.max(0, Number(cfFat) || 0),
      fibre: cfFibre !== "" && Number.isFinite(Number(cfFibre)) ? Math.max(0, Number(cfFibre)) : undefined,
      servingG,
      servingLabel: cfServingLabel.trim() || "1 serving",
      barcode: cfBarcode.replace(/\D/g, "") || undefined,
    });
    notify(`Saved "${food.name}" to My foods.`, "good");
    if (mode === "log") selectFood(food, "custom", servingG);
    else onClose();
  };

  const deleteCustom = (food: FoodItem) => {
    useKiff.getState().deleteCustomFood(food.id);
    notify(`Removed "${food.name}" from My foods.`, "info");
  };

  const closeAll = () => {
    setCameraOn(false);
    onClose();
  };

  const favSet = new Set(favourites);

  return (
    <Modal
      open={open}
      onClose={closeAll}
      size="lg"
      title={
        selection ? (
          <span className="flex items-center gap-2">
            <button type="button" className="btn btn-ghost btn-icon -ml-2" onClick={() => setSelection(null)} aria-label="Back to food list">
              <ArrowLeft size={20} />
            </button>
            Portion
          </span>
        ) : (
          <span>
            Add food <span className="muted text-sm font-semibold">· {formatDateShort(date)}</span>
          </span>
        )
      }
    >
      {selection && selectedTotals ? (
        <div className="space-y-4" data-testid="portion-sheet">
          <div className="rounded-2xl border-2 border-line bg-paper p-3.5">
            <p className="font-display text-lg font-extrabold leading-tight">{selection.food.name}</p>
            <p className="muted text-sm font-semibold">
              {selection.food.brand ? `${selection.food.brand} · ` : ""}
              {formatEnergy(selection.food.kj, unit)} per 100 g/ml
            </p>
          </div>

          <div>
            <span className="label">Meal</span>
            <div className="grid grid-cols-4 gap-1.5">
              {MEALS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMeal(m.value)}
                  aria-pressed={meal === m.value}
                  className={`flex flex-col items-center gap-0.5 rounded-xl border-2 px-1 py-2 text-xs font-bold ${
                    meal === m.value ? "border-[#17130f] bg-[#ffc83d] text-[#17130f] shadow-[2px_2px_0_0_var(--shadow)]" : "border-line bg-paper"
                  }`}
                >
                  <span className="text-base" aria-hidden>
                    {m.emoji}
                  </span>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="portion-grams" className="label">
              Portion (grams or ml)
            </label>
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-outline btn-icon" onClick={() => setGrams(String(Math.max(1, (Number(grams) || 0) - 10)))} aria-label="Decrease portion by 10">
                −
              </button>
              <input
                id="portion-grams"
                type="number"
                inputMode="decimal"
                className="input num text-center text-lg font-extrabold"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                min={1}
                max={5000}
                step="1"
              />
              <button type="button" className="btn btn-outline btn-icon" onClick={() => setGrams(String((Number(grams) || 0) + 10))} aria-label="Increase portion by 10">
                +
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                className="chip chip-btn"
                onClick={() => setGrams(String(selection.food.servingG))}
                title={selection.food.servingLabel}
              >
                1 × {selection.food.servingLabel}
              </button>
              <button type="button" className="chip chip-btn" onClick={() => setGrams(String(Math.round((Number(grams) || selection.food.servingG) / 2)))}>
                ½ portion
              </button>
              <button type="button" className="chip chip-btn" onClick={() => setGrams("100")}>
                100 g
              </button>
              <button type="button" className="chip chip-btn" onClick={() => setGrams(String(selection.food.servingG * 2))}>
                2 × serving
              </button>
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#17130f] bg-[#ffc83d] p-3.5 text-[#17130f]" data-testid="portion-totals">
            <div className="flex items-end justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider">This portion</span>
              <span className="num font-display text-2xl font-extrabold leading-none">{formatEnergy(selectedTotals.kj, unit)}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                { l: "Protein", v: selectedTotals.protein },
                { l: "Carbs", v: selectedTotals.carbs },
                { l: "Fat", v: selectedTotals.fat },
              ].map((m) => (
                <div key={m.l} className="rounded-xl border-2 border-[#17130f] bg-[#fff6e9] px-2 py-1.5">
                  <p className="num font-display text-lg font-extrabold leading-none">{formatGrams(m.v)}</p>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-70">{m.l}</p>
                </div>
              ))}
            </div>
          </div>

          <button type="button" className="btn btn-primary btn-lg w-full" onClick={addSelection} data-testid="confirm-add-food">
            <Check size={19} /> Add to {mealLabel(meal)}
          </button>
        </div>
      ) : (
        <div>
          {/* Tabs */}
          <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Ways to add food">
            {(
              [
                { key: "search", label: "Search", icon: Search },
                { key: "barcode", label: "Barcode", icon: Barcode },
                { key: "plate", label: "Plate builder", icon: Plus },
                { key: "quick", label: "Quick add", icon: Plus },
                { key: "custom", label: "My food", icon: Pencil },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (t.key === "custom" && tab !== "custom") startCustom();
                    else setTab(t.key);
                    setCameraOn(false);
                  }}
                  className={`chip chip-btn ${active ? "chip-active" : ""}`}
                >
                  <Icon size={14} /> {t.label}
                </button>
              );
            })}
          </div>

          <div className="mb-3">
            <span className="label">Meal</span>
            <Segmented
              label="Meal"
              value={meal}
              onChange={setMeal}
              options={MEALS.map((m) => ({ value: m.value, label: `${m.emoji} ${m.label}` }))}
            />
          </div>

          {/* ------------------------------ Search ------------------------------ */}
          {tab === "search" ? (
            <div>
              <div className="relative">
                <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  className="input pl-10"
                  placeholder="Search pap, wors, bunny chow, Coca-Cola, biltong…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search foods"
                  data-testid="food-search"
                  autoFocus
                />
                {query ? (
                  <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 hover:bg-chip" onClick={() => setQuery("")} aria-label="Clear search">
                    <X size={16} />
                  </button>
                ) : null}
              </div>
              <div className="no-scrollbar -mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-1.5">
                {CATEGORY_ORDER.map((c) => {
                  const meta = CATEGORY_META[c];
                  if (!meta) return null;
                  const active = category === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      aria-pressed={active}
                      className={`chip chip-btn ${active ? "chip-active" : ""}`}
                      data-testid={`category-${c}`}
                    >
                      <span aria-hidden>{meta.emoji}</span> {meta.label}
                    </button>
                  );
                })}
              </div>
              <p className="muted mt-1 text-xs font-semibold">
                {results.length} item{results.length === 1 ? "" : "s"}
                {category !== "all" ? ` in ${CATEGORY_META[category]?.label ?? category}` : ""}. Values are typical estimates — edit anything under My foods.
              </p>

              <ul className="mt-2 space-y-2" data-testid="food-results">
                {results.length === 0 ? (
                  <li className="rounded-2xl border-2 border-dashed border-line/50 p-5 text-center">
                    <p className="font-display font-extrabold">Nothing by that name yet.</p>
                    <p className="muted mt-1 text-sm">Add it from the label once and it&apos;s yours forever (and offline).</p>
                    <button type="button" className="btn btn-yellow btn-sm mt-3" onClick={() => startCustom({ name: query })}>
                      <Plus size={15} /> Add &ldquo;{query || "a food"}&rdquo;
                    </button>
                  </li>
                ) : null}
                {results.map((f) => {
                  const fav = favSet.has(f.id);
                  return (
                    <li key={f.id} className="flex items-stretch gap-1.5">
                      <button
                        type="button"
                        onClick={() => selectFood(f, "search")}
                        className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl border-2 border-line bg-paper px-3 py-2.5 text-left transition hover:bg-chip active:translate-y-px"
                        data-testid="food-option"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-bold leading-tight">{f.name}</span>
                          <span className="muted mt-0.5 block truncate text-xs font-semibold">
                            {f.brand ? `${f.brand} · ` : ""}
                            {f.servingLabel} · {formatEnergy(scaleFood(f, f.servingG).kj, unit)}
                          </span>
                        </span>
                        <span className="flex-none rounded-xl border-2 border-line bg-card px-2 py-1 text-right">
                          <span className="num block text-sm font-extrabold leading-none">{formatEnergy(f.kj, unit, { withUnit: false })}</span>
                          <span className="block text-[10px] font-bold uppercase text-muted">{unit}/100g</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-icon flex-none self-center ${fav ? "bg-[#ffc83d] text-[#17130f]" : "btn-outline"}`}
                        onClick={() => toggleFavourite(f.id)}
                        aria-label={fav ? `Remove ${f.name} from favourites` : `Add ${f.name} to favourites`}
                        aria-pressed={fav}
                      >
                        <Star size={17} fill={fav ? "currentColor" : "none"} />
                      </button>
                      {f.custom ? (
                        <span className="flex flex-none flex-col gap-1 self-center">
                          <button type="button" className="btn btn-outline btn-icon !h-8 !w-8 !min-h-8" onClick={() => startEditCustom(f)} aria-label={`Edit ${f.name}`}>
                            <Pencil size={14} />
                          </button>
                          <button type="button" className="btn btn-outline btn-icon !h-8 !w-8 !min-h-8" onClick={() => deleteCustom(f)} aria-label={`Delete ${f.name}`}>
                            <Trash2 size={14} />
                          </button>
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {/* ------------------------------ Barcode ----------------------------- */}
          {tab === "barcode" ? (
            <div className="space-y-3">
              <p className="muted text-sm font-medium">
                Scan or type the barcode. Kiff checks its own South African shelf first (works offline), then Open Food Facts. No login, no paywall, no limit.
              </p>
              {cameraOn ? <CameraScanner onDetected={(c) => void lookupBarcode(c)} onCancel={() => setCameraOn(false)} /> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-ocean" onClick={() => setCameraOn((v) => !v)}>
                  <Camera size={18} /> {cameraOn ? "Camera on" : "Scan with camera"}
                </button>
              </div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void lookupBarcode(code);
                }}
              >
                <input
                  className="input num flex-1"
                  placeholder="e.g. 5449000000453"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 14))}
                  aria-label="Barcode number"
                  data-testid="barcode-input"
                />
                <button type="submit" className="btn btn-primary" disabled={lookupBusy || code.length < 6} data-testid="barcode-lookup">
                  {lookupBusy ? "Looking…" : "Look up"}
                </button>
              </form>
              {lookupNote ? <p className="rounded-xl border-2 border-line bg-[#d8f3e3] px-3 py-2 text-sm font-semibold text-[#14532d]">{lookupNote}</p> : null}
              {lookupError ? (
                <div className="space-y-2">
                  <ErrorNote>{lookupError}</ErrorNote>
                  {code.length >= 6 ? (
                    <button type="button" className="btn btn-yellow btn-sm" onClick={() => startCustom({ barcode: code })}>
                      <Plus size={15} /> Add &ldquo;{code}&rdquo; from the label
                    </button>
                  ) : null}
                </div>
              ) : null}
              <div className="rounded-2xl border-2 border-dashed border-line/50 p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Try one offline</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { code: "5449000000453", label: "Coca-Cola 500 ml" },
                    { code: "6001275000003", label: "Jungle Oats" },
                    { code: "6009522300586", label: "KOO Beans" },
                  ].map((b) => (
                    <button key={b.code} type="button" className="chip chip-btn" onClick={() => void lookupBarcode(b.code)}>
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* --------------------------- Plate builder -------------------------- */}
          {tab === "plate" ? (
            <div className="space-y-4">
              <p className="muted text-sm font-medium">
                Photo assist without the black box: build the plate you&apos;re actually eating. Tap a food, choose S / M / L, and the totals add up honestly.
              </p>
              {PLATE_GROUPS.map((group) => {
                const sel = plate[group.key] || null;
                return (
                  <div key={group.key} className="rounded-2xl border-2 border-line bg-paper p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display font-extrabold">
                        <span aria-hidden>{group.emoji}</span> {group.title}
                      </p>
                      <span className="muted text-xs font-semibold">{group.hint}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.options.map((o) => {
                        const active = sel?.foodId === o.foodId;
                        return (
                          <button
                            key={o.foodId}
                            type="button"
                            onClick={() =>
                              setPlate((p) => ({
                                ...p,
                                [group.key]: active ? null : { foodId: o.foodId, size: "m" },
                              }))
                            }
                            aria-pressed={active}
                            className={`chip chip-btn ${active ? "chip-active" : ""}`}
                            data-testid={`plate-${o.foodId}`}
                          >
                            {o.label}
                          </button>
                        );
                      })}
                    </div>
                    {sel ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="label !mb-0">How much?</span>
                        <Segmented
                          label={`${group.title} portion`}
                          value={sel.size}
                          onChange={(size) => setPlate((p) => ({ ...p, [group.key]: { ...sel, size } }))}
                          options={[
                            { value: "s", label: "S" },
                            { value: "m", label: "M" },
                            { value: "l", label: "L" },
                          ]}
                        />
                        {(() => {
                          const opt = group.options.find((o) => o.foodId === sel.foodId);
                          const food = SEED_BY_ID.get(sel.foodId);
                          if (!opt || !food) return null;
                          const g = opt[sel.size];
                          return (
                            <span className="muted text-xs font-semibold">
                              {Math.round(g)} g · {formatEnergy(scaleFood(food, g).kj, unit)}
                            </span>
                          );
                        })()}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              <div className="sticky bottom-0 -mx-4 border-t-2 border-line bg-card px-4 pb-1 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Plate total</p>
                    <p className="num font-display text-2xl font-extrabold leading-tight" data-testid="plate-total">
                      {formatEnergy(plateTotals.kj, unit)}
                    </p>
                    <p className="muted text-xs font-semibold">
                      P {Math.round(plateTotals.protein)} g · C {Math.round(plateTotals.carbs)} g · F {Math.round(plateTotals.fat)} g · {Math.round(plateTotals.gramsTotal)} g
                    </p>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={addPlate} disabled={plateTotals.names.length === 0} data-testid="plate-add">
                    <Check size={18} /> Add plate
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* ----------------------------- Quick add ---------------------------- */}
          {tab === "quick" ? (
            <div className="space-y-3">
              <p className="muted text-sm font-medium">
                Ate out and have no idea? Whack in a rough number. Honest guesses beat skipped logs. (You can add macros too, or leave them.)
              </p>
              <div>
                <label htmlFor="quick-name" className="label">
                  What was it? (optional)
                </label>
                <input id="quick-name" className="input" placeholder="Dodgy garage pie" value={quickName} onChange={(e) => setQuickName(e.target.value)} maxLength={80} />
              </div>
              <div>
                <label htmlFor="quick-energy" className="label">
                  Energy ({energyUnitLabel(unit)}) *
                </label>
                <input
                  id="quick-energy"
                  type="number"
                  inputMode="decimal"
                  className="input num text-lg font-extrabold"
                  placeholder={unit === "kJ" ? "e.g. 1800" : "e.g. 430"}
                  value={quickEnergy}
                  onChange={(e) => setQuickEnergy(e.target.value)}
                  data-testid="quick-energy"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="quick-p" className="label">
                    Protein (g)
                  </label>
                  <input id="quick-p" type="number" inputMode="decimal" className="input" value={quickProtein} onChange={(e) => setQuickProtein(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="quick-c" className="label">
                    Carbs (g)
                  </label>
                  <input id="quick-c" type="number" inputMode="decimal" className="input" value={quickCarbs} onChange={(e) => setQuickCarbs(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="quick-f" className="label">
                    Fat (g)
                  </label>
                  <input id="quick-f" type="number" inputMode="decimal" className="input" value={quickFat} onChange={(e) => setQuickFat(e.target.value)} />
                </div>
              </div>
              {quickError ? <ErrorNote>{quickError}</ErrorNote> : null}
              <button type="button" className="btn btn-primary btn-lg w-full" onClick={addQuick} data-testid="quick-add-confirm">
                <Plus size={18} /> Log it
              </button>
            </div>
          ) : null}

          {/* ---------------------------- Custom food --------------------------- */}
          {tab === "custom" ? (
            <div className="space-y-3">
              <p className="muted text-sm font-medium">
                {editId ? "Edit your food." : "Copy the numbers straight off the label (they're per 100 g/ml in South Africa)."} Saved to My foods and available offline forever.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="cf-name" className="label">
                    Name *
                  </label>
                  <input id="cf-name" className="input" value={cfName} onChange={(e) => setCfName(e.target.value)} placeholder="Auntie Ria's koeksister" maxLength={100} />
                </div>
                <div>
                  <label htmlFor="cf-brand" className="label">
                    Brand (optional)
                  </label>
                  <input id="cf-brand" className="input" value={cfBrand} onChange={(e) => setCfBrand(e.target.value)} maxLength={60} />
                </div>
                <div>
                  <label htmlFor="cf-barcode" className="label">
                    Barcode (optional)
                  </label>
                  <input id="cf-barcode" className="input num" inputMode="numeric" value={cfBarcode} onChange={(e) => setCfBarcode(e.target.value.replace(/\D/g, "").slice(0, 14))} />
                </div>
                <div>
                  <label htmlFor="cf-serving-label" className="label">
                    Serving name
                  </label>
                  <input id="cf-serving-label" className="input" value={cfServingLabel} onChange={(e) => setCfServingLabel(e.target.value)} placeholder="1 slice" maxLength={40} />
                </div>
                <div>
                  <label htmlFor="cf-serving-g" className="label">
                    Serving size (g/ml)
                  </label>
                  <input id="cf-serving-g" type="number" inputMode="decimal" className="input" value={cfServingG} onChange={(e) => setCfServingG(e.target.value)} />
                </div>
              </div>

              <div className="rounded-2xl border-2 border-line bg-paper p-3">
                <p className="label">Per 100 g / 100 ml</p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  <div className="col-span-2 sm:col-span-1">
                    <label htmlFor="cf-energy" className="label">
                      Energy ({energyUnitLabel(unit)}) *
                    </label>
                    <input id="cf-energy" type="number" inputMode="decimal" className="input num" value={cfEnergy} onChange={(e) => setCfEnergy(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cf-p" className="label">
                      Protein (g)
                    </label>
                    <input id="cf-p" type="number" inputMode="decimal" className="input num" value={cfProtein} onChange={(e) => setCfProtein(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cf-c" className="label">
                      Carbs (g)
                    </label>
                    <input id="cf-c" type="number" inputMode="decimal" className="input num" value={cfCarbs} onChange={(e) => setCfCarbs(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cf-f" className="label">
                      Fat (g)
                    </label>
                    <input id="cf-f" type="number" inputMode="decimal" className="input num" value={cfFat} onChange={(e) => setCfFat(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="cf-fib" className="label">
                      Fibre (g)
                    </label>
                    <input id="cf-fib" type="number" inputMode="decimal" className="input num" value={cfFibre} onChange={(e) => setCfFibre(e.target.value)} />
                  </div>
                </div>
                <p className="muted mt-2 text-xs">
                  {unit === "kJ"
                    ? "SA labels list kilojoules per 100 g (and sometimes kcal — Kiff does the maths if you switch the unit)."
                    : "Switch the unit chip in Settings if the label only shows kilojoules."}
                </p>
              </div>
              {cfError ? <ErrorNote>{cfError}</ErrorNote> : null}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" className="btn btn-primary flex-1" onClick={() => saveCustom("log")} data-testid="custom-save-add">
                  <Plus size={18} /> Save & add to meal
                </button>
                <button type="button" className="btn btn-outline flex-1" onClick={() => saveCustom("save")}>
                  Save to My foods
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------ Edit log modal ----------------------------- */

export function EditLogModal({ log, onClose }: { log: FoodLog; onClose: () => void }) {
  const unit = useKiff((s) => s.data.settings.energyUnit);
  const updateFoodLog = useKiff((s) => s.updateFoodLog);
  const deleteFoodLog = useKiff((s) => s.deleteFoodLog);
  const notify = useKiff((s) => s.notify);
  const [grams, setGrams] = useState(() => String(Math.round(log.grams)));
  const [meal, setMeal] = useState<Meal>(log.meal);

  const editableGrams = log.grams > 0;
  const newGrams = editableGrams ? Math.max(0, Number(grams) || 0) : 0;
  const ratio = editableGrams && log.grams > 0 ? newGrams / log.grams : 1;
  const totals = { kj: log.kj * ratio, protein: log.protein * ratio, carbs: log.carbs * ratio, fat: log.fat * ratio };

  const save = () => {
    if (editableGrams && (newGrams <= 0 || newGrams > 5000)) {
      notify("That portion looks wild. Try between 1 and 5000 g/ml.", "warn");
      return;
    }
    updateFoodLog(log.id, {
      meal,
      grams: editableGrams ? newGrams : log.grams,
      kj: totals.kj,
      protein: totals.protein,
      carbs: totals.carbs,
      fat: totals.fat,
    });
    notify("Updated.", "good");
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Edit: ${log.name}`} size="sm">
      <div className="space-y-4">
        <div>
          <span className="label">Meal</span>
          <div className="grid grid-cols-4 gap-1.5">
            {MEALS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMeal(m.value)}
                aria-pressed={meal === m.value}
                className={`rounded-xl border-2 px-1 py-2 text-xs font-bold ${
                  meal === m.value ? "border-[#17130f] bg-[#ffc83d] text-[#17130f]" : "border-line bg-paper"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        {editableGrams ? (
          <div>
            <label htmlFor="edit-grams" className="label">
              Portion (g/ml)
            </label>
            <input id="edit-grams" type="number" inputMode="decimal" className="input num" value={grams} onChange={(e) => setGrams(e.target.value)} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className="chip chip-btn" onClick={() => setGrams(String(Math.round(log.grams / 2)))}>
                Half
              </button>
              <button type="button" className="chip chip-btn" onClick={() => setGrams(String(Math.round(log.grams)))}>
                Original
              </button>
              <button type="button" className="chip chip-btn" onClick={() => setGrams(String(Math.round(log.grams * 2)))}>
                Double
              </button>
            </div>
          </div>
        ) : (
          <p className="muted text-sm">This was a quick add, so the portion isn&apos;t adjustable here — delete and re-add if the number was off.</p>
        )}
        <div className="rounded-xl border-2 border-line bg-paper p-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Updated total</p>
          <p className="num font-display text-2xl font-extrabold">{formatEnergy(totals.kj, unit)}</p>
          <p className="muted text-sm font-semibold">
            P {Math.round(totals.protein)} g · C {Math.round(totals.carbs)} g · F {Math.round(totals.fat)} g
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              deleteFoodLog(log.id);
              notify("Removed from the diary.", "info");
              onClose();
            }}
          >
            <Trash2 size={16} /> Delete
          </button>
          <button type="button" className="btn btn-primary flex-1" onClick={save}>
            <Check size={18} /> Save changes
          </button>
        </div>
      </div>
    </Modal>
  );
}
