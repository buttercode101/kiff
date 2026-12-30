import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, cloudConfigured, rateLimit, setSessionCookie, verifyPassword } from "@/lib/auth";
import { findUserByEmail } from "@/lib/server-db";

export const dynamic = "force-dynamic";

const LoginSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254)
    .transform((v) => v.toLowerCase())
    .pipe(z.email()),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  if (!cloudConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloud sync isn't switched on for this deployment yet. Kiff works fully on this device — add DATABASE_URL and AUTH_SECRET to switch accounts on.",
        cloud: false,
      },
      { status: 503 },
    );
  }
  if (!rateLimit(`login:${clientIp(req)}`, 12, 60_000)) {
    return NextResponse.json({ error: "Too many tries. Give it a minute and try again." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }
  try {
    const row = await findUserByEmail(parsed.data.email);
    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      return NextResponse.json({ error: "That email and password don't match. Try again?" }, { status: 401 });
    }
    const user = { id: row.id, email: row.email, name: row.name };
    await setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (err) {
    console.error("POST /api/auth/login failed", err);
    return NextResponse.json(
      { error: "Could not sign in right now. Your device logs are still safe — try again shortly." },
      { status: 500 },
    );
  }
}
