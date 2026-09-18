import { getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getPartnerWorkers } from "@/lib/dev-data";

/** العمّال — invite, language, photo (spec: "متابعة العمّال (دعوة، لغة، صورة البطاقة)"). */
export default async function PartnerWorkersPage() {
  const active = await requireRole("partner_admin");
  const t = await getTranslations("partner.workers");

  // TODO(M1): withRole query against `workers` for this partner.
  const workers = await getPartnerWorkers(active.scopeId ?? "dev-partner");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <ul className="flex flex-col gap-3">
        {workers.map((worker) => (
          <li key={worker.id}>
            <Card>
              <CardHeader>
                <span className="text-sm font-medium text-ink">{worker.name}</span>
                <span className="text-xs font-medium text-accent-text">
                  {t(`lang.${worker.lang}`)}
                </span>
              </CardHeader>
              <CardBody className="flex items-center justify-between text-sm text-muted">
                <span dir="ltr">{worker.phone}</span>
                <span>{worker.active ? t("active") : t("inactive")}</span>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
