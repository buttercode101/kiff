"use client";

import { create } from "zustand";
import type {
  AuthUser,
  BpEntry,
  FoodItem,
  FoodLog,
  KiffSnapshot,
  NewFoodLog,
  Settings,
  Targets,
  WaterLog,
  WeightEntry,
} from "./types";
import { clearDB, describeStorageError, readSnapshotFromDB, saveSnapshotToDB } from "./db";
import { mergeSnapshots } from "./merge";
import { todayISO } from "./date";
import { clamp, round1 } from "./units";
import { defaultSettings, defaultSnapshot, normaliseSnapshot } from "./snapshot";

export { defaultSettings, defaultSnapshot, normaliseSnapshot };

export function newId(prefix = "id"): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return `${prefix}_${crypto.randomUUID()}`;
  } catch {
    // ignore
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface Toast {
  id: number;
  message: string;
  tone: "good" | "info" | "warn" | "danger";
}

interface AuthState {
  user: AuthUser | null;
  /** Server has DATABASE_URL + AUTH_SECRET configured */
  cloud: boolean;
  checked: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  syncError: string | null;
}

interface KiffState {
  hydrated: boolean;
  data: KiffSnapshot;
  /** Last local-storage failure, surfaced as a persistent warning until resolved. */
  storageError: string | null;
  storageErrorKind: "read" | "write" | null;
  auth: AuthState;
  toast: Toast | null;
  /** Transient celebration flag consumed by Today page */
  celebration: string | null;

  init: () => Promise<void>;
  retryStorage: () => Promise<void>;
  notify: (message: string, tone?: Toast["tone"]) => void;
  dismissToast: () => void;
  celebrate: (message: string) => void;
  clearCelebration: () => void;

  // settings
  updateSettings: (patch: Partial<Omit<Settings, "targets" | "unlock" | "favourites">> & { targets?: Partial<Targets> }) => void;
  completeOnboarding: (patch: { name: string; energyUnit: "kJ" | "kcal"; onboarded: true; targets?: Partial<Targets> }) => void;
  toggleFavourite: (foodId: string) => void;
  markUnlocked: (key: "waterHoops" | "littleFishy") => void;
  bumpUnlockCounter: (key: "omNomCount" | "ringTossPlays") => void;

  // food
  logFood: (input: NewFoodLog) => FoodLog;
  updateFoodLog: (id: string, patch: Partial<Pick<FoodLog, "grams" | "kj" | "protein" | "carbs" | "fat" | "meal" | "name">>) => void;
  deleteFoodLog: (id: string) => void;
  saveCustomFood: (input: Omit<FoodItem, "id" | "updatedAt" | "custom"> & { id?: string }) => FoodItem;
  deleteCustomFood: (id: string) => void;

  // weight
  addWeight: (input: { date: string; weightKg: number; note?: string }) => WeightEntry;
  updateWeight: (id: string, patch: Partial<Pick<WeightEntry, "date" | "weightKg" | "note">>) => void;
  deleteWeight: (id: string) => void;

  // bp
  addBp: (input: Omit<BpEntry, "id" | "createdAt" | "updatedAt" | "deleted">) => BpEntry;
  updateBp: (id: string, patch: Partial<Pick<BpEntry, "date" | "time" | "systolic" | "diastolic" | "pulse" | "meds" | "note">>) => void;
  deleteBp: (id: string) => void;

  // water
  addWater: (amountMl: number, label?: string, date?: string) => WaterLog;
  deleteWater: (id: string) => void;

  // data
  importSnapshot: (incoming: Partial<KiffSnapshot>, mode: "merge" | "replace") => void;
  resetLocal: () => Promise<boolean>;

  // auth + sync
  refreshAuth: () => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
  syncNow: (opts?: { silent?: boolean }) => Promise<void>;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function snapshotOf(state: KiffState): KiffSnapshot {
  return state.data;
}

export const useKiff = create<KiffState>((set, get) => {
  // If the initial read failed we keep the existing on-disk copy untouched until
  // a retry succeeds, and merge any in-memory edits made in the meantime.
  let storageReadFailed = false;
  let unsavedChanges = false;

  const persist = async (snapshot: KiffSnapshot): Promise<boolean> => {
    if (storageReadFailed) {
      unsavedChanges = true;
      return false;
    }
    const result = await saveSnapshotToDB(snapshot);
    if (result.ok) {
      unsavedChanges = false;
      if (get().storageError) set({ storageError: null, storageErrorKind: null });
      return true;
    }
    unsavedChanges = true;
    const message = result.unavailable
      ? "This browser isn't letting Kiff use local storage, so changes will only last for this tab. Export a backup before closing it."
      : describeStorageError(result.error);
    set({ storageError: message, storageErrorKind: "write" });
    return false;
  };

  const commit = (updater: (data: KiffSnapshot) => KiffSnapshot, opts: { sync?: boolean } = {}) => {
    const next = updater(get().data);
    set({ data: next });
    // Write straight away: a debounced write can be lost if the user taps a link
    // and navigates before the timer fires (IndexedDB transactions are cheap).
    void persist(next);
    if (opts.sync !== false) scheduleSync();
  };

  const scheduleSync = () => {
    const { auth } = get();
    if (!auth.user || !auth.cloud) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      void get().syncNow({ silent: true });
    }, 2000);
  };

  const touchSettings = (s: Settings, patch: Partial<Settings>): Settings => ({
    ...s,
    ...patch,
    updatedAt: Math.max(Date.now(), (s.updatedAt || 0) + 1),
  });

  return {
    hydrated: false,
    data: defaultSnapshot(),
    storageError: null,
    storageErrorKind: null,
    auth: { user: null, cloud: false, checked: false, syncing: false, lastSyncedAt: null, syncError: null },
    toast: null,
    celebration: null,

    init: async () => {
      if (get().hydrated) return;
      const read = await readSnapshotFromDB();
      if (read.status === "ok") {
        set({ data: normaliseSnapshot(read.snapshot), hydrated: true });
      } else if (read.status === "error") {
        storageReadFailed = true;
        set({
          data: normaliseSnapshot(null),
          hydrated: true,
          storageError:
            "Kiff couldn't read the data saved on this device, so it opened an empty page instead of overwriting your saved logs. Tap Retry to try reading them again.",
          storageErrorKind: "read",
        });
      } else if (read.status === "unavailable") {
        set({
          data: normaliseSnapshot(null),
          hydrated: true,
          storageError:
            "This browser isn't letting Kiff use local storage, so changes will only last for this tab. Export a backup before closing it.",
          storageErrorKind: "write",
        });
      } else {
        set({ data: normaliseSnapshot(null), hydrated: true });
      }
      try {
        if (typeof navigator !== "undefined" && navigator.storage?.persist) {
          void navigator.storage.persist().catch(() => undefined);
        }
      } catch {
        // non-critical
      }
      void get().refreshAuth();
      if (typeof window !== "undefined") {
        window.addEventListener("online", () => {
          if (get().auth.user) void get().syncNow({ silent: true });
        });
      }
    },

    retryStorage: async () => {
      if (storageReadFailed) {
        const read = await readSnapshotFromDB();
        if (read.status === "ok" || read.status === "empty") {
          const saved = read.status === "ok" ? normaliseSnapshot(read.snapshot) : normaliseSnapshot(null);
          // Anything logged while the read was blocked lives only in memory;
          // merge it with the recovered snapshot instead of dropping either.
          const next = unsavedChanges ? normaliseSnapshot(mergeSnapshots(saved, get().data)) : saved;
          storageReadFailed = false;
          set({ data: next });
          const ok = await persist(next);
          if (ok) get().notify("Local storage is working again. Your saved logs are back.", "good");
          return;
        }
        set({
          storageError:
            "Still couldn't read local storage. Your saved data has not been overwritten — try again. Your changes stay in this tab for now.",
          storageErrorKind: "read",
        });
        return;
      }
      const ok = await persist(get().data);
      if (ok) get().notify("Saved on this device again.", "good");
    },

    notify: (message, tone = "info") => {
      if (toastTimer) clearTimeout(toastTimer);
      const id = Date.now();
      set({ toast: { id, message, tone } });
      toastTimer = setTimeout(() => {
        if (get().toast?.id === id) set({ toast: null });
      }, 3200);
    },
    dismissToast: () => set({ toast: null }),
    celebrate: (message) => set({ celebration: message }),
    clearCelebration: () => set({ celebration: null }),

    updateSettings: (patch) => {
      commit((d) => ({
        ...d,
        settings: touchSettings(d.settings, {
          ...patch,
          targets: patch.targets ? { ...d.settings.targets, ...patch.targets } : d.settings.targets,
        } as Partial<Settings>),
      }));
    },

    completeOnboarding: ({ name, energyUnit, onboarded, targets }) => {
      commit((d) => ({
        ...d,
        settings: touchSettings(d.settings, {
          // Leaving the name blank (e.g. re-running the wizard) keeps the existing one.
          name: name.trim() ? name.trim().slice(0, 60) : d.settings.name,
          energyUnit,
          onboarded,
          targets: { ...d.settings.targets, ...(targets || {}) },
        }),
      }));
    },

    toggleFavourite: (foodId) => {
      commit((d) => {
        const has = d.settings.favourites.includes(foodId);
        return {
          ...d,
          settings: touchSettings(d.settings, {
            favourites: has ? d.settings.favourites.filter((f) => f !== foodId) : [...d.settings.favourites, foodId],
          }),
        };
      });
    },

    markUnlocked: (key) => {
      commit((d) =>
        d.settings.unlock[key]
          ? d
          : { ...d, settings: touchSettings(d.settings, { unlock: { ...d.settings.unlock, [key]: true } }) },
      );
    },

    bumpUnlockCounter: (key) => {
      commit((d) => ({
        ...d,
        settings: touchSettings(d.settings, { unlock: { ...d.settings.unlock, [key]: d.settings.unlock[key] + 1 } }),
      }));
    },

    logFood: (input) => {
      const now = Date.now();
      const entry: FoodLog = {
        ...input,
        id: newId("log"),
        createdAt: now,
        updatedAt: now,
      };
      const isFirstOmNom = get().data.settings.unlock.omNomCount === 0;
      commit((d) => ({
        ...d,
        logs: [...d.logs, entry],
        settings: {
          ...d.settings,
          unlock: {
            ...d.settings.unlock,
            omNomCount: d.settings.unlock.omNomCount + 1,
          },
          updatedAt: isFirstOmNom ? Math.max(Date.now(), d.settings.updatedAt + 1) : d.settings.updatedAt,
        },
      }));
      return entry;
    },

    updateFoodLog: (id, patch) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        logs: d.logs.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: now } : l)),
      }));
    },

    deleteFoodLog: (id) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        logs: d.logs.map((l) => (l.id === id ? { ...l, deleted: true, updatedAt: now } : l)),
      }));
    },

    saveCustomFood: (input) => {
      const now = Date.now();
      const existing = input.id ? get().data.foods.find((f) => f.id === input.id) : undefined;
      const food: FoodItem = {
        ...input,
        id: existing?.id || newId("c"),
        custom: true,
        updatedAt: now,
      };
      commit((d) => ({
        ...d,
        foods: existing ? d.foods.map((f) => (f.id === food.id ? food : f)) : [...d.foods, food],
      }));
      return food;
    },

    deleteCustomFood: (id) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        foods: d.foods.map((f) => (f.id === id ? { ...f, deleted: true, updatedAt: now } : f)),
        settings: { ...d.settings, favourites: d.settings.favourites.filter((f) => f !== id) },
      }));
    },

    addWeight: (input) => {
      const now = Date.now();
      const entry: WeightEntry = {
        id: newId("wt"),
        date: input.date,
        weightKg: round1(clamp(input.weightKg, 20, 500)),
        note: input.note?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      commit((d) => ({ ...d, weights: [...d.weights, entry] }));
      return entry;
    },

    updateWeight: (id, patch) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        weights: d.weights.map((w) =>
          w.id === id
            ? { ...w, ...patch, weightKg: patch.weightKg !== undefined ? round1(clamp(patch.weightKg, 20, 500)) : w.weightKg, updatedAt: now }
            : w,
        ),
      }));
    },

    deleteWeight: (id) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        weights: d.weights.map((w) => (w.id === id ? { ...w, deleted: true, updatedAt: now } : w)),
      }));
    },

    addBp: (input) => {
      const now = Date.now();
      const entry: BpEntry = { ...input, id: newId("bp"), createdAt: now, updatedAt: now };
      commit((d) => ({ ...d, bps: [...d.bps, entry] }));
      return entry;
    },

    updateBp: (id, patch) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        bps: d.bps.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: now } : b)),
      }));
    },

    deleteBp: (id) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        bps: d.bps.map((b) => (b.id === id ? { ...b, deleted: true, updatedAt: now } : b)),
      }));
    },

    addWater: (amountMl, label, date) => {
      const now = Date.now();
      const entry: WaterLog = {
        id: newId("w"),
        date: date || todayISO(),
        amountMl: Math.round(clamp(amountMl, 1, 5000)),
        label,
        createdAt: now,
        updatedAt: now,
      };
      commit((d) => ({ ...d, waters: [...d.waters, entry] }));
      return entry;
    },

    deleteWater: (id) => {
      const now = Date.now();
      commit((d) => ({
        ...d,
        waters: d.waters.map((w) => (w.id === id ? { ...w, deleted: true, updatedAt: now } : w)),
      }));
    },

    importSnapshot: (incoming, mode) => {
      const clean = normaliseSnapshot(incoming);
      if (mode === "replace") {
        // Replace logs but keep device settings if user requested replace; imported snapshot becomes the truth.
        commit(() => ({
          ...clean,
          settings: touchSettings(clean.settings, {}),
        }));
      } else {
        const local = get().data;
        const localTouched = { ...local, settings: touchSettings(local.settings, {}) };
        commit(() => mergeSnapshots(clean, localTouched));
      }
    },

    resetLocal: async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
      } catch {
        // ignore
      }
      if (syncTimer) clearTimeout(syncTimer);
      const cleared = await clearDB();
      storageReadFailed = false;
      unsavedChanges = false;
      set({
        data: { ...defaultSnapshot(), settings: { ...defaultSettings(), updatedAt: Date.now() } },
        auth: { ...get().auth, user: null, lastSyncedAt: null, syncError: null },
      });
      const saved = await persist(get().data);
      return cleared.ok !== false && saved;
    },

    refreshAuth: async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) {
          set({ auth: { ...get().auth, checked: true } });
          return;
        }
        const json = (await res.json()) as { user: AuthUser | null; cloud: boolean };
        set({
          auth: {
            ...get().auth,
            user: json.user,
            cloud: Boolean(json.cloud),
            checked: true,
            syncError: null,
          },
        });
        if (json.user && json.cloud) void get().syncNow({ silent: true });
      } catch {
        set({ auth: { ...get().auth, checked: true, cloud: false } });
      }
    },

    register: async (email, password, name) => {
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name }),
        });
        const json = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string; cloud?: boolean };
        if (!res.ok) return { ok: false, error: json.error || "Could not create the account. Try again." };
        set({ auth: { ...get().auth, user: json.user || null, cloud: true, checked: true, syncError: null } });
        await get().syncNow({ silent: true });
        return { ok: true };
      } catch {
        return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
      }
    },

    login: async (email, password) => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const json = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string };
        if (!res.ok) return { ok: false, error: json.error || "Could not sign in. Try again." };
        set({ auth: { ...get().auth, user: json.user || null, checked: true, syncError: null } });
        await get().syncNow({ silent: true });
        return { ok: true };
      } catch {
        return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
      }
    },

    logout: async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {
        // ignore
      }
      if (syncTimer) clearTimeout(syncTimer);
      set({ auth: { ...get().auth, user: null, lastSyncedAt: null, syncError: null } });
      get().notify("Signed out. Everything stays on this device.", "info");
    },

    deleteAccount: async () => {
      try {
        const res = await fetch("/api/auth/me", { method: "DELETE" });
        if (!res.ok && res.status !== 401) {
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          return { ok: false, error: json.error || "Could not delete the account. Try again." };
        }
      } catch {
        return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
      }
      if (syncTimer) clearTimeout(syncTimer);
      await clearDB();
      storageReadFailed = false;
      unsavedChanges = false;
      set({
        data: { ...defaultSnapshot(), settings: { ...defaultSettings(), updatedAt: Date.now() } },
        auth: { ...get().auth, user: null, lastSyncedAt: null, syncError: null },
      });
      await persist(get().data);
      return { ok: true };
    },

    syncNow: async (opts = {}) => {
      const { auth } = get();
      if (!auth.user || !auth.cloud) return;
      if (get().auth.syncing) return;
      set({ auth: { ...get().auth, syncing: true, syncError: null } });
      try {
        const res = await fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ snapshot: snapshotOf(get()) }),
        });
        if (res.status === 401) {
          set({ auth: { ...get().auth, user: null, syncing: false, syncError: "Session expired — sign in again to keep syncing." } });
          return;
        }
        if (!res.ok) {
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(json.error || `Sync failed (${res.status})`);
        }
        const json = (await res.json()) as { snapshot: KiffSnapshot; updatedAt?: string };
        // The server has already merged our pushed snapshot with the stored one.
        // Merge once more locally so anything logged while the request was in flight survives.
        const merged = mergeSnapshots(normaliseSnapshot(json.snapshot), get().data);
        const finalSnap = normaliseSnapshot(merged);
        set({
          data: finalSnap,
          auth: { ...get().auth, syncing: false, lastSyncedAt: Date.now(), syncError: null },
        });
        await persist(finalSnap);
      } catch (err) {
        const message = err instanceof Error && /sync failed/i.test(err.message)
          ? err.message
          : "Offline or server unreachable — your logs are safe here and will sync when you're back.";
        set({ auth: { ...get().auth, syncing: false, syncError: message } });
        if (!opts.silent) get().notify(message, "warn");
      }
    },
  };
});
