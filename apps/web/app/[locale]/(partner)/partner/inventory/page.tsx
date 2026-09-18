import { getTranslations } from "next-intl/server";
import { AlertTriangle } from "lucide-react";
import { requireRole } from "@/lib/require-role";
import { getPartnerInventory } from "@/lib/dev-data";

/** مخزون الحقائب — on-hand vs weekly consumption, low-stock flagged (spec: "تنبيه عند الهبوط تحت استهلاك أسبوع"). */
export default async function PartnerInventoryPage() {
  const active = await requireRole("partner_admin");
  const t = await getTranslations("partner.inventory");

  // TODO(M1): withRole query against `inventory_ledger` aggregated per kit.
  const rows = await getPartnerInventory(active.scopeId ?? "dev-partner");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full text-start text-sm">
          <thead className="bg-surface-2 text-xs text-muted">
            <tr>
              <th className="px-3 py-2 text-start font-medium">{t("kit")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("onHand")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("weeklyConsumption")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {rows.map((row) => (
              <tr key={row.kitLabel}>
                <td className="px-3 py-2 text-ink">{row.kitLabel}</td>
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
