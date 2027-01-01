import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Providers from "@/components/Providers";
import Aurora from "@/components/Aurora";

const bricolage = localFont({
  src: "../../public/fonts/BricolageGrotesque.woff2",
  variable: "--font-bricolage",
  weight: "400 800",
  display: "swap",
});

const dmSans = localFont({
  src: "../../public/fonts/DMSans.woff2",
  variable: "--font-dm",
  weight: "400 800",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL;

export const metadata: Metadata = {
  metadataBase: appUrl && /^https?:\/\//.test(appUrl) ? new URL(appUrl) : undefined,
  title: {
    default: "Kiff — free SA health tracker",
    template: "%s · Kiff",
  },
  description:
    "Kiff is a free-forever South African health tracker for food (in kilojoules), weight, blood pressure and water. No ads, no premium tier, no account needed. Your data stays on your device.",
  applicationName: "Kiff",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kiff",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  keywords: ["South Africa", "health tracker", "kilojoules", "blood pressure", "weight", "water", "calorie tracker", "POPIA"],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFF6E9" },
    { media: "(prefers-color-scheme: dark)", color: "#14100D" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" suppressHydrationWarning className={`${bricolage.variable} ${dmSans.variable}`}>
      <body>
        <Aurora />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
