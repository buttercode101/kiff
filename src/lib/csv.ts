import type { BpEntry, FoodLog, WaterLog, WeightEntry } from "./types";
import { classifyBp, sortBpByTime } from "./bp";

/** Escape a CSV cell, neutralising spreadsheet formula injection. */
export function csvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return "";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^-\d/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function rowsToCsv(rows: (string | number | undefined | null)[][]): string {
  // BOM so Excel on Windows opens UTF-8 names correctly; CRLF line endings.
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function toBpCsv(entries: BpEntry[]): string {
  const rows: (string | number | undefined | null)[][] = [
    ["Date", "Time", "Systolic (mmHg)", "Diastolic (mmHg)", "Pulse (bpm)", "Category", "Medication taken", "Note"],
  ];
  for (const e of sortBpByTime(entries)) {
    if (e.deleted) continue;
    rows.push([
      e.date,
      e.time,
      e.systolic,
      e.diastolic,
      e.pulse ?? "",
      classifyBp(e.systolic, e.diastolic).label,
      e.meds ? "Yes" : "No",
      e.note ?? "",
    ]);
  }
  return rowsToCsv(rows);
}

export function toFoodCsv(logs: FoodLog[]): string {
  const rows: (string | number | undefined | null)[][] = [
    ["Date", "Meal", "Food", "Brand", "Portion (g/ml)", "Energy (kJ)", "Energy (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)", "Fibre (g)"],
  ];
  const sorted = [...logs].filter((l) => !l.deleted).sort((a, b) => `${a.date} ${a.createdAt}`.localeCompare(`${b.date} ${b.createdAt}`));
  for (const l of sorted) {
    rows.push([
      l.date,
      l.meal,
      l.name,
      l.brand ?? "",
      Math.round(l.grams * 10) / 10,
      Math.round(l.kj),
      Math.round(l.kj / 4.184),
      Math.round(l.protein * 10) / 10,
      Math.round(l.carbs * 10) / 10,
      Math.round(l.fat * 10) / 10,
      l.fibre !== undefined ? Math.round(l.fibre * 10) / 10 : "",
    ]);
  }
  return rowsToCsv(rows);
}

export function toWeightCsv(entries: WeightEntry[]): string {
  const rows: (string | number | undefined | null)[][] = [["Date", "Weight (kg)", "Note"]];
  const sorted = [...entries].filter((e) => !e.deleted).sort((a, b) => a.date.localeCompare(b.date));
  for (const e of sorted) rows.push([e.date, e.weightKg.toFixed(1), e.note ?? ""]);
  return rowsToCsv(rows);
}

export function toWaterCsv(waters: WaterLog[]): string {
  const rows: (string | number | undefined | null)[][] = [["Date", "Time (ISO)", "Amount (ml)", "Container"]];
  const sorted = [...waters].filter((w) => !w.deleted).sort((a, b) => a.createdAt - b.createdAt);
  for (const w of sorted) {
    rows.push([w.date, new Date(w.createdAt).toISOString(), w.amountMl, w.label ?? ""]);
  }
  return rowsToCsv(rows);
}

/** Trigger a browser download for text content (works offline). */
export function downloadText(filename: string, content: string, mime = "text/csv;charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
