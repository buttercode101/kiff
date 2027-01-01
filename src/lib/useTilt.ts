"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Subscribe to reduced motion changes — always called unconditionally */
function useReducedMotion(): boolean {
  const query =
    typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  const subscribe = (cb: () => void) => {
    query?.addEventListener("change", cb);
    return () => query?.removeEventListener("change", cb);
  };

  return useSyncExternalStore(
    subscribe,
    () => query?.matches ?? false,
    () => false,
  );
}

/**
 * Subtle pointer-tracking 3D tilt. Writes CSS custom properties directly on the
 * node (no React re-render per pointer move) and only runs for fine pointers
 * (desktop hover) — touch devices skip it entirely, so no scroll jank.
 * Pair with the `.tilt` class, inside a `.tilt-stage` parent.
 */
export function useTilt<T extends HTMLElement = HTMLDivElement>(maxDeg = 4) {
  const ref = useRef<T | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (reduced || !fine) return;

    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--tilt-y", `${(px * maxDeg * 2).toFixed(2)}deg`);
        el.style.setProperty("--tilt-x", `${(-py * maxDeg * 2).toFixed(2)}deg`);
      });
    };
    const onLeave = () => {
      el.style.setProperty("--tilt-x", "0deg");
      el.style.setProperty("--tilt-y", "0deg");
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointercancel", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointercancel", onLeave);
    };
  }, [maxDeg, reduced]);

  return ref;
}

/** Smoothly counts an integer from its previous value to `value` (ease-out cubic). */
export function useCountUp(value: number, duration = 650): number {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    if (reduced || duration <= 0) return;
    const from = fromRef.current;
    if (from === value) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduced]);

  return reduced ? value : display;
}