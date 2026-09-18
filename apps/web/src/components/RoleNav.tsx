"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@foumn/ui";
import { Link, usePathname } from "@/i18n/navigation";

export interface RoleNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Bottom tab bar shared by the host/partner/ops shells (worker uses a
 * single-screen flow instead — see (worker)/layout.tsx). Fixed to the
 * bottom of the viewport so the primary destinations stay reachable
 * one-handed, mirroring the wireframe's "اليوم الوحدات التقويم الفواتير
 * المزيد" bar (FOUMN-SPEC.txt "نماذج الشاشات").
 */
export function RoleNav({ items }: { items: RoleNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="التنقّل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-2xl items-stretch justify-between">
        {items.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-touch flex-col items-center justify-center gap-0.5 px-1 py-2 text-xs font-medium",
                  active ? "text-accent-text" : "text-muted",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
