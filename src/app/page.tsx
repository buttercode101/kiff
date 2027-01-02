"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Droplets,
  Fish,
  Gamepad2,
  HeartPulse,
  Lock,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
  Trophy,
  Utensils,
  Wand2,
} from "lucide-react";
import { useKiff } from "@/lib/store";
import { formatDateLong, greeting, todayISO } from "@/lib/date";
import { formatEnergy, formatMl } from "@/lib/units";
import { bpInLastDays, classifyBp, sortBpByTime, summariseBp } from "@/lib/bp";
import { loggingStreak, smoothWeights, waterGoalStreak, weightStats } from "@/lib/trend";
import { overTargetLine } from "@/lib/nutrition";
import { dayIndex } from "@/lib/insights";
import { waterTotalFor, useWaterLogger } from "@/lib/useWaterLogger";
import { playPop } from "@/lib/sounds";
import { useTilt } from "@/lib/useTilt";
import { EnergyRing, MacroBar, Sparkline } from "@/components/charts";
import GameModal, { type GameKey } from "@/components/Games";
import { MEALS } from "@/components/FoodPicker";
import { CoachCards, PlateBalanceCard, QuickLog } from "@/components/features";
import { MealGlyph } from "@/components/icons";
import { ErrorNote, Modal, PageHeader } from "@/components/ui";

const INSIGHTS = [
  "One reading is a data point, not a verdict. Patterns are the plot.",
  "Pap is not the villain. Portion size is just a number you can see now.",
  "A missed log is a missed log — not a moral failing. Carry on.",
  "Water first. The kettle can wait.",
  "The scale measures gravity, not your worth.",
  "Biltong is basically protein with a passport.",
  "If today was a write-off, tomorrow's diary is already blank and waiting.",
  "You don't have to eat like a magazine cover. Eat like a person with a life.",
  "Systolic top, diastolic bottom. If the numbers swap, check the cuff.",
  "You can't out-run a bad week, and you don't need to. Just log the next thing.",
];

function StatCardHeader({
  icon,
  title,
  tint,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  tint: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2.5 font-display text-[1.02rem] font-extrabold leading-tight">
        <span
          className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line/75 shadow-[inset_0_1px_0_0_var(--glass-hi)]"
          style={{ background: tint }}
          aria-hidden
        >
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </div>
  );
}

