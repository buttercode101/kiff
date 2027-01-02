import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { BpEntry } from "./types";
import { classifyBp, summariseBp } from "./bp";
import { formatDateNumeric, formatDateShort } from "./date";

export interface BpPdfInput {
  entries: BpEntry[];
  patientName?: string;
  clinicName?: string;
  generatedAt?: Date;
}

const INK: [number, number, number] = [23, 19, 15];
const CREAM: [number, number, number] = [255, 246, 233];
const TOMATO: [number, number, number] = [255, 90, 54];
const TEAL: [number, number, number] = [25, 179, 166];
const YELLOW: [number, number, number] = [255, 200, 61];
const MUTED: [number, number, number] = [105, 94, 82];
const LINE: [number, number, number] = [216, 204, 186];
const PAPER: [number, number, number] = [252, 248, 241];

const CHAR_MAP: Record<string, string> = {
  "\u2265": ">=",
  "\u2264": "<=",
  "\u2212": "-",
  "\u2013": "-",
  "\u2014": "-",
  "\u2018": "'",
  "\u2019": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u2026": "...",
  "\u2022": "-",
  "\u2192": "->",
  "\u00a0": " ",
};

/** jsPDF's built-in fonts are WinAnsi only: map typographic characters and drop emoji. */
export function pdfSafe(input: string | undefined | null): string {
  if (!input) return "";
  let s = String(input);
  for (const [from, to] of Object.entries(CHAR_MAP)) s = s.split(from).join(to);
  return s.replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
}

