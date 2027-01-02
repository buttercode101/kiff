"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Brain, Droplets, HeartPulse, LineChart, Scale, TrendingUp, Utensils } from "lucide-react";
import { useKiff } from "@/lib/store";
import { lastNDates, todayISO } from "@/lib/date";
import { formatEnergy, formatMl } from "@/lib/units";
import { bpInLastDays, classifyBp, summariseBp } from "@/lib/bp";
import { adaptiveMaintenance, energyByDay, loggingStreak, smoothWeights, waterByDay, waterGoalStreak, weightStats } from "@/lib/trend";
import { weeklyDigest } from "@/lib/insights";
import { ShareProgressButton } from "@/components/features";
import { EnergyBars, MacroBar, WaterBars, WeightChart, BpChart } from "@/components/charts";
import { EmptyState, PageHeader, Segmented } from "@/components/ui";

type RangeKey = "7" | "14" | "30";
const RANGES: { value: RangeKey; label: string }[] = [
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
];

export default function TrendsPage() {
  const data = useKiff((s) => s.data);
  const today = todayISO();
  const [range, setRange] = useState<RangeKey>("14");
  const days = Number(range);
  const dates = useMemo(() => lastNDates(days, today), [days, today]);
  const { logs, waters, weights, bps, settings } = data;
  const unit = settings.energyUnit;
  const targets = settings.targets;

  const energyDays = useMemo(() => energyByDay(logs, dates), [logs, dates]);
  const waterDays = useMemo(() => waterByDay(waters, dates), [waters, dates]);
  const liveWeights = useMemo(() => weights.filter((w) => !w.deleted), [weights]);
  const wStats = useMemo(() => weightStats(liveWeights), [liveWeights]);
  const smoothed = useMemo(() => smoothWeights(liveWeights), [liveWeights]);

  const weightChartData = useMemo(() => {
    const cutoff = dates[0];
    const inRange = smoothed.filter((p) => p.date >= cutoff && p.date <= today);
    if (inRange.length === 0) return [];
    const firstIdx = smoothed.indexOf(inRange[0]);
    return smoothed.slice(Math.max(0, firstIdx - 1)).filter((p) => p.date <= today);
  }, [smoothed, dates, today]);

  const bpRange = useMemo(() => bpInLastDays(bps, days, today), [bps, days, today]);
  const bpSummary = useMemo(() => summariseBp(bpRange), [bpRange]);
  const bpSorted = useMemo(
    () => [...bpRange].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [bpRange],
  );
  const lastBp = bpSorted[bpSorted.length - 1];
  const lastBpCat = lastBp ? classifyBp(lastBp.systolic, lastBp.diastolic) : null;

  const loggedDays = energyDays.filter((d) => d.count > 0);
  const avgKj = loggedDays.length ? loggedDays.reduce((a, d) => a + d.kj, 0) / loggedDays.length : 0;
  const avgProtein = loggedDays.length ? loggedDays.reduce((a, d) => a + d.protein, 0) / loggedDays.length : 0;
  const avgCarbs = loggedDays.length ? loggedDays.reduce((a, d) => a + d.carbs, 0) / loggedDays.length : 0;
  const avgFat = loggedDays.length ? loggedDays.reduce((a, d) => a + d.fat, 0) / loggedDays.length : 0;
  const onTargetDays = targets.energyKj > 0 ? loggedDays.filter((d) => d.kj <= targets.energyKj).length : 0;

  const avgWater = waterDays.reduce((a, d) => a + d.ml, 0) / days;
  const waterGoalDays = waterDays.filter((d) => targets.waterMl > 0 && d.ml >= targets.waterMl).length;
  const waterStreak = waterGoalStreak(waters, targets.waterMl, today);
  const foodStreak = loggingStreak(logs, today);

  const hasAnyData = liveWeights.length > 0 || loggedDays.length > 0 || waterDays.some((d) => d.ml > 0) || bpRange.length > 0;

  const adaptive = useMemo(
    () => adaptiveMaintenance(logs, liveWeights, today, { targetKj: targets.energyKj }),
    [logs, liveWeights, today, targets.energyKj],
  );
  const digest = useMemo(
    () => weeklyDigest({ logs, waters, weights: liveWeights, bps, today, targets }),
    [logs, waters, liveWeights, bps, today, targets],
  );
  const energyGap = adaptive ? targets.energyKj - adaptive.kj : 0;

  return (
    <div>
      <PageHeader
        kicker="Patterns"
        title="Trends"
        subtitle="Zoom out. One day is noise; a couple of weeks is a pattern you can actually use — no judgement attached."
        right={
          <>
            <ShareProgressButton className="btn-sm" />
            <Segmented label="Trend range" value={range} onChange={setRange} options={RANGES} />
          </>
        }
      />

      {!hasAnyData ? (
        <div className="card mb-4 p-5">
          <EmptyState
            icon={<TrendingUp size={24} />}
            title="Nothing to plot yet"
            action={
              <Link href="/food" className="btn btn-primary btn-sm">
                <Utensils size={15} /> Log some food
              </Link>
            }
          >
            Once you log food, water, weight or BP, this page turns into your story. Start with whatever feels easiest.
          </EmptyState>
        </div>
      ) : null}

      {/* Quick stats */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card-sm p-3">
          <p className="label mb-0.5">Food logged</p>
          <p className="num font-display text-2xl font-extrabold leading-none">
            {loggedDays.length}
            <span className="text-sm font-bold text-muted"> / {days} days</span>
          </p>
          <p className="muted mt-1 truncate text-[11px] font-bold">{foodStreak > 1 ? `${foodStreak}-day streak` : "No streak pressure"}</p>
        </div>
        <div className="card-sm p-3">
          <p className="label mb-0.5">Avg energy</p>
          <p className="num font-display text-2xl font-extrabold leading-none">{loggedDays.length ? formatEnergy(avgKj, unit, { withUnit: false }) : "—"}</p>
          <p className="muted mt-1 truncate text-[11px] font-bold">{loggedDays.length ? `${unit} per logged day` : "Log a meal to see it"}</p>
        </div>
        <div className="card-sm p-3">
          <p className="label mb-0.5">Avg water</p>
          <p className="num font-display text-2xl font-extrabold leading-none">{formatMl(Math.round(avgWater))}</p>
          <p className="muted mt-1 truncate text-[11px] font-bold">
            {waterGoalDays}/{days} goal days{waterStreak > 1 ? ` · ${waterStreak}-day streak` : ""}
          </p>
        </div>
        <div className="card-sm p-3">
          <p className="label mb-0.5">Weight trend</p>
          <p className="num font-display text-2xl font-extrabold leading-none">{wStats.trend !== null ? wStats.trend.toFixed(1) : "—"}</p>
          <p className="muted mt-1 truncate text-[11px] font-bold">
            {wStats.weeklyRate !== null ? `${wStats.weeklyRate > 0 ? "+" : ""}${wStats.weeklyRate.toFixed(2)} kg/week` : wStats.latest !== null ? "kg · add weigh-ins" : "kg · no weigh-ins"}
          </p>
        </div>
      </div>

      {/* Adaptive maintenance + weekly digest */}
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-4 sm:p-5" aria-label="Adaptive maintenance" data-testid="adaptive-maintenance">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="kicker">Learns your body, not a formula</p>
              <h2 className="mt-0.5 flex items-center gap-2 font-display text-[1.02rem] font-extrabold leading-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line/75 bg-[#e6d4ff] text-[#17130f]" aria-hidden>
                  <Brain size={16} />
                </span>
                Adaptive maintenance
              </h2>
            </div>
            {adaptive ? (
              <span className="chip" data-testid="adaptive-confidence">
                {adaptive.confidence} confidence
              </span>
            ) : null}
          </div>
          {adaptive ? (
            <>
              <div className="mt-3.5 flex flex-wrap items-end gap-x-3 gap-y-1">
                <p className="num font-display text-[2.3rem] font-extrabold leading-none tracking-tight" data-testid="adaptive-value">
                  {formatEnergy(adaptive.kj, unit)}
                </p>
                <p className="muted pb-1 text-xs font-bold">estimated daily maintenance</p>
              </div>
              <p className="muted mt-2.5 text-[0.86rem] font-medium leading-relaxed">
                From {adaptive.completeDays} complete food days
                {adaptive.partialDays > 0 ? ` (${adaptive.partialDays} partial day${adaptive.partialDays === 1 ? "" : "s"} left out of the average)` : ""} and your smoothed weight trend over {adaptive.windowDays} days
                {" "}({adaptive.weightRateKgPerWeek > 0 ? "+" : ""}
                {adaptive.weightRateKgPerWeek.toFixed(2)} kg/week while averaging {formatEnergy(adaptive.avgIntakeKj, unit)} a day).
                {Math.abs(energyGap) > 750
                  ? energyGap < 0
                    ? ` Your current target sits about ${formatEnergy(Math.abs(energyGap), unit)} under that — a real, gentle deficit.`
                    : ` Your current target sits about ${formatEnergy(Math.abs(energyGap), unit)} above that.`
                  : " Your current target is right around maintenance."}
              </p>
              <p className="muted mt-2 text-[11px] font-semibold leading-relaxed">
                A smarter estimate than any calculator — it uses how your weight actually responded. Not medical advice; water weight and hormones add noise.
              </p>
            </>
          ) : (
            <p className="muted mt-3 text-[0.86rem] font-medium leading-relaxed">
              Log food on at least 5 days and add a couple of weigh-ins over 10+ days, and Kiff works out the energy your body actually maintains — free, on-device, no subscription. Right now it has{" "}
              <strong>{loggedDays.length} logged day{loggedDays.length === 1 ? "" : "s"}</strong> and <strong>{wStats.count} weigh-in{wStats.count === 1 ? "" : "s"}</strong>.
            </p>
          )}
        </section>

        <section className="card p-4 sm:p-5" aria-label="This week in Kiff" data-testid="weekly-digest">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="kicker">Last 7 days</p>
              <h2 className="mt-0.5 flex items-center gap-2 font-display text-[1.02rem] font-extrabold leading-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line/75 bg-[#ffe6b0] text-[#17130f]" aria-hidden>
                  <TrendingUp size={16} />
                </span>
                This week in Kiff
              </h2>
            </div>
            <ShareProgressButton className="btn-sm" />
          </div>
          <dl className="mt-3.5 grid grid-cols-2 gap-2.5">
            <div className="glass-soft rounded-2xl border border-line/60 px-3 py-2.5">
              <dt className="muted text-[10.5px] font-extrabold uppercase tracking-[0.1em]">Days logged</dt>
              <dd className="num mt-0.5 font-display text-xl font-extrabold">{digest.loggedDays}<span className="text-sm font-bold text-muted">/7</span></dd>
            </div>
            <div className="glass-soft rounded-2xl border border-line/60 px-3 py-2.5">
              <dt className="muted text-[10.5px] font-extrabold uppercase tracking-[0.1em]">Avg energy</dt>
              <dd className="num mt-0.5 font-display text-xl font-extrabold">
                {digest.avgEnergyKj > 0 ? formatEnergy(digest.avgEnergyKj, unit, { withUnit: false }) : "—"}
                {digest.avgEnergyKj > 0 ? <span className="ml-1 text-xs font-bold text-muted">{unit}</span> : null}
              </dd>
            </div>
            <div className="glass-soft rounded-2xl border border-line/60 px-3 py-2.5">
              <dt className="muted text-[10.5px] font-extrabold uppercase tracking-[0.1em]">Water goal</dt>
              <dd className="num mt-0.5 font-display text-xl font-extrabold">{digest.waterGoalDays}<span className="text-sm font-bold text-muted">/7</span></dd>
            </div>
            <div className="glass-soft rounded-2xl border border-line/60 px-3 py-2.5">
              <dt className="muted text-[10.5px] font-extrabold uppercase tracking-[0.1em]">
                {digest.avgSys && digest.avgDia ? "BP avg" : "Weight change"}
              </dt>
              <dd className="num mt-0.5 font-display text-xl font-extrabold">
                {digest.avgSys && digest.avgDia
                  ? `${digest.avgSys}/${digest.avgDia}`
                  : digest.weightDeltaKg !== null
                    ? `${digest.weightDeltaKg > 0 ? "+" : ""}${digest.weightDeltaKg.toFixed(1)} kg`
                    : "—"}
              </dd>
            </div>
          </dl>
          <p className="muted mt-2.5 text-[11.5px] font-semibold">
            {digest.topFood
              ? `Most-logged food: ${digest.topFood.name} (${digest.topFood.count}×). `
              : "Log a few meals and your week takes shape here. "}
            Share it as a clean PNG card — no ads, no watermark spam, just your week.
          </p>
        </section>
      </div>

      <div className="stagger space-y-4">
        {/* -------------------------------- Energy -------------------------------- */}
        <section className="card p-4 sm:p-5" aria-label="Energy trend">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold leading-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line/75 bg-tomato text-[#17130f] shadow-[inset_0_1px_0_0_var(--glass-hi)]" aria-hidden>
                  <Utensils size={16} />
                </span>
                Energy
              </h2>
              <p className="muted mt-1 text-xs font-semibold">
                Bars over the dashed line are over target. Yellow bars, not scarlet letters.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {targets.energyKj > 0 ? <span className="chip">Target {formatEnergy(targets.energyKj, unit)}</span> : null}
              {loggedDays.length > 0 ? (
                <span className="chip">
                  {onTargetDays}/{loggedDays.length} days under target
                </span>
              ) : null}
              <Link href="/food" className="btn btn-ghost btn-sm">
                Diary <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          <EnergyBars data={energyDays} targetKj={targets.energyKj} unit={unit} />
          {loggedDays.length > 0 ? (
            <div className="mt-4 grid gap-2.5 border-t border-dashed border-line/20 pt-3 sm:grid-cols-3">
              <MacroBar label="Avg protein" value={avgProtein} target={targets.proteinG} color="#ff5a36" />
              <MacroBar label="Avg carbs" value={avgCarbs} target={targets.carbsG} color="#ffc83d" />
              <MacroBar label="Avg fat" value={avgFat} target={targets.fatG} color="#6c4cf1" />
            </div>
          ) : (
            <p className="muted mt-3 text-sm font-medium">
              No food logged in this range yet.{" "}
              <Link href="/food" className="inline-block py-1 font-bold underline decoration-2 underline-offset-2">
                Add something
              </Link>{" "}
              — even a rough quick add counts.
            </p>
          )}
          {loggedDays.length > 0 ? (
            <p className="muted mt-3 text-xs font-semibold">
              Average on logged days: {formatEnergy(avgKj, unit)} · P {Math.round(avgProtein)} g · C {Math.round(avgCarbs)} g · F {Math.round(avgFat)} g
              {targets.energyKj > 0 && loggedDays.length >= 3
                ? ` · ${Math.abs(Math.round(avgKj - targets.energyKj) / 10) * 10 <= 500 ? "nicely near your target" : avgKj > targets.energyKj ? "running above target" : "running below target"}.`
                : "."}
            </p>
          ) : null}
        </section>

        {/* --------------------------------- Water -------------------------------- */}
        <section className="card p-4 sm:p-5" aria-label="Water trend">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold leading-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line/75 bg-ocean text-[#17130f] shadow-[inset_0_1px_0_0_var(--glass-hi)]" aria-hidden>
                  <Droplets size={16} />
                </span>
                Water
              </h2>
              <p className="muted mt-1 text-xs font-semibold">Teal bars are goal days. Light blue is “showed up anyway”.</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="chip">Goal {formatMl(targets.waterMl)}</span>
              <span className="chip">
                {waterGoalDays}/{days} goal days
              </span>
              <Link href="/water" className="btn btn-ghost btn-sm">
                Tank <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          <WaterBars data={waterDays} goalMl={targets.waterMl} />
          <p className="muted mt-3 text-xs font-semibold">
            Average: {formatMl(Math.round(avgWater))} per day
            {targets.waterMl > 0 && avgWater > 0
              ? ` — ${Math.round((avgWater / targets.waterMl) * 100)}% of goal.`
              : ". Hit the tank on the Water page to start the chart."}
          </p>
        </section>

        {/* -------------------------------- Weight -------------------------------- */}
        <section className="card p-4 sm:p-5" aria-label="Weight trend">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold leading-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line/75 bg-bunny text-[#17130f] shadow-[inset_0_1px_0_0_var(--glass-hi)]" aria-hidden>
                  <Scale size={16} />
                </span>
                Weight
              </h2>
              <p className="muted mt-1 text-xs font-semibold">Dotted readings, solid smoothed trend. The trend is the signal.</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {wStats.latest !== null ? <span className="chip">Latest {wStats.latest.toFixed(1)} kg</span> : null}
              {wStats.weeklyRate !== null ? (
                <span className="chip">
                  {wStats.weeklyRate > 0 ? "+" : ""}
                  {wStats.weeklyRate.toFixed(2)} kg/wk
                </span>
              ) : null}
              <Link href="/weight" className="btn btn-ghost btn-sm">
                Weigh-ins <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          {weightChartData.length > 0 ? (
            <>
              <WeightChart data={weightChartData} goalKg={targets.weightKg} height={220} />
              {wStats.first !== null && wStats.latest !== null ? (
                <p className="muted mt-3 text-xs font-semibold">
                  {wStats.count > 1
                    ? `${wStats.count} weigh-ins since ${wStats.firstDate}. Latest ${wStats.latest.toFixed(1)} kg, trend ${wStats.trend?.toFixed(1)} kg.`
                    : "One weigh-in so far. Add another in a few days and the trend line starts doing its thing."}
                </p>
              ) : null}
            </>
          ) : (
            <p className="muted py-6 text-center text-sm font-medium">
              No weigh-ins in this range.{" "}
              <Link href="/weight" className="inline-block py-1 font-bold underline decoration-2 underline-offset-2">
                Log one
              </Link>{" "}
              — the chart uses your full history for smoothing, so even old weigh-ins help.
            </p>
          )}
        </section>

        {/* ---------------------------------- BP ---------------------------------- */}
        <section className="card p-4 sm:p-5" aria-label="Blood pressure trend">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold leading-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line/75 bg-tomato text-[#17130f] shadow-[inset_0_1px_0_0_var(--glass-hi)]" aria-hidden>
                  <HeartPulse size={16} />
                </span>
                Blood pressure
              </h2>
              <p className="muted mt-1 text-xs font-semibold">Top line (tomato) is systolic, bottom line (teal) is diastolic.</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {bpSummary.count > 0 ? (
                <span className="chip">
                  Avg {bpSummary.avgSys}/{bpSummary.avgDia} mmHg
                </span>
              ) : null}
              <Link href="/bp" className="btn btn-ghost btn-sm">
                Diary <ArrowRight size={14} />
              </Link>
            </div>
          </div>
          <BpChart entries={bps} days={days} today={today} height={220} />
          {bpSummary.count > 0 ? (
            <p className="muted mt-3 text-xs font-semibold">
              {bpSummary.count} reading{bpSummary.count === 1 ? "" : "s"} in the last {days} days · {bpSummary.highCount} at/above 135/85
              {bpSummary.mixedCount > 0 ? ` · ${bpSummary.mixedCount} mixed` : ""}
              {lastBp && lastBpCat ? (
                <>
                  {" "}· latest {lastBp.systolic}/{lastBp.diastolic}{" "}
                  <span className={`chip stamp-${lastBpCat.tone} !py-0 align-middle text-[10px]`}>{lastBpCat.short}</span>
                </>
              ) : null}
            </p>
          ) : (
            <p className="muted mt-3 text-sm font-medium">
              No readings in this range.{" "}
              <Link href="/bp" className="inline-block py-1 font-bold underline decoration-2 underline-offset-2">
                Log a reading
              </Link>{" "}
              or widen the range to see older ones.
            </p>
          )}
        </section>
      </div>

      <p className="muted mt-5 flex items-center justify-center gap-1.5 text-center text-xs font-semibold">
        <LineChart size={13} /> Trends are for you and your health worker — never for selling you something.
      </p>
    </div>
  );
}
