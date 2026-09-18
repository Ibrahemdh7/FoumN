import { getTranslations } from "next-intl/server";
import { Card, CardBody, CardHeader } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getPartnerPayouts } from "@/lib/dev-data";

/** التحويلات الأسبوعية — weekly payout statements (spec U11: "كشف التحويل يطابق المهام المعتمدة حصراً"). */
export default async function PartnerPayoutsPage() {
  const active = await requireRole("partner_admin");
  const t = await getTranslations("partner.payouts");

  // TODO(M1): withRole query against `partner_payouts` for this partner.
  const payouts = await getPartnerPayouts(active.scopeId ?? "dev-partner");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <ul className="flex flex-col gap-3">
        {payouts.map((payout) => (
          <li key={payout.id}>
            <Card>
              <CardHeader>
                <span className="text-sm font-medium text-ink">{payout.periodLabel}</span>
                <span className="text-xs font-medium text-accent-text">
                  {payout.paidAt ? t("paid") : t("pending")}
                </span>
              </CardHeader>
              <CardBody className="flex items-center justify-between text-sm">
                <span className="text-muted">{t("tasksCount", { count: payout.tasksCount })}</span>
                <span className="font-mono text-ink">
                  {t("amount", { amount: (payout.amountHalalas / 100).toFixed(2) })}
                </span>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
