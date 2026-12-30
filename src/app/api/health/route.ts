import { NextResponse } from "next/server";
import { cloudConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    cloud: cloudConfigured(),
    version: "1.0.0",
    time: new Date().toISOString(),
  });
}
