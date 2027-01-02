import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSnapshot } from "@/lib/snapshot";

const { openDBMock } = vi.hoisted(() => ({ openDBMock: vi.fn() }));
vi.mock("idb", () => ({ openDB: openDBMock }));

function setIndexedDB(value: unknown) {
  (globalThis as { indexedDB?: unknown }).indexedDB = value;
}

async function loadDb() {
  vi.resetModules();
  return import("@/lib/db");
}

function fakeDb(overrides: Partial<{ get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> }> = {}) {
  return {
    get: overrides.get ?? vi.fn().mockResolvedValue(undefined),
    put: overrides.put ?? vi.fn().mockResolvedValue(undefined),
    delete: overrides.delete ?? vi.fn().mockResolvedValue(undefined),
  };
}

afterEach(() => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

describe("local IndexedDB persistence results", () => {
  it("reports unavailable when IndexedDB does not exist", async () => {
    const db = await loadDb();
    expect(await db.readSnapshotFromDB()).toEqual({ status: "unavailable" });
    expect(await db.saveSnapshotToDB(defaultSnapshot())).toMatchObject({ ok: false, unavailable: true });
    expect(await db.clearDB()).toMatchObject({ ok: false, unavailable: true });
  });

  it("distinguishes an empty database from a stored snapshot", async () => {
    setIndexedDB({});
    openDBMock.mockReset().mockResolvedValue(fakeDb());
    const db = await loadDb();
    expect(await db.readSnapshotFromDB()).toEqual({ status: "empty" });

    const snap = defaultSnapshot();
    snap.settings.name = "Thandi";
    const stored = fakeDb({ get: vi.fn().mockResolvedValue(snap) });
    openDBMock.mockReset().mockResolvedValue(stored);
    vi.resetModules();
    const db2 = await import("@/lib/db");
    expect(await db2.readSnapshotFromDB()).toEqual({ status: "ok", snapshot: snap });
  });

  it("returns an error (not empty) when reading fails, and retries with a fresh connection", async () => {
    setIndexedDB({});
    const failing = fakeDb({ get: vi.fn().mockRejectedValue(new Error("disk gone")) });
    const working = fakeDb({ get: vi.fn().mockResolvedValue(undefined) });
    openDBMock.mockReset().mockResolvedValueOnce(failing).mockResolvedValueOnce(working);
    const db = await loadDb();

    const first = await db.readSnapshotFromDB();
    expect(first.status).toBe("error");
    expect((first as { error: unknown }).error).toBeInstanceOf(Error);

    // The rejected connection is dropped: the next call reopens the database.
    expect(await db.readSnapshotFromDB()).toEqual({ status: "empty" });
    expect(openDBMock).toHaveBeenCalledTimes(2);
  });

  it("does not cache a failed open request", async () => {
    setIndexedDB({});
    const good = fakeDb({ get: vi.fn().mockResolvedValue(undefined) });
    openDBMock.mockReset().mockRejectedValueOnce(new Error("blocked")).mockResolvedValueOnce(good);
    const db = await loadDb();

    const first = await db.readSnapshotFromDB();
    expect(first.status).toBe("error");
    expect(await db.readSnapshotFromDB()).toEqual({ status: "empty" });
    expect(openDBMock).toHaveBeenCalledTimes(2);
  });

  it("surfaces quota/write failures and retries cleanly afterwards", async () => {
    setIndexedDB({});
    const quota = Object.assign(new Error("quota"), { name: "QuotaExceededError" });
    const failing = fakeDb({ put: vi.fn().mockRejectedValue(quota) });
    const working = fakeDb({ put: vi.fn().mockResolvedValue(undefined) });
    openDBMock.mockReset().mockResolvedValueOnce(failing).mockResolvedValueOnce(working);
    const db = await loadDb();

    const snap = defaultSnapshot();
    const bad = await db.saveSnapshotToDB(snap);
    expect(bad.ok).toBe(false);
    expect((bad as { ok: false; error: unknown }).error).toBe(quota);
    expect(db.describeStorageError(quota)).toMatch(/storage is full/i);

    expect(await db.saveSnapshotToDB(snap)).toEqual({ ok: true });
    expect(openDBMock).toHaveBeenCalledTimes(2);
  });

  it("reports clear failures and describes blocked storage kindly", async () => {
    setIndexedDB({});
    const blocked = Object.assign(new Error("denied"), { name: "SecurityError" });
    const failing = fakeDb({ delete: vi.fn().mockRejectedValue(blocked) });
    openDBMock.mockReset().mockResolvedValue(failing);
    const db = await loadDb();

    const res = await db.clearDB();
    expect(res.ok).toBe(false);
    expect(db.describeStorageError(blocked)).toMatch(/blocking local storage/i);
    expect(db.describeStorageError(new Error("other"))).toMatch(/only in this open tab/i);
  });
});
