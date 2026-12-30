import { describe, expect, it } from "vitest";
import { csvCell, toBpCsv, toFoodCsv, toWaterCsv, toWeightCsv } from "@/lib/csv";
import { generateBpPdf, pdfSafe } from "@/lib/pdf";
import type { BpEntry, FoodLog, WaterLog, WeightEntry } from "@/lib/types";

const bom = "\uFEFF";

describe("csvCell", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell("Pap, soft")).toBe('"Pap, soft"');
    expect(csvCell('He said "howzit"')).toBe('"He said ""howzit"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(12.5)).toBe("12.5");
  });

  it("neutralises spreadsheet formula injection but keeps negative numbers", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+1+1")).toBe("'+1+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("-12.3")).toBe("-12.3");
    expect(csvCell(-12.3)).toBe("-12.3");
  });
});

describe("CSV exports", () => {
  const bp: BpEntry[] = [
    { id: "b2", date: "2026-12-02", time: "20:00", systolic: 140, diastolic: 90, pulse: 78, meds: true, note: "After, coffee", createdAt: 2, updatedAt: 2 },
    { id: "b1", date: "2026-12-01", time: "08:00", systolic: 120, diastolic: 80, pulse: 70, meds: false, createdAt: 1, updatedAt: 1 },
    { id: "b3", date: "2026-12-03", time: "08:00", systolic: 130, diastolic: 85, meds: false, createdAt: 3, updatedAt: 3, deleted: true },
  ];

  it("BP CSV is clinic-friendly, newest first, excludes deleted, classifies", () => {
    const csv = toBpCsv(bp);
    expect(csv.startsWith(bom)).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("Date,Time,Systolic (mmHg),Diastolic (mmHg),Pulse (bpm),Category,Medication taken,Note");
    expect(lines[1]).toBe('2026-12-02,20:00,140,90,78,Above the home target,Yes,"After, coffee"');
    expect(lines[2]).toBe("2026-12-01,08:00,120,80,70,A bit above ideal,No,");
    expect(csv).not.toContain("2026-12-03");
  });

  it("Food CSV converts kJ to kcal and rounds sensibly", () => {
    const logs: FoodLog[] = [
      { id: "f1", date: "2026-12-02", meal: "lunch", name: "Wors roll", grams: 180, kj: 2100, protein: 18.44, carbs: 33.36, fat: 24.04, createdAt: 2, updatedAt: 2 },
      { id: "f2", date: "2026-12-01", meal: "snack", name: "=cmd", grams: 100, kj: 500, protein: 1, carbs: 20, fat: 2, createdAt: 1, updatedAt: 1 },
      { id: "f3", date: "2026-12-01", meal: "snack", name: "Gone", grams: 100, kj: 500, protein: 1, carbs: 20, fat: 2, createdAt: 1, updatedAt: 1, deleted: true },
    ];
    const csv = toFoodCsv(logs);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Energy (kJ),Energy (kcal)");
    expect(lines[1]).toContain("2026-12-01,snack,'=cmd");
    expect(lines[2]).toBe("2026-12-02,lunch,Wors roll,,180,2100,502,18.4,33.4,24,");
  });

  it("Weight and Water CSVs behave", () => {
    const weights: WeightEntry[] = [
      { id: "w2", date: "2026-12-02", weightKg: 78.04, createdAt: 2, updatedAt: 2, note: "Morning's best" },
      { id: "w1", date: "2026-12-01", weightKg: 78.5, createdAt: 1, updatedAt: 1 },
    ];
    const wc = toWeightCsv(weights);
    expect(wc.startsWith(bom + "Date,Weight (kg),Note\r\n")).toBe(true);
    expect(wc.split("\r\n")[1]).toBe("2026-12-01,78.5,");
    expect(wc.split("\r\n")[2]).toBe("2026-12-02,78.0,Morning's best");

    const waters: WaterLog[] = [
      { id: "a", date: "2026-12-01", amountMl: 500, createdAt: Date.UTC(2026, 11, 1, 7, 0), updatedAt: 1, label: "Cup" },
      { id: "b", date: "2026-12-01", amountMl: 250, createdAt: Date.UTC(2026, 11, 1, 9, 0), updatedAt: 2, deleted: true },
    ];
    const wtr = toWaterCsv(waters);
    expect(wtr).toContain("Date,Time (ISO),Amount (ml),Container");
    expect(wtr).toContain("2026-12-01,2026-12-01T07:00:00.000Z,500,Cup");
    expect(wtr).not.toContain("250");
  });
});

describe("clinic BP PDF", () => {
  const entries: BpEntry[] = [
    { id: "1", date: "2026-12-01", time: "08:00", systolic: 128, diastolic: 82, pulse: 72, meds: true, createdAt: 1, updatedAt: 1 },
    { id: "2", date: "2026-12-02", time: "08:00", systolic: 142, diastolic: 91, pulse: 76, meds: true, note: "Slightly stressed — traffic", createdAt: 2, updatedAt: 2 },
    { id: "3", date: "2026-12-03", time: "08:00", systolic: 188, diastolic: 122, pulse: 90, meds: false, createdAt: 3, updatedAt: 3 },
    { id: "4", date: "2026-12-04", time: "08:00", systolic: 120, diastolic: 80, meds: false, createdAt: 4, updatedAt: 4, deleted: true },
  ];

  it("pdfSafe maps typographic glyphs and strips emoji", () => {
    expect(pdfSafe("≥ 135/85 — “high” … en–dash")).toBe('>= 135/85 - "high" ... en-dash');
    expect(pdfSafe("hi 👋 there")).toBe("hi  there");
    expect(pdfSafe(undefined)).toBe("");
  });

  it("generates a valid multi-section PDF document", () => {
    const bytes = generateBpPdf({
      entries,
      patientName: "Thandi Mokoena",
      clinicName: "KwaDukuza Clinic",
      generatedAt: new Date("2026-12-30T10:00:00Z"),
    });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(3000);
    const head = new TextDecoder("latin1").decode(bytes.slice(0, 8));
    expect(head.startsWith("%PDF-")).toBe(true);
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).toContain("%%EOF");
    // jsPDF embeds document metadata (title/subject) and a flate-compressed stream.
    expect(text).toContain("/Producer");
  });

  it("still renders an empty diary without crashing", () => {
    const bytes = generateBpPdf({ entries: [], generatedAt: new Date("2026-12-30T10:00:00Z") });
    expect(new TextDecoder("latin1").decode(bytes.slice(0, 5))).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(1000);
  });
});
