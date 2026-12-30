import type { KiffSnapshot, Settings } from "./types";

/** Pure, edge/node/client-safe defaults + normalisation. */

export function defaultSettings(): Settings {
  return {
    name: "",
    energyUnit: "kJ",
    theme: "system",
    soundOn: true,
    targets: { energyKj: 8400, proteinG: 100, carbsG: 250, fatG: 70, waterMl: 2000 },
    favourites: ["sa-pap-soft", "sa-boerewors", "sa-water"],
    onboarded: false,
    waterLocked: false,
    unlock: { waterHoops: false, littleFishy: false, omNomCount: 0, ringTossPlays: 0 },
    updatedAt: 0,
  };
}

export function defaultSnapshot(): KiffSnapshot {
  return {
    version: 1,
    settings: defaultSettings(),
    foods: [],
    logs: [],
    weights: [],
    bps: [],
    waters: [],
  };
}

/** Fill in fields added in later versions so old local/remote data never breaks. */
export function normaliseSnapshot(snap: Partial<KiffSnapshot> | null | undefined): KiffSnapshot {
  const base = defaultSnapshot();
  if (!snap || typeof snap !== "object") return base;
  const s = (snap.settings || {}) as Partial<Settings>;
  const settings: Settings = {
    ...base.settings,
    ...s,
    targets: { ...base.settings.targets, ...(s.targets || {}) },
    unlock: { ...base.settings.unlock, ...(s.unlock || {}) },
    favourites: Array.isArray(s.favourites) ? s.favourites : base.settings.favourites,
    energyUnit: s.energyUnit === "kcal" ? "kcal" : "kJ",
    theme: s.theme === "dark" || s.theme === "light" ? s.theme : "system",
    soundOn: s.soundOn !== false,
    onboarded: Boolean(s.onboarded),
    waterLocked: Boolean(s.waterLocked),
    name: typeof s.name === "string" ? s.name : "",
  };
  return {
    version: 1,
    settings,
    foods: Array.isArray(snap.foods) ? snap.foods : [],
    logs: Array.isArray(snap.logs) ? snap.logs : [],
    weights: Array.isArray(snap.weights) ? snap.weights : [],
    bps: Array.isArray(snap.bps) ? snap.bps : [],
    waters: Array.isArray(snap.waters) ? snap.waters : [],
  };
}
