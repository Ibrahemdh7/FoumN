import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/require-role";
import { getOpsPartners } from "@/lib/dev-data";

/** الشركاء والتغطية والسعة بالشريحة. */
export default async function OpsPartnersPage() {
  await requireRole("ops");
  const t = await getTranslations("ops.partners");

  // TODO(M1): withOps query against partners + partner_slots (capacity per date/slot).
  const partners = await getOpsPartners();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full text-start text-sm">
          <thead className="bg-surface-2 text-xs text-muted">
            <tr>
              <th className="px-3 py-2 text-start font-medium">{t("name")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("type")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("districts")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("score")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("activeWorkers")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {partners.map((partner) => (
              <tr key={partner.id}>
                <td className="px-3 py-2 text-ink">{partner.name}</td>
                <td className="px-3 py-2 text-muted">{t(`type.${partner.type}`)}</td>
                <td className="px-3 py-2 text-muted">{partner.districts.join("، ")}</td>
                <td className="px-3 py-2 font-mono text-ink">{partner.score.toFixed(1)}</td>
                <td className="px-3 py-2 text-muted">{partner.activeWorkers}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
