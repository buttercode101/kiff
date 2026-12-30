"use client";

import { useEffect } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Kiff page error", error);
  }, [error]);

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
      <div className="text-6xl" aria-hidden>
        🙃
      </div>
      <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.16em] text-tomato-deep dark:text-tomato">Something kinked</p>
      <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">That didn&apos;t load properly.</h1>
      <p className="muted mt-2 max-w-md text-sm font-medium sm:text-base">
        Your logs are safe in this device&apos;s database — this is just the screen having a moment. Try again, or reload if it keeps happening.
      </p>
      <button type="button" className="btn btn-primary mt-5" onClick={reset}>
        <RotateCcw size={17} /> Try again
      </button>
      <p className="muted mt-4 inline-flex items-center gap-1.5 text-xs font-semibold">
        <ShieldCheck size={14} /> Nothing you logged was sent anywhere.
      </p>
    </div>
  );
}
