"use client";

import { useId } from "react";
import type { BpEntry } from "@/lib/types";
import type { EnergyDay, SmoothedWeight } from "@/lib/trend";
import { axisLabel, bpInRange } from "@/lib/trend";
import { classifyBp } from "@/lib/bp";
import { formatEnergy, formatMl, groupNumber } from "@/lib/units";
import { addDaysISO } from "@/lib/date";
import { useCountUp } from "@/lib/useTilt";

/* ------------------------------- Energy ring ------------------------------- */

export function EnergyRing({
  consumedKj,
  targetKj,
  unit,
  size = 200,
  children,
}: {
  consumedKj: number;
  targetKj: number;
  unit: "kJ" | "kcal";
  size?: number;
  children?: React.ReactNode;
}) {
  const gid = useId().replace(/:/g, "");
  const r = 42;
  const c = 2 * Math.PI * r;
  const ratio = targetKj > 0 ? consumedKj / targetKj : 0;
  const clamped = Math.max(0, Math.min(1, ratio));
  const over = targetKj > 0 && consumedKj > targetKj;
  const remaining = targetKj - consumedKj;
  const compact = size < 175;

  const displayKj = useCountUp(consumedKj);

  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <div className="ring-disc relative h-full w-full rounded-full">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          <defs>
            <linearGradient id={`${gid}-grad`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffc83d" />
              <stop offset="55%" stopColor="#ff5a36" />
              <stop offset="100%" stopColor="#ff7bac" />
            </linearGradient>
            <linearGradient id={`${gid}-over`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6c4cf1" />
              <stop offset="100%" stopColor="#ff7bac" />
            </linearGradient>
          </defs>
          {/* track */}
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--chip)" strokeWidth="8.5" opacity="0.9" />
          {/* tick ring */}
          <circle
            cx="50"
            cy="50"
            r="48.2"
            fill="none"
            stroke="var(--ink)"
            strokeOpacity="0.22"
            strokeWidth="0.7"
            strokeDasharray="0.4 3.6"
            strokeLinecap="round"
          />
          {/* progress */}
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={`url(#${gid}-${over ? "over" : "grad"})`}
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - clamped)}
            className="kiff-glow transition-[stroke-dashoffset] duration-700 ease-out"
          />
          {/* specular highlight on the visible arc start */}
          {clamped > 0.04 ? (
            <circle
              cx={50 + r * Math.cos(-Math.PI / 2)}
              cy={50 + r * Math.sin(-Math.PI / 2)}
              r="1.6"
              fill="#fff"
              opacity="0.85"
            />
          ) : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          {children ?? (
            <>
              <span
                className="num font-display font-extrabold leading-none tracking-[-0.04em]"
                style={{ fontSize: compact ? "1.55rem" : "2.15rem" }}
              >
                {formatEnergy(displayKj, unit, { withUnit: false })}
              </span>
              <span className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">{unit} logged</span>
              {targetKj > 0 ? (
                <span
                  className={`mt-1.5 rounded-full border border-line px-2 py-0.5 font-bold shadow-[inset_0_1px_0_0_var(--glass-hi)] ${
                    compact ? "text-[9.5px]" : "text-[11px]"
                  } ${over ? "bg-[#ff7bac] text-[#17130f]" : "bg-[var(--glass)]"}`}
                >
                  {over ? `Over by ${formatEnergy(Math.abs(remaining), unit)}` : `${formatEnergy(remaining, unit)} left`}
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Macro bar -------------------------------- */

export function MacroBar({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const over = target > 0 && value > target;
  const display = Math.round(value);
  // Gradient derived from the macro colour, lightened at the tip.
  const fill = over ? "linear-gradient(90deg,#ff7bac,#ff5a36)" : `linear-gradient(90deg, ${color}, color-mix(in srgb, ${color} 72%, #fff))`;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-bold">
        <span className="flex items-center gap-1.5 uppercase tracking-[0.1em] text-muted">
          <span className="inline-block h-2 w-2 rounded-full border border-line/60" style={{ background: color }} aria-hidden />
          {label}
        </span>
        <span className="num text-[0.8rem]">
          {display} g{target > 0 ? <span className="muted font-semibold"> / {Math.round(target)} g</span> : null}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full border border-line/60 bg-[var(--glass-soft)] shadow-[inset_0_1px_3px_rgba(23,19,15,0.14)]">
        <div
          className="kiff-bar h-full rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-[width] duration-500"
          style={{ width: `${pct}%`, background: fill }}
        />
      </div>
    </div>
  );
}

/* ------------------------------- Sparkline -------------------------------- */

export function Sparkline({
  values,
  width = 120,
  height = 40,
  color = "#12a8a0",
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  const gid = useId().replace(/:/g, "");
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 5;
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? width / 2 : pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (v - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${path} L${pts[pts.length - 1][0].toFixed(1)},${height - 2} L${pts[0][0].toFixed(1)},${height - 2} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="flex-none overflow-visible">
      <defs>
        <linearGradient id={`${gid}-spark`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.26" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid}-spark)`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="kiff-draw" pathLength={1} />
      <circle cx={last[0]} cy={last[1]} r="3.8" fill={color} stroke="#fff6e9" strokeWidth="1.6" />
    </svg>
  );
}

/* ------------------------------ Weight chart ------------------------------ */

export function WeightChart({
  data,
  goalKg,
  height = 230,
}: {
  data: SmoothedWeight[];
  goalKg?: number;
  height?: number;
}) {
  const gid = useId().replace(/:/g, "");
  if (data.length === 0) {
    return <p className="muted py-10 text-center text-sm">No weigh-ins in this range yet.</p>;
  }
  const W = 360;
  const H = height;
  const padL = 38;
  const padR = 12;
  const padT = 16;
  const padB = 26;
  const vals = data.flatMap((d) => [d.weightKg, d.trendKg]);
  if (goalKg) vals.push(goalKg);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (max - min < 1.5) {
    const mid = (max + min) / 2;
    min = mid - 1;
    max = mid + 1;
  }
  const pad = (max - min) * 0.12;
  min -= pad;
  max += pad;
  const xFor = (i: number) => (data.length === 1 ? padL + (W - padL - padR) / 2 : padL + (i / (data.length - 1)) * (W - padL - padR));
  const yFor = (v: number) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);

  const rawPath = data.map((d, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(d.weightKg).toFixed(1)}`).join(" ");
  const trendPath = data.map((d, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(d.trendKg).toFixed(1)}`).join(" ");
  const area = `${trendPath} L${xFor(data.length - 1).toFixed(1)},${H - padB} L${xFor(0).toFixed(1)},${H - padB} Z`;
  const ticks = Array.from({ length: 4 }, (_, i) => min + ((max - min) * i) / 3);
  const labelIdx = Array.from(new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]));
  const last = data[data.length - 1];

  return (
    <div className="relative mx-auto w-full max-w-[520px]" aria-labelledby="weight-chart-label">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Weight trend from ${data[0].date} to ${last.date}`} aria-labelledby="weight-chart-label">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#12a8a0" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#12a8a0" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={yFor(t)} y2={yFor(t)} stroke="var(--line)" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="3 6" />
            <text x={padL - 7} y={yFor(t) + 4} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--muted)">
              {t.toFixed(1)}
            </text>
          </g>
        ))}
        {goalKg ? (
          <g>
            <line x1={padL} x2={W - padR} y1={yFor(goalKg)} y2={yFor(goalKg)} stroke="#6c4cf1" strokeWidth="1.6" strokeDasharray="6 5" />
            <text x={W - padR} y={yFor(goalKg) - 6} textAnchor="end" fontSize="11.5" fontWeight="800" fill="#6c4cf1">
              Goal {goalKg.toFixed(1)} kg
            </text>
          </g>
        ) : null}
        {data.length > 1 ? <path d={area} fill={`url(#${gid})`} className="kiff-draw" pathLength={1} /> : null}
        {data.length > 1 ? <path d={rawPath} fill="none" stroke="var(--muted)" strokeOpacity="0.6" strokeWidth="1.4" strokeDasharray="2 5" /> : null}
        {data.map((d, i) => (
          <circle key={`${d.date}-${i}`} cx={xFor(i)} cy={yFor(d.weightKg)} r={data.length > 60 ? 2 : 3.2} fill="var(--card)" stroke="var(--ink)" strokeOpacity="0.65" strokeWidth="1.4" />
        ))}
        {data.length > 1 ? (
          <path d={trendPath} fill="none" stroke="#12a8a0" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" className="kiff-draw" pathLength={1} />
        ) : null}
        <circle cx={xFor(data.length - 1)} cy={yFor(last.trendKg)} r="5.8" fill="#12a8a0" stroke="#fff6e9" strokeWidth="2.2" />
        {labelIdx.map((i) => (
          <text
            key={i}
            x={xFor(i)}
            y={H - 6}
            fontSize="12"
            fontWeight="700"
            fill="var(--muted)"
            textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
          >
            {axisLabel(data[i].date)}
          </text>
        ))}
      </svg>
    </div>
  );
}

/* -------------------------------- BP chart -------------------------------- */

export function BpChart({
  entries,
  days,
  today,
  height = 240,
}: {
  entries: BpEntry[];
  days: number;
  today: string;
  height?: number;
}) {
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) dates.push(addDaysISO(today, -i));
  const live = bpInRange(entries, dates).filter((e) => e.systolic > 0 && e.diastolic > 0);
  if (live.length === 0) {
    return <p className="muted py-10 text-center text-sm">No readings in this range yet.</p>;
  }
  const W = 360;
  const H = height;
  const padL = 36;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const vals = live.flatMap((e) => [e.systolic, e.diastolic]);
  const yMin = Math.max(30, Math.floor((Math.min(...vals) - 8) / 10) * 10);
  const yMax = Math.min(260, Math.ceil((Math.max(...vals) + 8) / 10) * 10);
  const span = Math.max(20, yMax - yMin);
  const xFor = (i: number) => (live.length === 1 ? padL + (W - padL - padR) / 2 : padL + (i / (live.length - 1)) * (W - padL - padR));
  const yFor = (v: number) => padT + (1 - (v - yMin) / span) * (H - padT - padB);
  const sysPath = live.map((e, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(e.systolic).toFixed(1)}`).join(" ");
  const diaPath = live.map((e, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(e.diastolic).toFixed(1)}`).join(" ");
  const ticks = Array.from({ length: 4 }, (_, i) => yMin + (span * i) / 3);
  const labelIdx = Array.from(new Set([0, Math.floor((live.length - 1) / 2), live.length - 1]));

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Blood pressure readings over time">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={yFor(t)} y2={yFor(t)} stroke="var(--line)" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="3 6" />
            <text x={padL - 6} y={yFor(t) + 4} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--muted)">
              {Math.round(t)}
            </text>
          </g>
        ))}
        {live.length > 1 ? (
          <>
            <path d={diaPath} fill="none" stroke="#12a8a0" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="kiff-draw" pathLength={1} />
            <path d={sysPath} fill="none" stroke="#ff5a36" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" className="kiff-draw" pathLength={1} />
          </>
        ) : null}
        {live.map((e, i) => (
          <g key={e.id}>
            <circle cx={xFor(i)} cy={yFor(e.diastolic)} r={live.length > 50 ? 2.6 : 4.2} fill="#12a8a0" stroke="#fff6e9" strokeWidth="1.8" />
            <circle cx={xFor(i)} cy={yFor(e.systolic)} r={live.length > 50 ? 2.8 : 4.6} fill="#ff5a36" stroke="#fff6e9" strokeWidth="1.8" />
            {classifyBp(e.systolic, e.diastolic).urgent ? (
              <circle cx={xFor(i)} cy={yFor(e.systolic)} r="8.5" fill="none" stroke="#e8431f" strokeWidth="1.6" strokeDasharray="2 2" />
            ) : null}
          </g>
        ))}
        {labelIdx.map((i) => (
          <text
            key={i}
            x={xFor(i)}
            y={H - 6}
            fontSize="12"
            fontWeight="700"
            fill="var(--muted)"
            textAnchor={i === 0 ? "start" : i === live.length - 1 ? "end" : "middle"}
          >
            {axisLabel(live[i].date)}
          </text>
        ))}
      </svg>
      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full border border-line bg-[#ff5a36]" /> Systolic (top)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full border border-line bg-[#12a8a0]" /> Diastolic (bottom)
        </span>
      </div>
    </div>
  );
}

