import { NextResponse } from "next/server";
import { generateBpPdf } from "@/lib/pdf";
import type { BpEntry } from "@/lib/types";
import { todayISO } from "@/lib/date";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clip(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function cleanEntry(raw: unknown): BpEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const date = typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null;
  const sys = Number(r.systolic);
  const dia = Number(r.diastolic);
  const pulseRaw = Number(r.pulse);
  if (!date || !Number.isFinite(sys) || !Number.isFinite(dia)) return null;
  if (sys < 40 || sys > 320 || dia < 20 || dia > 220) return null;
  const now = Date.now();
  return {
    id: clip(r.id, 80) || "bp",
    date,
    time: /^\d{2}:\d{2}$/.test(String(r.time)) ? String(r.time).slice(0, 5) : "",
    systolic: Math.round(sys),
    diastolic: Math.round(dia),
    pulse: Number.isFinite(pulseRaw) && pulseRaw > 0 ? Math.round(pulseRaw) : undefined,
    meds: Boolean(r.meds),
    note: clip(r.note, 300),
    createdAt: typeof r.createdAt === "number" ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : now,
    deleted: false,
  };
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const b = (body || {}) as Record<string, unknown>;
  const rawEntries = Array.isArray(b.entries) ? b.entries : [];
  if (rawEntries.length > 5000) {
    return NextResponse.json({ error: "Too many readings for one PDF. Narrow the date range." }, { status: 413 });
  }
  const entries = rawEntries.map(cleanEntry).filter((e): e is BpEntry => e !== null);
  if (entries.length === 0) {
    return NextResponse.json({ error: "No valid readings in this range. Log a reading first." }, { status: 400 });
  }
  try {
    const pdf = generateBpPdf({
      entries,
      patientName: clip(b.patientName, 80),
      clinicName: clip(b.clinicName, 80),
      generatedAt: new Date(),
    });
    const filename = `kiff-bp-diary-${todayISO()}.pdf`;
    return new Response(Buffer.from(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("POST /api/export failed", err);
    return NextResponse.json(
      { error: "Couldn't build the PDF just now. Your readings are safe — try again, or use the CSV export." },
      { status: 500 },
    );
  }
}
