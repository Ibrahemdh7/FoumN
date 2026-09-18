import { getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getHostProperties } from "@/lib/dev-data";
import { Link } from "@/i18n/navigation";

/** الوحدات — every unit the host manages, linking to its settings screen. */
export default async function PropertiesPage() {
  const active = await requireRole("host_owner");
  const t = await getTranslations("host.properties");

  // TODO(M1): withRole("host_owner", ...) query against `properties`.
  const properties = await getHostProperties(active.scopeId ?? "dev-org");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <ul className="flex flex-col gap-3">
        {properties.map((property) => (
          <li key={property.id}>
            <Link href={`/properties/${property.id}`} className="block">
              <Card>
                <CardHeader>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium text-ink">
                      {property.label}
                    </span>
                    <span className="truncate text-xs text-muted">{property.district}</span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-accent-text">
                    {t(`unitType.${property.unitType}`)}
                  </span>
                </CardHeader>
                <CardBody className="flex flex-col gap-1 text-sm text-muted">
                  <span>
                    {t("partner")}: {property.primaryPartnerName}
                  </span>
                  <span>{property.nextTaskLabel}</span>
                </CardBody>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
