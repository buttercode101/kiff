"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ClipboardList,
  Droplets,
  Drumstick,
  Flame,
  HeartPulse,
  Info,
  Lightbulb,
  Mic,
  MicOff,
  Share2,
  Sparkles,
  TrendingUp,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useKiff } from "@/lib/store";
import { todayISO } from "@/lib/date";
import { formatEnergy } from "@/lib/units";
import { parseQuickLog, QUICK_LOG_EXAMPLES } from "@/lib/quick-log";
import { plateBalance } from "@/lib/plate";
import { buildInsights, weeklyDigest, type CoachIcon } from "@/lib/insights";
import { loggingStreak, smoothWeights } from "@/lib/trend";
import { shareProgressCard } from "@/lib/share-card";
import { playOmNom } from "@/lib/sounds";
import { SEED_FOODS } from "@/data/foods";
import type { Meal } from "@/lib/types";
import { MEALS } from "./FoodPicker";
import { PlateGlyph } from "./icons";

const emptySubscribe = () => () => undefined;
function useMounted(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}
import { Modal, Segmented } from "./ui";

/* ------------------------------ Quick Log ------------------------------ */

type SpeechResultLike = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  /** Experimental: keep recognition on-device where the browser supports it. */
  processLocally?: boolean;
  onresult: ((e: SpeechResultLike) => void) | null;
  onerror: ((e?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function defaultMealNow(): Meal {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 17) return "snack";
  return "dinner";
}

/**
 * Kiff Quick Log — type or dictate a meal in plain language ("2 boerie rolls
 * and a Coke"). Parsing happens on-device against the SA food table. Voice text
 * comes from the browser's Web Speech API: Kiff asks for on-device recognition
 * where supported and asks for consent first because some browsers send audio
 * to their own speech service. You see exactly what will be logged before
 * anything is saved.
 */
export function QuickLog({ date, onLogged, autoFocus = false }: { date?: string; onLogged?: () => void; autoFocus?: boolean }) {
  const customFoods = useKiff((s) => s.data.foods);
  const unit = useKiff((s) => s.data.settings.energyUnit);
  const soundOn = useKiff((s) => s.data.settings.soundOn);
  const logFood = useKiff((s) => s.logFood);
  const notify = useKiff((s) => s.notify);

  const [text, setText] = useState("");
  const [meal, setMeal] = useState<Meal>(() => defaultMealNow());
  const [excluded, setExcluded] = useState<{ text: string; ids: number[] }>({ text: "", ids: [] });
  const [listening, setListening] = useState(false);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [voiceAck, setVoiceAck] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const day = date ?? todayISO();

  const mounted = useMounted();
  // Custom foods first are merged on top of the curated SA table (a custom item
  // with the same name should win). Duplicate ids are fine — the parser's id map
  // keeps the last occurrence.
  const pool = useMemo(() => [...SEED_FOODS, ...customFoods.filter((f) => !f.deleted && f.custom)], [customFoods]);
  const parsed = useMemo(() => parseQuickLog(text, pool), [text, pool]);
  const excludedIds = excluded.text === text ? excluded.ids : [];
  const visible = parsed.matches.filter((_, i) => !excludedIds.includes(i));
  const totalKj = visible.reduce((a, m) => a + m.kj, 0);
  const hasSpeech =
    mounted &&
    typeof ((window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition ?? (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition) === "function";

  const startVoice = () => {
    const w = window as unknown as {
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      SpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      notify("Voice typing isn't available in this browser — keyboard works just as well.", "info");
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = "en-ZA";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;
      // Ask for on-device recognition where the browser supports it. We never
      // claim voice audio stays on-device: support varies by browser/device.
      if ("processLocally" in rec) rec.processLocally = true;
      rec.onresult = (e) => {
        const said = e.results?.[0]?.[0]?.transcript ?? "";
        if (said) setText((t) => (t ? `${t} ${said}` : said));
      };
      rec.onerror = (e) => {
        setListening(false);
        if (e?.error === "language-not-supported" || e?.error === "language-unavailable") {
          notify("On-device speech isn't available for this language here. You can keep typing instead.", "info");
        }
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      notify("Voice typing couldn't start — keyboard works just as well.", "info");
    }
  };

  const toggleVoice = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    if (!voiceConsent) {
      setVoiceAck(false);
      setVoiceSheetOpen(true);
      return;
    }
    startVoice();
  };

  const confirm = () => {
    if (visible.length === 0) return;
    for (const m of visible) {
      logFood({
        date: day,
        meal,
        foodId: m.food.id,
        name: m.food.name,
        brand: m.food.brand,
        grams: m.grams,
        kj: m.kj,
        protein: m.protein,
        carbs: m.carbs,
        fat: m.fat,
        fibre: (m.food.fibre ?? 0) * (m.grams / 100),
        servingLabel: m.food.servingLabel,
        source: "quick",
      });
    }
    notify(`Logged ${visible.length} item${visible.length === 1 ? "" : "s"} — ${formatEnergy(totalKj, unit)}. Lekker.`, "good");
    playOmNom(soundOn);
    setText("");
    setExcluded({ text: "", ids: [] });
    onLogged?.();
  };

  return (
    <div data-testid="quick-log">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="quick-log-input" className="sr-only">
            Quick log — describe what you ate or drank
          </label>
          <input
            id="quick-log-input"
            className="input pr-11"
            placeholder="Type it like you'd say it: 2 boerie rolls and a Coke"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                confirm();
              }
            }}
            autoComplete="off"
            autoFocus={autoFocus}
            data-testid="quick-log-input"
          />
          {hasSpeech ? (
            <button
              type="button"
              onClick={toggleVoice}
              className={`absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full transition ${
                listening ? "bg-tomato text-[#17130f]" : "text-muted hover:bg-ink/10 hover:text-ink"
              }`}
              aria-label={listening ? "Stop voice typing" : "Dictate your meal"}
              aria-pressed={listening}
              data-testid="quick-log-voice"
            >
              {listening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
          ) : null}
        </div>
        <button
          type="button"
          className="btn btn-primary flex-none"
          onClick={confirm}
          disabled={visible.length === 0}
          data-testid="quick-log-confirm"
        >
          <Sparkles size={16} />
          Log {visible.length > 0 ? `${visible.length} item${visible.length === 1 ? "" : "s"}` : "it"}
        </button>
      </div>

      {!text.trim() ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="muted text-[11px] font-bold uppercase tracking-[0.1em]">Try</span>
          {QUICK_LOG_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              className="chip chip-btn !min-h-8 !py-1 text-[11.5px]"
              onClick={() => setText(ex)}
              data-testid="quick-log-example"
            >
              {ex}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {visible.length > 0 ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="muted text-[11px] font-bold uppercase tracking-[0.1em]">Meal</span>
                <Segmented
                  label="Quick log meal"
                  value={meal}
                  onChange={setMeal}
                  options={MEALS.map((m) => ({ value: m.value, label: m.label }))}
                />
                <span className="chip ml-auto bg-mielie text-[#17130f]">{formatEnergy(totalKj, unit)}</span>
              </div>
              <ul className="space-y-1.5" aria-label="Quick log preview" data-testid="quick-log-preview">
                {parsed.matches.map((m, i) =>
                  excludedIds.includes(i) ? null : (
                    <li
                      key={`${m.food.id}-${i}`}
                      className="glass-soft flex items-center gap-2.5 rounded-2xl border border-line/70 px-3 py-2"
                    >
                      <PlateGlyph groupKey="protein" size={15} className="flex-none text-tomato" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold leading-tight">{m.food.name}</span>
                        <span className="muted block truncate text-xs font-semibold">
                          {m.label} · {m.grams} g
                          {m.confidence < 0.7 ? " · best guess" : ""}
                        </span>
                      </span>
                      <span className="num flex-none text-sm font-extrabold">{formatEnergy(m.kj, unit)}</span>
                      <button
                        type="button"
                        className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-muted transition hover:bg-ink/10 hover:text-ink"
                        onClick={() => setExcluded((prev) => ({ text, ids: [...(prev.text === text ? prev.ids : []), i] }))}
                        aria-label={`Remove ${m.food.name} from quick log`}
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </>
          ) : null}
          {parsed.unmatched.length > 0 ? (
            <p className="muted text-xs font-semibold leading-relaxed" data-testid="quick-log-unmatched">
              Not sure about {parsed.unmatched.map((u) => `“${u.raw}”`).join(", ")}. Try a simpler name, or log it under Quick add / My foods.
            </p>
          ) : null}
          {parsed.matches.length > 0 && visible.length === 0 ? (
            <p className="muted text-xs font-semibold">Everything removed — edit the text or try another example.</p>
          ) : null}
        </div>
      )}
      <p className="muted mt-2 flex items-center gap-1.5 text-[11px] font-semibold" data-testid="quick-log-privacy-note">
        <Info size={12} className="flex-none" />
        Understands SA portions and brands. Typed text stays on this device; voice uses your browser&apos;s speech service and asks first.
      </p>

      <Modal open={voiceSheetOpen} onClose={() => setVoiceSheetOpen(false)} title="Voice typing & your privacy" size="sm">
        <div className="space-y-3 text-sm font-medium leading-relaxed">
          <p data-testid="voice-consent">
            Kiff uses your browser&apos;s speech recognition to turn your voice into text. Where your browser supports on-device
            recognition, Kiff asks it to keep speech on-device.
          </p>
          <p className="muted">
            Many browsers (including Chrome on some phones) send audio to their own speech service to transcribe it. Kiff never
            receives or stores your recording — only the text it produces. You can always type instead.
          </p>
          <label className="flex items-start gap-2.5 rounded-2xl border border-line/70 bg-[var(--glass-soft)] p-3 text-xs font-semibold">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 flex-none accent-[#ff5a36]"
              checked={voiceAck}
              onChange={(e) => setVoiceAck(e.target.checked)}
              data-testid="voice-consent-check"
            />
            <span>I understand my browser may send voice audio to its speech service to transcribe it.</span>
          </label>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost flex-1" onClick={() => setVoiceSheetOpen(false)} data-testid="voice-consent-cancel">
              Not now
            </button>
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={!voiceAck}
              onClick={() => {
                setVoiceConsent(true);
                setVoiceSheetOpen(false);
                setVoiceAck(false);
                startVoice();
              }}
              data-testid="voice-consent-allow"
            >
              Allow voice typing
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------------------- Plate Balance ---------------------------- */

export function PlateBalanceCard({ date }: { date?: string }) {
  const logs = useKiff((s) => s.data.logs);
  const foods = useKiff((s) => s.data.foods);
  const day = date ?? todayISO();
  const plate = useMemo(() => plateBalance(logs, day, foods), [logs, foods, day]);

  // Donut: each group gets an arc weighted by how close it is to its target.
  const R = 42;
  const C = 2 * Math.PI * R;
  const arcs = useMemo(() => {
    const weights = plate.groups.map((g) => {
      const raw = g.target > 0 ? g.servings / g.target : 0;
      return Math.max(0.1, Math.min(1.5, raw));
    });
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    const gap = 0.035;
    const fractions = weights.map((w) => w / sum);
    const starts = fractions.map((_, i) => fractions.slice(0, i).reduce((a, b) => a + b, 0));
    return plate.groups.map((g, i) => {
      const frac = fractions[i];
      const len = Math.max(0, frac - gap);
      return {
        key: g.key,
        color: g.color,
        dash: `${len * C} ${C}`,
        offset: -starts[i] * C,
        active: g.servings > 0,
      };
    });
  }, [plate, C]);

  return (
    <section className="card p-4 sm:p-5" aria-label="Plate balance" data-testid="plate-balance">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="kicker">Kiff&apos;s practical plate guide</p>
          <h2 className="mt-0.5 flex items-center gap-2 font-display text-lg font-extrabold leading-tight">
            <UtensilsCrossed size={18} className="text-spinach" /> Plate balance
          </h2>
        </div>
        <span className="chip" data-testid="plate-score">
          {plate.loggedItems === 0 ? "Waiting for food" : `${plate.score}% of Kiff's guide`}
        </span>
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <div className="relative h-[132px] w-[132px] flex-none">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--chip)" strokeWidth="11" />
            {arcs.map((a) => (
              <circle
                key={a.key}
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke={a.color}
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={a.dash}
                strokeDashoffset={a.offset}
                opacity={a.active ? 1 : 0.22}
                className="transition-[stroke-dasharray,opacity] duration-700 ease-out"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="num font-display text-[1.7rem] font-extrabold leading-none tracking-tight">{plate.score}%</span>
            <span className="muted mt-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em]">on target</span>
          </div>
        </div>

        <ul className="grid w-full min-w-0 flex-1 gap-2">
          {plate.groups.map((g) => (
            <li key={g.key} className="flex items-center gap-2.5" data-testid={`plate-${g.key}`}>
              <span
                className="flex h-8 w-8 flex-none items-center justify-center rounded-xl border border-line/70"
                style={{ background: g.soft, color: "#17130f" }}
                aria-hidden
              >
                <PlateGlyph groupKey={g.key} size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2 text-xs font-bold">
                  <span className="truncate">{g.label}</span>
                  <span className="num flex-none">
                    {g.servings > 0 ? g.servings.toFixed(g.servings < 10 ? 1 : 0).replace(/\.0$/, "") : 0}
                    <span className="muted font-semibold"> / {g.target}</span>
                  </span>
                </span>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--glass-soft)] shadow-[inset_0_1px_2px_rgba(23,19,15,0.12)]">
                  <span
                    className="kiff-bar block h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${Math.max(g.servings > 0 ? 6 : 0, Math.min(100, g.pct))}%`,
                      background: g.overLimit ? "linear-gradient(90deg,#ff7bac,#ff5a36)" : `linear-gradient(90deg, ${g.color}, color-mix(in srgb, ${g.color} 70%, #fff))`,
                    }}
                  />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="muted mt-3 text-sm font-medium leading-relaxed" data-testid="plate-highlight">
        {plate.highlight}
      </p>
      <p className="muted mt-1.5 text-[11px] font-semibold leading-relaxed">
        Kiff&apos;s own practical guide — not an official prescription or medical advice. It aims for about 5 veg &amp; fruit, 6 starch, 3 protein
        and 2 dairy servings a day. Mixed dishes (like pap &amp; wors) count toward each group they belong to, and extras are the fun stuff —
        counted, never banned.
      </p>
    </section>
  );
}

/* ------------------------------ Kiff Coach ------------------------------ */

const COACH_ICONS: Record<CoachIcon, typeof Droplets> = {
  logging: ClipboardList,
  protein: Drumstick,
  water: Droplets,
  bp: HeartPulse,
  trend: TrendingUp,
  plate: UtensilsCrossed,
  energy: Flame,
};

const TONE_STYLES = {
  good: { tile: "bg-[#c9f0d8] text-[#14532d]", label: "Going well", chip: "bg-[#c9f0d8] text-[#14532d]" },
  info: { tile: "bg-[#cfe5ff] text-[#163a63]", label: "Good to know", chip: "bg-[#cfe5ff] text-[#163a63]" },
  nudge: { tile: "bg-[#ffe6b0] text-[#5c3d00]", label: "Gentle nudge", chip: "bg-[#ffe6b0] text-[#5c3d00]" },
} as const;

export function CoachCards() {
  const data = useKiff((s) => s.data);
  const today = todayISO();
  const insights = useMemo(
    () =>
      buildInsights({
        logs: data.logs,
        waters: data.waters,
        weights: data.weights,
        bps: data.bps,
        targets: data.settings.targets,
        today,
        unit: data.settings.energyUnit,
      }),
    [data.logs, data.waters, data.weights, data.bps, data.settings.targets, data.settings.energyUnit, today],
  );

  return (
    <section aria-label="Kiff Coach insights" data-testid="coach-insights">
      <div className="mb-2.5 flex items-end justify-between gap-2">
        <div>
          <p className="kicker">Local · no cloud AI</p>
          <h2 className="mt-0.5 flex items-center gap-2 font-display text-lg font-extrabold leading-tight">
            <Lightbulb size={18} className="text-mielie" /> Kiff Coach
          </h2>
        </div>
        <span className="muted text-[11px] font-bold uppercase tracking-[0.1em]">From your last 7 days</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {insights.map((ins) => {
          const Icon = COACH_ICONS[ins.icon] ?? Sparkles;
          const tone = TONE_STYLES[ins.tone];
          return (
            <article key={ins.id} className="card flex flex-col gap-2 p-4" data-testid={`coach-${ins.id}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line/70 ${tone.tile}`} aria-hidden>
                  <Icon size={18} strokeWidth={2.3} />
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] ${tone.chip}`}>{tone.label}</span>
              </div>
              <h3 className="font-display text-[0.98rem] font-extrabold leading-snug">{ins.title}</h3>
              <p className="muted text-[0.83rem] font-medium leading-relaxed">{ins.body}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* --------------------------- Share progress --------------------------- */

export function ShareProgressButton({ className = "" }: { className?: string }) {
  const data = useKiff((s) => s.data);
  const notify = useKiff((s) => s.notify);
  const [busy, setBusy] = useState(false);
  const today = todayISO();

  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const digest = weeklyDigest({
        logs: data.logs,
        waters: data.waters,
        weights: data.weights,
        bps: data.bps,
        today,
        targets: data.settings.targets,
      });
      const streak = loggingStreak(data.logs, today);
      const spark = smoothWeights(data.weights.filter((w) => !w.deleted))
        .slice(-16)
        .map((s) => s.trendKg);
      const result = await shareProgressCard({
        name: data.settings.name,
        digest,
        unit: data.settings.energyUnit,
        streak,
        weightSpark: spark,
        url: typeof window !== "undefined" ? window.location.host : "kiff-xi.vercel.app",
      });
      if (result === "downloaded") {
        notify("Progress card saved as a PNG — go make someone's day.", "good");
      } else if (result === "shared") {
        notify("Shared. Free forever looks good on you.", "good");
      }
    } catch {
      notify("Couldn't build the card this time. Try again in a sec.", "warn");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={`btn btn-outline ${className}`} onClick={onClick} disabled={busy} data-testid="share-progress">
      <Share2 size={16} /> {busy ? "Making your card…" : "Share my week"}
    </button>
  );
}