export function generateBpPdf(input: BpPdfInput): Uint8Array {
  const all = input.entries.filter((e) => !e.deleted);
  const entries = [...all].sort((a, b) => `${a.date} ${a.time || "00:00"}`.localeCompare(`${b.date} ${b.time || "00:00"}`));
  const summary = summariseBp(entries);
  const generated = input.generatedAt ?? new Date();
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;

  // ---------- Header band ----------
  doc.setFillColor(...TOMATO);
  doc.rect(0, 0, pageW, 34, "F");
  doc.setFillColor(...YELLOW);
  doc.circle(20, 17, 5.6, "F");
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(28);
  doc.text("kiff", 14.5, 19.5);
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "normal");
  doc.text("Blood pressure diary  -  clinic pack", 14, 28.5);

  doc.setFillColor(...INK);
  doc.roundedRect(pageW - margin - 42, 8.5, 42, 8.5, 2, 2, "F");
  doc.setTextColor(...CREAM);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("FOR YOUR HEALTH WORKER", pageW - margin - 21, 14.1, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(
    pdfSafe(`Generated ${formatDateNumeric(
      `${generated.getFullYear()}-${String(generated.getMonth() + 1).padStart(2, "0")}-${String(generated.getDate()).padStart(2, "0")}`,
    )}`),
    pageW - margin,
    24.5,
    { align: "right" },
  );

  // ---------- Patient details ----------
  const patient = pdfSafe(input.patientName?.trim()) || "Guest (no name entered)";
  const range = entries.length
    ? `${formatDateNumeric(entries[0].date)}  to  ${formatDateNumeric(entries[entries.length - 1].date)}`
    : "No readings in this range";

  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(patient, margin, 45);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(`Diary period: ${range}`, margin, 51);
  if (input.clinicName?.trim()) {
    doc.text(pdfSafe(`For: ${input.clinicName.trim()}`), margin, 56.2);
  }

  // ---------- Summary boxes ----------
  const boxY = input.clinicName?.trim() ? 62 : 57;
  const boxH = 23;
  const gap = 3;
  const boxW = (contentW - gap * 3) / 4;
  const boxes: { label: string; value: string; sub: string; fill: [number, number, number] }[] = [
    {
      label: "READINGS",
      value: String(summary.count),
      sub: `${new Set(entries.map((e) => e.date)).size} day${new Set(entries.map((e) => e.date)).size === 1 ? "" : "s"} logged`,
      fill: CREAM,
    },
    {
      label: "AVERAGE",
      value: summary.avgSys !== null ? `${summary.avgSys}/${summary.avgDia}` : "-",
      sub: summary.avgPulse !== null ? `pulse ${summary.avgPulse} bpm` : "mmHg",
      fill: CREAM,
    },
    {
      label: "HIGHEST",
      value: summary.count ? `${summary.maxSys}/${summary.maxDia}` : "-",
      sub: summary.count ? `lowest ${summary.minSys}/${summary.minDia}` : "mmHg",
      fill: CREAM,
    },
    {
      label: "AT/ABOVE 135/85",
      value: summary.count ? `${summary.highCount} of ${summary.count}` : "-",
      sub:
        summary.mixedCount > 0
          ? `${summary.mixedCount} mixed reading${summary.mixedCount === 1 ? "" : "s"}`
          : summary.onMeds
            ? `${summary.onMeds} on medication`
            : "home threshold",
      fill: summary.highCount > 0 ? YELLOW : CREAM,
    },
  ];

  boxes.forEach((b, i) => {
    const x = margin + i * (boxW + gap);
    doc.setFillColor(...b.fill);
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.45);
    doc.roundedRect(x, boxY, boxW, boxH, 2, 2, "FD");
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.text(b.label, x + 3.2, boxY + 5.6);
    doc.setFontSize(15.5);
    doc.text(b.value, x + 3.2, boxY + 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(pdfSafe(b.sub), x + 3.2, boxY + 19.2);
  });

  // ---------- Trend chart ----------
  let cursorY = boxY + boxH + 7;
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("Blood pressure over time (mmHg)", margin, cursorY);

  // Legend
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setDrawColor(...TOMATO);
  doc.setLineWidth(0.8);
  doc.line(pageW - margin - 47, cursorY - 1.2, pageW - margin - 40, cursorY - 1.2);
  doc.setTextColor(...MUTED);
  doc.text("Systolic", pageW - margin - 38.5, cursorY - 0.2);
  doc.setDrawColor(...TEAL);
  doc.line(pageW - margin - 21, cursorY - 1.2, pageW - margin - 14, cursorY - 1.2);
  doc.text("Diastolic", pageW - margin - 12.5, cursorY - 0.2);

  cursorY += 3;
  const chartX = margin + 10;
  const chartW = contentW - 10;
  const chartH = 44;
  const chartTop = cursorY + 2;
  const chartBottom = chartTop + chartH;

  doc.setFillColor(...PAPER);
  doc.roundedRect(margin, cursorY, contentW, chartH + 12, 2, 2, "F");

  if (entries.length === 0) {
    doc.setTextColor(...MUTED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("No readings in this period.", margin + 6, chartTop + chartH / 2);
  } else {
    const values = entries.flatMap((e) => [e.systolic, e.diastolic]);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const yMin = Math.max(30, Math.floor((rawMin - 5) / 10) * 10);
    const yMax = Math.min(260, Math.ceil((rawMax + 5) / 10) * 10);
    const ySpan = Math.max(10, yMax - yMin);
    const yFor = (v: number) => chartBottom - ((v - yMin) / ySpan) * chartH;
    const xFor = (i: number) => (entries.length === 1 ? chartX + chartW / 2 : chartX + (i / (entries.length - 1)) * chartW);

    // Grid
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.3);
    for (let g = 0; g <= 4; g++) {
      const val = yMin + (ySpan * g) / 4;
      const y = yFor(val);
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.15);
      doc.line(chartX, y, chartX + chartW, y);
      doc.setTextColor(...MUTED);
      doc.text(String(Math.round(val)), chartX - 2, y + 1, { align: "right" });
    }

    // Lines
    const drawSeries = (getter: (e: BpEntry) => number, color: [number, number, number]) => {
      doc.setDrawColor(...color);
      doc.setLineWidth(0.7);
      for (let i = 1; i < entries.length; i++) {
        doc.line(xFor(i - 1), yFor(getter(entries[i - 1])), xFor(i), yFor(getter(entries[i])));
      }
      doc.setFillColor(...color);
      for (let i = 0; i < entries.length; i++) {
        doc.circle(xFor(i), yFor(getter(entries[i])), entries.length > 40 ? 0.55 : 0.9, "F");
      }
    };
    drawSeries((e) => e.diastolic, TEAL);
    drawSeries((e) => e.systolic, TOMATO);

    // X axis labels (up to 5)
    doc.setTextColor(...MUTED);
    doc.setFontSize(6.3);
    const labelCount = Math.min(5, entries.length);
    const used = new Set<number>();
    for (let l = 0; l < labelCount; l++) {
      const idx = labelCount === 1 ? 0 : Math.round((l / (labelCount - 1)) * (entries.length - 1));
      if (used.has(idx)) continue;
      used.add(idx);
      const x = xFor(idx);
      const align = labelCount > 1 && l === 0 ? "left" : labelCount > 1 && l === labelCount - 1 ? "right" : "center";
      doc.text(formatDateShort(entries[idx].date), x, chartBottom + 4.6, { align: align as "left" | "right" | "center" });
    }
  }
  cursorY += chartH + 12 + 7;

  // ---------- Table ----------
  if (entries.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin, bottom: 22 },
      head: [["Date", "Time", "Sys", "Dia", "Pulse", "Category", "Meds", "Note"]],
      body: entries.map((e) => [
        formatDateNumeric(e.date),
        e.time || "-",
        String(e.systolic),
        String(e.diastolic),
        e.pulse ? String(e.pulse) : "-",
        pdfSafe(classifyBp(e.systolic, e.diastolic).short),
        e.meds ? "Yes" : "No",
        pdfSafe(e.note || ""),
      ]),
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 1.7,
        textColor: INK,
        lineColor: LINE,
        lineWidth: 0.15,
        overflow: "linebreak",
        valign: "middle",
      },
      headStyles: {
        fillColor: INK,
        textColor: CREAM,
        fontStyle: "bold",
        fontSize: 7.6,
        cellPadding: 2,
      },
      alternateRowStyles: { fillColor: PAPER },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 13 },
        2: { cellWidth: 11, halign: "center", fontStyle: "bold" },
        3: { cellWidth: 11, halign: "center", fontStyle: "bold" },
        4: { cellWidth: 13, halign: "center" },
        5: { cellWidth: 27 },
        6: { cellWidth: 12, halign: "center" },
        7: { cellWidth: "auto" },
      },
      didDrawPage: () => {
        // nothing per page yet; footer is stamped after all pages exist
      },
    });
    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY;
    cursorY = finalY + 6;
  }

  // ---------- Notes / disclaimer ----------
  const notes = [
    "How to read this: Home blood pressure is generally considered high from 135/85 mmHg. At a clinic, high starts at 140/90 mmHg. A single reading is not a diagnosis - this diary is a record to discuss with a healthcare professional.",
    "Meds column: 'Yes' means medication was taken around the time of the reading. Values are entered by the user and may include monitor or capturing errors. Kiff is a tracking tool, not a medical device.",
  ];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  for (const n of notes) {
    if (cursorY > 268) {
      doc.addPage();
      cursorY = 22;
    }
    const lines = doc.splitTextToSize(n, contentW);
    doc.text(lines, margin, cursorY);
    cursorY += lines.length * 3.5 + 2.2;
  }

  // ---------- Footer on every page ----------
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(margin, 283, pageW - margin, 283);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text("Kiff - free health tracking. No ads, no paywall.", margin, 288);
    doc.text(`Page ${p} of ${pages}`, pageW - margin, 288, { align: "right" });
  }

  const out = doc.output("arraybuffer");
  return new Uint8Array(out);
}
