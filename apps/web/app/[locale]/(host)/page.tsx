import { getTranslations } from "next-intl/server";
import { CheckCircle2 } from "lucide-react";
import { TaskCard, WorkerCard } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getHostToday } from "@/lib/dev-data";
import { Link } from "@/i18n/navigation";

/**
 * "اليوم" — the host's single answer to "وش صار اليوم؟" (FOUMN-SPEC.txt
 * §08). Today's departures/arrivals + coverage line, one TaskCard per
 * task, and the assigned worker's card inline for the active task (spec:
 * "تخبره في شاشة واحدة أن كل مغادرة اليوم مغطاة ومن سيدخل شقته").
 */
export default async function HostTodayPage() {
  const active = await requireRole("host_owner");
  const t = await getTranslations("host.today");

  // TODO(M1): replace with `withRole("host_owner", active.userId, active.scopeId, tx => ...)`
  // querying turnover_tasks/properties for today's window once the schema
  // is migrated/seeded — see src/lib/dev-data.ts's module doc comment.
  const today = await getHostToday(active.scopeId ?? "dev-org");
  const activeTask = today.tasks.find((task) => task.status === "in_progress");

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted">{today.dateLabel}</p>
        <h1 className="font-display text-xl font-semibold text-ink">
          {t("propertiesCount", { count: today.propertiesCount })}
        </h1>
      </header>

      <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3">
        <CheckCircle2
          aria-hidden="true"
          className={today.allCovered ? "size-5 text-status-done" : "size-5 text-status-needs-attention"}
        />
        <p className="text-sm text-ink">
          {t("coverageSummary", {
            departures: today.departuresCount,
            arrivals: today.arrivalsCount,
          })}
          {today.allCovered ? ` · ${t("allCovered")}` : ""}
        </p>
      </div>

      {activeTask?.worker ? (
        <WorkerCard
          name={activeTask.worker.name}
          partnerName={activeTask.worker.partnerName ?? ""}
          verified={activeTask.worker.verified}
        />
      ) : null}

      <ul className="flex flex-col gap-3">
        {today.tasks.map((task) => (
          <li key={task.id}>
            <Link href={`/tasks/${task.id}`} className="block">
              <TaskCard
                propertyLabel={task.propertyLabel}
                district={task.district}
                status={task.status}
                window={task.windowLabel}
                worker={task.worker}
                checklist={task.checklist}
                kitTier={task.kitTier}
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
