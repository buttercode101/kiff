"use client";

import { useEffect, useState } from "react";

const DURATIONS = [34, 52, 41, 29, 47];
const DELAYS = [0, -18, -9, -27, -6];
const SCALES = [1.4, 1.8, 1.2, 1.6, 1.5];

function rgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Fixed aurora backdrop — soft radial blobs in the SA palette drifting slowly.
 *  Light mode = pastel wash, dark mode = vivid glow. Transform-only animation. */
export default function Aurora() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const check = () => setDark(document.documentElement.classList.contains("dark"));
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  const blobs = [
    { color: "#ff5a36", top: "8%", left: "6%", size: "42vmax" },
    { color: "#ffc83d", top: "55%", left: "72%", size: "38vmax" },
    { color: "#12a8a0", top: "14%", left: "80%", size: "34vmax" },
    { color: "#6c4cf1", top: "66%", left: "10%", size: "30vmax" },
    { color: "#ff7bac", top: "38%", left: "44%", size: "36vmax" },
  ];

  return (
    <div className="aurora" aria-hidden>
      {blobs.map((b, i) => {
        const alpha = dark ? [0.34, 0.26, 0.24, 0.22, 0.3][i] : [0.2, 0.24, 0.18, 0.14, 0.2][i];
        return (
          <div
            key={i}
            className="aurora-blob"
            style={{
              top: b.top,
              left: b.left,
              width: b.size,
              height: b.size,
              transform: `translate3d(${(i % 3) * 6 - 9}%, ${(i % 2) * 8 - 4}%, 0) scale(${SCALES[i]})`,
              background: `radial-gradient(closest-side, ${rgba(b.color, alpha)} 0%, ${rgba(b.color, alpha * 0.5)} 45%, transparent 100%)`,
              animationDuration: `${DURATIONS[i]}s`,
              animationDelay: `${DELAYS[i]}s`,
            }}
          />
        );
      })}
    </div>
  );
}
