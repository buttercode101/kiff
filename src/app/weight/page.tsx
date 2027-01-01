"use client";

import { useMemo, useState } from "react";
import { Check, Download, Pencil, Plus, Scale, Trash2, X } from "lucide-react";
import { useKiff } from "@/lib/store";
import { addDaysISO, formatDateShort, relativeDayLabel, todayISO } from "@/lib/date";
import { formatWeight } from "@/lib/units";
import { smoothWeights, weightStats } from "@/lib/trend";
import { downloadText, toWeightCsv } from "@/lib/csv";
import { playPop } from "@/lib/sounds";
import { WeightChart } from "@/components/charts";
import { EmptyState, ErrorNote, PageHeader, Segmented } from "@/components/ui";

type RangeKey = "30" | "90" | "365" | "all";
const RANGE_LABELS: { value: RangeKey; label: string }[] = [
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
  { value: "365", label: "1y" },
  { value: "all", label: "All" },
];

export default function WeightPage() {
  const weights = useKiff((s) => s.data.weights);
  const goalKg = useKiff((s) => s.data.settings.targets.weightKg);
  const soundOn = useKiff((s) => s.data.settings.soundOn);
  const addWeight = useKiff((s) => s.addWeight);
  const updateWeight = useKiff((s) => s.updateWeight);
  const deleteWeight = useKiff((s) => s.deleteWeight);
  const notify = useKiff((s) => s.notify);

  const today = todayISO();
  const [date, setDate] = useState(today);
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("90");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const live = useMemo(() => weights.filter((w) => !w.deleted), [weights]);
  const stats = useMemo(() => weightStats(live), [live]);

  const smoothed = useMemo(() => smoothWeights(live), [live]);
  const chartData = useMemo(() => {
    if (range === "all") return smoothed;
    const cutoff = addDaysISO(today, -Number(range) + 1);
    const inRange = smoothed.filter((p) => p.date >= cutoff);
    // Keep a little context from just before the window so the line doesn't start cold.
    if (inRange.length === 0) {
      const last = smoothed[smoothed.length - 1];
      return last ? [last] : [];
    }
    const firstIdx = smoothed.indexOf(inRange[0]);
    return smoothed.slice(Math.max(0, firstIdx - 1));
  }, [smoothed, range, today]);

  const history = useMemo(
    () => [...live].sort((a, b) => `${b.date} ${b.createdAt}`.localeCompare(`${a.date} ${a.createdAt}`)),
    [live],
  );

  const resetForm = () => {
    setEditingId(null);
    setDate(today);
    setValue("");
    setNote("");
    setError(null);
  };

  const startEdit = (id: string) => {
    const entry = live.find((w) => w.id === id);
    if (!entry) return;
    setEditingId(id);
    setDate(entry.date);
    setValue(String(entry.weightKg));
    setNote(entry.note ?? "");
    setError(null);
    setJustSaved(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setJustSaved(false);
    const kg = Number(value.replace(",", "."));
    if (!value.trim() || !Number.isFinite(kg)) {
      setError("Pop in a weight in kilograms — e.g. 72.4.");
      return;
    }
    if (kg < 20 || kg > 500) {
      setError("That looks off the scale (literally). Kiff accepts 20–500 kg.");
      return;
    }
    if (!date || date > today) {
      setError("Pick a date up to today — Kiff doesn't do fortune-telling weigh-ins.");
      return;
    }
    if (date < addDaysISO(today, -3650)) {
      setError("That's more than 10 years ago. Check the date.");
      return;
    }
    if (editingId) {
      updateWeight(editingId, { date, weightKg: kg, note: note.trim() || undefined });
      notify("Weigh-in updated.", "good");
    } else {
      addWeight({ date, weightKg: kg, note: note.trim() || undefined });
      notify(`Logged ${kg.toFixed(1)} kg for ${relativeDayLabel(date, today)}.`, "good");
      setJustSaved(true);
    }
    playPop(soundOn);
    resetForm();
  };

  const exportCsv = () => {
    if (live.length === 0) {
      notify("Nothing to export yet — log a weigh-in first.", "info");
      return;
    }
    downloadText(`kiff-weight-${today}.csv`, toWeightCsv(live));
    notify("Weight CSV downloaded.", "good");
  };

  const trendDirection =
    stats.change === null || Math.abs(stats.change) < 0.05 ? "flat" : stats.change < 0 ? "down" : "up";

  return (
    <div>
      <PageHeader
        kicker="Body metrics"
        title="Weight"
        subtitle="The scale measures gravity, not your worth. Kiff smooths the noise into a trend line so one heavy day doesn't ruin your week."
        right={
          <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv} data-testid="weight-export-csv">
            <Download size={15} /> CSV
          </button>
        }
      />

      <div className="stagger grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* ------------------------------- Log form ------------------------------ */}
        <section className="card h-fit p-4 sm:p-5" aria-label={editingId ? "Edit weigh-in" : "Log a weigh-in"}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <Scale size={19} /> {editingId ? "Edit weigh-in" : "Log a weigh-in"}
            </h2>
            {editingId ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetForm}>
                <X size={15} /> Cancel
              </button>
            ) : null}
          </div>

          <form className="space-y-3.5" onSubmit={submit} noValidate>
            <div>
              <label htmlFor="weight-kg" className="label">
                Weight (kg) *
              </label>
              <div className="relative">
                <input
                  id="weight-kg"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={20}
                  max={500}
                  className="input num pr-12 text-2xl font-extrabold"
                  placeholder="72.4"
                  value={value}
                  onChange={(e) => {
                    setValue(e.target.value);
                    setError(null);
                  }}
                  data-testid="weight-input"
                />
                <span className="muted pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-display text-sm font-bold">
                  kg
                </span>
              </div>
              {stats.latest !== null && !editingId && value === "" ? (
                <button
                  type="button"
                  className="chip chip-btn mt-2"
                  onClick={() => setValue(String(stats.latest))}
                >
                  Same as last time ({formatWeight(stats.latest)})
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label htmlFor="weight-date" className="label">
                  Date
                </label>
                <input
                  id="weight-date"
                  type="date"
                  className="input"
                  value={date}
                  max={today}
                  onChange={(e) => setDate(e.target.value || today)}
                  data-testid="weight-date"
                />
              </div>
              <div>
                <label htmlFor="weight-note" className="label">
                  Note (optional)
                </label>
                <input
                  id="weight-note"
                  className="input"
                  placeholder="Morning, after a walk…"
                  value={note}
                  maxLength={80}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            {error ? <ErrorNote>{error}</ErrorNote> : null}
            {justSaved ? (
              <p role="status" className="rounded-xl border border-line/70 bg-[#d8f3e3] px-3 py-2 text-sm font-semibold text-[#14532d]">
                Saved. The trend line just got a little smarter.
              </p>
            ) : null}

            <button type="submit" className="btn btn-primary btn-lg w-full" data-testid="weight-save">
              <Check size={19} /> {editingId ? "Save changes" : "Save weigh-in"}
            </button>
            <p className="muted text-xs font-medium">
              Tip: weigh at roughly the same time of day. Day-to-day swings are mostly water and yesterday&apos;s pap.
            </p>
          </form>
        </section>

        {/* -------------------------------- Stats -------------------------------- */}
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card-sm p-3" data-testid="weight-stat-latest">
              <p className="label mb-0.5">Latest</p>
              <p className="num font-display text-2xl font-extrabold leading-none">
                {stats.latest !== null ? stats.latest.toFixed(1) : "—"}
                <span className="ml-0.5 text-sm">kg</span>
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">
                {stats.latestDate ? relativeDayLabel(stats.latestDate, today) : "No data yet"}
              </p>
            </div>
            <div className="card-sm p-3">
              <p className="label mb-0.5">Trend (smoothed)</p>
              <p className="num font-display text-2xl font-extrabold leading-none text-ocean-deep dark:text-sky">
                {stats.trend !== null ? stats.trend.toFixed(1) : "—"}
                <span className="ml-0.5 text-sm">kg</span>
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">EWMA line</p>
            </div>
            <div className="card-sm p-3">
              <p className="label mb-0.5">Pace</p>
              <p className="num font-display text-2xl font-extrabold leading-none">
                {stats.weeklyRate !== null ? (
                  <>
                    {stats.weeklyRate > 0 ? "+" : ""}
                    {stats.weeklyRate.toFixed(2)}
                  </>
                ) : (
                  "—"
                )}
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">kg / week</p>
            </div>
            <div className="card-sm p-3">
              <p className="label mb-0.5">Since first</p>
              <p className="num font-display text-2xl font-extrabold leading-none">
                {stats.change !== null && stats.count > 1 ? (
                  <>
                    {stats.change > 0 ? "+" : ""}
                    {stats.change.toFixed(1)}
                  </>
                ) : (
                  "—"
                )}
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">
                {stats.count > 1 ? `${stats.count} weigh-ins` : "Needs 2+ weigh-ins"}
              </p>
            </div>
          </div>

          {/* -------------------------------- Chart -------------------------------- */}
          <section className="card p-4 sm:p-5" aria-label="Weight trend chart">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold leading-tight">The quiet line</h2>
                <p className="muted text-xs font-semibold">
                  Dots = actual weigh-ins · solid teal = smoothed trend · {trendDirection === "flat" ? "steady" : trendDirection === "down" ? "trending down" : "trending up"}
                </p>
              </div>
              <Segmented label="Chart range" value={range} onChange={setRange} options={RANGE_LABELS} />
            </div>
            <WeightChart data={chartData} goalKg={goalKg} height={250} />
            <div className="muted mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-line/70 bg-card" /> Weigh-in
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1 w-5 rounded-full bg-ocean" /> Trend
              </span>
              {goalKg ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-bunny" /> Goal {goalKg} kg
                </span>
              ) : null}
            </div>
          </section>
        </div>
      </div>

      {/* ------------------------------- History -------------------------------- */}
      <section className="card mt-4 overflow-hidden" aria-label="Weigh-in history">
        <div className="flex items-center justify-between gap-2 border-b border-line/40 px-4 py-3">
          <h2 className="font-display text-lg font-extrabold">History</h2>
          <span className="chip">{history.length} weigh-in{history.length === 1 ? "" : "s"}</span>
        </div>
        {history.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<Scale size={24} />} title="No weigh-ins yet">
              Log your first one above. One number on one day doesn&apos;t define you — the trend does.
            </EmptyState>
          </div>
        ) : (
          <ul className="divide-y divide-line/15">
            {history.map((w, i) => {
              const older = history[i + 1];
              const diff = stats.count > 1 && older ? w.weightKg - older.weightKg : null;
              return (
                <li key={w.id} className="flex items-center justify-between gap-3 px-4 py-2.5" data-testid="weight-history-item">
                  <div className="min-w-0">
                    <p className="font-bold leading-tight">
                      {w.weightKg.toFixed(1)} kg
                      {diff !== null && Math.abs(diff) >= 0.05 ? (
                        <span className="muted ml-2 text-xs font-bold">
                          {diff > 0 ? "+" : ""}
                          {diff.toFixed(1)} vs previous
                        </span>
                      ) : null}
                    </p>
                    <p className="muted truncate text-xs font-semibold">
                      {relativeDayLabel(w.date, today)} · {formatDateShort(w.date)}
                      {w.note ? ` · ${w.note}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-none items-center gap-1.5">
                    {confirmDelete === w.id ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            deleteWeight(w.id);
                            if (editingId === w.id) resetForm();
                            setConfirmDelete(null);
                            notify("Weigh-in removed.", "info");
                          }}
                          data-testid="weight-delete-confirm"
                        >
                          Delete
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDelete(null)}>
                          Keep
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline btn-icon !h-9 !w-9 !min-h-9"
                          onClick={() => startEdit(w.id)}
                          aria-label={`Edit weigh-in from ${w.date}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-icon !h-9 !w-9 !min-h-9"
                          onClick={() => setConfirmDelete(w.id)}
                          aria-label={`Delete weigh-in from ${w.date}`}
                          data-testid="weight-delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="muted mt-4 text-center text-xs font-semibold">
        <Plus size={12} className="inline" /> Weight trend uses an exponentially weighted moving average (α = 0.2/day) — the same gentle idea as MacroFactor, without the subscription.
      </p>
    </div>
  );
}
