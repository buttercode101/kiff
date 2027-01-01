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
  Sparkles,
  Trophy,
  Utensils,
} from "lucide-react";
import { useKiff } from "@/lib/store";
import { formatDateLong, greeting, todayISO } from "@/lib/date";
import { formatEnergy, formatMl } from "@/lib/units";
import { bpInLastDays, classifyBp, sortBpByTime, summariseBp } from "@/lib/bp";
import { loggingStreak, smoothWeights, waterGoalStreak, weightStats } from "@/lib/trend";
import { overTargetLine } from "@/lib/nutrition";
import { waterTotalFor, useWaterLogger } from "@/lib/useWaterLogger";
import { playPop } from "@/lib/sounds";
import { useTilt } from "@/lib/useTilt";
import { EnergyRing, MacroBar, Sparkline } from "@/components/charts";
import GameModal, { type GameKey } from "@/components/Games";
import { MEALS } from "@/components/FoodPicker";
import { PageHeader } from "@/components/ui";
import { CATEGORY_META } from "@/data/foods";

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

export default function TodayPage() {
  const router = useRouter();
  const data = useKiff((s) => s.data);
  const hydrated = useKiff((s) => s.hydrated);
  const addWeight = useKiff((s) => s.addWeight);
  const notify = useKiff((s) => s.notify);
  const bump = useKiff((s) => s.bumpUnlockCounter);
  const logWater = useWaterLogger();
  const [game, setGame] = useState<GameKey>(null);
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

  const insight = INSIGHTS[Math.floor(new Date().setHours(0, 0, 0, 0) / 86_400_000) % INSIGHTS.length];
  const over = targets.energyKj > 0 && totals.kj > targets.energyKj;
  const firstName = settings.name.trim().split(" ")[0];

  // Dynamic import not needed; router is used for short tap.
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
    const val = wStats.latest ?? wStats.trend ?? 70;
    addWeight({ date: today, weightKg: Math.round(val * 10) / 10, note: "Quick log from Today" });
    notify(`Weighed in at ${(Math.round(val * 10) / 10).toFixed(1)} kg. You can edit it on the Weight page.`, "good");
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

      {/* Insight strip */}
      <div className="card-sm glass-soft mb-4 flex items-center gap-3 px-3.5 py-2.5">
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-xl border-2 border-line bg-bunny text-[#17130f] shadow-[2px_2px_0_0_var(--shadow)]" aria-hidden>
          <Sparkles size={16} />
        </span>
        <p className="text-sm font-semibold leading-snug">{insight}</p>
      </div>

      <div className="stagger grid gap-4 md:grid-cols-2">
        {/* ------------------------------ Energy ------------------------------ */}
        <section className="card p-4 sm:p-5 md:col-span-2" aria-label="Energy today">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
            <div className="tilt-stage mx-auto flex-none lg:mx-0">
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
                <EnergyRing consumedKj={totals.kj} targetKj={targets.energyKj} unit={unit} size={190} />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-tomato-deep dark:text-tomato">Energy today</p>
                  <p className="font-display text-xl font-extrabold leading-tight">
                    {logsToday.length === 0 ? "Nothing logged yet" : over ? "Tummy full, log keeps going" : "Fuel in the tank"}
                  </p>
                </div>
                <span className="chip">Target {formatEnergy(targets.energyKj, unit)}</span>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <MacroBar label="Protein" value={totals.protein} target={targets.proteinG} color="#ff5a36" />
                <MacroBar label="Carbs" value={totals.carbs} target={targets.carbsG} color="#ffc83d" />
                <MacroBar label="Fat" value={totals.fat} target={targets.fatG} color="#6c4cf1" />
              </div>
              <p className="muted mt-3 text-sm font-medium" data-testid="today-energy-copy">
                {over
                  ? overTargetLine(totals.kj - targets.energyKj, unit)
                  : logsToday.length === 0
                    ? "Tap the ring or the button to log your first bite. Search SA foods, scan a barcode, or build a plate."
                    : `${formatEnergy(Math.max(0, targets.energyKj - totals.kj), unit)} left. No pressure either way.`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/food" className="btn btn-primary btn-sm">
                  <Plus size={16} /> Log food
                </Link>
                <button type="button" className="btn btn-outline btn-sm" onClick={openRingToss}>
                  <Gamepad2 size={15} /> Ring Toss
                </button>
                <span className="muted self-center text-xs font-semibold">psst… hold the ring</span>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------- Water ------------------------------ */}
        <section className="card overflow-hidden" aria-label="Water today">
          <div className="accent-ocean flex items-center justify-between gap-2 rounded-none border-0 border-b-2 px-4 py-3 shadow-none">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <Droplets size={20} /> Water
            </h2>
            {settings.waterLocked ? (
              <span className="chip border-[#17130f] bg-[#17130f] text-[#fff6e9]">
                <Lock size={12} /> Locked
              </span>
            ) : waterStreak > 0 ? (
              <span className="chip border-[#17130f] bg-[#fff6e9] text-[#17130f]">
                <Trophy size={12} /> {waterStreak}-day goal streak
              </span>
            ) : null}
          </div>
          <div className="p-4">
            <div className="flex items-end justify-between gap-2">
              <p className="num font-display text-[2.5rem] font-extrabold leading-none" data-testid="today-water-total">
                {formatMl(waterToday)}
              </p>
              <p className="muted pb-1 text-sm font-bold">of {formatMl(targets.waterMl)}</p>
            </div>
            <div className="mt-2.5 h-5 overflow-hidden rounded-full border-2 border-line bg-chip">
              <div
                className="flex h-full items-center justify-end rounded-full bg-ocean pr-1 transition-[width] duration-500"
                style={{ width: `${Math.max(waterRatio > 0 ? 8 : 0, waterRatio * 100)}%` }}
              >
                {waterRatio >= 1 ? <span className="text-[9px] font-extrabold text-[#17130f]">100%</span> : null}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-ocean btn-sm" onClick={() => quickWater(250, "Glass")} disabled={settings.waterLocked} data-testid="today-quick-water-250">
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
              <button type="button" className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-ocean-deep underline decoration-2 underline-offset-2 dark:text-sky" onClick={() => setGame("fishy")}>
                <Fish size={14} /> Visit Little Fishy
              </button>
            ) : null}
          </div>
        </section>

        {/* ------------------------------- Weight ----------------------------- */}
        <section className="card overflow-hidden" aria-label="Weight">
          <div className="accent-bunny flex items-center justify-between gap-2 rounded-none border-0 border-b-2 px-4 py-3 shadow-none">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <Scale size={20} /> Weight
            </h2>
            <Link href="/weight" className="chip border-[#17130f] bg-[#fff6e9] text-[#17130f]">
              Details <ChevronRight size={13} />
            </Link>
          </div>
          <div className="p-4">
            {wStats.latest !== null ? (
              <>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="num font-display text-[2.5rem] font-extrabold leading-none" data-testid="today-weight-latest">
                      {wStats.latest.toFixed(1)} <span className="text-lg">kg</span>
                    </p>
                    <p className="muted mt-1 text-xs font-bold">
                      Trend {wStats.trend?.toFixed(1)} kg
                      {wStats.weeklyRate !== null ? ` · ${wStats.weeklyRate > 0 ? "+" : ""}${wStats.weeklyRate.toFixed(2)} kg/week` : ""}
                    </p>
                  </div>
                  <Sparkline values={wSpark} color="#6c4cf1" />
                </div>
                <p className="muted mt-2 text-sm font-medium">
                  {wStats.change !== null && wStats.count > 1
                    ? `Trend ${wStats.change <= 0 ? "down" : "up"} ${Math.abs(wStats.change).toFixed(1)} kg since ${wStats.firstDate}. The line is the trend; the dots are noise.`
                    : "First weigh-in banked. The trend line will show up as you add more."}
                </p>
              </>
            ) : (
              <p className="muted text-sm font-medium">No weigh-ins yet. One number on one day doesn&apos;t define you — the trend does.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-yellow btn-sm" onClick={weighInToday} data-testid="today-weigh-in">
                <Plus size={15} /> {wStats.latestDate === today ? "Edit today's weigh-in" : "Quick weigh-in"}
              </button>
              <Link href="/weight" className="btn btn-ghost btn-sm">
                Trend chart <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* -------------------------------- BP -------------------------------- */}
        <section className="card overflow-hidden" aria-label="Blood pressure">
          <div className="accent-tomato flex items-center justify-between gap-2 rounded-none border-0 border-b-2 px-4 py-3 shadow-none">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <HeartPulse size={20} /> Blood pressure
            </h2>
            <Link href="/bp" className="chip border-[#17130f] bg-[#fff6e9] text-[#17130f]">
              Diary <ChevronRight size={13} />
            </Link>
          </div>
          <div className="p-4">
            {latestBp && bpCat ? (
              <>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="num font-display text-[2.5rem] font-extrabold leading-none" data-testid="today-bp-latest">
                      {latestBp.systolic}
                      <span className="mx-1 text-xl opacity-60">/</span>
                      {latestBp.diastolic}
                    </p>
                    <p className="muted mt-1 text-xs font-bold">
                      mmHg · {latestBp.pulse ? `pulse ${latestBp.pulse} bpm · ` : ""}
                      {latestBp.date}
                      {latestBp.time ? ` ${latestBp.time}` : ""}
                    </p>
                  </div>
                  <span className={`chip flex-none stamp-${bpCat.tone}`}>{bpCat.short}</span>
                </div>
                <p className="muted mt-2 text-sm font-medium">
                  {bpCat.summary}
                  {bp7.count > 1 ? ` 7-day average: ${bp7.avgSys}/${bp7.avgDia} mmHg (${bp7.count} readings).` : ""}
                </p>
              </>
            ) : (
              <p className="muted text-sm font-medium">
                No readings yet. Log the top number, bottom number and pulse — then share a clean clinic PDF whenever you need one.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/bp" className="btn btn-primary btn-sm">
                <Plus size={15} /> Log a reading
              </Link>
              <Link href="/bp#clinic-pack" className="btn btn-ghost btn-sm">
                Clinic PDF <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* ---------------------------- Meals today --------------------------- */}
        <section className="card overflow-hidden md:col-span-2" aria-label="Today's meals">
          <div className="flex items-center justify-between gap-2 border-b-2 border-line px-4 py-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <Utensils size={19} /> Today&apos;s plates
            </h2>
            <Link href="/food" className="btn btn-outline btn-sm">
              Open diary <ArrowRight size={15} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-px bg-line/15 sm:grid-cols-4">
            {mealsSummary.map((m) => (
              <Link key={m.value} href="/food" className="group flex flex-col gap-1 bg-card px-4 py-3 transition hover:bg-chip/70">
                <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                  <span aria-hidden>{m.emoji}</span> {m.label}
                </span>
                <span className="num font-display text-lg font-extrabold leading-tight">{formatEnergy(m.kj, unit)}</span>
                <span className="muted text-xs font-semibold">{m.count === 0 ? "Nothing yet" : `${m.count} item${m.count === 1 ? "" : "s"}`}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ------------------------------ Arcade ------------------------------ */}
        <section className="card overflow-hidden md:col-span-2" aria-label="Kiff arcade">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-2xl border-2 border-line bg-mielie text-[#17130f]" aria-hidden>
                <Gamepad2 size={20} />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold">The Kiff arcade (because health apps are too serious)</h2>
                <p className="muted mt-0.5 text-sm font-medium">
                  Hold the energy ring for <strong>Ring Toss</strong>. Hit your water goal to unlock <strong>Water Hoops</strong>; keep it up for 7 days to hatch <strong>Little Fishy</strong>. No coins, no ads, no “watch a video to continue”.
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
                {settings.unlock.waterHoops ? "Water Hoops" : "Water Hoops 🔒"}
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setGame("fishy")} disabled={!settings.unlock.littleFishy} title={settings.unlock.littleFishy ? "Say hi to Fishy" : "7 water-goal days unlocks Little Fishy"}>
                <Fish size={14} /> {settings.unlock.littleFishy ? "Little Fishy" : "Fishy 🔒"}
              </button>
            </div>
          </div>
        </section>
      </div>

      <p className="muted mt-6 text-center text-xs font-semibold">
        Kiff is a tracking tool, not a medical device. Food values are typical estimates. {CATEGORY_META.all.emoji}
      </p>

      <GameModal game={game} onClose={() => setGame(null)} />
    </div>
  );
}
