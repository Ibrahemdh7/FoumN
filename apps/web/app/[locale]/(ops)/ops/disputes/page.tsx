import { getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getOpsDisputes } from "@/lib/dev-data";
import { DisputeDecision } from "@/components/ops/DisputeDecision";

/** الاعتراضات وقراراتها — spec U14: decide within 24h, billing resumes automatically. */
export default async function OpsDisputesPage() {
  await requireRole("ops");
  const t = await getTranslations("ops.disputes");

  // TODO(M1): withOps query against turnover_tasks where status = 'disputed'.
  const disputes = await getOpsDisputes();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      {disputes.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {disputes.map((dispute) => (
            <li key={dispute.id}>
              <Card>
                <CardHeader>
                  <span className="text-sm font-medium text-ink">{dispute.propertyLabel}</span>
                  <span className="text-xs text-muted">{dispute.openedAt}</span>
                </CardHeader>
                <CardBody className="flex flex-col gap-3">
                  <p className="text-sm text-ink">{dispute.reasonLabel}</p>
                  <p className="text-xs text-status-needs-attention-text">
                    {dispute.deadlineLabel}
                  </p>
                  <DisputeDecision disputeId={dispute.id} />
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
