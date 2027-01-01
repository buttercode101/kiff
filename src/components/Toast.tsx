"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useKiff } from "@/lib/store";

const TONES = {
  good: { bg: "#2ba45f", icon: CheckCircle2 },
  info: { bg: "#ffc83d", icon: Info },
  warn: { bg: "#ff9d3d", icon: AlertTriangle },
  danger: { bg: "#ff5a36", icon: AlertTriangle },
} as const;

export default function Toast() {
  const toast = useKiff((s) => s.toast);
  const dismiss = useKiff((s) => s.dismissToast);
  if (!toast) return null;

  const tone = TONES[toast.tone] ?? TONES.info;
  const Icon = tone.icon;

  return (
    <div className="toast-host pointer-events-none fixed inset-x-0 z-[95] flex justify-center px-3" aria-live="polite">
      <div
        key={toast.id}
        className="animate-rise glass-chrome pointer-events-auto flex w-auto max-w-[min(94vw,440px)] items-center gap-2.5 rounded-2xl border border-line py-2.5 pl-2.5 pr-2 shadow-[0_16px_38px_-16px_rgba(0,0,0,0.55),inset_0_1px_0_0_var(--glass-hi)]"
        role="status"
      >
        <span
          className="flex h-8 w-8 flex-none items-center justify-center rounded-xl border border-line text-[#17130f] shadow-[0_4px_12px_-6px_var(--shadow-soft)]"
          style={{ background: tone.bg }}
          aria-hidden
        >
          <Icon size={17} strokeWidth={2.5} />
        </span>
        <span className="min-w-0 text-[0.86rem] font-semibold leading-snug">{toast.message}</span>
        <button
          onClick={dismiss}
          aria-label="Dismiss message"
          className="ml-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-full text-ink/70 transition hover:bg-ink/10 hover:text-ink"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
