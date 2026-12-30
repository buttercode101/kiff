"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useKiff } from "@/lib/store";

export default function Toast() {
  const toast = useKiff((s) => s.toast);
  const dismiss = useKiff((s) => s.dismissToast);
  if (!toast) return null;

  const style = {
    good: "bg-[#2ba45f] text-[#17130f]",
    info: "bg-[#ffc83d] text-[#17130f]",
    warn: "bg-[#ffc83d] text-[#17130f]",
    danger: "bg-[#ff5a36] text-[#17130f]",
  }[toast.tone];

  const Icon = toast.tone === "good" ? CheckCircle2 : toast.tone === "danger" || toast.tone === "warn" ? AlertTriangle : Info;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[95] flex justify-center px-4 md:bottom-8" aria-live="polite">
      <div
        key={toast.id}
        className={`animate-pop pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl border-2 border-[#17130f] px-3.5 py-2.5 font-semibold shadow-[4px_4px_0_0_#17130f] ${style}`}
        role="status"
      >
        <Icon size={18} className="flex-none" />
        <span className="text-sm leading-snug">{toast.message}</span>
        <button onClick={dismiss} aria-label="Dismiss message" className="ml-1 flex-none rounded-full p-1 hover:bg-black/10">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
