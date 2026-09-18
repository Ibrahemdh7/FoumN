import type { ReactNode } from "react";
import { LayoutDashboard, Users, Package, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { RoleNav } from "@/components/RoleNav";

/** Partner board shell — nav: اللوحة / العمّال / المخزون / التحويلات. */
export default function PartnerLayout({ children }: { children: ReactNode }) {
  const t = useTranslations("nav.partner");

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col pb-20">
      <main className="flex-1 px-4 py-4">{children}</main>
      <RoleNav
        items={[
          { href: "/partner", label: t("board"), icon: LayoutDashboard },
          { href: "/partner/workers", label: t("workers"), icon: Users },
          { href: "/partner/inventory", label: t("inventory"), icon: Package },
          { href: "/partner/payouts", label: t("payouts"), icon: Wallet },
        ]}
      />
    </div>
  );
}