export default function TodayPage() {
  const router = useRouter();
  const data = useKiff((s) => s.data);
  const hydrated = useKiff((s) => s.hydrated);
  const addWeight = useKiff((s) => s.addWeight);
  const notify = useKiff((s) => s.notify);
  const bump = useKiff((s) => s.bumpUnlockCounter);
  const logWater = useWaterLogger();
  const [game, setGame] = useState<GameKey>(null);
  const [weighOpen, setWeighOpen] = useState(false);
  const [weighValue, setWeighValue] = useState("");
  const [weighError, setWeighError] = useState<string | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const ringTiltRef = useTilt<HTMLDivElement>(5);

  const today = todayISO();
  const { settings, logs, waters, weights, bps } = data;
  const unit = settings.energyUnit;
  const targets = settings.targets;
  const logsToday = logs.filter((l) => !l.deleted && l.date === today);
  const totals = logsToday.reduce(
    (a, l) => ({ kj: a.kj + l.kj, protein: a.protein + l.protein, carbs: a.carbs + l.carbs, fat: a.fat + l.fat }),
    { kj: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const waterToday = waterTotalFor(waters, today);
  const waterRatio = targets.waterMl > 0 ? Math.min(1, waterToday / targets.waterMl) : 0;
  const waterStreak = waterGoalStreak(waters, targets.waterMl, today);
  const foodStreak = loggingStreak(logs, today);
  const wStats = useMemo(() => weightStats(weights.filter((w) => !w.deleted)), [weights]);
  const wSpark = useMemo(
    () => smoothWeights(weights.filter((w) => !w.deleted)).slice(-16).map((s) => s.trendKg),
    [weights],
  );
  const bpLive = useMemo(() => sortBpByTime(bps.filter((b) => !b.deleted)), [bps]);
  const latestBp = bpLive[0];
  const bpCat = latestBp ? classifyBp(latestBp.systolic, latestBp.diastolic) : null;
  const bp7 = summariseBp(bpInLastDays(bps, 7, today));

  const insight = INSIGHTS[dayIndex(today) % INSIGHTS.length];
  const over = targets.energyKj > 0 && totals.kj > targets.energyKj;
  const firstName = settings.name.trim().split(" ")[0];
  void hydrated;

  const openRingToss = () => {
    setGame("ringtoss");
    bump("ringTossPlays");
    playPop(settings.soundOn);
  };

  const startHold = () => {
    longPressed.current = false;
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => {
      longPressed.current = true;
      openRingToss();
    }, 650);
  };
  const cancelHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  const quickWater = (ml: number, label: string) => {
    if (settings.waterLocked) {
      notify("Water is locked for tiny hands. Hold the glass on the Water page to unlock.", "info");
      return;
    }
    logWater(ml, label);
  };

  const weighInToday = () => {
    if (wStats.latestDate === today) {
      router.push("/weight");
      return;
    }
    setWeighValue("");
    setWeighError(null);
    setWeighOpen(true);
  };

  const saveQuickWeighIn = () => {
    const raw = weighValue.trim().replace(",", ".");
    const kg = Number(raw);
    if (!raw || !Number.isFinite(kg)) {
      setWeighError("Step on the scale and type the number it shows — we won't guess one for you.");
      return;
    }
    if (kg < 20 || kg > 500) {
      setWeighError("That looks out of range. Enter a weight between 20 and 500 kg.");
      return;
    }
    addWeight({ date: today, weightKg: Math.round(kg * 10) / 10, note: "Quick weigh-in from Today" });
    setWeighOpen(false);
    notify(`Weighed in at ${kg.toFixed(1)} kg. You can edit it on the Weight page.`, "good");
    playPop(settings.soundOn);
  };

  const mealsSummary = MEALS.map((m) => {
    const items = logsToday.filter((l) => l.meal === m.value);
    return { ...m, count: items.length, kj: items.reduce((a, l) => a + l.kj, 0) };
  });

  return (
    <div>
      <PageHeader
        kicker={formatDateLong(today)}
        title={firstName ? `${greeting()}, ${firstName}` : `${greeting()} there`}
        subtitle="Four signals, one screen. No streak guilt, no upsells."
        right={
          foodStreak > 1 ? (
            <span className="chip bg-mielie text-[#17130f]" title="Days in a row with food logged">
              <Trophy size={14} /> {foodStreak}-day streak
            </span>
          ) : undefined
        }
      />

      {/* Daily insight strip */}
      <div className="card-sm glass-soft mb-3.5 flex items-center gap-3 px-3.5 py-2.5">
        <span
          className="flex h-8 w-8 flex-none items-center justify-center rounded-xl border border-line/80 bg-bunny text-[#17130f] shadow-[0_4px_12px_-6px_var(--shadow-soft)]"
          aria-hidden
        >
          <Sparkles size={15} />
        </span>
        <p className="text-[0.84rem] font-semibold leading-snug">{insight}</p>
      </div>

      <div className="stagger space-y-4">
        {/* ------------------------------ Energy ------------------------------ */}
        <section className="card relative overflow-hidden p-4 sm:p-5" aria-label="Energy today">
          <div
            className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full opacity-50 blur-3xl"
            style={{ background: "radial-gradient(circle, rgba(255,200,61,0.55), transparent 68%)" }}
            aria-hidden
          />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center">
            <div className="tilt-stage mx-auto flex-none lg:mx-1">
              <div
                ref={ringTiltRef}
                role="button"
                tabIndex={0}
                aria-label="Energy ring. Tap to open the food diary. Hold for a hidden game."
                title="Tap for the food diary · hold for a hidden game"
                className="tilt mx-auto cursor-pointer select-none rounded-full p-1 transition-transform active:scale-[0.98]"
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  if (longPressed.current) {
                    longPressed.current = false;
                    return;
                  }
                  router.push("/food");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push("/food");
                  }
                  if (e.key === "g" || e.key === "G") openRingToss();
                }}
                data-testid="energy-ring"
              >
                <EnergyRing consumedKj={totals.kj} targetKj={targets.energyKj} unit={unit} size={188} />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="kicker">Energy today</p>
                  <p className="mt-0.5 font-display text-[1.25rem] font-extrabold leading-tight">
                    {logsToday.length === 0 ? "Nothing logged yet" : over ? "Tummy full, log keeps going" : "Fuel in the tank"}
                  </p>
                </div>
                <span className="chip">Target {formatEnergy(targets.energyKj, unit)}</span>
              </div>
              <div className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
                <MacroBar label="Protein" value={totals.protein} target={targets.proteinG} color="#ff5a36" />
                <MacroBar label="Carbs" value={totals.carbs} target={targets.carbsG} color="#ffc83d" />
                <MacroBar label="Fat" value={totals.fat} target={targets.fatG} color="#6c4cf1" />
              </div>
              <p className="muted mt-3 text-[0.86rem] font-medium leading-relaxed" data-testid="today-energy-copy">
                {over
                  ? overTargetLine(totals.kj - targets.energyKj, unit)
                  : logsToday.length === 0
                    ? "Tap the ring or the button to log your first bite. Search SA foods, scan a barcode, or build a plate."
                    : `${formatEnergy(Math.max(0, targets.energyKj - totals.kj), unit)} left. No pressure either way.`}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link href="/food" className="btn btn-primary btn-sm">
                  <Plus size={16} /> Log food
                </Link>
                <button type="button" className="btn btn-outline btn-sm" onClick={openRingToss}>
                  <Gamepad2 size={15} /> Ring Toss
                </button>
                <span className="muted text-[11px] font-semibold">psst… hold the ring</span>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------ Quick Log --------------------------- */}
        <section className="card p-4 sm:p-5" aria-label="Quick Log">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="kicker">Type it · say it · logged</p>
              <h2 className="mt-0.5 flex items-center gap-2 font-display text-[1.05rem] font-extrabold leading-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line/75 bg-[#ffd2c6] text-[#17130f]" aria-hidden>
                  <Wand2 size={16} />
                </span>
                Kiff Quick Log
              </h2>
            </div>
            <span className="chip">
              <ShieldCheck size={13} /> On-device · no AI bill
            </span>
          </div>
          <QuickLog />
        </section>

        {/* --------------------------- Water + Weight ------------------------- */}
        <div className="grid gap-4 md:grid-cols-2">
          <section className="card p-4 sm:p-5" aria-label="Water today">
            <StatCardHeader
              icon={<Droplets size={18} className="text-[#17130f]" />}
              title="Water"
              tint="linear-gradient(150deg,#7fe0d9,#12a8a0)"
            >
              {settings.waterLocked ? (
                <span className="chip bg-ink text-paper">
                  <Lock size={12} /> Locked
                </span>
              ) : waterStreak > 0 ? (
                <span className="chip">
                  <Trophy size={12} /> {waterStreak}-day goal streak
                </span>
              ) : null}
            </StatCardHeader>
            <div className="mt-3.5 flex items-end justify-between gap-2">
              <p className="num font-display text-[2.3rem] font-extrabold leading-none tracking-tight" data-testid="today-water-total">
                {formatMl(waterToday)}
              </p>
              <p className="muted pb-1 text-xs font-bold">of {formatMl(targets.waterMl)}</p>
            </div>
            <div className="mt-3 h-3.5 overflow-hidden rounded-full border border-line/60 bg-[var(--glass-soft)] shadow-[inset_0_1px_3px_rgba(23,19,15,0.14)]">
              <div
                className="relative h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${Math.max(waterRatio > 0 ? 8 : 0, waterRatio * 100)}%`,
                  background: "linear-gradient(90deg,#5ad8d0,#12a8a0 65%,#0b7f79)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45)",
                }}
              >
                {waterRatio >= 1 ? (
                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8.5px] font-extrabold leading-none text-[#17130f]">100%</span>
                ) : null}
              </div>
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-ocean btn-sm"
                onClick={() => quickWater(250, "Glass")}
                disabled={settings.waterLocked}
                data-testid="today-quick-water-250"
              >
                <Plus size={15} /> 250 ml
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => quickWater(500, "Bottle")} disabled={settings.waterLocked}>
                <Plus size={15} /> 500 ml
              </button>
              <Link href="/water" className="btn btn-ghost btn-sm ml-auto">
                Open tank <ChevronRight size={15} />
              </Link>
            </div>
            {settings.unlock.waterHoops && settings.unlock.littleFishy ? (
              <button
                type="button"
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-ocean-deep underline decoration-2 underline-offset-2 dark:text-sky"
                onClick={() => setGame("fishy")}
              >
                <Fish size={14} /> Visit Little Fishy
              </button>
            ) : null}
          </section>

          <section className="card p-4 sm:p-5" aria-label="Weight">
            <StatCardHeader
              icon={<Scale size={18} className="text-[#17130f]" />}
              title="Weight"
              tint="linear-gradient(150deg,#a892ff,#6c4cf1)"
            >
              <Link href="/weight" className="chip chip-btn">
                Details <ChevronRight size={13} />
              </Link>
            </StatCardHeader>
            <div className="mt-3.5">
              {wStats.latest !== null ? (
                <>
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="num font-display text-[2.3rem] font-extrabold leading-none tracking-tight" data-testid="today-weight-latest">
                        {wStats.latest.toFixed(1)} <span className="text-base font-bold">kg</span>
                      </p>
                      <p className="muted mt-1.5 text-[11.5px] font-bold">
                        Trend {wStats.trend?.toFixed(1)} kg
                        {wStats.weeklyRate !== null ? ` · ${wStats.weeklyRate > 0 ? "+" : ""}${wStats.weeklyRate.toFixed(2)} kg/week` : ""}
                      </p>
                    </div>
                    <Sparkline values={wSpark} color="#6c4cf1" />
                  </div>
                  <p className="muted mt-2.5 text-[0.86rem] font-medium leading-relaxed">
                    {wStats.change !== null && wStats.count > 1
                      ? `Trend ${wStats.change <= 0 ? "down" : "up"} ${Math.abs(wStats.change).toFixed(1)} kg since ${wStats.firstDate}. The line is the trend; the dots are noise.`
                      : "First weigh-in banked. The trend line will show up as you add more."}
                  </p>
                </>
              ) : (
                <p className="muted text-[0.86rem] font-medium leading-relaxed">
                  No weigh-ins yet. One number on one day doesn&apos;t define you — the trend does.
                </p>
              )}
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-yellow btn-sm" onClick={weighInToday} data-testid="today-weigh-in">
                <Plus size={15} /> {wStats.latestDate === today ? "Edit today's weigh-in" : "Quick weigh-in"}
              </button>
              <Link href="/weight" className="btn btn-ghost btn-sm">
                Trend chart <ChevronRight size={15} />
              </Link>
            </div>
          </section>
        </div>

        {/* ------------------------------- BP + Meals -------------------------- */}
        <div className="grid gap-4 md:grid-cols-2">
          <section className="card p-4 sm:p-5" aria-label="Blood pressure">
            <StatCardHeader
              icon={<HeartPulse size={18} className="text-[#17130f]" />}
              title="Blood pressure"
              tint="linear-gradient(150deg,#ff9c83,#ff5a36)"
            >
              <Link href="/bp" className="chip chip-btn">
                Diary <ChevronRight size={13} />
              </Link>
            </StatCardHeader>
            <div className="mt-3.5">
              {latestBp && bpCat ? (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <p className="num font-display text-[2.3rem] font-extrabold leading-none tracking-tight" data-testid="today-bp-latest">
                      {latestBp.systolic}
                      <span className="mx-1 text-xl opacity-50">/</span>
                      {latestBp.diastolic}
                    </p>
                    <span className={`chip flex-none stamp-${bpCat.tone}`}>{bpCat.short}</span>
                  </div>
                  <p className="muted mt-1.5 text-[11.5px] font-bold">
                    mmHg · {latestBp.pulse ? `pulse ${latestBp.pulse} bpm · ` : ""}
                    {latestBp.date}
                    {latestBp.time ? ` ${latestBp.time}` : ""}
                  </p>
                  {bpCat.outOfRange.length > 0 ? (
                    <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em]" data-testid="today-bp-outofrange">
                      Out of range: {bpCat.outOfRange.join(" · ")}
                    </p>
                  ) : null}
                  <p className="muted mt-2.5 text-[0.86rem] font-medium leading-relaxed">
                    {bpCat.summary}
                    {bp7.count > 1 ? ` 7-day average: ${bp7.avgSys}/${bp7.avgDia} mmHg (${bp7.count} readings).` : ""}
                  </p>
                </>
              ) : (
                <p className="muted text-[0.86rem] font-medium leading-relaxed">
                  No readings yet. Log the top number, bottom number and pulse — then share a clean clinic PDF whenever you need one.
                </p>
              )}
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <Link href="/bp" className="btn btn-primary btn-sm">
                <Plus size={15} /> Log a reading
              </Link>
              <Link href="/bp#clinic-pack" className="btn btn-ghost btn-sm">
                Clinic PDF <ChevronRight size={15} />
              </Link>
            </div>
          </section>

          <section className="card overflow-hidden" aria-label="Today's meals">
            <div className="p-4 pb-3 sm:p-5 sm:pb-3">
              <StatCardHeader
                icon={<Utensils size={18} className="text-[#17130f]" />}
                title="Today's plates"
                tint="linear-gradient(150deg,#ffe38f,#ffc83d)"
              >
                <Link href="/food" className="btn btn-outline btn-sm">
                  Open diary <ArrowRight size={15} />
                </Link>
              </StatCardHeader>
            </div>
            <div className="grid grid-cols-2 gap-2 p-3 pt-0 sm:grid-cols-2">
              {mealsSummary.map((m) => (
                <Link
                  key={m.value}
                  href="/food"
                  className="glass-soft group flex flex-col gap-1 rounded-2xl border border-line/60 px-3.5 py-2.5 transition hover:border-line"
                >
                  <span className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-muted">
                    <MealGlyph meal={m.value} size={14} className="text-tomato-deep dark:text-tomato" /> {m.label}
                  </span>
                  <span className="num font-display text-[1.05rem] font-extrabold leading-tight">{formatEnergy(m.kj, unit)}</span>
                  <span className="muted text-[11px] font-semibold">{m.count === 0 ? "Nothing yet" : `${m.count} item${m.count === 1 ? "" : "s"}`}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* ---------------------------- Plate Balance -------------------------- */}
        <PlateBalanceCard />

        {/* ------------------------------ Coach -------------------------------- */}
        <CoachCards />

        {/* ------------------------------ Arcade ------------------------------ */}
        <section className="card overflow-hidden" aria-label="Kiff arcade">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <span
                className="flex h-10 w-10 flex-none items-center justify-center rounded-2xl border border-line/80 bg-mielie text-[#17130f] shadow-[0_4px_12px_-6px_var(--shadow-soft)]"
                aria-hidden
              >
                <Gamepad2 size={20} />
              </span>
              <div>
                <h2 className="font-display text-[0.98rem] font-extrabold leading-snug">The Kiff arcade (because health apps are too serious)</h2>
                <p className="muted mt-1 text-[0.84rem] font-medium leading-relaxed">
                  Hold the energy ring for <strong>Ring Toss</strong>. Hit your water goal to unlock <strong>Water Hoops</strong>; keep it up for 7 days to hatch{" "}
                  <strong>Little Fishy</strong>. No coins, no ads, no “watch a video to continue”.
                </p>
              </div>
            </div>
            <div className="flex flex-none flex-wrap gap-2">
              <button type="button" className="btn btn-yellow btn-sm" onClick={openRingToss}>
                Ring Toss
              </button>
              <button
                type="button"
                className="btn btn-ocean btn-sm"
                onClick={() => setGame("ringtoss")}
                disabled={!settings.unlock.waterHoops}
                title={settings.unlock.waterHoops ? "Water Hoops unlocked — same physics, wetter" : "Hit your water goal once to unlock"}
              >
                {settings.unlock.waterHoops ? "Water Hoops" : "Water Hoops locked"}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setGame("fishy")}
                disabled={!settings.unlock.littleFishy}
                title={settings.unlock.littleFishy ? "Say hi to Fishy" : "7 water-goal days unlocks Little Fishy"}
              >
                <Fish size={14} /> {settings.unlock.littleFishy ? "Little Fishy" : "Fishy locked"}
              </button>
            </div>
          </div>
        </section>
      </div>

      <p className="muted mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] font-semibold">
        <ShieldCheck size={13} className="flex-none" /> Kiff is a tracking tool, not a medical device. Food values are typical estimates.
      </p>

      <Modal open={weighOpen} onClose={() => setWeighOpen(false)} title="Quick weigh-in" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveQuickWeighIn();
          }}
          className="space-y-3"
          noValidate
        >
          <p className="muted text-sm font-medium leading-relaxed">
            Type the reading from today&apos;s scale. Kiff only logs what you actually measured — it never fills in a guess from
            your last weigh-in or trend.
          </p>
          <div>
            <label htmlFor="today-weigh-input" className="label">
              Today&apos;s weight
            </label>
            <div className="relative">
              <input
                id="today-weigh-input"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={20}
                max={500}
                className="input num pr-12 text-2xl font-extrabold"
                placeholder="e.g. 72.4"
                value={weighValue}
                onChange={(e) => {
                  setWeighValue(e.target.value);
                  setWeighError(null);
                }}
                autoFocus
                data-testid="today-weigh-input"
              />
              <span className="muted pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-display text-sm font-bold">
                kg
              </span>
            </div>
            {wStats.latest !== null ? (
              <p className="muted mt-1.5 text-[11px] font-semibold">
                Last recorded: {wStats.latest.toFixed(1)} kg{wStats.latestDate ? ` on ${wStats.latestDate}` : ""}. Use today&apos;s actual number.
              </p>
            ) : null}
          </div>
          {weighError ? <ErrorNote>{weighError}</ErrorNote> : null}
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost flex-1" onClick={() => setWeighOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary flex-1" data-testid="today-weigh-save">
              Save weigh-in
            </button>
          </div>
        </form>
      </Modal>

      <GameModal game={game} onClose={() => setGame(null)} />
    </div>
  );
}
