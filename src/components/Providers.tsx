"use client";

import { useEffect } from "react";
import { useKiff } from "@/lib/store";
import AppShell from "./AppShell";

export default function Providers({ children }: { children: React.ReactNode }) {
  const init = useKiff((s) => s.init);
  const theme = useKiff((s) => s.data.settings.theme);

  useEffect(() => {
    void init();
  }, [init]);

  // Apply theme (light / dark / system) to <html>.
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      root.classList.toggle("dark", dark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", dark ? "#14100D" : "#FFF6E9");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);

  // Register the service worker for offline use (production builds only).
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onLoad = () => {
      navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("Kiff SW registration failed", err));
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad);
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return <AppShell>{children}</AppShell>;
}
