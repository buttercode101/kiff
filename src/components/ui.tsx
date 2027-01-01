"use client";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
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
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || !root.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !root.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Focus the dialog itself so screen readers announce it, without scrolling the page.
    const raf = requestAnimationFrame(() => {
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) dialogRef.current.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open || !mounted) return null;
  const width = {
    sm: "sm:max-w-sm",
    md: "sm:max-w-lg",
    lg: "sm:max-w-2xl",
    xl: "sm:max-w-4xl",
  }[size];

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <button
        aria-label="Close dialog"
        tabIndex={-1}
        className="animate-fade absolute inset-0 cursor-default bg-[#0d0a08]/45 backdrop-blur-md"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`animate-sheet glass-chrome relative flex max-h-[92dvh] w-full ${width} flex-col overflow-hidden rounded-t-[28px] border border-line shadow-[0_-12px_50px_-12px_rgba(0,0,0,0.45)] outline-none sm:rounded-[28px] sm:shadow-[0_24px_70px_-18px_rgba(0,0,0,0.5)]`}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 flex-none rounded-full bg-ink/20 sm:hidden" aria-hidden />
        <div className="flex flex-none items-center justify-between gap-3 px-4 pb-3 pt-2.5 sm:px-5 sm:pt-4">
          <h2 id={titleId} className="min-w-0 text-[1.08rem] font-extrabold leading-tight sm:text-xl">
            {title}
          </h2>
          <button className="btn btn-ghost btn-icon -mr-1 h-10 w-10 min-h-10 rounded-full" onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
        {footer ? <div className="flex-none border-t border-line/25 bg-[var(--glass-soft)] p-3">{footer}</div> : null}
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
    <div
      role="tablist"
      aria-label={label}
      className={`inline-flex gap-0.5 rounded-full border border-line bg-[var(--glass-soft)] p-1 shadow-[inset_0_1px_0_0_var(--glass-hi),inset_0_1px_2px_rgba(23,19,15,0.06)] backdrop-blur-md ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`min-h-9 rounded-full px-3 py-1.5 text-[0.83rem] font-bold transition-all duration-200 ${
              active
                ? "bg-ink text-paper shadow-[0_4px_10px_-4px_var(--shadow-soft)]"
                : "text-ink/75 hover:bg-ink/5 hover:text-ink"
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
      className={`relative h-8 w-14 flex-none rounded-full border border-line transition-colors duration-200 ${
        checked
          ? "bg-gradient-to-b from-[#4cc78a] to-[#2ba45f] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
          : "bg-[var(--glass-soft)] shadow-[inset_0_2px_4px_rgba(23,19,15,0.12)]"
      }`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full border border-line bg-[#fff6e9] shadow-[0_2px_4px_rgba(23,19,15,0.25)] transition-all duration-300 ${
          checked ? "left-[27px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

export function EmptyState({
  emoji,
  icon,
  title,
  children,
  action,
}: {
  emoji?: string;
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[1.4rem] border border-dashed border-line/45 bg-[var(--glass-soft)] px-5 py-8 text-center">
      <div
        className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-[var(--glass)] text-2xl shadow-[0_6px_16px_-8px_var(--shadow-soft)]"
        aria-hidden
      >
        {icon ?? emoji}
      </div>
      <p className="font-display text-lg font-extrabold">{title}</p>
      {children ? <div className="muted mt-1 max-w-sm text-sm leading-relaxed">{children}</div> : null}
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
    <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {kicker ? <p className="kicker">{kicker}</p> : null}
        <h1 className="mt-0.5 text-[1.65rem] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[2.1rem]">{title}</h1>
        {subtitle ? <p className="muted mt-1.5 max-w-2xl text-[0.9rem] leading-relaxed sm:text-[0.95rem]">{subtitle}</p> : null}
      </div>
      {right ? <div className="flex flex-none flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-[#c53a1c]/70 bg-[#ffe3db]/85 px-3 py-2 text-sm font-semibold text-[#8a1c05] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] backdrop-blur"
    >
      {children}
    </p>
  );
}

export function SuccessNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-xl border border-[#2ba45f]/60 bg-[#d8f3e3]/85 px-3 py-2 text-sm font-semibold text-[#14532d] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] backdrop-blur"
    >
      {children}
    </p>
  );
}
