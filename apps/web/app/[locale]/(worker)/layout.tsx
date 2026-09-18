import type { ReactNode } from "react";
import { WorkerLangSwitch } from "@/components/worker/WorkerLangSwitch";

/**
 * Worker PWA shell — single-flow screens (no bottom nav; spec §08: "خطوة
 * واحدة في كل شاشة"), big touch targets, header limited to the language
 * switch (worker app is trilingual, spec: "عربي وإنجليزي وأردو للعامل").
 */
export default function WorkerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="font-display text-base font-semibold text-ink">FoumN</span>
        <WorkerLangSwitch />
      </header>
      <main className="flex-1 px-4 py-4">{children}</main>
    </div>
  );
}
