import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Sans_Arabic, Readex_Pro } from "next/font/google";
import { common, meta } from "@/content";
import { MotionProvider } from "@/components/ui/MotionProvider";
import "./globals.css";

/**
 * Fonts, per CONTRACT.md / FOUMN-SPEC.txt §08: IBM Plex Sans Arabic for UI
 * (ar+latin), Readex Pro for display/headings. The landing page doesn't
 * need Noto Naskh Arabic or IBM Plex Mono (no Urdu copy, no numeric tables
 * beyond simple prices) — @foumn/ui/styles/tokens.css falls back to
 * `system-ui`/`sans-serif` for those font-family tokens if anything ever
 * references them here.
 */
const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans-arabic",
  display: "swap",
});

const readexPro = Readex_Pro({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-readex-pro",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://foumn.sa";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B7A85",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: meta.title,
  description: meta.description,
  openGraph: {
    title: meta.title,
    description: meta.description,
    url: siteUrl,
    siteName: "فوم ان FoumN",
    locale: "ar_SA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: meta.title,
    description: meta.description,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${ibmPlexSansArabic.variable} ${readexPro.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-bg font-sans text-ink antialiased">
        {/* Keyboard users jump straight past the sticky nav. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
        >
          {common.skipToContent}
        </a>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
