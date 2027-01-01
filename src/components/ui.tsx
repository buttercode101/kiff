"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const emptySubscribe = () => () => undefined;
/** True only after hydration on the client — lets us portal modals without SSR mismatches. */
function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  footer?: ReactNode;
}) {
  const mounted = useMounted();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;
  const width = {
    sm: "sm:max-w-sm",
    md: "sm:max-w-lg",
    lg: "sm:max-w-2xl",
    xl: "sm:max-w-4xl",
  }[size];

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <button aria-label="Close dialog" className="absolute inset-0 cursor-default bg-[#17130f]/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={`card glass-soft relative flex max-h-[93dvh] w-full ${width} animate-rise flex-col overflow-hidden rounded-b-none rounded-t-3xl sm:rounded-3xl`}
      >
        <div className="flex flex-none items-center justify-between gap-3 border-b-2 border-line bg-card/70 px-4 py-3">
          <h2 className="min-w-0 text-lg font-extrabold leading-tight">{title}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        {footer ? <div className="flex-none border-t-2 border-line bg-paper/60 p-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className = "",
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={`inline-flex gap-1 rounded-2xl border-2 border-line bg-[#17130f]/10 dark:bg-[#fff6e9]/10 p-1 ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`min-h-9 rounded-xl px-3 py-1.5 text-sm font-bold transition-all ${
              active
                ? "bg-[#17130f] text-[#fff6e9] shadow-[2px_2px_0_0_var(--shadow)] border-line"
                : "text-ink hover:bg-[#17130f]/25 dark:text-[#fff6e9] dark:bg-[#fff6e9]/25 hover:border-[#17130f]/20 dark:hover:border-[#fff6e9]/20"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-14 flex-none rounded-full border-2 border-line transition-all ${
        checked ? "bg-spinach" : "bg-[#17130f]/12 dark:bg-[#fff6e9]/12"
      }`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full border-2 border-line bg-[#fff6e9] transition-all ${
          checked ? "left-[26px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

export function EmptyState({
  emoji,
  title,
  children,
  action,
}: {
  emoji: string;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line/50 bg-[#17130f]/5 dark:bg-[#fff6e9]/5 px-5 py-8 text-center">
      <div className="mb-2 text-4xl" aria-hidden>
        {emoji}
      </div>
      <p className="font-display text-lg font-extrabold">{title}</p>
      {children ? <div className="muted mt-1 max-w-sm text-sm">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  kicker,
  title,
  subtitle,
  right,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {kicker ? <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-tomato-deep dark:text-tomato">{kicker}</p> : null}
        <h1 className="text-[1.75rem] font-extrabold leading-tight sm:text-4xl">{title}</h1>
        {subtitle ? <p className="muted mt-1 text-sm sm:text-base">{subtitle}</p> : null}
      </div>
      {right ? <div className="flex-none">{right}</div> : null}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border-2 border-[#e8431f] bg-[#ffe3db] px-3 py-2 text-sm font-semibold text-[#8a1c05] shadow-sm">
      {children}
    </p>
  );
}

export function SuccessNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-xl border-2 border-line bg-[#d8f3e3] px-3 py-2 text-sm font-semibold text-[#14532d] shadow-sm">
      {children}
    </p>
  );
}
