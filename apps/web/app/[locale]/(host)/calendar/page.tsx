import { getTranslations } from "next-intl/server";
import { StatusBadge } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getHostToday } from "@/lib/dev-data";

/**
 * التقويم — weekly view of turnover windows across the host's units.
 * Uses the same "اليوم" data source for now (see TODO below); a real
 * implementation ranges over the full week's `turnover_tasks`.
 */
export default async function CalendarPage() {
  const active = await requireRole("host_owner");
  const t = await getTranslations("host.calendar");

  // TODO(M1): withRole query across the current week's turnover_tasks,
  // grouped by day — today's tasks stand in for now.
  const today = await getHostToday(active.scopeId ?? "dev-org");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full text-start text-sm">
          <thead className="bg-surface-2 text-xs text-muted">
            <tr>
              <th className="px-3 py-2 text-start font-medium">{t("property")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("window")}</th>
              <th className="px-3 py-2 text-start font-medium">{t("status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {today.tasks.map((task) => (
              <tr key={task.id}>
                <td className="px-3 py-2 text-ink">{task.propertyLabel}</td>
                <td className="px-3 py-2 text-muted">{task.windowLabel}</td>
                <td className="px-3 py-2">
                  <StatusBadge status={task.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
