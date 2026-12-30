import { NextResponse } from "next/server";
import { clearSessionCookie, cloudConfigured, readSession } from "@/lib/auth";
import { deleteUser } from "@/lib/server-db";

export const dynamic = "force-dynamic";

export async function GET() {
  const cloud = cloudConfigured();
  if (!cloud) return NextResponse.json({ user: null, cloud: false });
  const user = await readSession();
  return NextResponse.json({ user, cloud: true });
}

export async function DELETE() {
  const cloud = cloudConfigured();
  if (!cloud) {
    return NextResponse.json({ error: "Cloud sync isn't switched on for this deployment." }, { status: 503 });
  }
  try {
    const user = await readSession();
    if (user) await deleteUser(user.id);
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/auth/me failed", err);
    return NextResponse.json(
      { error: "Couldn't delete the account right now. Your data is still on this device. Try again shortly." },
      { status: 500 },
    );
  }
}