/* ------------------------------ Energy bars ------------------------------- */

export function EnergyBars({
  data,
  targetKj,
  unit,
}: {
  data: EnergyDay[];
  targetKj: number;
  unit: "kJ" | "kcal";
}) {
  const maxVal = Math.max(targetKj * 1.15, ...data.map((d) => d.kj), 1);
  const H = 150;
  const targetPct = targetKj > 0 ? Math.min(100, (targetKj / maxVal) * 100) : 0;
  const labelEvery = data.length > 16 ? Math.ceil(data.length / 8) : data.length > 10 ? 2 : 1;
  return (
    <div className="w-full">
      <div className="relative" style={{ height: H }}>
        {targetKj > 0 ? (
          <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-line/70" style={{ bottom: `${targetPct}%` }}>
            <span className="absolute -top-5 right-0 rounded-full border border-line bg-ink px-2 py-0.5 text-[10px] font-bold leading-tight text-paper">
              target
            </span>
          </div>
        ) : null}
        <div className="flex h-full items-end gap-[3px] sm:gap-1.5">
          {data.map((d, i) => {
            const pct = Math.min(100, (d.kj / maxVal) * 100);
            const over = targetKj > 0 && d.kj > targetKj;
            return (
              <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.date}: ${formatEnergy(d.kj, unit)}`}>
                {d.kj > 0 ? (
                  <div
                    className="kiff-bar-up w-full rounded-t-[6px] border border-b-0 border-line/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-[height] duration-500"
                    style={{
                      height: `${Math.max(4, pct)}%`,
                      background: over
                        ? "linear-gradient(180deg,#ffe084,#ffc83d)"
                        : "linear-gradient(180deg,#43c8c0,#0b8f89)",
                      animationDelay: `${Math.min(i * 18, 260)}ms`,
                    }}
                  />
                ) : (
                  <div className="h-[4px] w-full rounded-full bg-line/20" />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex gap-[3px] sm:gap-1.5">
        {data.map((d, i) => (
          <div key={d.date} className="flex-1 text-center text-[10px] font-bold text-muted">
            {i % labelEvery === 0 || i === data.length - 1 ? d.date.slice(8) : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- Water bars ------------------------------- */

export function WaterBars({ data, goalMl }: { data: { date: string; ml: number }[]; goalMl: number }) {
  const maxVal = Math.max(goalMl * 1.2, ...data.map((d) => d.ml), 1);
  const H = 140;
  const targetPct = goalMl > 0 ? Math.min(100, (goalMl / maxVal) * 100) : 0;
  const labelEvery = data.length > 16 ? Math.ceil(data.length / 8) : data.length > 10 ? 2 : 1;
  return (
    <div className="w-full">
      <div className="relative" style={{ height: H }}>
        {goalMl > 0 ? (
          <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-line/70" style={{ bottom: `${targetPct}%` }}>
            <span className="absolute -top-5 right-0 rounded-full border border-line bg-ink px-2 py-0.5 text-[10px] font-bold leading-tight text-paper">goal</span>
          </div>
        ) : null}
        <div className="flex h-full items-end gap-[3px] sm:gap-1.5">
          {data.map((d, i) => {
            const pct = Math.min(100, (d.ml / maxVal) * 100);
            const hit = goalMl > 0 && d.ml >= goalMl;
            return (
              <div key={d.date} className="flex h-full flex-1 flex-col justify-end" title={`${d.date}: ${formatMl(d.ml)}`}>
                {d.ml > 0 ? (
                  <div
                    className="kiff-bar-up w-full rounded-t-[6px] border border-b-0 border-line/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                    style={{
                      height: `${Math.max(4, pct)}%`,
                      background: hit ? "linear-gradient(180deg,#43c8c0,#0b8f89)" : "linear-gradient(180deg,#a7dcff,#5cb8f5)",
                      animationDelay: `${Math.min(i * 18, 260)}ms`,
                    }}
                  />
                ) : (
                  <div className="h-[4px] w-full rounded-full bg-line/20" />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex gap-[3px] sm:gap-1.5">
        {data.map((d, i) => (
          <div key={d.date} className="flex-1 text-center text-[10px] font-bold text-muted">
            {i % labelEvery === 0 || i === data.length - 1 ? d.date.slice(8) : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

export { groupNumber };
