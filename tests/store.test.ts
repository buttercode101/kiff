import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSnapshot } from "@/lib/snapshot";

const { openDBMock } = vi.hoisted(() => ({ openDBMock: vi.fn() }));
vi.mock("idb", () => ({ openDB: openDBMock }));

function fakeDb(overrides: Partial<{ get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn> }> = {}) {
  return {
    get: overrides.get ?? vi.fn().mockResolvedValue(undefined),
    put: overrides.put ?? vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}

async function loadStore() {
  vi.resetModules();
  return import("@/lib/store");
}

const foodInput = {
  date: "2026-12-01",
  meal: "lunch" as const,
  name: "Pap",
  grams: 200,
  kj: 560,
  protein: 4,
  carbs: 29,
  fat: 1,
};

beforeEach(() => {
  (globalThis as { indexedDB?: unknown }).indexedDB = {};
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
});
afterEach(() => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
  vi.unstubAllGlobals();
});

describe("store persistence failure handling", () => {
  it("does not overwrite saved data after a read error and merges in-memory edits on retry", async () => {
    const saved = defaultSnapshot();
    saved.waters = [{ id: "w_saved", date: "2026-12-01", amountMl: 250, createdAt: 1, updatedAt: 1 }];
    const failing = fakeDb({ get: vi.fn().mockRejectedValue(new Error("read failed")) });
    const working = fakeDb({ get: vi.fn().mockResolvedValue(saved), put: vi.fn().mockResolvedValue(undefined) });
    openDBMock.mockReset().mockResolvedValueOnce(failing).mockResolvedValueOnce(working);
    const { useKiff } = await loadStore();

    await useKiff.getState().init();
    expect(useKiff.getState().hydrated).toBe(true);
    expect(useKiff.getState().storageErrorKind).toBe("read");
    expect(useKiff.getState().storageError).toMatch(/has not|didn.t|overwriting/i);
    expect(useKiff.getState().data.waters).toHaveLength(0);

    // Edits made while the read is blocked stay in memory and don't touch disk.
    useKiff.getState().logFood(foodInput);
    await Promise.resolve();
    expect(failing.put).not.toHaveBeenCalled();
    expect(useKiff.getState().data.logs).toHaveLength(1);

    await useKiff.getState().retryStorage();
    expect(useKiff.getState().storageError).toBeNull();
    const data = useKiff.getState().data;
    expect(data.waters.map((w) => w.id)).toEqual(["w_saved"]);
    expect(data.logs).toHaveLength(1);
    expect(working.put).toHaveBeenCalledTimes(1);
    const written = working.put.mock.calls[0][1] as typeof data;
    expect(written.waters.map((w) => w.id)).toEqual(["w_saved"]);
    expect(written.logs).toHaveLength(1);
  });

  it("keeps a persistent warning when a write fails and clears it after a successful retry", async () => {
    const quota = Object.assign(new Error("quota"), { name: "QuotaExceededError" });
    const put = vi.fn().mockRejectedValueOnce(quota).mockResolvedValue(undefined);
    const working = fakeDb({ put });
    openDBMock.mockReset().mockResolvedValue(working);
    const { useKiff } = await loadStore();

    await useKiff.getState().init();
    expect(useKiff.getState().storageError).toBeNull();

    useKiff.getState().logFood(foodInput);
    await vi.waitFor(() => expect(useKiff.getState().storageError).toMatch(/storage is full/i));
    expect(useKiff.getState().storageErrorKind).toBe("write");
    // The data is still in memory so the user can export/keep working.
    expect(useKiff.getState().data.logs).toHaveLength(1);

    await useKiff.getState().retryStorage();
    expect(useKiff.getState().storageError).toBeNull();
    expect(put).toHaveBeenCalledTimes(2);
    const lastWritten = put.mock.calls[1][1] as { logs: unknown[] };
    expect(lastWritten.logs).toHaveLength(1);
  });

  it("tells the user when local storage is unavailable instead of failing silently", async () => {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
    const { useKiff } = await loadStore();
    await useKiff.getState().init();
    expect(useKiff.getState().storageErrorKind).toBe("write");
    expect(useKiff.getState().storageError).toMatch(/local storage|last for this tab/i);
    useKiff.getState().logFood(foodInput);
    await Promise.resolve();
    expect(useKiff.getState().data.logs).toHaveLength(1);
  });
});
