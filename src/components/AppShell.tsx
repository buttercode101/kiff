"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Droplets,
  HeartPulse,
  Home,
  LineChart,
  Moon,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  Utensils,
  WifiOff,
} from "lucide-react";
import { useKiff } from "@/lib/store";
import Toast from "./Toast";
import Confetti from "./Confetti";
import Onboarding from "./Onboarding";

const PRIMARY = [
  { href: "/", label: "Today", icon: Home },
  { href: "/food", label: "Food", icon: Utensils },
  { href: "/water", label: "Water", icon: Droplets },
  { href: "/bp", label: "BP", icon: HeartPulse },
  { href: "/trends", label: "Trends", icon: LineChart },
];

const SIDEBAR = [
  { href: "/", label: "Today", icon: Home },
  { href: "/food", label: "Food", icon: Utensils },
  { href: "/weight", label: "Weight", icon: Scale },
  { href: "/bp", label: "Blood pressure", icon: HeartPulse },
  { href: "/water", label: "Water", icon: Droplets },
  { href: "/trends", label: "Trends", icon: LineChart },
  { href: "/settings", label: "Settings", icon: Settings },
];

function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 rounded-xl" aria-label="Kiff home">
      <span className="logo-mark" aria-hidden>
        k
      </span>
      <span className="font-display text-[1.65rem] font-extrabold leading-none tracking-tight">
        kiff<span className="text-tomato">.</span>
      </span>
    </Link>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrated = useKiff((s) => s.hydrated);
  const storageError = useKiff((s) => s.storageError);
  const storageErrorKind = useKiff((s) => s.storageErrorKind);
  const retryStorage = useKiff((s) => s.retryStorage);
  const updateSettings = useKiff((s) => s.updateSettings);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  // When offline, turn client-side <Link> taps into real navigations so the service
  // worker can answer with the cached HTML page (Next's RSC fetch can't work offline).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (typeof navigator === "undefined" || navigator.onLine) return;
      const target = e.target as Element | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href");
      if (!rawHref || anchor.hasAttribute("download") || anchor.target === "_blank") return;
      if (/^(mailto:|tel:|blob:|data:)/i.test(rawHref)) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      window.location.assign(url.href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains("dark");
    updateSettings({ theme: isDark ? "light" : "dark" });
  };

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  if (!hydrated) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6">
        <div className="flex items-center gap-2.5">
          <span className="logo-mark logo-mark-lg animate-bob" aria-hidden>
            k
          </span>
          <span className="font-display text-5xl font-extrabold tracking-tight">
            kiff<span className="text-tomato">.</span>
          </span>
        </div>
        <p className="kicker">Opening your local stash…</p>
        <div className="w-56 space-y-2" aria-hidden>
          <div className="skeleton h-3 w-full" />
          <div className="skeleton h-3 w-2/3" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-xl focus:border focus:border-line focus:bg-card focus:px-3 focus:py-2 focus:font-display focus:text-sm focus:font-bold"
      >
        Skip to content
      </a>

      {/* Desktop sidebar — floating glass rail */}
      <aside className="glass-chrome fixed bottom-4 left-4 top-4 z-40 hidden w-64 flex-col rounded-[28px] border border-line p-4 md:flex">
        <div className="px-1.5">
          <Logo />
          <p className="muted mt-2 text-xs font-semibold leading-snug">The health tracker that doesn&apos;t want your money.</p>
        </div>
        <nav className="mt-6 flex flex-1 flex-col gap-1" aria-label="Main">
          {SIDEBAR.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-2xl border px-3 py-2.5 font-display text-[0.95rem] font-bold transition-all duration-200 ${
                  active
                    ? "border-line bg-[#ffc83d] text-[#17130f] shadow-[0_6px_16px_-8px_var(--shadow-soft)]"
                    : "border-transparent text-ink hover:bg-[var(--glass)] hover:shadow-[inset_0_1px_0_0_var(--glass-hi)]"
                }`}
              >
                <span
                  className={`flex h-8 w-8 flex-none items-center justify-center rounded-xl transition ${
                    active ? "bg-[#fff6e9]/70 text-[#17130f]" : "bg-[var(--glass)] text-ink group-hover:scale-105"
                  }`}
                >
                  <Icon size={18} strokeWidth={2.3} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="glass-soft rounded-2xl border border-line/60 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em]">
            <ShieldCheck size={14} className="text-tomato" /> Free forever
          </p>
          <p className="muted mt-1 text-xs font-medium leading-snug">No ads. No premium tier. No kak. Your data stays yours.</p>
          <Link
            href="/privacy"
            className="mt-1.5 inline-flex min-h-9 items-center gap-1 text-xs font-bold underline decoration-2 underline-offset-2"
          >
            Privacy &amp; POPIA
          </Link>
        </div>
      </aside>

      <div className="md:pl-[17.5rem]">
        {/* Mobile header — floating glass pill */}
        <header className="sticky top-0 z-40 px-3 pt-2 md:hidden" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
          <div className="glass-chrome flex items-center justify-between gap-2 rounded-[22px] border border-line py-2 pl-3 pr-2">
            <Logo />
            <div className="flex items-center gap-0.5">
              {!online ? (
                <span className="chip border-line bg-[#ffc83d] text-[#17130f]" title="Offline — still saving on this device">
                  <WifiOff size={13} /> Offline
                </span>
              ) : null}
              <button onClick={toggleTheme} className="btn btn-ghost btn-icon" aria-label="Toggle dark mode">
                <Moon size={19} className="dark:hidden" />
                <Sun size={19} className="hidden dark:block" />
              </button>
              <Link
                href="/settings"
                className="btn btn-ghost btn-icon"
                aria-label="Settings"
                aria-current={pathname === "/settings" ? "page" : undefined}
              >
                <Settings size={19} />
              </Link>
            </div>
          </div>
        </header>

        {!online ? (
          <div className="pointer-events-none fixed left-1/2 top-4 z-50 hidden -translate-x-1/2 md:block">
            <div className="glass-chrome flex items-center gap-2 rounded-full border border-line px-4 py-2 text-xs font-bold">
              <WifiOff size={14} /> You&apos;re offline — keep logging. Kiff saves on this device and syncs when you&apos;re back.
            </div>
          </div>
        ) : null}

        <main
          id="main-content"
          className="mx-auto w-full max-w-5xl px-4 pb-32 pt-4 md:px-8 md:pb-14 md:pt-7"
          style={{ paddingBottom: "calc(7.5rem + env(safe-area-inset-bottom))" }}
        >
          {storageError ? (
            <div
              role="alert"
              data-testid="storage-warning"
              className="mb-4 flex flex-col gap-2 rounded-2xl border border-line bg-[#ffe6b0] p-3.5 text-[#17130f] shadow-[inset_0_1px_0_0_var(--glass-hi)] sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="flex items-start gap-2 text-sm font-semibold leading-snug">
                <AlertTriangle size={18} className="mt-0.5 flex-none" />
                <span>
                  <span className="font-extrabold">{storageErrorKind === "read" ? "Local data not loaded. " : "Not saved on this device. "}</span>
                  {storageError}
                </span>
              </p>
              <button type="button" className="btn btn-primary btn-sm flex-none" onClick={() => void retryStorage()} data-testid="storage-retry">
                Retry
              </button>
            </div>
          ) : null}
          <div key={pathname} className="animate-page-in">
            {children}
          </div>
          <div className="md:hidden" aria-hidden />
        </main>
      </div>

      {/* Mobile bottom dock — floating glass bar */}
      <nav
        className="fixed inset-x-3 z-40 md:hidden"
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        aria-label="Main"
      >
        <div className="glass-chrome grid grid-cols-5 gap-0.5 rounded-[26px] border border-line p-1.5">
          {PRIMARY.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[18px] px-0.5 py-1 text-[10.5px] font-extrabold leading-none tracking-tight transition-colors ${
                  active ? "text-ink" : "text-muted"
                }`}
              >
                <span
                  className={`flex h-8 w-11 items-center justify-center rounded-[13px] border transition-all duration-200 ${
                    active
                      ? "border-line bg-[#ff5a36] text-[#17130f] shadow-[0_4px_12px_-6px_var(--shadow-soft)]"
                      : "border-transparent"
                  }`}
                >
                  <Icon size={19} strokeWidth={2.4} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <Toast />
      <Confetti />
      <Onboarding />
    </div>
  );
}
