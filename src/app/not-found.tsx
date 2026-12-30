import Link from "next/link";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
      <div className="text-6xl" aria-hidden>
        🥴
      </div>
      <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.16em] text-tomato-deep dark:text-tomato">404 — Eish</p>
      <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">That page wandered off.</h1>
      <p className="muted mt-2 max-w-md text-sm font-medium sm:text-base">
        Maybe it went for a bunny chow. The tracker itself is still right here — nothing you logged is lost.
      </p>
      <Link href="/" className="btn btn-primary mt-5">
        <Home size={18} /> Back to Today
      </Link>
    </div>
  );
}
