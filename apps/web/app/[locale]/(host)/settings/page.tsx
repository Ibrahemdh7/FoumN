import { getTranslations } from "next-intl/server";
import { Card, CardBody } from "@foumn/ui";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/lib/require-role";

/**
 * الإعدادات والفريق — "المزيد" tab: team management, billing card, VAT
 * number, manual-cleaning request and "الضيف غادر" (spec §08 screens map).
 * Kept as a links index; each destination gets its own screen in M2.
 */
export default async function HostSettingsPage() {
  await requireRole("host_owner");
  const t = await getTranslations("host.settings");

  const links = [
    { href: "/settings/team", label: t("team") },
    { href: "/settings/billing", label: t("billing") },
    { href: "/settings/manual-request", label: t("manualRequest") },
  ];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <ul className="flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.href}>
            <Card>
              <CardBody>
                {/* TODO(M2): these sub-screens are not yet implemented — this
                    index establishes the destinations per the screen map. */}
                <Link href={link.href} className="block text-sm font-medium text-ink">
                  {link.label}
                </Link>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
