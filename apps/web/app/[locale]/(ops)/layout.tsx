import type { ReactNode } from "react";
import {
  AlertTriangle,
  Gauge,
  Gavel,
  Handshake,
  Package,
  CalendarClock,
  ScrollText,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { RoleNav } from "@/components/RoleNav";

/** Ops console shell — internal, dense, table-first; nav covers all seven screens from the spec's screen map. */
export default function OpsLayout({ children }: { children: ReactNode }) {
  const t = useTranslations("nav.ops");

  return (
    <div className="mx-auto flex min-h-dvh max-w-4xl flex-col pb-20">
      <main className="flex-1 px-4 py-4">{children}</main>
      <RoleNav
        items={[
          { href: "/ops", label: t("sla"), icon: Gauge },
          { href: "/ops/escalations", label: t("escalations"), icon: AlertTriangle },
          { href: "/ops/disputes", label: t("disputes"), icon: Gavel },
          { href: "/ops/partners", label: t("partners"), icon: Handshake },
          { href: "/ops/kits", label: t("kits"), icon: Package },
          { href: "/ops/blocks", label: t("blocks"), icon: CalendarClock },
          { href: "/ops/audit", label: t("audit"), icon: ScrollText },
        ]}
      />
    </div>
  );
}
