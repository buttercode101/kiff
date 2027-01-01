"use client";

import { useEffect, useMemo } from "react";
import { useKiff } from "@/lib/store";

const COLORS = ["#FF5A36", "#FFC83D", "#12A8A0", "#6C4CF1", "#FF7BAC", "#2BA45F", "#7CC8FF"];

/** Tiny deterministic PRNG (mulberry32) so confetti layouts are pure during render. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export default function Confetti() {
  const celebration = useKiff((s) => s.celebration);
  const clear = useKiff((s) => s.clearCelebration);

  useEffect(() => {
    if (!celebration) return;
    const t = setTimeout(clear, 2600);
    return () => clearTimeout(t);
  }, [celebration, clear]);

  const pieces = useMemo(() => {
    if (!celebration) return [];
    const rand = seeded(hashString(celebration));
    return Array.from({ length: 42 }, (_, i) => ({
      id: i,
      left: rand() * 100,
      delay: rand() * 0.5,
      duration: 1.3 + rand() * 1.1,
      color: COLORS[i % COLORS.length],
      rotate: rand() * 360,
      width: 7 + rand() * 7,
    }));
  }, [celebration]);

  if (!celebration) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] overflow-hidden" aria-live="polite">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-bit"
          style={{
            left: `${p.left}%`,
            width: p.width,
            height: p.width * 1.4,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
      <div className="absolute inset-x-0 top-20 flex justify-center px-4 sm:top-8">
        <button
          onClick={clear}
          className="pointer-events-auto animate-pop rounded-2xl border border-line bg-[#ffc83d] px-5 py-3 text-center font-display text-lg font-extrabold text-[#17130f] shadow-[0_16px_34px_-12px_rgba(23,19,15,0.45)]"
        >
          {celebration}
        </button>
      </div>
    </div>
  );
}
