"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Utensils } from "lucide-react";
import { useKiff } from "@/lib/store";
import { addDaysISO, formatDateShort, relativeDayLabel, todayISO } from "@/lib/date";
import { formatEnergy, groupNumber } from "@/lib/units";
import { overTargetLine } from "@/lib/nutrition";
import type { FoodLog, Meal } from "@/lib/types";
import FoodPicker, { EditLogModal, MEALS } from "@/components/FoodPicker";
import { EnergyRing, MacroBar } from "@/components/charts";
import { PageHeader } from "@/components/ui";

function defaultMealForNow(): Meal {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 17) return "snack";
  return "dinner";
}

export default function FoodPage() {
  const logs = useKiff((s) => s.data.logs);
  const unit = useKiff((s) => s.data.settings.energyUnit);
  const targets = useKiff((s) => s.data.settings.targets);
  const [date, setDate] = useState<string>(() => todayISO());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMeal, setPickerMeal] = useState<Meal>("breakfast");
  const [editing, setEditing] = useState<FoodLog | null>(null);
  const today = todayISO();

  const dayLogs = useMemo(
    () => logs.filter((l) => !l.deleted && l.date === date).sort((a, b) => a.createdAt - b.createdAt),
    [logs, date],
  );
  const totals = useMemo(
    () =>
      dayLogs.reduce(
        (acc, l) => ({
          kj: acc.kj + l.kj,
          protein: acc.protein + l.protein,
          carbs: acc.carbs + l.carbs,
          fat: acc.fat + l.fat,
        }),
        { kj: 0, protein: 0, carbs: 0, fat: 0 },
      ),
    [dayLogs],
  );

  const openPicker = (meal: Meal) => {
    setPickerMeal(meal);
    setPickerOpen(true);
  };

  const over = targets.energyKj > 0 && totals.kj > targets.energyKj;
  const dayCount = logs.filter((l) => !l.deleted && l.date === date).length;

  return (
    <div>
      <PageHeader
        kicker="Daily diary"
        title="Food"
        subtitle="Kilojoules first (flip to kcal in Settings). No food is 'bad' — some just count more."
        right={
          <button type="button" className="btn btn-primary" onClick={() => openPicker(defaultMealForNow())} data-testid="add-food-top">
            <Plus size={18} /> Add food
          </button>
        }
      />

      {/* Date navigator */}
      <div className="card mb-4 flex items-center justify-between gap-2 p-2.5">
        <button type="button" className="btn btn-outline btn-icon" onClick={() => setDate(addDaysISO(date, -1))} aria-label="Previous day">
          <ChevronLeft size={20} />
        </button>
        <label className="relative flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-2 py-1 text-center hover:bg-chip">
          <CalendarDays size={17} className="hidden flex-none text-muted sm:block" />
          <span className="min-w-0">
            <span className="block truncate font-display text-base font-extrabold leading-tight sm:text-lg">{relativeDayLabel(date, today)}</span>
            <span className="muted block text-xs font-semibold">{formatDateShort(date)}</span>
          </span>
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Pick a date"
            data-testid="food-date"
          />
        </label>
        <button
          type="button"
          className="btn btn-outline btn-icon"
          onClick={() => setDate(addDaysISO(date, 1))}
          disabled={date >= today}
          aria-label="Next day"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Summary */}
      <section className="card mb-4 p-4 sm:p-5" aria-label="Day summary">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <div className="flex-none" data-testid="food-summary-ring">
            <EnergyRing consumedKj={totals.kj} targetKj={targets.energyKj} unit={unit} size={148} />
          </div>
          <div className="w-full min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-lg font-extrabold">
                {dayCount === 0 ? "Nothing logged yet" : `${dayCount} item${dayCount === 1 ? "" : "s"} logged`}
              </p>
              <span className="chip">
                Target {formatEnergy(targets.energyKj, unit)}
              </span>
            </div>
            <div className="space-y-2.5">
              <MacroBar label="Protein" value={totals.protein} target={targets.proteinG} color="#ff5a36" />
              <MacroBar label="Carbs" value={totals.carbs} target={targets.carbsG} color="#ffc83d" />
              <MacroBar label="Fat" value={totals.fat} target={targets.fatG} color="#6c4cf1" />
            </div>
            <p className="muted mt-3 text-sm font-medium" data-testid="food-summary-copy">
              {over
                ? overTargetLine(totals.kj - targets.energyKj, unit)
                : dayCount === 0
                  ? "Tap Add food and search the SA shelf — pap, wors, bunny chow, biltong, or scan a barcode."
                  : `${formatEnergy(Math.max(0, targets.energyKj - totals.kj), unit)} left in the tank. Lekker.`}
            </p>
          </div>
        </div>
      </section>

      {/* Meals */}
      <div className="space-y-3.5">
        {MEALS.map((m) => {
          const items = dayLogs.filter((l) => l.meal === m.value);
          const mealKj = items.reduce((a, l) => a + l.kj, 0);
          return (
            <section key={m.value} className="card overflow-hidden" aria-label={m.label} data-testid={`meal-${m.value}`}>
              <div className="flex items-center justify-between gap-2 border-b-2 border-line bg-paper/60 px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border-2 border-line bg-card text-lg" aria-hidden>
                    {m.emoji}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-extrabold leading-tight">{m.label}</h2>
                    <p className="muted text-xs font-bold">{mealKj > 0 ? formatEnergy(mealKj, unit) : "Empty for now"}</p>
                  </div>
                </div>
                <button type="button" className="btn btn-yellow btn-sm" onClick={() => openPicker(m.value)} data-testid={`add-${m.value}`}>
                  <Plus size={16} /> Add
                </button>
              </div>
              {items.length === 0 ? (
                <p className="muted px-3.5 py-3 text-sm font-medium">Nothing here yet. No judgement either way.</p>
              ) : (
                <ul className="divide-y-2 divide-dashed divide-line/20">
                  {items.map((l) => (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => setEditing(l)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-chip/60"
                        data-testid="log-item"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-bold leading-tight">{l.name}</span>
                          <span className="muted block truncate text-xs font-semibold">
                            {l.grams > 0 ? `${groupNumber(l.grams, l.grams % 1 === 0 ? 0 : 1)} g` : "quick add"}
                            {l.brand ? ` · ${l.brand}` : ""} · P {Math.round(l.protein)} · C {Math.round(l.carbs)} · F {Math.round(l.fat)}
                          </span>
                        </span>
                        <span className="flex flex-none items-center gap-2">
                          <span className="num text-sm font-extrabold">{formatEnergy(l.kj, unit)}</span>
                          <Pencil size={14} className="text-muted" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <div className="card-flat mt-4 flex flex-col items-start gap-2 border-dashed p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Utensils size={18} className="mt-0.5 flex-none text-tomato" />
          <p className="muted text-sm font-medium">
            Tip: long-press the energy ring on Today when you need to go a bit crazy. Barcode scanning is free here — always.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm flex-none" onClick={() => openPicker(defaultMealForNow())}>
          <Plus size={15} /> Add food
        </button>
      </div>

      {pickerOpen ? (
        <FoodPicker open onClose={() => setPickerOpen(false)} date={date} defaultMeal={pickerMeal} />
      ) : null}
      {editing ? <EditLogModal key={editing.id} log={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
