import type { ReactNode } from "react";
import { CalendarDays, Home, MoreHorizontal, Receipt, Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { RoleNav } from "@/components/RoleNav";

/** Host portal shell — bottom nav: اليوم / الوحدات / التقويم / الفواتير / المزيد. */
export default function HostLayout({ children }: { children: ReactNode }) {
  const t = useTranslations("nav.host");

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col pb-20">
      <main className="flex-1 px-4 py-4">{children}</main>
      <RoleNav
        items={[
          { href: "/", label: t("today"), icon: Home },
          { href: "/properties", label: t("properties"), icon: Building2 },
          { href: "/calendar", label: t("calendar"), icon: CalendarDays },
          { href: "/invoices", label: t("invoices"), icon: Receipt },
          { href: "/settings", label: t("more"), icon: MoreHorizontal },
        ]}
      />
    </div>
  );
}
