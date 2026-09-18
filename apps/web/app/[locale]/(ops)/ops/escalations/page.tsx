import { getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getOpsEscalations } from "@/lib/dev-data";

/** طابور التصعيدات وإعادة التوزيع. */
export default async function OpsEscalationsPage() {
  await requireRole("ops");
  const t = await getTranslations("ops.escalations");

  // TODO(M1): withOps query against turnover_tasks where status = 'escalated'.
  const escalations = await getOpsEscalations();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      {escalations.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {escalations.map((esc) => (
            <li key={esc.id}>
              <Card>
                <CardHeader>
                  <span className="text-sm font-medium text-ink">{esc.propertyLabel}</span>
                  <span className="text-xs text-muted">{esc.since}</span>
                </CardHeader>
                <CardBody className="text-sm text-status-failed-text">{esc.reason}</CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
