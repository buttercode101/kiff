import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, CloudOff, Download, Lock, ShieldCheck, Trash2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy & POPIA",
  description: "How Kiff handles your health data: local-first, POPIA-minded, no ads, no selling, cloud sync only if you opt in.",
};

function Block({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="flex items-center gap-2.5 font-display text-xl font-extrabold leading-tight">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line/70 bg-card" aria-hidden>
          {icon}
        </span>
        {title}
      </h2>
      <div className="muted mt-3 space-y-2.5 text-sm font-medium leading-relaxed sm:text-[0.95rem]">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/settings" className="btn btn-ghost btn-sm -ml-2 mb-3">
        <ArrowLeft size={16} /> Back to Settings
      </Link>

      <div className="accent-ocean mb-4 p-5 sm:p-6">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em]">Privacy note · POPIA-minded</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-[1.05] sm:text-4xl">Your health data is yours. Full stop.</h1>
        <p className="mt-2 max-w-2xl text-sm font-semibold sm:text-base">
          The short version: Kiff keeps your logs on your device, has no ads or trackers, never sells anything about you, and only stores a cloud backup if
          accounts are switched on and you choose to create one.
        </p>
      </div>

      <div className="stagger space-y-4">
        <Block icon={<CloudOff size={19} />} title="Guest mode = local-first">
          <p>
            If you never create an account, nothing you log leaves your device — with one optional exception: if you tap the mic for voice typing, your browser&apos;s
            speech recognition may send audio to its speech service to transcribe it (Kiff asks for your consent first and requests on-device recognition where
            supported). Food logs, weights, blood-pressure readings, water logs, custom foods, favourites and settings live in this browser&apos;s own database
            (IndexedDB), and the app works offline once it has loaded.
          </p>
          <p>
            That also means: clearing this browser&apos;s site data, using private browsing, or switching phones will make guest data disappear. Export a JSON backup
            in Settings if you want a copy, or use an account for automatic backup.
          </p>
        </Block>

        <Block icon={<ShieldCheck size={19} />} title="What Kiff stores, and why">
          <div className="overflow-x-auto rounded-2xl border border-line/70">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead className="bg-chip text-xs font-extrabold uppercase tracking-wider text-ink">
                <tr>
                  <th className="px-3 py-2.5">Data</th>
                  <th className="px-3 py-2.5">Where</th>
                  <th className="px-3 py-2.5">Why</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/15 font-medium">
                <tr>
                  <td className="px-3 py-2.5 font-bold text-ink">Food, weight, BP, water logs; targets; custom foods; favourites; unlock flags</td>
                  <td className="px-3 py-2.5">This device (IndexedDB)</td>
                  <td className="px-3 py-2.5">So Kiff works and remembers your stuff — even offline.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold text-ink">Email, display name, salted password hash</td>
                  <td className="px-3 py-2.5">Server — only if accounts are enabled and you sign up</td>
                  <td className="px-3 py-2.5">To sign you in and keep other people out of your backup.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold text-ink">One snapshot of your logs and settings</td>
                  <td className="px-3 py-2.5">Server — only if you create an account</td>
                  <td className="px-3 py-2.5">To restore and merge your data across devices.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold text-ink">Session cookie (<code className="rounded bg-chip px-1 py-0.5 text-xs">kiff_session</code>)</td>
                  <td className="px-3 py-2.5">Your browser — only when signed in</td>
                  <td className="px-3 py-2.5">Keeps you signed in. It is httpOnly, SameSite=Lax and expires after 30 days.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold text-ink">Voice audio (only if you tap the mic and consent)</td>
                  <td className="px-3 py-2.5">Your browser&apos;s speech service — on-device where supported, otherwise a remote service</td>
                  <td className="px-3 py-2.5">To turn speech into text. Kiff never receives or stores the audio; only the transcript lands in the quick-log box.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold text-ink">Barcode digits you choose to look up</td>
                  <td className="px-3 py-2.5">Sent to Kiff&apos;s server → Open Food Facts</td>
                  <td className="px-3 py-2.5">Only to find product nutrition info. No health logs or account details are attached.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Kiff has no analytics, no advertising SDKs, no session replay, no social pixels and no third-party fonts or CDNs. Fonts and icons are served from Kiff itself.
          </p>
        </Block>

        <Block icon={<Lock size={19} />} title="How it's protected">
          <ul className="list-disc space-y-2 pl-5">
            <li>Passwords are hashed with scrypt and a random salt before they ever touch the database. We can&apos;t read them.</li>
            <li>Account sessions use a signed, httpOnly cookie so scripts on the page can&apos;t read it. Login and registration are rate-limited.</li>
            <li>Backups are tied to your account: the sync endpoint only ever reads or writes the signed-in user&apos;s own snapshot.</li>
            <li>Traffic is encrypted in transit (HTTPS) when you use the hosted app.</li>
            <li>CSV and JSON files, and the clinic PDF, are generated on your device and downloaded straight to you.</li>
            <li>POPIA&apos;s security safeguards (section 19) are why we keep the surface area small: fewer copies, fewer places to leak.</li>
          </ul>
        </Block>

        <Block icon={<Download size={19} />} title="Your POPIA rights, built into the app">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="text-ink">Access (section 23):</strong> export everything as JSON in Settings → Your data, or as CSVs.
            </li>
            <li>
              <strong className="text-ink">Correction (section 24):</strong> edit or delete any food log, weigh-in, BP reading or water log right in the app, and edit
              your name, targets and units in Settings.
            </li>
            <li>
              <strong className="text-ink">Deletion:</strong> delete your account in Settings and Kiff erases the server-side account, password hash and cloud backup,
              plus the local copy on that device. “Reset local data” wipes just this device.
            </li>
            <li>
              <strong className="text-ink">Objection / consent:</strong> cloud sync is opt-in and can be abandoned at any time by signing out or deleting your account.
              Guest mode never needs consent because nothing is sent anywhere.
            </li>
          </ul>
          <p>
            For a formal access or deletion request, use the delete-account and export buttons first — they are the fastest route. For anything else, contact the
            information officer listed below.
          </p>
        </Block>

        <Block icon={<Trash2 size={19} />} title="How long we keep it">
          <p>
            Local data stays on your device until you delete it, reset the app or clear your browser storage. Account data stays until you press “Delete account”, after
            which it is removed from the live database. Encrypted hosting backups may persist for a short period under the hosting provider&apos;s retention cycle, as
            with any hosted service. Kiff doesn&apos;t keep marketing profiles because it doesn&apos;t have marketing.
          </p>
        </Block>

        <Block icon={<ShieldCheck size={19} />} title="Hosting, borders and third parties">
          <p>
            The app is hosted on Vercel and, when cloud sync is switched on, stores account data in a managed PostgreSQL database (for example Neon or Supabase).
            Those providers may process data outside South Africa. By creating an account you consent to that transfer for backup purposes (POPIA section 72). If you
            stay in guest mode, your health data never crosses a border.
          </p>
          <p>
            Open Food Facts is only contacted when you look up a barcode, and receives only the barcode digits — never your logs, email or health information. Kiff is
            self-funded by being free; there are no advertisers, data brokers or affiliate partners to share with.
          </p>
        </Block>

        <Block icon={<Lock size={19} />} title="Health information & limits">
          <p>
            Food values are typical estimates and BP categories are a home-monitoring prompt, not a diagnosis. Kiff is not a medical device and does not replace a
            health worker. You control what you share: the clinic PDF and CSVs only leave your device when you download them and hand them over.
          </p>
          <p>
            Kiff is not directed at children under 13. The “tiny hands” water lock exists for shared family devices, not for collecting children&apos;s data. If a
            child uses Kiff, a parent or guardian should manage it.
          </p>
          <p>
            This note is written in plain language to explain how Kiff approaches POPIA. It is not legal advice or a formal compliance certificate.
          </p>
        </Block>

        <section className="card-flat border-dashed p-4 sm:p-5">
          <h2 className="font-display text-lg font-extrabold">Questions or requests</h2>
          <p className="muted mt-1 text-sm font-medium">
            Information officer: the Kiff maintainer ·{" "}
            <a className="inline-flex min-h-9 items-center font-bold underline decoration-2 underline-offset-2" href="mailto:privacy@kiff.health">
              privacy@kiff.health
            </a>{" "}
            · or open an issue on the GitHub repository. We aim to respond within 30 days, as POPIA expects.
          </p>
          <p className="muted mt-2 text-xs font-semibold">Last updated: 30 December 2026 · Kiff v1.0.0</p>
        </section>
      </div>

      <p className="muted mt-5 text-center text-xs font-semibold">
        No ads. No premium tier. No selling your data. That&apos;s the whole business model.
      </p>
    </div>
  );
}
