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
  const filled = Math.max(0, Math.min(1.08, ratio));
  // Even at zero, show a shallow puddle so the glass doesn't look broken.
  const surfaceY = 300 - Math.max(0.045, Math.min(0.95, filled * 0.9)) * 300;
  const deep = ratio >= 1;
  const pct = goalMl > 0 ? Math.round(ratio * 100) : 0;

  const wavePath = (offset: number, amp: number, height: number) =>
    `M ${-300 + offset},0 ` +
    `q 37.5,${-amp} 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 t 75,0 ` +
    `L ${600 + offset},${height} L ${-300 + offset},${height} Z`;

  return (
    <div
      className="relative h-[290px] w-full overflow-hidden rounded-[2rem] border-2 border-[#17130f] shadow-[5px_5px_0_0_var(--shadow)] sm:h-[320px]"
      style={{
        background: deep
          ? "linear-gradient(180deg,#0b7f79 0%,#12a8a0 100%)"
          : "linear-gradient(180deg,#e8f7ff 0%,#c9edff 55%,#a9defa 100%)",
      }}
      data-testid="water-tank"
      data-locked={locked ? "true" : "false"}
    >
      {/* sky decorations */}
      {!deep ? (
        <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
          <circle cx="245" cy="44" r="20" fill="#ffc83d" stroke="#17130f" strokeWidth="2.5" />
          <g fill="#fff" stroke="#17130f" strokeWidth="2" opacity="0.95">
            <ellipse cx="62" cy="54" rx="26" ry="12" />
            <ellipse cx="84" cy="48" rx="18" ry="11" />
          </g>
        </svg>
      ) : null}

      {/* water */}
      <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden>
        <defs>
          <clipPath id="tank-clip">
            <rect x="0" y="0" width="300" height="300" />
          </clipPath>
        </defs>
        <g clipPath="url(#tank-clip)">
          <g transform={`translate(0 ${surfaceY})`}>
            <g className="wave-b" style={{ animationDuration: deep ? "5s" : "9s" }}>
              <path d={wavePath(0, 7, 360)} fill={deep ? "#0b7f79" : "#7cc8ff"} opacity={deep ? "0.9" : "0.75"} />
            </g>
            <g className="wave-a" style={{ animationDuration: deep ? "4s" : "6.5s" }}>
              <path d={wavePath(0, 6, 360)} fill={deep ? "#0a6a66" : "#12a8a0"} opacity="0.92" />
            </g>
            <g className="wave-b" style={{ animationDuration: "7.5s" }}>
              <path d={wavePath(-120, 4, 360)} fill={deep ? "#08605c" : "#0b8f89"} opacity="0.35" />
            </g>
          </g>
        </g>
      </svg>

      {/* bubbles on splash */}
      {splashKey > 0 ? (
        <div key={splashKey} className="pointer-events-none absolute inset-x-0 bottom-10" aria-hidden>
          {[18, 34, 52, 68, 84].map((left, i) => (
            <span
              key={i}
              className="bubble absolute h-4 w-4 rounded-full border-2 border-[#17130f]/50 bg-white/70"
              style={{ left: `${left}%`, animationDelay: `${i * 0.07}s`, bottom: `${(i % 3) * 18}px` }}
            />
          ))}
        </div>
      ) : null}

      {/* Text */}
      <div className={`absolute inset-0 flex flex-col items-center justify-center px-4 text-center ${locked ? "opacity-30" : ""}`}>
        <span className={`font-display text-[3.2rem] font-extrabold leading-none tracking-tight sm:text-6xl ${deep ? "text-[#fff6e9]" : "text-[#17130f]"}`} data-testid="water-total">
          {formatMl(ml)}
        </span>
        <span className={`mt-1.5 text-sm font-extrabold uppercase tracking-[0.14em] ${deep ? "text-[#fff6e9]/85" : "text-[#17130f]/70"}`}>
          of {formatMl(goalMl)} goal
        </span>
        <span
          className={`mt-2.5 rounded-full border-2 border-[#17130f] px-2.5 py-0.5 text-xs font-extrabold ${
            deep ? "bg-[#ffc83d] text-[#17130f]" : "bg-white/85 text-[#17130f]"
          }`}
        >
          {ratio >= 1 ? "Goal hit — lekker!" : `${pct}% there`}
        </span>
        {!locked ? (
          <span className={`mt-5 text-[11px] font-bold uppercase tracking-wider ${deep ? "text-[#fff6e9]/80" : "text-[#17130f]/55"}`}>
            Hold the glass to lock for tiny hands
          </span>
        ) : null}
      </div>

      {locked ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#17130f]/70 px-6 text-center text-[#fff6e9]" data-testid="water-locked">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#17130f] bg-[#ffc83d] text-[#17130f] shadow-[4px_4px_0_0_#000]">
            <Lock size={30} strokeWidth={2.5} />
          </span>
          <p className="font-display text-2xl font-extrabold">Locked for tiny hands</p>
          <p className="text-sm font-medium text-[#fff6e9]/85">Hold the glass for a second to unlock and keep logging.</p>
        </div>
      ) : null}
    </div>
  );
}
