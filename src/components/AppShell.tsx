"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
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
    <Link href="/" className="inline-flex items-center gap-2" aria-label="Kiff home">
      <span className="logo-mark" aria-hidden>
        k
      </span>
      <span className="font-display text-[1.7rem] font-extrabold leading-none tracking-tight">
        kiff<span className="text-tomato">.</span>
      </span>
    </Link>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrated = useKiff((s) => s.hydrated);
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
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6">
        <div className="flex items-center gap-2.5">
          <span className="logo-mark logo-mark-lg" aria-hidden>
            k
          </span>
          <span className="font-display text-5xl font-extrabold tracking-tight">
            kiff<span className="text-tomato">.</span>
          </span>
        </div>
        <p className="font-display text-sm font-bold uppercase tracking-[0.18em] text-muted">Opening your local stash…</p>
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
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-xl focus:border-2 focus:border-line focus:bg-card focus:px-3 focus:py-2 focus:font-display focus:text-sm focus:font-bold focus:shadow-[3px_3px_0_0_var(--shadow)]"
      >
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside className="glass-chrome fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r-2 border-line px-4 py-5 md:flex">
        <div className="px-1">
          <Logo />
          <p className="muted mt-2 text-xs font-semibold">The health tracker that doesn&apos;t want your money.</p>
        </div>
        <nav className="mt-6 flex flex-1 flex-col gap-1.5" aria-label="Main">
          {SIDEBAR.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5 font-display text-[0.98rem] font-bold transition ${
                  active
                    ? "border-[#17130f] bg-[#ffc83d] text-[#17130f] shadow-[3px_3px_0_0_var(--shadow)]"
                    : "border-transparent text-ink hover:bg-chip"
                }`}
              >
                <Icon size={19} strokeWidth={2.4} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="rounded-2xl border-2 border-dashed border-line/40 p-3">
          <p className="text-xs font-extrabold uppercase tracking-wider">Free forever</p>
          <p className="muted mt-1 text-xs font-medium leading-snug">No ads. No premium tier. No kak. Your data stays yours.</p>
          <Link href="/privacy" className="mt-2 inline-flex min-h-9 items-center gap-1 text-xs font-bold underline decoration-2 underline-offset-2">
            <ShieldCheck size={13} /> Privacy & POPIA
          </Link>
        </div>
      </aside>

      <div className="md:pl-64">
        {/* Mobile header */}
        <header className="glass-chrome safe-top sticky top-0 z-40 flex items-center justify-between gap-2 border-b-2 border-line px-4 py-2.5 md:hidden">
          <Logo />
          <div className="flex items-center gap-1.5">
            {!online ? (
              <span className="chip border-[#17130f] bg-[#ffc83d] text-[#17130f]" title="Offline — still saving on this device">
                <WifiOff size={13} /> Offline
              </span>
            ) : null}
            <button onClick={toggleTheme} className="btn btn-ghost btn-icon" aria-label="Toggle dark mode">
              <Moon size={19} className="dark:hidden" />
              <Sun size={19} className="hidden dark:block" />
            </button>
            <Link href="/settings" className="btn btn-ghost btn-icon" aria-label="Settings" aria-current={pathname === "/settings" ? "page" : undefined}>
              <Settings size={19} />
            </Link>
          </div>
        </header>

        {!online ? (
          <div className="hidden items-center justify-center gap-2 border-b-2 border-line bg-[#ffc83d] px-4 py-1.5 text-xs font-bold text-[#17130f] md:flex">
            <WifiOff size={14} /> You&apos;re offline — keep logging. Kiff saves everything on this device and syncs when you&apos;re back.
          </div>
        ) : null}

        <main id="main-content" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 md:px-8 md:pb-12 md:pt-8">
          <div key={pathname} className="animate-page-in">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav
        className="glass-chrome safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t-2 border-line px-1.5 pb-1 pt-1.5 md:hidden"
        aria-label="Main"
      >
        {PRIMARY.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-extrabold ${
                active ? "text-ink" : "text-muted"
              }`}
            >
              <span
                className={`flex h-8 w-11 items-center justify-center rounded-xl border-2 ${
                  active ? "border-[#17130f] bg-[#ff5a36] text-[#17130f] shadow-[2px_2px_0_0_var(--shadow)]" : "border-transparent"
                }`}
              >
                <Icon size={19} strokeWidth={2.4} />
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <Toast />
      <Confetti />
      <Onboarding />
    </div>
  );
}
