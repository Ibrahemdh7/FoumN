import { getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getOpsPendingBlocks } from "@/lib/dev-data";
import { BlockDecision } from "@/components/ops/BlockDecision";

/**
 * الحجوبات المعلّقة — "Not available" blocks pending host confirmation
 * that ops also has visibility into (spec: "تأكيد الحجوبات المشكوك فيها").
 */
export default async function OpsBlocksPage() {
  await requireRole("ops");
  const t = await getTranslations("ops.blocks");

  // TODO(M1): withOps query against bookings where status = 'block_pending'.
  const blocks = await getOpsPendingBlocks();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      {blocks.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {blocks.map((block) => (
            <li key={block.id}>
              <Card>
                <CardHeader>
                  <span className="text-sm font-medium text-ink">{block.propertyLabel}</span>
                  <span className="text-xs text-muted">{t(`source.${block.source}`)}</span>
                </CardHeader>
                <CardBody className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted">{block.dateRangeLabel}</span>
                  <BlockDecision blockId={block.id} />
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
