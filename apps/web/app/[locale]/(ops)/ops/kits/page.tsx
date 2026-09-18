import { getTranslations } from "next-intl/server";
import { AlertTriangle } from "lucide-react";
import { requireRole } from "@/lib/require-role";
import { getOpsKits } from "@/lib/dev-data";

/** الحقائب: تسليمات وتعديلات عبر كل الشركاء. */
export default async function OpsKitsPage() {
  await requireRole("ops");
  const t = await getTranslations("ops.kits");

  // TODO(M1): withOps query against inventory_ledger aggregated per partner/kit.
  const rows = await getOpsKits();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full text-start text-sm">
          <thead className="bg-surface-2 text-xs text-muted">
            <tr>
              <th className="px-3 py-2 text-start font-medium">{t("partner")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("kit")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("onHand")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("weeklyConsumption")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {rows.map((row) => (
              <tr key={`${row.partnerName}-${row.kitLabel}`}>
                <td className="px-3 py-2 text-ink">{row.partnerName}</td>
                <td className="px-3 py-2 text-muted">{row.kitLabel}</td>
                <td className="px-3 py-2">
                  <span
                    className={
                      row.low
                        ? "inline-flex items-center gap-1 text-status-needs-attention-text"
                        : "text-ink"
                    }
                  >
                    {row.low ? <AlertTriangle aria-hidden="true" className="size-3.5" /> : null}
                    {row.onHand}
                  </span>
                </td>
                <td className="px-3 py-2 text-muted">{row.weeklyConsumption}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
