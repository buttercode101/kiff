import type { BpEntry, FoodItem, FoodLog, KiffSnapshot, Settings, WaterLog, WeightEntry } from "./types";
import { parseSnapshot } from "./validation";

/**
 * Deterministic last-write-wins merge of two snapshots, at record level.
 * Used on both the client and the server so guest data on a device is never
 * replaced by an empty account (or vice versa). Pure & edge/node safe.
 */
function mergeRecords<T extends { id: string; updatedAt: number; deleted?: boolean }>(a: T[] = [], b: T[] = []): T[] {
  const map = new Map<string, T>();
  for (const rec of a) {
    if (rec && typeof rec.id === "string") map.set(rec.id, rec);
  }
  for (const rec of b) {
    if (!rec || typeof rec.id !== "string") continue;
    const prev = map.get(rec.id);
    // On an exact timestamp tie the second argument (the local/active side) wins.
    if (!prev || (rec.updatedAt || 0) >= (prev.updatedAt || 0)) map.set(rec.id, rec);
  }
  return [...map.values()].sort((x, y) => x.id.localeCompare(y.id));
}

export function mergeSettings(a: Settings, b: Settings): Settings {
  const newer = (b.updatedAt || 0) >= (a.updatedAt || 0) ? b : a;
  const older = newer === b ? a : b;
  return {
    ...older,
    ...newer,
    targets: { ...older.targets, ...newer.targets },
    unlock: { ...older.unlock, ...newer.unlock },
    favourites: newer.favourites ?? older.favourites ?? [],
  };
}

export function mergeSnapshots(remote: KiffSnapshot, local: KiffSnapshot): KiffSnapshot {
  return {
    version: 1,
    settings: mergeSettings(remote.settings, local.settings),
    foods: mergeRecords<FoodItem>(remote.foods, local.foods),
    logs: mergeRecords<FoodLog>(remote.logs, local.logs),
    weights: mergeRecords<WeightEntry>(remote.weights, local.weights),
    bps: mergeRecords<BpEntry>(remote.bps, local.bps),
    waters: mergeRecords<WaterLog>(remote.waters, local.waters),
  };
}

/** Validate + normalise untrusted snapshot input (API/import boundary). Throws on invalid data. */
export function assertSnapshot(value: unknown): KiffSnapshot {
  return parseSnapshot(value);
}
