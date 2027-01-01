"use client";

import { Lock } from "lucide-react";
import { formatMl } from "@/lib/units";

/**
 * The big glass. Fills with animated water as you drink, goes deep-ocean when
 * the goal lands, and shows a padlock when the "tiny hands" lock is on.
 */
export default function WaterTank({
  ml,
  goalMl,
  locked,
  splashKey = 0,
}: {
  ml: number;
  goalMl: number;
  locked: boolean;
  splashKey?: number;
}) {
  const ratio = goalMl > 0 ? ml / goalMl : 0;
  const filled = Math.max(0, Math.min(1.06, ratio));
  // Even at zero, show a shallow puddle so the glass doesn't look broken.
  const surfaceY = 300 - Math.max(0.06, Math.min(0.94, filled * 0.9)) * 282;
  const deep = ratio >= 1;
  const pct = goalMl > 0 ? Math.round(ratio * 100) : 0;

  const wavePath = (offset: number, amp: number, height: number) =>
    `M ${-300 + offset},0 ` +
    `q 37.5,${-amp} 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 ` +
    `L ${600 + offset},${height} L ${-300 + offset},${height} Z`;

  return (
    <div
      className="water-tank relative h-[292px] w-full overflow-hidden rounded-[30px] border border-line shadow-[inset_0_1px_0_0_var(--glass-hi),inset_0_-14px_30px_rgba(23,19,15,0.12),0_26px_46px_-24px_var(--shadow-soft)] sm:h-[330px]"
      style={{
        background: deep
          ? "linear-gradient(170deg, rgba(52,205,196,0.92) 0%, rgba(18,168,160,0.95) 48%, rgba(8,110,105,0.98) 100%)"
          : "linear-gradient(170deg, rgba(240,251,255,0.86) 0%, rgba(205,238,255,0.78) 52%, rgba(168,222,250,0.72) 100%)",
        WebkitBackdropFilter: "blur(14px) saturate(1.35)",
        backdropFilter: "blur(14px) saturate(1.35)",
      }}
      data-testid="water-tank"
      data-locked={locked ? "true" : "false"}
    >
      {/* soft sky glow + sun */}
      {!deep ? (
        <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <radialGradient id="tank-sun" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#fff3c4" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#ffc83d" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#ffc83d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="232" cy="52" r="52" fill="url(#tank-sun)" />
          <circle cx="232" cy="52" r="19" fill="#ffc83d" stroke="#17130f" strokeWidth="2" />
          <g fill="#ffffff" stroke="#17130f" strokeWidth="1.6" opacity="0.92">
            <ellipse cx="56" cy="54" rx="27" ry="11" />
            <ellipse cx="78" cy="47" rx="18" ry="10" />
            <ellipse cx="38" cy="48" rx="14" ry="9" />
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <radialGradient id="tank-deep-glow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#7ff3ec" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#12a8a0" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="70" cy="48" r="80" fill="url(#tank-deep-glow)" />
          <circle cx="250" cy="240" r="90" fill="url(#tank-deep-glow)" />
        </svg>
      )}

      {/* water */}
      <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
        <defs>
          <clipPath id="tank-clip">
            <rect x="0" y="0" width="300" height="300" />
          </clipPath>
          <linearGradient id="tank-water-a" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={deep ? "#5fe0d8" : "#8fe0ff"} />
            <stop offset="100%" stopColor={deep ? "#0a7772" : "#22b3c9"} />
          </linearGradient>
          <linearGradient id="tank-water-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={deep ? "#23bdb5" : "#4cc4ef"} />
            <stop offset="100%" stopColor={deep ? "#086460" : "#0f9fb8"} />
          </linearGradient>
        </defs>
        <g clipPath="url(#tank-clip)">
          <g transform={`translate(0 ${surfaceY})`}>
            <g className="wave-b" style={{ animationDuration: deep ? "5s" : "9s" }}>
              <path d={wavePath(0, 7, 380)} fill="url(#tank-water-a)" opacity={deep ? "0.85" : "0.7"} />
            </g>
            <g className="wave-a" style={{ animationDuration: deep ? "4s" : "6.5s" }}>
              <path d={wavePath(0, 6, 380)} fill="url(#tank-water-b)" opacity="0.9" />
            </g>
            <g className="wave-b" style={{ animationDuration: "7.5s" }}>
              <path d={wavePath(-120, 4, 380)} fill={deep ? "#07524f" : "#0b8faa"} opacity="0.28" />
            </g>
          </g>
          {/* caustic light streaks */}
          <path d="M38 0 L92 0 L34 300 L-20 300 Z" fill="#ffffff" opacity={deep ? "0.07" : "0.22"} />
          <path d="M252 0 L276 0 L230 300 L206 300 Z" fill="#ffffff" opacity={deep ? "0.06" : "0.16"} />
        </g>
      </svg>

      {/* glass rim + reflection */}
      <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-white/70" aria-hidden />
      <div
        className="pointer-events-none absolute -right-10 -top-16 h-48 w-40 rotate-[24deg] rounded-full bg-white/25 blur-2xl"
        aria-hidden
      />

      {/* measurement ticks */}
      <div className="pointer-events-none absolute right-3 top-10 bottom-10 flex flex-col justify-between" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`block h-px ${deep ? "bg-[#fff6e9]/45" : "bg-[#17130f]/25"} ${i % 2 === 0 ? "w-4" : "w-2.5"}`} />
        ))}
      </div>

      {/* bubbles on splash */}
      {splashKey > 0 ? (
        <div key={splashKey} className="pointer-events-none absolute inset-x-0 bottom-10" aria-hidden>
          {[18, 34, 52, 68, 84].map((left, i) => (
            <span
              key={i}
              className="bubble absolute h-4 w-4 rounded-full border border-white/70 bg-white/40"
              style={{ left: `${left}%`, animationDelay: `${i * 0.07}s`, bottom: `${(i % 3) * 18}px` }}
            />
          ))}
        </div>
      ) : null}

      {/* Text */}
      <div className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center ${locked ? "opacity-25" : ""}`}>
        <span
          className={`num font-display text-[3.4rem] font-extrabold leading-none tracking-[-0.04em] drop-shadow-[0_2px_0_rgba(255,255,255,0.35)] sm:text-6xl ${
            deep ? "text-[#fff6e9] drop-shadow-[0_2px_8px_rgba(0,0,0,0.25)]" : "text-[#17130f]"
          }`}
          data-testid="water-total"
        >
          {formatMl(ml)}
        </span>
        <span
          className={`mt-2 text-[11px] font-extrabold uppercase tracking-[0.18em] ${
            deep ? "text-[#fff6e9]/90" : "text-[#17130f]/65"
          }`}
        >
          of {formatMl(goalMl)} goal
        </span>
        <span
          className={`mt-2.5 rounded-full border border-line px-3 py-1 text-xs font-extrabold shadow-[0_4px_12px_-6px_rgba(23,19,15,0.45)] ${
            deep ? "bg-[#ffc83d] text-[#17130f]" : "bg-white/80 text-[#17130f]"
          }`}
        >
          {ratio >= 1 ? "Goal hit — lekker!" : `${pct}% there`}
        </span>
        {!locked ? (
          <span
            className={`mt-5 text-[10.5px] font-bold uppercase tracking-[0.12em] ${
              deep ? "text-[#fff6e9]/80" : "text-[#17130f]/55"
            }`}
          >
            Hold the glass to lock for tiny hands
          </span>
        ) : null}
      </div>

      {locked ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#14100d]/55 px-6 text-center text-[#fff6e9] backdrop-blur-md"
          data-testid="water-locked"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-[#ffc83d] text-[#17130f] shadow-[0_12px_26px_-10px_rgba(0,0,0,0.5)]">
            <Lock size={30} strokeWidth={2.4} />
          </span>
          <p className="font-display text-2xl font-extrabold">Locked for tiny hands</p>
          <p className="text-sm font-medium text-[#fff6e9]/85">Hold the glass for a second to unlock and keep logging.</p>
        </div>
      ) : null}
    </div>
  );
}
