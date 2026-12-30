import { openDB, type IDBPDatabase } from "idb";
import type { KiffSnapshot } from "./types";

const DB_NAME = "kiff-health";
const STORE = "kv";
const SNAPSHOT_KEY = "snapshot";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
  if (typeof indexedDB === "undefined") return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      },
    });
  }
  return dbPromise;
}

export async function loadSnapshotFromDB(): Promise<KiffSnapshot | null> {
  const dbp = getDB();
  if (!dbp) return null;
  try {
    const db = await dbp;
    const snap = await db.get(STORE, SNAPSHOT_KEY);
    return (snap as KiffSnapshot) ?? null;
  } catch (err) {
    console.warn("Kiff: could not read local database", err);
    return null;
  }
}

export async function saveSnapshotToDB(snapshot: KiffSnapshot): Promise<boolean> {
  const dbp = getDB();
  if (!dbp) return false;
  try {
    const db = await dbp;
    await db.put(STORE, snapshot, SNAPSHOT_KEY);
    return true;
  } catch (err) {
    console.warn("Kiff: could not write local database", err);
    return false;
  }
}

export async function clearDB(): Promise<void> {
  const dbp = getDB();
  if (!dbp) return;
  try {
    const db = await dbp;
    await db.delete(STORE, SNAPSHOT_KEY);
  } catch (err) {
    console.warn("Kiff: could not clear local database", err);
  }
}
