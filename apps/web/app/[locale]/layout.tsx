import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import {
  IBM_Plex_Sans_Arabic,
  IBM_Plex_Mono,
  Noto_Naskh_Arabic,
  Readex_Pro,
} from "next/font/google";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing, directionForLocale, type AppLocale } from "@/i18n/routing";
import "../globals.css";

/**
 * Fonts, per CONTRACT.md / FOUMN-SPEC.txt §08 "نظام التصميم المختصر":
 * IBM Plex Sans Arabic (UI, ar+latin), Readex Pro (display/headings),
 * Noto Naskh Arabic (Urdu — naskh, not nastaliq: "لا نستعليق كثيف يُقصّ في
 * الصفوف الصغيرة"), IBM Plex Mono (numbers/code, per @foumn/ui tokens.css's
 * `--font-mono`). Each exposes a CSS variable that @foumn/ui/styles/tokens.css
 * already references (`--font-ibm-plex-sans-arabic` etc.) — do not rename
 * the `variable` values below without updating that file too.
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

const notoNaskhArabic = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-naskh-arabic",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B7A85",
};

export const metadata: Metadata = {
  title: "FoumN — فوم ان",
  description: "طبقة تشغيل الدوران للشقق المفروشة",
  manifest: "/manifest.webmanifest",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Enables static rendering for this request's locale (next-intl).
  setRequestLocale(locale);

  const messages = await getMessages();
  const dir = directionForLocale(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${ibmPlexSansArabic.variable} ${readexPro.variable} ${notoNaskhArabic.variable} ${ibmPlexMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-bg font-sans text-ink antialiased">
        <NextIntlClientProvider locale={locale as AppLocale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
