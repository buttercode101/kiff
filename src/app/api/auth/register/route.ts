import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, cloudConfigured, hashPassword, rateLimit, setSessionCookie } from "@/lib/auth";
import { createUser, DuplicateEmailError } from "@/lib/server-db";

export const dynamic = "force-dynamic";

const RegisterSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254)
    .transform((v) => v.toLowerCase())
    .pipe(z.email()),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(200),
  name: z.string().trim().min(1, "What should we call you?").max(60),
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
  if (!rateLimit(`register:${clientIp(req)}`, 8, 60_000)) {
    return NextResponse.json({ error: "Too many tries. Give it a minute and try again." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Check your details and try again." },
      { status: 400 },
    );
  }
  try {
    const user = await createUser(parsed.data.email, parsed.data.name, hashPassword(parsed.data.password));
    await setSessionCookie(user);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateEmailError) {
      return NextResponse.json(
        { error: "That email already has an account. Try signing in instead — your device's logs will merge in." },
        { status: 409 },
      );
    }
    console.error("POST /api/auth/register failed", err);
    return NextResponse.json(
      { error: "Could not create the account right now. Your data is still on this device — try again shortly." },
      { status: 500 },
    );
  }
}
