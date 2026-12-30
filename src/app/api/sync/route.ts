import { NextResponse } from "next/server";
import { cloudConfigured, readSession } from "@/lib/auth";
import { assertSnapshot, mergeSnapshots } from "@/lib/merge";
import { normaliseSnapshot } from "@/lib/snapshot";
import { getSql, getSnapshot, saveSnapshot } from "@/lib/server-db";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4_500_000;

function noCloud() {
  return NextResponse.json(
    { error: "Cloud sync isn't switched on for this deployment yet. Logs stay safe on this device." },
    { status: 503 },
  );
}

export async function GET() {
  if (!cloudConfigured()) return noCloud();
  const user = await readSession();
  if (!user || !getSql()) return NextResponse.json({ error: "Sign in to sync." }, { status: 401 });
  try {
    const stored = await getSnapshot(user.id);
    return NextResponse.json({ snapshot: stored.snapshot, updatedAt: stored.updatedAt });
  } catch (err) {
    console.error("GET /api/sync failed", err);
    return NextResponse.json({ error: "Could not load your backup right now. Try again shortly." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!cloudConfigured()) return noCloud();
  const user = await readSession();
  if (!user || !getSql()) return NextResponse.json({ error: "Sign in to sync." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  let incoming;
  try {
    const raw = (body as { snapshot?: unknown })?.snapshot ?? body;
    incoming = assertSnapshot(raw);
  } catch {
    return NextResponse.json({ error: "That backup doesn't look like Kiff data." }, { status: 400 });
  }
  if (JSON.stringify(incoming).length > MAX_BYTES) {
    return NextResponse.json(
      { error: "This backup is bigger than 4.5 MB. Export a JSON backup instead and contact support." },
      { status: 413 },
    );
  }

  try {
    const stored = await getSnapshot(user.id);
    const base = normaliseSnapshot(stored.snapshot);
    // Server copy first, device copy second: on exact ties the device wins. Because the
    // incoming snapshot already contains every local record, the result is a full superset.
    const merged = normaliseSnapshot(mergeSnapshots(base, incoming));
    if (JSON.stringify(merged).length > MAX_BYTES) {
      return NextResponse.json({ error: "Merged backup is too large to store (over 4.5 MB)." }, { status: 413 });
    }
    const updatedAt = await saveSnapshot(user.id, merged);
    return NextResponse.json({ snapshot: merged, updatedAt });
  } catch (err) {
    console.error("POST /api/sync failed", err);
    return NextResponse.json(
      { error: "Couldn't reach the backup server. Your logs are safe on this device and will sync when it's back." },
      { status: 500 },
    );
  }
}
