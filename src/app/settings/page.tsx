"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CloudUpload,
  Download,
  FileText,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useKiff } from "@/lib/store";
import { formatEnergyValue, formatMl, toKj } from "@/lib/units";
import { todayISO } from "@/lib/date";
import { macroPercentages } from "@/lib/nutrition";
import { downloadText, toBpCsv, toFoodCsv, toWaterCsv, toWeightCsv } from "@/lib/csv";
import { assertSnapshot } from "@/lib/merge";
import { normaliseSnapshot } from "@/lib/snapshot";
import type { KiffSnapshot, Targets } from "@/lib/types";
import { ErrorNote, PageHeader, Segmented, SuccessNote, Switch } from "@/components/ui";

type AuthMode = "login" | "register";

function Section({
  id,
  icon,
  title,
  subtitle,
  children,
  tone = "card",
}: {
  id?: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  tone?: "card" | "plain";
}) {
  return (
    <section id={id} className={`${tone === "card" ? "card" : "card-flat"} scroll-mt-4 overflow-hidden`}>
      <div className="flex items-start gap-3 border-b border-line/40 px-4 py-3.5">
        <span className="flex h-10 w-10 flex-none items-center justify-center glass-soft rounded-2xl border border-line/60" aria-hidden>
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold leading-tight">{title}</h2>
          {subtitle ? <p className="muted mt-0.5 text-sm font-medium">{subtitle}</p> : null}
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const data = useKiff((s) => s.data);
  const auth = useKiff((s) => s.auth);
  const updateSettings = useKiff((s) => s.updateSettings);
  const refreshAuth = useKiff((s) => s.refreshAuth);
  const register = useKiff((s) => s.register);
  const login = useKiff((s) => s.login);
  const logout = useKiff((s) => s.logout);
  const deleteAccount = useKiff((s) => s.deleteAccount);
  const syncNow = useKiff((s) => s.syncNow);
  const importSnapshot = useKiff((s) => s.importSnapshot);
  const resetLocal = useKiff((s) => s.resetLocal);
  const notify = useKiff((s) => s.notify);

  const { settings } = data;
  const unit = settings.energyUnit;
  const targets = settings.targets;

  // ------------------------------- Profile -------------------------------
  // null = follow the store (so the setup wizard's name shows up here automatically).
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const nameDraft = nameEdit ?? settings.name;
  const [nameSaved, setNameSaved] = useState(false);

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ name: nameDraft.trim().slice(0, 60) });
    setNameEdit(null);
    setNameSaved(true);
    notify("Name saved.", "good");
    window.setTimeout(() => setNameSaved(false), 1800);
  };

  // ------------------------------- Targets -------------------------------
  const [tEnergy, setTEnergy] = useState(() => formatEnergyValue(targets.energyKj, unit));
  const [tProtein, setTProtein] = useState(String(targets.proteinG));
  const [tCarbs, setTCarbs] = useState(String(targets.carbsG));
  const [tFat, setTFat] = useState(String(targets.fatG));
  const [tWater, setTWater] = useState(String(targets.waterMl));
  const [tGoalWeight, setTGoalWeight] = useState(targets.weightKg !== undefined ? String(targets.weightKg) : "");
  const [targetsError, setTargetsError] = useState<string | null>(null);
  const [targetsSaved, setTargetsSaved] = useState(false);

  // Mirror external target changes (e.g. the setup wizard) into the draft.
  const targetsKey = JSON.stringify(targets);
  const targetsKeyRef = useRef(targetsKey);
  useEffect(() => {
    if (targetsKeyRef.current === targetsKey) return;
    targetsKeyRef.current = targetsKey;
    setTEnergy(formatEnergyValue(targets.energyKj, unit));
    setTProtein(String(targets.proteinG));
    setTCarbs(String(targets.carbsG));
    setTFat(String(targets.fatG));
    setTWater(String(targets.waterMl));
    setTGoalWeight(targets.weightKg !== undefined ? String(targets.weightKg) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetsKey]);

  const changeUnit = (next: "kJ" | "kcal") => {
    if (next === unit) return;
    const current = Number(tEnergy.replace(",", "."));
    if (Number.isFinite(current) && current > 0) {
      const kj = toKj(current, unit);
      setTEnergy(formatEnergyValue(kj, next));
    }
    updateSettings({ energyUnit: next });
    setTargetsSaved(false);
  };

  const saveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    setTargetsSaved(false);
    const energyEntered = Number(tEnergy.replace(",", "."));
    const protein = Number(tProtein.replace(",", "."));
    const carbs = Number(tCarbs.replace(",", "."));
    const fat = Number(tFat.replace(",", "."));
    const water = Number(tWater.replace(",", "."));
    const goalW = tGoalWeight.trim() === "" ? undefined : Number(tGoalWeight.replace(",", "."));

    if (!Number.isFinite(energyEntered) || energyEntered < 0) {
      setTargetsError(`Energy target needs to be a number in ${unit} (0 turns the ring target off).`);
      return;
    }
    const kj = toKj(energyEntered, unit);
    if (kj > 60_000) {
      setTargetsError("That energy target is enormous — check the unit and the number.");
      return;
    }
    if (![protein, carbs, fat].every((n) => Number.isFinite(n) && n >= 0 && n <= 1000)) {
      setTargetsError("Macro targets should be numbers between 0 and 1000 g.");
      return;
    }
    if (!Number.isFinite(water) || water < 0 || water > 10_000) {
      setTargetsError("Water goal should be between 0 and 10 000 ml.");
      return;
    }
    if (goalW !== undefined && (!Number.isFinite(goalW) || goalW < 20 || goalW > 400)) {
      setTargetsError("Goal weight should be between 20 and 400 kg (or leave it blank).");
      return;
    }
    const next: Partial<Targets> = {
      energyKj: Math.round(kj),
      proteinG: Math.round(protein),
      carbsG: Math.round(carbs),
      fatG: Math.round(fat),
      waterMl: Math.round(water),
      weightKg: goalW,
    };
    updateSettings({ targets: next });
    setTargetsError(null);
    setTargetsSaved(true);
    notify("Targets saved. They're a compass, not a cop.", "good");
  };

  const macroPct = useMemo(
    () =>
      macroPercentages({
        proteinG: Number(tProtein) || 0,
        carbsG: Number(tCarbs) || 0,
        fatG: Number(tFat) || 0,
      }),
    [tProtein, tCarbs, tFat],
  );

  // ------------------------------- Account -------------------------------
  const [authMode, setAuthMode] = useState<AuthMode>("register");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [accountActionError, setAccountActionError] = useState<string | null>(null);

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const email = authEmail.trim();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      setAuthError("Enter a valid email address.");
      return;
    }
    if (authPassword.length < (authMode === "register" ? 8 : 1)) {
      setAuthError(authMode === "register" ? "Use at least 8 characters for your password." : "Enter your password.");
      return;
    }
    if (authMode === "register" && !authName.trim()) {
      setAuthError("What should we call you?");
      return;
    }
    setAuthBusy(true);
    try {
      const result =
        authMode === "register"
          ? await register(email, authPassword, authName.trim())
          : await login(email, authPassword);
      if (!result.ok) {
        setAuthError(result.error || "Something went wrong. Try again.");
        return;
      }
      setAuthPassword("");
      notify(
        authMode === "register"
          ? "Account created — your device logs are backed up and syncing."
          : "Signed in. Your device and account data have been merged.",
        "good",
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const doLogout = async () => {
    setAccountActionError(null);
    await logout();
  };

  const doDeleteAccount = async () => {
    setAccountActionError(null);
    setAuthBusy(true);
    try {
      const res = await deleteAccount();
      if (!res.ok) {
        setAccountActionError(res.error || "Couldn't delete the account. Try again.");
        return;
      }
      setConfirmDeleteAccount(false);
      notify("Account and cloud backup deleted. This device has been wiped too.", "info");
    } finally {
      setAuthBusy(false);
    }
  };

  const doSync = async () => {
    await syncNow();
    const err = useKiff.getState().auth.syncError;
    if (!err) notify("Synced. Both copies match.", "good");
  };

  // -------------------------------- Data ---------------------------------
  const [pendingImport, setPendingImport] = useState<KiffSnapshot | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importFileName, setImportFileName] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const counts = useMemo(
    () => ({
      logs: data.logs.filter((l) => !l.deleted).length,
      weights: data.weights.filter((w) => !w.deleted).length,
      bps: data.bps.filter((b) => !b.deleted).length,
      waters: data.waters.filter((w) => !w.deleted).length,
      customFoods: data.foods.filter((f) => f.custom && !f.deleted).length,
    }),
    [data],
  );

  const exportJson = () => {
    const payload = JSON.stringify({ ...data, exportedAt: new Date().toISOString(), app: "Kiff", version: 1 }, null, 2);
    downloadText(`kiff-backup-${todayISO()}.json`, payload, "application/json;charset=utf-8");
    notify("JSON backup downloaded. Keep it somewhere safe.", "good");
  };

  const onPickFile = async (file: File | undefined) => {
    setImportError(null);
    setPendingImport(null);
    if (!file) return;
    setImportFileName(file.name);
    if (file.size > 8_000_000) {
      setImportError("That file is over 8 MB — it doesn't look like a Kiff backup.");
      return;
    }
    try {
      const text = await file.text();
      const raw: unknown = JSON.parse(text);
      const checked = assertSnapshot(raw);
      const snap = normaliseSnapshot(checked);
      setPendingImport(snap);
    } catch (err) {
      setImportError(
        err instanceof Error && /JSON/i.test(err.message)
          ? "That file isn't valid JSON. Choose the .json backup Kiff exported."
          : `That doesn't look like a Kiff backup${err instanceof Error && err.message ? ` (${err.message})` : ""}.`,
      );
    }
  };

  const applyImport = (mode: "merge" | "replace") => {
    if (!pendingImport) return;
    importSnapshot(pendingImport, mode);
    notify(
      mode === "merge"
        ? "Backup merged. New records were added and newer edits won."
        : "Local data replaced with the backup.",
      "good",
    );
    setPendingImport(null);
    setImportFileName("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const doReset = async () => {
    setResetBusy(true);
    try {
      const cleared = await resetLocal();
      if (cleared) {
        notify("All local data erased. Kiff is fresh again.", "info");
        setConfirmReset(false);
      } else {
        notify("Kiff couldn't erase this device's storage. Check the warning at the top of the page and retry.", "danger");
      }
    } finally {
      setResetBusy(false);
    }
  };

  const pendingSummary = useMemo(() => {
    if (!pendingImport) return null;
    return {
      logs: pendingImport.logs.filter((l) => !l.deleted).length,
      weights: pendingImport.weights.filter((w) => !w.deleted).length,
      bps: pendingImport.bps.filter((b) => !b.deleted).length,
      waters: pendingImport.waters.filter((w) => !w.deleted).length,
    };
  }, [pendingImport]);

  return (
    <div>
      <PageHeader
        kicker="Your Kiff"
        title="Settings"
        subtitle="Targets, units, backup and (if you want) sync. Nothing here costs money, and nothing is hidden behind a paywall."
      />

      <div className="stagger grid gap-4 lg:grid-cols-2">
        {/* ------------------------------- Profile ------------------------------- */}
        <Section icon={<User size={19} />} title="You" subtitle="What Kiff calls you, and how it looks.">
          <form onSubmit={saveName} className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor="set-name" className="label">
                Name or nickname
              </label>
              <input
                id="set-name"
                className="input"
                value={nameDraft}
                onChange={(e) => setNameEdit(e.target.value)}
                placeholder="Thandi, Sipho, Boetie…"
                maxLength={60}
              />
            </div>
            <button type="submit" className="btn btn-primary flex-none" data-testid="settings-save-name">
              {nameSaved ? <Check size={17} /> : null} Save
            </button>
          </form>

          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold">Energy units</p>
                <p className="muted text-xs font-semibold">SA labels use kJ. Your numbers convert automatically.</p>
              </div>
              <Segmented
                label="Energy units"
                value={unit}
                onChange={changeUnit}
                options={[
                  { value: "kJ", label: "kJ" },
                  { value: "kcal", label: "kcal" },
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold">Theme</p>
                <p className="muted text-xs font-semibold">Dark mode is a first-class citizen around here.</p>
              </div>
              <Segmented
                label="Theme"
                value={settings.theme}
                onChange={(theme) => updateSettings({ theme })}
                options={[
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                  { value: "system", label: "Auto" },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 font-bold">
                  {settings.soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />} Little sounds
                </p>
                <p className="muted text-xs font-semibold">Soft pops and splashes on logging. Off = silent running.</p>
              </div>
              <Switch checked={settings.soundOn} onChange={(v) => updateSettings({ soundOn: v })} label="Sound effects" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-line/25 pt-3">
              <div>
                <p className="font-bold">Setup wizard</p>
                <p className="muted text-xs font-semibold">Want a fresh target suggestion? Re-run the 30-second wizard. Your logs stay put.</p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => updateSettings({ onboarded: false })}
                data-testid="settings-rerun-wizard"
              >
                <Sparkles size={15} /> Re-run wizard
              </button>
            </div>
          </div>
        </Section>

        {/* ------------------------------- Targets ------------------------------- */}
        <Section icon={<Target size={19} />} title="Daily targets" subtitle="A compass, not a cop. Edit anything, or set energy to 0 to turn the ring target off.">
          <form onSubmit={saveTargets} className="space-y-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="set-energy" className="label">
                  Energy ({unit}) {unit === "kJ" ? "· default" : ""}
                </label>
                <input
                  id="set-energy"
                  type="number"
                  inputMode="decimal"
                  className="input num"
                  value={tEnergy}
                  onChange={(e) => {
                    setTEnergy(e.target.value);
                    setTargetsSaved(false);
                  }}
                  data-testid="settings-target-energy"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="set-water" className="label">
                  Water (ml)
                </label>
                <input
                  id="set-water"
                  type="number"
                  inputMode="numeric"
                  className="input num"
                  value={tWater}
                  onChange={(e) => {
                    setTWater(e.target.value);
                    setTargetsSaved(false);
                  }}
                  data-testid="settings-target-water"
                />
              </div>
              <div>
                <label htmlFor="set-protein" className="label">
                  Protein (g)
                </label>
                <input
                  id="set-protein"
                  type="number"
                  inputMode="decimal"
                  className="input num"
                  value={tProtein}
                  onChange={(e) => {
                    setTProtein(e.target.value);
                    setTargetsSaved(false);
                  }}
                />
              </div>
              <div>
                <label htmlFor="set-carbs" className="label">
                  Carbs (g)
                </label>
                <input
                  id="set-carbs"
                  type="number"
                  inputMode="decimal"
                  className="input num"
                  value={tCarbs}
                  onChange={(e) => {
                    setTCarbs(e.target.value);
                    setTargetsSaved(false);
                  }}
                />
              </div>
              <div>
                <label htmlFor="set-fat" className="label">
                  Fat (g)
                </label>
                <input
                  id="set-fat"
                  type="number"
                  inputMode="decimal"
                  className="input num"
                  value={tFat}
                  onChange={(e) => {
                    setTFat(e.target.value);
                    setTargetsSaved(false);
                  }}
                />
              </div>
              <div>
                <label htmlFor="set-goal-weight" className="label">
                  Goal weight (kg, optional)
                </label>
                <input
                  id="set-goal-weight"
                  type="number"
                  inputMode="decimal"
                  className="input num"
                  placeholder="e.g. 75"
                  value={tGoalWeight}
                  onChange={(e) => {
                    setTGoalWeight(e.target.value);
                    setTargetsSaved(false);
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <span className="chip bg-[#ffe1d9] text-[#17130f]">Protein {macroPct.protein}%</span>
              <span className="chip bg-[#fff0c2] text-[#17130f]">Carbs {macroPct.carbs}%</span>
              <span className="chip bg-[#e5defe] text-[#17130f]">Fat {macroPct.fat}%</span>
              <span className="chip text-[#17130f] dark:text-ink">Current: {formatEnergyValue(targets.energyKj, unit)} {unit} · {formatMl(targets.waterMl)}</span>
            </div>
            <p className="muted text-xs font-medium">
              Macro energy uses SA label factors: protein 17 kJ/g, carbs 17 kJ/g, fat 37 kJ/g. 1 kcal = 4.184 kJ.
            </p>

            {targetsError ? <ErrorNote>{targetsError}</ErrorNote> : null}
            {targetsSaved ? <SuccessNote>Saved. New targets are live on Today, Food and Trends.</SuccessNote> : null}

            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary" data-testid="settings-save-targets">
                <Check size={17} /> Save targets
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setTEnergy(formatEnergyValue(targets.energyKj, unit));
                  setTProtein(String(targets.proteinG));
                  setTCarbs(String(targets.carbsG));
                  setTFat(String(targets.fatG));
                  setTWater(String(targets.waterMl));
                  setTGoalWeight(targets.weightKg !== undefined ? String(targets.weightKg) : "");
                  setTargetsError(null);
                  setTargetsSaved(false);
                }}
              >
                <RotateCcw size={16} /> Undo edits
              </button>
            </div>
          </form>
        </Section>

        {/* ------------------------------- Account ------------------------------- */}
        <Section
          id="account"
          icon={<CloudUpload size={19} />}
          title="Account & sync"
          subtitle="Totally optional. Kiff works forever as a guest — an account just backs your data up and moves it between devices."
        >
          {!auth.checked ? (
            <div className="space-y-2" aria-live="polite">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton h-4 w-1/2" />
            </div>
          ) : !auth.cloud ? (
            <div className="space-y-3" data-testid="account-cloud-off">
              <div className="glass-soft rounded-2xl border border-line/60 p-4">
                <p className="flex items-center gap-2 font-display font-extrabold">
                  <ShieldCheck size={18} className="text-ocean-deep dark:text-sky" /> Guest mode is the default — and it&apos;s fully loaded.
                </p>
                <p className="muted mt-1 text-sm font-medium">
                  Cloud sync isn&apos;t switched on for this deployment. That&apos;s not a paywall: every feature works without an account,
                  and your logs live in this browser&apos;s own database (IndexedDB) — even offline.
                </p>
                <ul className="muted mt-2 space-y-1 text-sm font-medium">
                  <li>• Logging food, weight, BP and water: on</li>
                  <li>• Trends, clinic PDF and CSV export: on</li>
                  <li>• Account sync across devices: needs <code className="rounded bg-chip px-1 py-0.5 text-xs">DATABASE_URL</code> + <code className="rounded bg-chip px-1 py-0.5 text-xs">AUTH_SECRET</code> on the server</li>
                </ul>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="muted text-xs font-semibold">
                  Use <strong>JSON backup</strong> below to move your data to another device by hand.
                </p>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => void refreshAuth()}>
                  <RefreshCw size={14} /> Check again
                </button>
              </div>
            </div>
          ) : auth.user ? (
            <div className="space-y-3" data-testid="account-signed-in">
              <div className="flex items-start justify-between gap-3 glass-soft rounded-2xl border border-line/60 p-3.5">
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-extrabold leading-tight">{auth.user.name}</p>
                  <p className="muted truncate text-sm font-semibold">{auth.user.email}</p>
                </div>
                <span className="chip bg-[#d8f3e3] text-[#14532d]">
                  <Check size={13} /> Signed in
                </span>
              </div>

              <div className="glass-soft rounded-2xl border border-line/60 p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">Backup status</span>
                  <span className="muted text-xs font-bold" data-testid="account-last-synced">
                    {auth.syncing
                      ? "Syncing…"
                      : auth.lastSyncedAt
                        ? `Last synced ${new Date(auth.lastSyncedAt).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })}`
                        : "Not synced yet"}
                  </span>
                </div>
                {auth.syncError ? (
                  <p role="alert" className="mt-2 rounded-xl border border-line/70 bg-[#ffe3db] px-2.5 py-1.5 text-xs font-semibold text-[#8a1c05]">
                    {auth.syncError}
                  </p>
                ) : (
                  <p className="muted mt-1 text-xs font-medium">
                    Every change syncs automatically after a couple of seconds. If you&apos;re offline, Kiff queues up and syncs when you&apos;re back.
                  </p>
                )}
                <button type="button" className="btn btn-ocean btn-sm mt-2.5" onClick={() => void doSync()} disabled={auth.syncing} data-testid="account-sync-now">
                  <RefreshCw size={15} className={auth.syncing ? "animate-spin" : ""} /> {auth.syncing ? "Syncing…" : "Sync now"}
                </button>
              </div>

              {accountActionError ? <ErrorNote>{accountActionError}</ErrorNote> : null}

              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => void doLogout()}>
                  <LogOut size={15} /> Sign out (keeps data on this device)
                </button>
                {!confirmDeleteAccount ? (
                  <button type="button" className="btn btn-ghost btn-sm text-tomato-deep dark:text-tomato" onClick={() => setConfirmDeleteAccount(true)}>
                    <Trash2 size={15} /> Delete account
                  </button>
                ) : (
                  <div className="w-full rounded-2xl border border-line bg-[#ffe3db] p-3 text-[#17130f]">
                    <p className="flex items-center gap-2 text-sm font-extrabold">
                      <AlertTriangle size={16} /> Delete your account and cloud backup?
                    </p>
                    <p className="mt-1 text-xs font-semibold">
                      This permanently deletes your account, cloud backup <strong>and</strong> the Kiff data on this device. It cannot be undone — export a
                      JSON backup first if you might want it later.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void doDeleteAccount()} disabled={authBusy} data-testid="account-delete-confirm">
                        {authBusy ? "Deleting…" : "Yes, delete everything"}
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDeleteAccount(false)} disabled={authBusy}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3" data-testid="account-auth-form">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Segmented
                  label="Account action"
                  value={authMode}
                  onChange={(m) => {
                    setAuthMode(m);
                    setAuthError(null);
                  }}
                  options={[
                    { value: "register", label: "Create account" },
                    { value: "login", label: "Sign in" },
                  ]}
                />
                <span className="muted text-xs font-semibold">
                  {authMode === "register" ? "Your guest logs come along." : "Local and account logs get merged."}
                </span>
              </div>

              <form onSubmit={submitAuth} className="space-y-3" noValidate>
                {authMode === "register" ? (
                  <div>
                    <label htmlFor="auth-name" className="label">
                      Name
                    </label>
                    <div className="relative">
                      <User size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                      <input
                        id="auth-name"
                        className="input pl-10"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Thandi"
                        autoComplete="name"
                        maxLength={60}
                        data-testid="auth-name"
                      />
                    </div>
                  </div>
                ) : null}
                <div>
                  <label htmlFor="auth-email" className="label">
                    Email
                  </label>
                  <div className="relative">
                    <Mail size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                      id="auth-email"
                      type="email"
                      className="input pl-10"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="you@example.co.za"
                      autoComplete="email"
                      inputMode="email"
                      data-testid="auth-email"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="auth-password" className="label">
                    Password {authMode === "register" ? "(8+ characters)" : ""}
                  </label>
                  <div className="relative">
                    <KeyRound size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                      id="auth-password"
                      type="password"
                      className="input pl-10"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder={authMode === "register" ? "At least 8 characters" : "Your password"}
                      autoComplete={authMode === "register" ? "new-password" : "current-password"}
                      data-testid="auth-password"
                    />
                  </div>
                </div>
                {authError ? <ErrorNote>{authError}</ErrorNote> : null}
                <button type="submit" className="btn btn-primary w-full" disabled={authBusy} data-testid="auth-submit">
                  {authBusy ? "Just now…" : authMode === "register" ? "Create account & back up" : "Sign in & sync"}
                </button>
              </form>
              <p className="muted text-xs font-medium">
                No magic links, no social logins, no tracking pixels. We store your email, your display name, a salted password hash and one encrypted-in-transit
                backup of your Kiff data. That&apos;s it. Read the <Link href="/privacy" className="inline-block py-1.5 font-bold underline decoration-2 underline-offset-2">privacy note</Link>.
              </p>
            </div>
          )}
        </Section>

        {/* --------------------------------- Data -------------------------------- */}
        <Section icon={<Download size={19} />} title="Your data" subtitle="Backups, exports and the big red button. Your data is portable — no lock-in, no ransom.">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 glass-soft rounded-2xl border border-line/60 p-3.5">
              <div>
                <p className="font-bold">Full backup (JSON)</p>
                <p className="muted text-xs font-semibold">
                  Everything: settings, foods, {counts.logs} food logs, {counts.weights} weigh-ins, {counts.bps} BP readings, {counts.waters} water logs.
                </p>
              </div>
              <button type="button" className="btn btn-ocean btn-sm" onClick={exportJson} data-testid="settings-export-json">
                <Download size={15} /> Export backup
              </button>
            </div>

            <div className="glass-soft rounded-2xl border border-line/60 p-3.5">
              <p className="font-bold">Import a Kiff backup</p>
              <p className="muted text-xs font-semibold">
                Choose a <code className="rounded bg-chip px-1 py-0.5">kiff-backup-*.json</code> file. Merge keeps what&apos;s on this device and adds the backup;
                replace wipes this device first.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => void onPickFile(e.target.files?.[0])}
                data-testid="settings-import-file"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                  <Upload size={15} /> Choose backup file
                </button>
                {importFileName ? <span className="muted self-center text-xs font-bold">{importFileName}</span> : null}
              </div>
              {importError ? (
                <div className="mt-2">
                  <ErrorNote>{importError}</ErrorNote>
                </div>
              ) : null}
              {pendingImport && pendingSummary ? (
                <div className="mt-3 rounded-xl border border-line/70 bg-card p-3" data-testid="settings-import-preview">
                  <p className="text-sm font-extrabold">Backup ready: {pendingSummary.logs} food logs, {pendingSummary.weights} weigh-ins, {pendingSummary.bps} BP readings, {pendingSummary.waters} water logs.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => applyImport("merge")} data-testid="settings-import-merge">
                      Merge with my data
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => applyImport("replace")} data-testid="settings-import-replace">
                      Replace everything
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setPendingImport(null);
                        setImportFileName("");
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="glass-soft rounded-2xl border border-line/60 p-3.5">
              <p className="font-bold">CSV exports (Excel / clinic friendly)</p>
              <p className="muted text-xs font-semibold">UTF-8 with a BOM so Excel opens names correctly, and formula-injection safe.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { label: `Food (${counts.logs})`, file: "food", csv: () => toFoodCsv(data.logs) },
                  { label: `Weight (${counts.weights})`, file: "weight", csv: () => toWeightCsv(data.weights) },
                  { label: `BP (${counts.bps})`, file: "bp", csv: () => toBpCsv(data.bps) },
                  { label: `Water (${counts.waters})`, file: "water", csv: () => toWaterCsv(data.waters) },
                ].map((x) => (
                  <button
                    key={x.file}
                    type="button"
                    className="chip chip-btn"
                    onClick={() => {
                      downloadText(`kiff-${x.file}-${todayISO()}.csv`, x.csv());
                      notify(`${x.file === "bp" ? "BP" : x.file[0].toUpperCase() + x.file.slice(1)} CSV downloaded.`, "good");
                    }}
                    data-testid={`settings-export-csv-${x.file}`}
                  >
                    <FileText size={13} /> {x.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-[#ffe3db] p-3.5 text-[#17130f]">
              <p className="flex items-center gap-2 font-bold">
                <AlertTriangle size={17} /> Erase everything on this device
              </p>
              <p className="mt-1 text-xs font-semibold">
                Deletes all logs, weigh-ins, BP readings, water logs, custom foods and settings from this browser. {auth.user ? "You'll also be signed out." : ""} There is no
                cloud copy unless you exported one.
              </p>
              {!confirmReset ? (
                <button type="button" className="btn btn-outline btn-sm mt-2" onClick={() => setConfirmReset(true)} data-testid="settings-reset">
                  <Trash2 size={15} /> Reset local data…
                </button>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void doReset()} disabled={resetBusy} data-testid="settings-reset-confirm">
                    {resetBusy ? "Erasing…" : "Yes, erase everything"}
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmReset(false)} disabled={resetBusy}>
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </Section>

        {/* -------------------------------- Privacy ------------------------------- */}
        <Section icon={<ShieldCheck size={19} />} title="Privacy & the fine print" subtitle="POPIA-minded, local-first, and boring on purpose about your data.">
          <ul className="space-y-2.5 text-sm font-medium">
            <li>
              <strong>Local by default.</strong> Your health logs are stored in your browser&apos;s IndexedDB on this device. No analytics, no ad SDKs, no tracker pixels.
            </li>
            <li>
              <strong>Cloud is opt-in.</strong> If accounts are switched on and you create one, Kiff stores your email, display name, a salted scrypt password hash and
              a snapshot of your logs on the server so you can sync devices. Delete your account in one click and it&apos;s gone.
            </li>
            <li>
              <strong>No selling, ever.</strong> There are no ads, no premium tier, no affiliate links and no data brokers. Kiff is free forever because tracking your own
              health shouldn&apos;t be a subscription.
            </li>
            <li>
              <strong>Exports stay yours.</strong> Clinic PDFs are built on your device first; CSV and JSON backups download straight from your browser.
            </li>
            <li>
              <strong>Not a medical device.</strong> Food values are typical estimates, BP categories are a home-BP prompt, and target suggestions are a starting point.
              Chat to a health worker about anything that worries you.
            </li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/privacy" className="btn btn-outline btn-sm">
              <ShieldCheck size={15} /> Read the privacy note
            </Link>
          </div>
          <p className="muted mt-3 text-xs font-semibold">Kiff v1.0.0 · Made in South Africa · No premium tier, ever.</p>
        </Section>
      </div>
    </div>
  );
}
