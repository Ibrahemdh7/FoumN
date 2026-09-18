import { getTranslations } from "next-intl/server";
import { AlertTriangle } from "lucide-react";
import { StatusBadge, WorkerCard } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getOpsSlaBoard } from "@/lib/dev-data";
import { Link } from "@/i18n/navigation";

const RISK_ORDER = { late: 0, at_risk: 1, on_track: 2 } as const;

/**
 * لوحة SLA بالتنبؤ — every active task ranked by predicted risk (spec:
 * "بلا قبول، بلا «في الطريق»، لم تبدأ، بانتظار رفع"). Ops's own screen map
 * entry, built first per spec §09 role plan ("لوحة العمليات... تُبنى
 * مبكراً... لأن التجربة تُدار منها من أول مهمة حقيقية").
 */
export default async function OpsSlaBoardPage() {
  await requireRole("ops");
  const t = await getTranslations("ops.sla");

  // TODO(M1): withOps query joining turnover_tasks + task_events, ranked
  // by @foumn/core's dispatch prediction (now + travel + duration vs window_end).
  const rows = (await getOpsSlaBoard()).sort((a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold text-ink">{t("title")}</h1>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              href={`/ops/escalations`}
              className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-ink">
                    {row.propertyLabel}
                  </span>
                  <span className="truncate text-xs text-muted">{row.partnerName}</span>
                </span>
                <StatusBadge status={row.status} />
              </div>
              <span className="text-sm text-muted">{row.windowLabel}</span>
              {row.risk !== "on_track" ? (
                <span className="flex items-center gap-1.5 text-xs font-medium text-status-failed-text">
                  <AlertTriangle aria-hidden="true" className="size-3.5" />
                  {t(`risk.${row.risk}`)}
                </span>
              ) : null}
              {row.worker ? (
                <WorkerCard name={row.worker.name} partnerName={row.worker.partnerName ?? ""} />
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
