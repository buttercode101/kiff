"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Download,
  FileText,
  HeartPulse,
  Info,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useKiff } from "@/lib/store";
import { addDaysISO, formatDateShort, nowTime, relativeDayLabel, todayISO } from "@/lib/date";
import {
  bpInLastDays,
  classifyBp,
  sortBpByTime,
  summariseBp,
  validateReading,
  type BpCategory,
} from "@/lib/bp";
import { downloadBlob, downloadText, toBpCsv } from "@/lib/csv";
import { playPop } from "@/lib/sounds";
import { BpChart } from "@/components/charts";
import { EmptyState, ErrorNote, PageHeader, Segmented } from "@/components/ui";
import type { BpEntry } from "@/lib/types";

type RangeKey = "14" | "30" | "90";
type ClinicRange = "30" | "90" | "all";

const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
];

const CLINIC_OPTIONS: { value: ClinicRange; label: string }[] = [
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "all", label: "Everything" },
];

const FX = "border border-line bg-card text-[#17130f]";

export default function BpPage() {
  const bps = useKiff((s) => s.data.bps);
  const settingsName = useKiff((s) => s.data.settings.name);
  const soundOn = useKiff((s) => s.data.settings.soundOn);
  const addBp = useKiff((s) => s.addBp);
  const updateBp = useKiff((s) => s.updateBp);
  const deleteBp = useKiff((s) => s.deleteBp);
  const notify = useKiff((s) => s.notify);

  const today = todayISO();

  // ------------------------------- Form state -------------------------------
  const [sys, setSys] = useState("");
  const [dia, setDia] = useState("");
  const [pulse, setPulse] = useState("");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(() => nowTime());
  const [meds, setMeds] = useState(false);
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<BpEntry | null>(null);

  const sysRef = useRef<HTMLInputElement | null>(null);
  const diaRef = useRef<HTMLInputElement | null>(null);
  const pulseRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);

  // ------------------------------- View state -------------------------------
  const [range, setRange] = useState<RangeKey>("30");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  // Clinic pack state
  const [patientName, setPatientName] = useState(settingsName);
  const [clinicName, setClinicName] = useState("");
  const [clinicRange, setClinicRange] = useState<ClinicRange>("90");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);

  const live = useMemo(() => sortBpByTime(bps.filter((b) => !b.deleted)), [bps]);
  const rangeEntries = useMemo(() => bpInLastDays(bps, Number(range), today), [bps, range, today]);
  const summary = useMemo(() => summariseBp(rangeEntries), [rangeEntries]);
  const latest = live[0];
  const latestCat = latest ? classifyBp(latest.systolic, latest.diastolic) : null;
  const urgentLatest = latestCat?.urgent ?? false;

  const clinicEntries = useMemo(() => {
    const list = clinicRange === "all" ? bps.filter((b) => !b.deleted) : bpInLastDays(bps, Number(clinicRange), today);
    return [...list].sort((a, b) => `${a.date} ${a.time || "00:00"}`.localeCompare(`${b.date} ${b.time || "00:00"}`));
  }, [bps, clinicRange, today]);

  // Live preview of the reading being typed.
  const preview = useMemo<BpCategory | null>(() => {
    const s = Number(sys);
    const d = Number(dia);
    if (sys.length < 2 || dia.length < 2) return null;
    if (validateReading(s, d) !== null) return null;
    return classifyBp(s, d);
  }, [sys, dia]);

  const resetForm = () => {
    setEditingId(null);
    setSys("");
    setDia("");
    setPulse("");
    setDate(today);
    setTime(nowTime());
    setMeds(false);
    setNote("");
    setError(null);
    if (typeof window !== "undefined") {
      window.setTimeout(() => sysRef.current?.focus(), 30);
    }
  };

  const startEdit = (entry: BpEntry) => {
    setEditingId(entry.id);
    setSys(String(entry.systolic));
    setDia(String(entry.diastolic));
    setPulse(entry.pulse ? String(entry.pulse) : "");
    setDate(entry.date);
    setTime(entry.time || "08:00");
    setMeds(Boolean(entry.meds));
    setNote(entry.note ?? "");
    setError(null);
    setJustSaved(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const digits = (v: string, max: number) => v.replace(/[^\d]/g, "").slice(0, max);

  const onSysChange = (v: string) => {
    const clean = digits(v, 3);
    setSys(clean);
    setError(null);
    if (clean.length === 3) diaRef.current?.focus();
  };
  const onDiaChange = (v: string) => {
    const clean = digits(v, 3);
    setDia(clean);
    setError(null);
    if (clean.length === 3) pulseRef.current?.focus();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setJustSaved(null);
    if (sys.trim() === "" || dia.trim() === "") {
      setError("Both numbers, please — systolic (top) and diastolic (bottom).");
      return;
    }
    const s = Number(sys);
    const d = Number(dia);
    const p = pulse.trim() === "" ? undefined : Number(pulse);
    const problem = validateReading(s, d, p);
    if (problem) {
      setError(problem);
      return;
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Pick the date of the reading.");
      return;
    }
    if (date > today) {
      setError("That date is in the future. Check the calendar on your monitor.");
      return;
    }
    if (date < addDaysISO(today, -3650)) {
      setError("That's more than 10 years ago. Check the date.");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(time)) {
      setError("Pick a time for the reading (roughly is fine).");
      return;
    }

    const payload = {
      date,
      time,
      systolic: Math.round(s),
      diastolic: Math.round(d),
      pulse: p !== undefined && p > 0 ? Math.round(p) : undefined,
      meds,
      note: note.trim().slice(0, 300) || undefined,
    };

    let saved: BpEntry;
    if (editingId) {
      updateBp(editingId, payload);
      saved = { ...(live.find((b) => b.id === editingId) as BpEntry), ...payload };
      notify("Reading updated.", "good");
    } else {
      saved = addBp(payload);
      notify(`Logged ${payload.systolic}/${payload.diastolic} mmHg.`, "good");
    }
    playPop(soundOn);
    setJustSaved(saved);
    resetFormKeepNotice();
    void saved;
  };

  const resetFormKeepNotice = () => {
    setEditingId(null);
    setSys("");
    setDia("");
    setPulse("");
    setDate(today);
    setTime(nowTime());
    setMeds(false);
    setNote("");
    setError(null);
  };

  const exportCsv = () => {
    if (rangeEntries.length === 0) {
      notify(`No readings in the last ${range} days to export.`, "info");
      return;
    }
    downloadText(`kiff-bp-diary-${today}.csv`, toBpCsv(rangeEntries));
    notify(`BP CSV downloaded (${rangeEntries.length} reading${rangeEntries.length === 1 ? "" : "s"}).`, "good");
  };

  const exportPdf = async () => {
    setPdfError(null);
    if (clinicEntries.length === 0) {
      setPdfError("No readings in that range yet. Log a reading first, or choose a wider range.");
      return;
    }
    setPdfBusy(true);
    const filename = `kiff-bp-diary-${today}.pdf`;
    try {
      // Generate on-device first so the clinic pack works offline and your readings never leave the phone.
      const [{ generateBpPdf }, { downloadBlob: dl }] = await Promise.all([
        import("@/lib/pdf"),
        import("@/lib/csv"),
      ]);
      const bytes = generateBpPdf({
        entries: clinicEntries,
        patientName: patientName.trim() || undefined,
        clinicName: clinicName.trim() || undefined,
        generatedAt: new Date(),
      });
      dl(filename, new Blob([bytes as BlobPart], { type: "application/pdf" }));
      notify("Clinic PDF downloaded — show it to your health worker.", "good");
      return;
    } catch (clientErr) {
      console.warn("Client-side PDF failed, trying the server route", clientErr);
    }
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: clinicEntries,
          patientName: patientName.trim(),
          clinicName: clinicName.trim(),
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error || "Couldn't build the PDF just now.");
      }
      const blob = await res.blob();
      downloadBlob(filename, blob);
      notify("Clinic PDF downloaded — show it to your health worker.", "good");
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : "Couldn't build the PDF just now. Your readings are safe — try again, or use the CSV export.",
      );
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Blood pressure diary"
        title="BP"
        subtitle="Top number, bottom number, pulse. Kiff keeps the diary; your clinic gets a clean one-page pack."
        right={
          <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv} data-testid="bp-export-csv">
            <Download size={15} /> CSV
          </button>
        }
      />

      {urgentLatest ? (
        <div role="alert" className="card mb-4 border-line bg-[#ff5a36] p-4 text-[#17130f]" data-testid="bp-urgent-banner">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-line bg-[#fff6e9]">
              <AlertTriangle size={22} />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold leading-tight">Your latest reading is very high ({latest!.systolic}/{latest!.diastolic})</p>
              <p className="mt-1 text-sm font-semibold">
                Sit quietly for 5 minutes and check again. If it stays this high — or you have chest pain, breathlessness, a severe headache,
                vision changes or trouble speaking — get urgent medical help now. This is a prompt, not a diagnosis.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="stagger grid gap-4 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        {/* --------------------------------- Form -------------------------------- */}
        <div ref={formRef} className="scroll-mt-4">
          <section className="card p-4 sm:p-5" aria-label={editingId ? "Edit reading" : "Log a reading"}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
                <HeartPulse size={19} /> {editingId ? "Edit reading" : "Log a reading"}
              </h2>
              {editingId ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetForm}>
                  <X size={15} /> Cancel
                </button>
              ) : null}
            </div>

            <form className="space-y-3.5" onSubmit={submit} noValidate>
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label htmlFor="bp-sys" className="label">
                    Systolic (top) *
                  </label>
                  <input
                    ref={sysRef}
                    id="bp-sys"
                    type="number"
                    inputMode="numeric"
                    className="input num text-center text-3xl font-extrabold"
                    placeholder="120"
                    value={sys}
                    onChange={(e) => onSysChange(e.target.value)}
                    aria-describedby="bp-sys-help"
                    data-testid="bp-sys"
                  />
                </div>
                <span className="pb-3 font-display text-3xl font-extrabold opacity-40" aria-hidden>
                  /
                </span>
                <div>
                  <label htmlFor="bp-dia" className="label">
                    Diastolic (bottom) *
                  </label>
                  <input
                    ref={diaRef}
                    id="bp-dia"
                    type="number"
                    inputMode="numeric"
                    className="input num text-center text-3xl font-extrabold"
                    placeholder="80"
                    value={dia}
                    onChange={(e) => onDiaChange(e.target.value)}
                    data-testid="bp-dia"
                  />
                </div>
              </div>
              <p id="bp-sys-help" className="muted -mt-1 text-xs font-semibold">
                mmHg. Top number first — it&apos;s the bigger one. Kiff jumps to the next box when you&apos;ve typed 3 digits.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bp-pulse" className="label">
                    Pulse (bpm)
                  </label>
                  <input
                    ref={pulseRef}
                    id="bp-pulse"
                    type="number"
                    inputMode="numeric"
                    className="input num"
                    placeholder="72"
                    value={pulse}
                    onChange={(e) => setPulse(digits(e.target.value, 3))}
                    data-testid="bp-pulse"
                  />
                </div>
                <div>
                  <label htmlFor="bp-date" className="label">
                    Date
                  </label>
                  <input
                    id="bp-date"
                    type="date"
                    className="input"
                    value={date}
                    max={today}
                    onChange={(e) => setDate(e.target.value || today)}
                    data-testid="bp-date"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bp-time" className="label">
                    Time
                  </label>
                  <input
                    id="bp-time"
                    type="time"
                    className="input"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    data-testid="bp-time"
                  />
                </div>
                <div>
                  <span className="label">Blood pressure meds taken?</span>
                  <div className="flex gap-2" role="group" aria-label="Medication taken">
                    <button
                      type="button"
                      onClick={() => setMeds(true)}
                      aria-pressed={meds}
                      data-testid="bp-meds-yes"
                      className={`btn flex-1 ${meds ? "btn-ink" : "btn-outline"}`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setMeds(false)}
                      aria-pressed={!meds}
                      className={`btn flex-1 ${!meds ? "btn-ink" : "btn-outline"}`}
                    >
                      No
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="bp-note" className="label">
                  Note (optional)
                </label>
                <input
                  id="bp-note"
                  className="input"
                  placeholder="After walking to the shop, before breakfast…"
                  value={note}
                  maxLength={200}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              {/* Live category preview */}
              {preview ? (
                <div
                  className={`rounded-2xl border border-line p-3 text-[#17130f] ${FX} ${
                    preview.tone === "danger" ? "!bg-[#ff5a36]" : preview.tone === "warn" ? "!bg-[#ff9d3d]" : preview.tone === "mild" ? "!bg-[#ffc83d]" : preview.tone === "good" ? "!bg-[#2ba45f]" : "!bg-[#7cc8ff]"
                  }`}
                  aria-live="polite"
                  data-testid="bp-preview"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-base font-extrabold">{preview.label}</p>
                    <span className={`chip stamp-${preview.tone}`}>{preview.short}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-snug">{preview.summary}</p>
                  {preview.outOfRange.length > 0 ? (
                    <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em]" data-testid="bp-preview-outofrange">
                      Out of range: {preview.outOfRange.join(" · ")}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {error ? <ErrorNote>{error}</ErrorNote> : null}

              {justSaved ? (
                <div className="rounded-2xl border border-line bg-[#d8f3e3] p-3 text-[#14532d]" role="status" data-testid="bp-saved-note">
                  <p className="text-sm font-extrabold">
                    Saved {justSaved.systolic}/{justSaved.diastolic} mmHg
                    {justSaved.pulse ? ` · pulse ${justSaved.pulse}` : ""} — {classifyBp(justSaved.systolic, justSaved.diastolic).label}.
                  </p>
                  <p className="mt-0.5 text-xs font-semibold">
                    {classifyBp(justSaved.systolic, justSaved.diastolic).urgent
                      ? "Recheck after 5 minutes of quiet sitting. If it stays this high or you feel unwell, get urgent medical help."
                      : "It's in your diary. The pattern matters more than any single reading."}
                  </p>
                </div>
              ) : null}

              <button type="submit" className="btn btn-primary btn-lg w-full" data-testid="bp-save">
                <Check size={19} /> {editingId ? "Save changes" : "Save reading"}
              </button>
            </form>
          </section>

          {/* Tips */}
          <section className="card-flat mt-4 border-dashed p-4" aria-label="How to take a good reading">
            <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
              <Info size={17} /> A reading your clinic can trust
            </h3>
            <ul className="muted mt-2 space-y-1.5 text-sm font-medium">
              <li>• Sit quietly for 5 minutes first. Back supported, feet flat, legs uncrossed.</li>
              <li>• Rest your arm on a table so the cuff sits at heart level. Cuff on bare skin.</li>
              <li>• No coffee, cigarette or gym in the 30 minutes before. Empty your bladder.</li>
              <li>• Take two readings a minute apart. Log both — or log the second one.</li>
              <li>• Home target is below 135/85 mmHg. At the clinic, 140/90 is the usual high line.</li>
            </ul>
            <p className="muted mt-2 text-xs font-semibold">
              Kiff is a diary, not a doctor. Never change your medication based on an app.
            </p>
          </section>
        </div>

        {/* ------------------------------ Chart + stats ------------------------------ */}
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card-sm p-3">
              <p className="label mb-0.5">Readings ({range}d)</p>
              <p className="num font-display text-2xl font-extrabold leading-none" data-testid="bp-stat-count">
                {summary.count}
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">
                {summary.count > 0
                  ? `${summary.highCount} at/above 135/85${summary.mixedCount > 0 ? ` · ${summary.mixedCount} mixed` : ""}`
                  : "Nothing yet"}
              </p>
            </div>
            <div className="card-sm p-3">
              <p className="label mb-0.5">Average</p>
              <p className="num font-display text-2xl font-extrabold leading-none" data-testid="bp-stat-avg">
                {summary.avgSys !== null ? `${summary.avgSys}/${summary.avgDia}` : "—"}
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">mmHg</p>
            </div>
            <div className="card-sm p-3">
              <p className="label mb-0.5">Range</p>
              <p className="num font-display text-2xl font-extrabold leading-none">
                {summary.minSys !== null ? `${summary.minSys}–${summary.maxSys}` : "—"}
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">systolic high/low</p>
            </div>
            <div className="card-sm p-3">
              <p className="label mb-0.5">Avg pulse</p>
              <p className="num font-display text-2xl font-extrabold leading-none">
                {summary.avgPulse !== null ? summary.avgPulse : "—"}
              </p>
              <p className="muted mt-1 truncate text-[11px] font-bold">bpm</p>
            </div>
          </div>

          <section className="card p-4 sm:p-5" aria-label="Blood pressure trend chart">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold leading-tight">The plot, not a verdict</h2>
                <p className="muted text-xs font-semibold">Each dot is a reading. Dashed rings mark very high readings.</p>
              </div>
              <Segmented label="Chart range" value={range} onChange={setRange} options={RANGE_OPTIONS} />
            </div>
            <BpChart entries={bps} days={Number(range)} today={today} height={250} />
            <div className="muted mt-2 text-[11px] font-bold">
              Home high starts at 135/85 mmHg. Clinic high starts at 140/90 mmHg — mention that to your health worker if they ask.
            </div>
          </section>

          {live.length > 0 && summary.count === 0 ? (
            <p className="muted text-center text-sm font-semibold">No readings in the last {range} days — try a wider range or log one.</p>
          ) : null}
        </div>
      </div>

      {/* ------------------------------- Clinic pack ------------------------------- */}
      <section id="clinic-pack" className="card mt-4 scroll-mt-4 overflow-hidden" aria-label="Clinic pack export">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/40 bg-[#ffc83d] px-4 py-3 text-[#17130f]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-[#fff6e9]">
              <FileText size={18} />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold leading-tight">Clinic pack</h2>
              <p className="text-xs font-bold">A tidy PDF or CSV your health worker can actually read.</p>
            </div>
          </div>
          <span className="chip border-line bg-[#fff6e9] text-[#17130f]">
            <ShieldCheck size={13} /> {clinicEntries.length} reading{clinicEntries.length === 1 ? "" : "s"} ready
          </span>
        </div>

        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="clinic-patient" className="label">
                  Name on the pack (optional)
                </label>
                <input
                  id="clinic-patient"
                  className="input"
                  placeholder="Your name"
                  value={patientName}
                  maxLength={80}
                  onChange={(e) => setPatientName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="clinic-name" className="label">
                  Clinic / doctor (optional)
                </label>
                <input
                  id="clinic-name"
                  className="input"
                  placeholder="e.g. Khayelitsha CHC"
                  value={clinicName}
                  maxLength={80}
                  onChange={(e) => setClinicName(e.target.value)}
                />
              </div>
            </div>
            <div>
              <span className="label">Readings to include</span>
              <Segmented label="Clinic pack range" value={clinicRange} onChange={setClinicRange} options={CLINIC_OPTIONS} />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="btn btn-ink flex-1"
                onClick={() => void exportPdf()}
                disabled={pdfBusy || clinicEntries.length === 0}
                data-testid="bp-export-pdf"
              >
                <FileText size={18} /> {pdfBusy ? "Building the PDF…" : "Download clinic PDF"}
              </button>
              <button
                type="button"
                className="btn btn-outline flex-1"
                onClick={() => {
                  if (clinicEntries.length === 0) {
                    notify("No readings in that range yet.", "info");
                    return;
                  }
                  setCsvBusy(true);
                  try {
                    downloadText(`kiff-bp-clinic-${today}.csv`, toBpCsv(clinicEntries));
                    notify("CSV downloaded.", "good");
                  } finally {
                    setCsvBusy(false);
                  }
                }}
                disabled={csvBusy || clinicEntries.length === 0}
                data-testid="bp-export-clinic-csv"
              >
                <Download size={18} /> Download CSV
              </button>
            </div>
            {pdfError ? (
              <div className="space-y-2" data-testid="bp-pdf-error">
                <ErrorNote>{pdfError}</ErrorNote>
                <button type="button" className="btn btn-yellow btn-sm" onClick={() => void exportPdf()} disabled={pdfBusy}>
                  Try the PDF again
                </button>
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-dashed border-line/50 bg-paper p-4">
            <p className="label">What&apos;s inside the PDF</p>
            <ul className="space-y-1.5 text-sm font-semibold">
              <li>• Your name, date range, and how many readings are included</li>
              <li>• Averages, range, and how many readings were at/above 135/85</li>
              <li>• A simple colour chart of systolic and diastolic over time</li>
              <li>• Every reading: date, time, numbers, pulse, category, meds, note</li>
              <li>• A plain-English note that home high starts at 135/85 and clinic high at 140/90</li>
              <li>• A “not a diagnosis” line and space for clinic notes</li>
            </ul>
            <p className="muted mt-3 text-xs font-medium">
              The PDF is generated on your device first, so it works offline and your readings don&apos;t need to leave your phone.
              If your device struggles, Kiff falls back to its own server-side generator.
            </p>
          </div>
        </div>
      </section>

      {/* --------------------------------- History -------------------------------- */}
      <section className="card mt-4 overflow-hidden" aria-label="Reading history">
        <div className="flex items-center justify-between gap-2 border-b border-line/40 px-4 py-3">
          <h2 className="font-display text-lg font-extrabold">Reading diary</h2>
          <span className="chip">{live.length} total</span>
        </div>
        {live.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={<HeartPulse size={24} />} title="No readings yet">
              Log the top number, bottom number and pulse above. One reading is a data point — the diary is the plot.
            </EmptyState>
          </div>
        ) : (
          <ul className="divide-y divide-line/15">
            {live.slice(0, 60).map((b) => {
              const cat = classifyBp(b.systolic, b.diastolic);
              return (
                <li key={b.id} className="px-4 py-3" data-testid="bp-history-item">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="num font-display text-xl font-extrabold leading-none" data-testid="bp-history-reading">
                          {b.systolic}
                          <span className="mx-0.5 opacity-50">/</span>
                          {b.diastolic}
                        </p>
                        <span className="text-[11px] font-bold text-muted">mmHg</span>
                        {b.pulse ? <span className="chip !py-0.5 text-[11px]">♥ {b.pulse} bpm</span> : null}
                        {b.meds ? <span className="chip !py-0.5 text-[11px]">💊 meds</span> : null}
                        <span className={`chip stamp-${cat.tone} !py-0.5 text-[11px]`} data-testid="bp-history-category">
                          {cat.short}
                        </span>
                      </div>
                      {cat.outOfRange.length > 0 ? (
                        <p className="muted mt-1 text-[11px] font-bold" data-testid="bp-history-outofrange">
                          {cat.outOfRange.join(" · ")}
                        </p>
                      ) : null}
                      <p className="muted mt-1 text-xs font-semibold">
                        {relativeDayLabel(b.date, today)} · {formatDateShort(b.date)}
                        {b.time ? ` · ${b.time}` : ""}
                        {b.note ? ` · ${b.note}` : ""}
                      </p>
                      {cat.urgent ? (
                        <p className="mt-1 rounded-lg border border-line bg-[#ffe3db] px-2 py-1 text-xs font-bold text-[#8a1c05]">
                          Very high — recheck after 5 minutes. Seek urgent help if it stays high or you feel unwell.
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-none items-center gap-1.5">
                      {confirmDelete === b.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              deleteBp(b.id);
                              if (editingId === b.id) resetForm();
                              if (justSaved?.id === b.id) setJustSaved(null);
                              setConfirmDelete(null);
                              notify("Reading removed.", "info");
                            }}
                            data-testid="bp-delete-confirm"
                          >
                            Delete
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDelete(null)}>
                            Keep
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline btn-icon !h-9 !w-9 !min-h-9"
                            onClick={() => startEdit(b)}
                            aria-label={`Edit reading ${b.systolic} over ${b.diastolic} on ${b.date}`}
                            data-testid="bp-edit"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-icon !h-9 !w-9 !min-h-9"
                            onClick={() => setConfirmDelete(b.id)}
                            aria-label={`Delete reading on ${b.date}`}
                            data-testid="bp-delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {live.length > 60 ? (
          <p className="muted border-t border-dashed border-line/25 px-4 py-2.5 text-center text-xs font-semibold">
            Showing the latest 60 of {live.length} readings. Exports include everything in the chosen range.
          </p>
        ) : null}
      </section>

      <p className="muted mt-4 flex items-center justify-center gap-1.5 text-center text-xs font-semibold">
        <Plus size={12} /> Categories use a home-BP lens (target below 135/85). Kiff is not a medical device.
      </p>
    </div>
  );
}
