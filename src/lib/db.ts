import { openDB, type IDBPDatabase } from "idb";
import type { KiffSnapshot } from "./types";

const DB_NAME = "kiff-health";
const STORE = "kv";
const SNAPSHOT_KEY = "snapshot";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
  if (typeof indexedDB === "undefined") return null;
  if (!dbPromise) {
    const opening = openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      },
    }).catch((err) => {
      // Never cache a rejected open request — a later retry should be able to
      // reopen the database (for example after the user frees storage).
      if (dbPromise === opening) dbPromise = null;
      throw err;
    });
    dbPromise = opening;
  }
  return dbPromise;
}

/** Drop a cached connection so the next operation opens a fresh one. */
function resetDB() {
  dbPromise = null;
}

export type SnapshotReadResult =
  | { status: "ok"; snapshot: KiffSnapshot }
  | { status: "empty" }
  | { status: "unavailable" }
  | { status: "error"; error: unknown };

export type StorageWriteResult = { ok: true } | { ok: false; error?: unknown; unavailable?: boolean };

/**
 * Read the local snapshot. An absent database or key is `empty`; a storage
 * failure is `error`, so callers never confuse "no data yet" with "we couldn't
 * read your data".
 */
export async function readSnapshotFromDB(): Promise<SnapshotReadResult> {
  const dbp = getDB();
  if (!dbp) return { status: "unavailable" };
  try {
    const db = await dbp;
    const snap = await db.get(STORE, SNAPSHOT_KEY);
    if (snap === undefined) return { status: "empty" };
    return { status: "ok", snapshot: snap as KiffSnapshot };
  } catch (error) {
    resetDB();
    console.warn("Kiff: could not read local database", error);
    return { status: "error", error };
  }
}

export async function saveSnapshotToDB(snapshot: KiffSnapshot): Promise<StorageWriteResult> {
  const dbp = getDB();
  if (!dbp) return { ok: false, unavailable: true };
  try {
    const db = await dbp;
    await db.put(STORE, snapshot, SNAPSHOT_KEY);
    return { ok: true };
  } catch (error) {
    resetDB();
    console.warn("Kiff: could not write local database", error);
    return { ok: false, error };
  }
}

export async function clearDB(): Promise<StorageWriteResult> {
  const dbp = getDB();
  if (!dbp) return { ok: false, unavailable: true };
  try {
    const db = await dbp;
    await db.delete(STORE, SNAPSHOT_KEY);
    return { ok: true };
  } catch (error) {
    resetDB();
    console.warn("Kiff: could not clear local database", error);
    return { ok: false, error };
  }
}

/** Friendly, non-technical description of a persistence failure. */
export function describeStorageError(error: unknown): string {
  const name = typeof error === "object" && error !== null && "name" in error ? String((error as { name?: unknown }).name) : "";
  if (name === "QuotaExceededError") {
    return "This browser's storage is full, so your latest change couldn't be saved on this device. Free up space or export a backup, then tap Retry.";
  }
  if (name === "SecurityError" || name === "NotAllowedError") {
    return "Your browser is blocking local storage (often happens in private mode), so changes can't be saved on this device yet.";
  }
  return "Kiff couldn't save to storage on this device. Your latest changes are only in this open tab for now — tap Retry.";
}
