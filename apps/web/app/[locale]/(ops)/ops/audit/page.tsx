import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/require-role";
import { getOpsAuditLog } from "@/lib/dev-data";

/** سجل التدقيق — every manual ops edit, with actor + reason (spec §07: "الأمان والامتثال"). */
export default async function OpsAuditPage() {
  await requireRole("ops");
  const t = await getTranslations("ops.audit");

  // TODO(M1): withOps query against audit_log, newest first.
  const entries = await getOpsAuditLog();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-1 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-ink">{entry.actorLabel}</span>
              <span className="text-xs text-muted">{entry.at}</span>
            </div>
            <span className="font-mono text-xs text-muted">{entry.tableLabel}</span>
            <span className="text-sm text-ink">{entry.reason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
