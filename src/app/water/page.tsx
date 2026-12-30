"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Droplets, Fish, Gamepad2, Lock, LockOpen, Plus, Trash2, Trophy, Undo2 } from "lucide-react";
import { useKiff } from "@/lib/store";
import { formatMl } from "@/lib/units";
import { todayISO } from "@/lib/date";
import { waterByDay, waterGoalStreak } from "@/lib/trend";
import { lastNDates } from "@/lib/date";
import { useWaterLogger, waterTotalFor } from "@/lib/useWaterLogger";
import { playPop } from "@/lib/sounds";
import WaterTank from "@/components/WaterTank";
import { WaterBars } from "@/components/charts";
import GameModal, { type GameKey } from "@/components/Games";
import { PageHeader } from "@/components/ui";

const CUPS: { ml: number; label: string; emoji: string; hint?: string }[] = [
  { ml: 200, label: "200 ml", emoji: "🥃", hint: "small glass" },
  { ml: 250, label: "250 ml", emoji: "🥛", hint: "glass" },
  { ml: 500, label: "500 ml", emoji: "🍶", hint: "bottle" },
  { ml: 750, label: "750 ml", emoji: "🫙", hint: "big bottle" },
];

const HOLD_MS = 900;

export default function WaterPage() {
  const waters = useKiff((s) => s.data.waters);
  const targets = useKiff((s) => s.data.settings.targets);
  const locked = useKiff((s) => s.data.settings.waterLocked);
  const unlock = useKiff((s) => s.data.settings.unlock);
  const deleteWater = useKiff((s) => s.deleteWater);
  const notify = useKiff((s) => s.notify);
  const logWater = useWaterLogger();

  const today = todayISO();
  const todayLogs = useMemo(
    () => waters.filter((w) => !w.deleted && w.date === today).sort((a, b) => b.createdAt - a.createdAt),
    [waters, today],
  );
  const total = waterTotalFor(waters, today);
  const goal = targets.waterMl;
  const ratio = goal > 0 ? total / goal : 0;
  const streak = waterGoalStreak(waters, goal, today);
  const week = useMemo(() => waterByDay(waters, lastNDates(7, today)), [waters, today]);
  const goalDaysWeek = week.filter((d) => goal > 0 && d.ml >= goal).length;

  const [splashKey, setSplashKey] = useState(0);
  const [custom, setCustom] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [game, setGame] = useState<GameKey>(null);
  const [gameWater, setGameWater] = useState(false);

  // ---- Hold-to-lock ("tiny hands") gesture state ----
  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdStart = useRef<number | null>(null);
  const holdRaf = useRef<number | null>(null);
  const holdDone = useRef(false);

  const stopHoldLoop = useCallback(() => {
    if (holdRaf.current !== null) {
      cancelAnimationFrame(holdRaf.current);
      holdRaf.current = null;
    }
  }, []);

  const beginHold = useCallback(() => {
    if (holdStart.current !== null) return;
    holdDone.current = false;
    holdStart.current = performance.now();
    setHolding(true);
    setHoldProgress(0);
    const tick = (now: number) => {
      const start = holdStart.current;
      if (start === null) return;
      const p = Math.min(1, (now - start) / HOLD_MS);
      setHoldProgress(p);
      if (p >= 1) {
        holdDone.current = true;
        holdStart.current = null;
        stopHoldLoop();
        setHolding(false);
        setHoldProgress(0);
        const state = useKiff.getState();
        const next = !state.data.settings.waterLocked;
        state.updateSettings({ waterLocked: next });
        playPop(state.data.settings.soundOn);
        try {
          navigator.vibrate?.(next ? 35 : [18, 40, 18]);
        } catch {
          // ignore
        }
        state.notify(
          next
            ? "Locked for tiny hands. Hold the glass for a second to unlock."
            : "Unlocked. The water is yours again.",
          next ? "info" : "good",
        );
        return;
      }
      holdRaf.current = requestAnimationFrame(tick);
    };
    holdRaf.current = requestAnimationFrame(tick);
  }, [stopHoldLoop]);

  const endHold = useCallback(() => {
    if (holdDone.current) {
      holdDone.current = false;
      return;
    }
    holdStart.current = null;
    stopHoldLoop();
    setHolding(false);
    setHoldProgress(0);
  }, [stopHoldLoop]);

  useEffect(() => {
    return () => {
      holdStart.current = null;
      stopHoldLoop();
    };
  }, [stopHoldLoop]);

  const add = (ml: number, label: string) => {
    if (locked) {
      notify("Water is locked for tiny hands. Hold the glass to unlock.", "info");
      return;
    }
    if (!Number.isFinite(ml) || ml <= 0) return;
    logWater(Math.round(ml), label);
    setSplashKey((k) => k + 1);
  };

  const addCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const ml = Number(custom.replace(",", "."));
    if (!custom.trim() || !Number.isFinite(ml) || ml <= 0) {
      setCustomError("How many ml? e.g. 300");
      return;
    }
    if (ml > 5000) {
      setCustomError("More than 5 L in one go? Check the number (or call a doctor).");
      return;
    }
    setCustomError(null);
    add(ml, "Custom");
    setCustom("");
  };

  const undo = () => {
    if (locked) {
      notify("Water is locked for tiny hands. Hold the glass to unlock.", "info");
      return;
    }
    const last = todayLogs[0];
    if (!last) {
      notify("Nothing to undo today.", "info");
      return;
    }
    deleteWater(last.id);
    notify(`Removed ${formatMl(last.amountMl)}. No questions asked.`, "info");
  };

  const openGame = (which: GameKey, water = false) => {
    setGame(which);
    setGameWater(water);
  };

  const fishyStreak = Math.min(7, streak);

  return (
    <div>
      <PageHeader
        kicker="Hydration station"
        title="Water"
        subtitle="Tap a cup, watch the tank fill. Hold the giant glass for a second to lock it against tiny hands."
        right={
          streak > 0 ? (
            <span className="chip bg-mielie text-[#17130f]" data-testid="water-streak-chip">
              <Trophy size={14} /> {streak}-day goal streak
            </span>
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* ------------------------------- Tank + cups ------------------------------ */}
        <section className="min-w-0" aria-label="Water tank and cups">
          <div
            role="button"
            tabIndex={0}
            aria-label={locked ? "Water tank locked. Hold for one second to unlock." : "Water tank. Hold for one second to lock for tiny hands."}
            aria-pressed={locked}
            className="relative cursor-pointer touch-none select-none rounded-[2rem] outline-offset-4"
            onPointerDown={(e) => {
              if (e.button !== undefined && e.button !== 0) return;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              beginHold();
            }}
            onPointerUp={endHold}
            onPointerCancel={endHold}
            onPointerLeave={endHold}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                e.preventDefault();
                beginHold();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                endHold();
              }
            }}
            data-testid="water-tank-hold"
          >
            <div className={splashKey > 0 && !locked ? "animate-splash" : ""}>
              <WaterTank ml={total} goalMl={goal} locked={locked} splashKey={locked ? 0 : splashKey} />
            </div>

            {/* Hold progress */}
            {holding ? (
              <div className="pointer-events-none absolute inset-0 flex items-end justify-center rounded-[2rem] bg-[#17130f]/25 p-4" data-testid="water-hold-progress">
                <div className="w-full max-w-[260px] rounded-2xl border-2 border-[#17130f] bg-[#fff6e9] px-3 py-2 text-center text-[#17130f] shadow-[3px_3px_0_0_#17130f]">
                  <p className="text-xs font-extrabold uppercase tracking-wider">
                    {locked ? "Keep holding to unlock…" : "Keep holding to lock…"}
                  </p>
                  <div className="mt-1.5 h-3 overflow-hidden rounded-full border-2 border-[#17130f] bg-[#f4e4cd]">
                    <div className="hold-fill h-full bg-[#ff5a36]" style={{ width: `${Math.round(holdProgress * 100)}%` }} />
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="muted inline-flex items-center gap-1.5 text-xs font-bold" data-testid="water-lock-hint">
              {locked ? <Lock size={14} /> : <LockOpen size={14} />}
              {locked ? "Locked — hold the glass for a second to unlock." : "Hold the glass for a second to lock for tiny hands."}
            </p>
            {total > 0 && !locked ? (
              <button type="button" className="btn btn-outline btn-sm" onClick={undo} data-testid="water-undo" disabled={todayLogs.length === 0}>
                <Undo2 size={15} /> Undo last
              </button>
            ) : null}
          </div>

          {/* Cups */}
          <div className="card mt-3 p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
                <Droplets size={18} /> Tap a cup
              </h2>
              <span className="muted text-xs font-bold">
                {formatMl(total)} / {formatMl(goal)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CUPS.map((c) => (
                <button
                  key={c.ml}
                  type="button"
                  className="btn card-press flex-col gap-0.5 !px-2 !py-2.5"
                  onClick={() => add(c.ml, c.label)}
                  disabled={locked}
                  data-testid={`water-cup-${c.ml}`}
                  aria-label={`Add ${c.label} (${c.hint})`}
                >
                  <span className="text-xl" aria-hidden>
                    {c.emoji}
                  </span>
                  <span className="text-sm leading-none">{c.label}</span>
                  <span className="muted text-[10px] font-bold uppercase tracking-wide">{c.hint}</span>
                </button>
              ))}
            </div>

            {!locked ? (
              <form className="mt-3 flex items-start gap-2" onSubmit={addCustom} noValidate>
                <div className="min-w-0 flex-1">
                  <label htmlFor="water-custom" className="sr-only">
                    Custom amount in millilitres
                  </label>
                  <input
                    id="water-custom"
                    type="number"
                    inputMode="numeric"
                    className="input num"
                    placeholder="Custom ml (e.g. 300)"
                    value={custom}
                    onChange={(e) => {
                      setCustom(e.target.value);
                      setCustomError(null);
                    }}
                    min={1}
                    max={5000}
                    data-testid="water-custom-input"
                  />
                </div>
                <button type="submit" className="btn btn-ocean flex-none" data-testid="water-custom-add">
                  <Plus size={17} /> Add
                </button>
              </form>
            ) : (
              <p className="muted mt-3 rounded-xl border-2 border-dashed border-line/40 px-3 py-2 text-center text-xs font-bold">
                Logging is paused while the tank is locked. Hold the glass to unlock.
              </p>
            )}
            {customError ? (
              <p role="alert" className="mt-2 rounded-xl border-2 border-[#e8431f] bg-[#ffe3db] px-3 py-1.5 text-xs font-semibold text-[#8a1c05]">
                {customError}
              </p>
            ) : null}

            {ratio >= 1 ? (
              <p className="mt-3 rounded-xl border-2 border-[#17130f] bg-[#d8f3e3] px-3 py-2 text-center text-sm font-extrabold text-[#14532d]" role="status">
                Goal hit for today — {formatMl(total)}. Lekker. Extra sips still count.
              </p>
            ) : ratio >= 0.75 ? (
              <p className="muted mt-3 text-center text-xs font-bold">
                Almost there — {formatMl(Math.max(0, goal - total))} to go. No pressure, just a nudge.
              </p>
            ) : null}
          </div>
        </section>

        {/* ------------------------------ Side column ------------------------------ */}
        <div className="min-w-0 space-y-4">
          {/* Today's sips */}
          <section className="card overflow-hidden" aria-label="Today's water log">
            <div className="flex items-center justify-between gap-2 border-b-2 border-line px-4 py-3">
              <h2 className="font-display text-base font-extrabold">Today&apos;s sips</h2>
              <span className="chip">{todayLogs.length} log{todayLogs.length === 1 ? "" : "s"}</span>
            </div>
            {todayLogs.length === 0 ? (
              <p className="muted px-4 py-4 text-sm font-medium">
                Nothing yet. Tap a cup or the glass of water in your hand right now. We&apos;ll wait.
              </p>
            ) : (
              <ul className="max-h-56 divide-y-2 divide-dashed divide-line/20 overflow-y-auto">
                {todayLogs.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-2 px-4 py-2" data-testid="water-log-item">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-xl border-2 border-line bg-[#c9edff] text-[#17130f]" aria-hidden>
                        💧
                      </span>
                      <div className="min-w-0">
                        <p className="num text-sm font-extrabold leading-tight">{formatMl(w.amountMl)}</p>
                        <p className="muted truncate text-[11px] font-bold">
                          {w.label || "Water"} ·{" "}
                          {new Date(w.createdAt).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon !h-9 !w-9 !min-h-9"
                      onClick={() => {
                        deleteWater(w.id);
                        notify(`Removed ${formatMl(w.amountMl)}.`, "info");
                      }}
                      disabled={locked}
                      aria-label={`Remove ${formatMl(w.amountMl)} logged at ${new Date(w.createdAt).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 7-day bars */}
          <section className="card p-4" aria-label="Last 7 days of water">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold leading-tight">Last 7 days</h2>
                <p className="muted text-xs font-semibold">
                  {goalDaysWeek} of 7 days hit the goal · avg {formatMl(Math.round(week.reduce((a, d) => a + d.ml, 0) / 7))}
                </p>
              </div>
              <span className="chip">Goal {formatMl(goal)}</span>
            </div>
            <WaterBars data={week} goalMl={goal} />
          </section>

          {/* Arcade / unlocks */}
          <section className="card overflow-hidden" aria-label="Water rewards">
            <div className="flex items-center justify-between gap-2 border-b-2 border-line bg-[#ffc83d] px-4 py-3 text-[#17130f]">
              <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
                <Gamepad2 size={18} /> Sip-powered arcade
              </h2>
              <span className="chip border-[#17130f] bg-[#fff6e9] text-[#17130f]">No ads, no coins</span>
            </div>
            <div className="space-y-3 p-4">
              {/* Water Hoops */}
              <div className={`rounded-2xl border-2 border-line p-3 ${unlock.waterHoops ? "bg-paper" : "bg-chip/50"}`} data-testid="water-hoops-card">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display font-extrabold">
                      Water Hoops {unlock.waterHoops ? "" : <Lock size={14} className="inline -mt-0.5" aria-hidden />}
                    </p>
                    <p className="muted text-xs font-semibold">
                      {unlock.waterHoops
                        ? "Unlocked. Same hoop-toss physics, wetter background. Go a bit crazy."
                        : ratio >= 1
                          ? "You hit today's goal — unlocking…"
                          : "Hit your water goal once to unlock a hoop game with actual physics."}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm flex-none ${unlock.waterHoops ? "btn-ocean" : "btn-outline"}`}
                    disabled={!unlock.waterHoops}
                    onClick={() => openGame("ringtoss", true)}
                    data-testid="play-water-hoops"
                  >
                    {unlock.waterHoops ? "Play" : "Locked"}
                  </button>
                </div>
                {!unlock.waterHoops ? (
                  <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-line bg-paper">
                    <div
                      className="h-full rounded-full bg-ocean transition-[width] duration-500"
                      style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }}
                    />
                  </div>
                ) : null}
              </div>

              {/* Little Fishy */}
              <div className={`rounded-2xl border-2 border-line p-3 ${unlock.littleFishy ? "bg-paper" : "bg-chip/50"}`} data-testid="fishy-card">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display font-extrabold">
                      Little Fishy {unlock.littleFishy ? "" : <Lock size={14} className="inline -mt-0.5" aria-hidden />}
                    </p>
                    <p className="muted text-xs font-semibold">
                      {unlock.littleFishy
                        ? "Hatched! Tap the water and Fishy will follow your finger and blow bubbles."
                        : "Hit your water goal 7 days in a row and a fish hatches. Yes, really."}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm flex-none ${unlock.littleFishy ? "btn-yellow" : "btn-outline"}`}
                    disabled={!unlock.littleFishy}
                    onClick={() => openGame("fishy")}
                    data-testid="play-fishy"
                  >
                    {unlock.littleFishy ? (
                      <>
                        <Fish size={14} /> Visit
                      </>
                    ) : (
                      "Locked"
                    )}
                  </button>
                </div>
                {!unlock.littleFishy ? (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex flex-1 gap-1" aria-hidden>
                      {Array.from({ length: 7 }, (_, i) => (
                        <span
                          key={i}
                          className={`h-3 flex-1 rounded-full border-2 border-line ${
                            i < fishyStreak ? "bg-[#ff7bac]" : "bg-paper"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="muted flex-none text-[11px] font-extrabold" data-testid="fishy-progress">
                      {fishyStreak}/7 days
                    </span>
                  </div>
                ) : null}
              </div>

              <p className="muted text-xs font-medium">
                Unlocks live in your local settings, so they survive reloads and follow you to a new phone if you sync an account.
              </p>
            </div>
          </section>
        </div>
      </div>

      <GameModal
        game={game}
        water={gameWater}
        onClose={() => {
          setGame(null);
          setGameWater(false);
        }}
      />
    </div>
  );
}
