"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { useKiff } from "@/lib/store";
import { suggestTargets, ACTIVITY_FACTORS, type TargetInput } from "@/lib/nutrition";
import { todayISO } from "@/lib/date";
import { formatEnergy, formatMl, groupNumber } from "@/lib/units";
import { playGoal } from "@/lib/sounds";
import { ErrorNote, Segmented } from "./ui";

const GOALS: { value: "just" | "lose" | "maintain" | "gain"; label: string; hint: string; emoji: string }[] = [
  { value: "just", label: "Just track", hint: "No target pressure. Poke around first.", emoji: "👀" },
  { value: "lose", label: "Lose some", hint: "A gentle deficit, floored at your BMR.", emoji: "📉" },
  { value: "maintain", label: "Stay steady", hint: "Roughly what you burn.", emoji: "⚖️" },
  { value: "gain", label: "Gain some", hint: "A small surplus to build with.", emoji: "📈" },
];

export default function Onboarding() {
  const hydrated = useKiff((s) => s.hydrated);
  const onboarded = useKiff((s) => s.data.settings.onboarded);
  const completeOnboarding = useKiff((s) => s.completeOnboarding);
  const addWeight = useKiff((s) => s.addWeight);
  const notify = useKiff((s) => s.notify);
  const soundOn = useKiff((s) => s.data.settings.soundOn);

  const [name, setName] = useState("");
  const [unit, setUnit] = useState<"kJ" | "kcal">("kJ");
  const [goal, setGoal] = useState<TargetInput["goal"] | "just">("just");
  const [sex, setSex] = useState<TargetInput["sex"]>("female");
  const [age, setAge] = useState("30");
  const [height, setHeight] = useState("165");
  const [weight, setWeight] = useState("70");
  const [activity, setActivity] = useState<TargetInput["activity"]>("light");
  const [error, setError] = useState<string | null>(null);

  const nums = { age: Number(age), heightCm: Number(height), weightKg: Number(weight) };

  const validation =
    goal === "just"
      ? null
      : !Number.isFinite(nums.age) || nums.age < 13 || nums.age > 110
        ? "Age should be between 13 and 110."
        : !Number.isFinite(nums.heightCm) || nums.heightCm < 100 || nums.heightCm > 230
          ? "Height should be between 100 and 230 cm."
          : !Number.isFinite(nums.weightKg) || nums.weightKg < 30 || nums.weightKg > 350
            ? "Weight should be between 30 and 350 kg."
            : null;

  const suggested = useMemo(() => {
    if (goal === "just" || validation) return null;
    return suggestTargets({ sex, age: nums.age, heightCm: nums.heightCm, weightKg: nums.weightKg, activity, goal });
  }, [goal, validation, sex, nums.age, nums.heightCm, nums.weightKg, activity]);

  if (!hydrated || onboarded) return null;

  const finish = (skip = false) => {
    if (!skip) {
      if (validation) {
        setError(validation);
        return;
      }
      if (goal !== "just" && suggested) {
        completeOnboarding({ name, energyUnit: unit, onboarded: true, targets: suggested });
        addWeight({ date: todayISO(), weightKg: nums.weightKg, note: "Starting point" });
        playGoal(soundOn);
        notify("Welcome to Kiff. No kak — just tracking.", "good");
        return;
      }
    }
    completeOnboarding({ name: skip ? name : name, energyUnit: unit, onboarded: true });
    notify(skip ? "No setup needed. Kiff is yours." : "Welcome to Kiff. No kak — just tracking.", "good");
  };

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-paper" role="dialog" aria-modal="true" aria-label="Welcome to Kiff">
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col justify-center px-4 py-8">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="logo-mark" aria-hidden>
            k
          </span>
          <span className="font-display text-3xl font-extrabold tracking-tight">
            kiff<span className="text-tomato">.</span>
          </span>
        </div>

        <div className="card overflow-hidden">
          <div className="accent-tomato rounded-none border-0 border-b-2 px-5 py-5 shadow-none">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em]">Free forever · No ads · No account needed</p>
            <h1 className="mt-1 text-3xl font-extrabold leading-[1.05] sm:text-4xl">Howzit. Let&apos;s get you sorted.</h1>
            <p className="mt-2 max-w-md text-sm font-medium">
              Food in kilojoules, weight, blood pressure and water — in one place that respects your phone, your privacy and your intelligence.
            </p>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="ob-name" className="label">
                What should we call you? (optional)
              </label>
              <input
                id="ob-name"
                className="input"
                placeholder="Thandi, Sipho, Boetie, Dr Trouble..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                autoComplete="given-name"
              />
            </div>

            <div>
              <span className="label">Energy units</span>
              <div className="flex flex-wrap items-center gap-3">
                <Segmented
                  label="Energy units"
                  value={unit}
                  onChange={setUnit}
                  options={[
                    { value: "kJ", label: "kJ (SA labels)" },
                    { value: "kcal", label: "kcal (calories)" },
                  ]}
                />
                <span className="muted text-xs font-medium">You can flip this any time — your numbers follow.</span>
              </div>
            </div>

            <div>
              <span className="label">What&apos;s the mission?</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Goal">
                {GOALS.map((g) => {
                  const active = goal === g.value;
                  return (
                    <button
                      key={g.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setGoal(g.value);
                        setError(null);
                      }}
                      className={`rounded-2xl border-2 p-3 text-left transition ${
                        active
                          ? "border-[#17130f] bg-[#ffc83d] text-[#17130f] shadow-[3px_3px_0_0_#17130f]"
                          : "border-line bg-paper hover:bg-chip"
                      }`}
                    >
                      <span className="text-xl" aria-hidden>
                        {g.emoji}
                      </span>
                      <span className="mt-0.5 block font-display font-extrabold">{g.label}</span>
                      <span className="mt-0.5 block text-xs font-medium opacity-80">{g.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {goal !== "just" ? (
              <div className="animate-rise space-y-3 rounded-2xl border-2 border-line bg-paper p-3.5">
                <p className="text-sm font-bold">Quick numbers (only used to suggest targets — stored on your device).</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ob-age" className="label">
                      Age
                    </label>
                    <input id="ob-age" type="number" inputMode="numeric" className="input" value={age} onChange={(e) => setAge(e.target.value)} min={13} max={110} />
                  </div>
                  <div>
                    <span className="label">Sex (for the estimate)</span>
                    <Segmented
                      label="Sex for the estimate"
                      value={sex}
                      onChange={setSex}
                      options={[
                        { value: "female", label: "Female" },
                        { value: "male", label: "Male" },
                      ]}
                    />
                  </div>
                  <div>
                    <label htmlFor="ob-height" className="label">
                      Height (cm)
                    </label>
                    <input id="ob-height" type="number" inputMode="decimal" className="input" value={height} onChange={(e) => setHeight(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="ob-weight" className="label">
                      Weight (kg)
                    </label>
                    <input id="ob-weight" type="number" inputMode="decimal" className="input" value={weight} onChange={(e) => setWeight(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label htmlFor="ob-activity" className="label">
                    Usual movement
                  </label>
                  <select id="ob-activity" className="input" value={activity} onChange={(e) => setActivity(e.target.value as TargetInput["activity"])}>
                    {Object.entries(ACTIVITY_FACTORS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                {suggested ? (
                  <div className="rounded-xl border-2 border-line bg-card p-3">
                    <p className="label mb-1.5">Suggested daily targets</p>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="chip bg-mielie">{formatEnergy(suggested.energyKj, unit)}</span>
                      <span className="chip">Protein {suggested.proteinG} g</span>
                      <span className="chip">Carbs {suggested.carbsG} g</span>
                      <span className="chip">Fat {suggested.fatG} g</span>
                      <span className="chip">Water {formatMl(suggested.waterMl)}</span>
                    </div>
                    <p className="muted mt-2 text-xs">
                      An estimate from the Mifflin–St Jeor equation ({groupNumber(suggested.energyKj)} kJ). A compass, not a cop — edit it any time in Settings. Not medical advice.
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}

            {error ? <ErrorNote>{error}</ErrorNote> : null}

            <div className="flex flex-col gap-2">
              <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => finish(false)}>
                <Sparkles size={18} />
                {goal === "just" ? "Open Kiff" : "Set my targets & open Kiff"}
                <ArrowRight size={18} />
              </button>
              {goal !== "just" ? (
                <button type="button" className="btn btn-ghost w-full" onClick={() => finish(true)}>
                  Skip the numbers — just let me in
                </button>
              ) : null}
            </div>

            <div className="flex items-start gap-2 text-xs font-medium text-muted">
              <Lock size={15} className="mt-0.5 flex-none" />
              <p>
                Everything you log stays in this browser&apos;s own database. No tracker pixels, no ad networks. An account is optional and only for backup.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
              <ShieldCheck size={14} /> POPIA-minded by design · No premium tier, ever
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
