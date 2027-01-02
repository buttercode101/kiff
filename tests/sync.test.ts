import { afterAll, describe, expect, it } from "vitest";
import { createUser, deleteUser, getSnapshot, mergeAndSaveSnapshot, SnapshotTooLargeError } from "@/lib/server-db";
import { defaultSnapshot } from "@/lib/snapshot";
import type { KiffSnapshot, WaterLog } from "@/lib/types";

function water(id: string, updatedAt: number, amountMl: number): WaterLog {
  return { id, date: "2026-12-01", amountMl, createdAt: updatedAt, updatedAt };
}
function withWaters(waters: WaterLog[]): KiffSnapshot {
  return { ...defaultSnapshot(), waters };
}

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("atomic snapshot sync against Postgres", () => {
  const email = `sync-test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.co.za`;
  let userId = "";

  afterAll(async () => {
    if (userId) await deleteUser(userId);
  });

  it("merges two first syncs without losing either device's records", async () => {
    const user = await createUser(email, "Sync Test", "hash");
    userId = user.id;
    const max = 1_000_000;

    const a = withWaters([water("from-a", 10, 250)]);
    const b = withWaters([water("from-b", 20, 500)]);
    const [ra, rb] = await Promise.all([
      mergeAndSaveSnapshot(userId, a, max),
      mergeAndSaveSnapshot(userId, b, max),
    ]);
    expect(ra.updatedAt).toBeTruthy();
    expect(rb.updatedAt).toBeTruthy();

    const final = await getSnapshot(userId);
    const ids = final.snapshot!.waters.map((w) => w.id).sort();
    expect(ids).toEqual(["from-a", "from-b"]);
    const byId = Object.fromEntries(final.snapshot!.waters.map((w) => [w.id, w]));
    expect(byId["from-a"].amountMl).toBe(250);
    expect(byId["from-b"].amountMl).toBe(500);
  });

  it("uses last-write-wins per record and keeps soft deletes on later syncs", async () => {
    const max = 1_000_000;
    // Newer edit of from-a plus a new record.
    const update = withWaters([water("from-a", 50, 750), water("from-c", 60, 300)]);
    const res = await mergeAndSaveSnapshot(userId, update, max);
    expect(res.snapshot.waters.find((w) => w.id === "from-a")?.amountMl).toBe(750);
    expect(res.snapshot.waters.find((w) => w.id === "from-c")?.amountMl).toBe(300);
    expect(res.snapshot.waters.find((w) => w.id === "from-b")?.amountMl).toBe(500);

    // Older incoming copy must not roll back a newer record.
    const stale = withWaters([water("from-a", 15, 100)]);
    const afterStale = await mergeAndSaveSnapshot(userId, stale, max);
    expect(afterStale.snapshot.waters.find((w) => w.id === "from-a")?.amountMl).toBe(750);

    // A newer delete is kept.
    const del = withWaters([{ ...water("from-b", 99, 500), deleted: true }]);
    await mergeAndSaveSnapshot(userId, del, max);
    const final = await getSnapshot(userId);
    expect(final.snapshot!.waters.find((w) => w.id === "from-b")?.deleted).toBe(true);
    expect(final.snapshot!.waters.find((w) => w.id === "from-a")?.amountMl).toBe(750);
  });

  it("rejects an incoming or merged snapshot over the byte limit", async () => {
    const max = 1_000;
    const huge = withWaters(Array.from({ length: 100 }, (_, i) => water(`w${i}`, i + 1, 250)));
    await expect(mergeAndSaveSnapshot(userId, huge, max)).rejects.toBeInstanceOf(SnapshotTooLargeError);
    // Stored data is untouched.
    const stored = await getSnapshot(userId);
    expect(stored.snapshot!.waters.find((w) => w.id === "from-a")?.amountMl).toBe(750);
  });
});
