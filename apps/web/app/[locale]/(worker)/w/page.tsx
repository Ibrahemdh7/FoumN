import { getTranslations } from "next-intl/server";
import { StatusBadge } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getWorkerTasks } from "@/lib/dev-data";
import { Link } from "@/i18n/navigation";

/** مهامي — اليوم / غداً, big targets, one tap into the step flow (spec U9). */
export default async function WorkerTodayPage() {
  const active = await requireRole("worker");
  const t = await getTranslations("worker.today");

  // TODO(M1): withRole("worker", ...) query against turnover_tasks by assigned_worker_id.
  const tasks = await getWorkerTasks(active.scopeId ?? "dev-worker");
  const today = tasks.filter((task) => task.dayLabel === "today");
  const tomorrow = tasks.filter((task) => task.dayLabel === "tomorrow");

  return (
    <div className="flex flex-col gap-6">
      <TaskList titleKey="todayTitle" tasks={today} t={t} />
      <TaskList titleKey="tomorrowTitle" tasks={tomorrow} t={t} />
    </div>
  );
}

function TaskList({
  titleKey,
  tasks,
  t,
}: {
  titleKey: "todayTitle" | "tomorrowTitle";
  tasks: Awaited<ReturnType<typeof getWorkerTasks>>;
  t: Awaited<ReturnType<typeof getTranslations>>;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="font-display text-lg font-semibold text-ink">{t(titleKey)}</h1>
      {tasks.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tasks.map((task) => (
            <li key={task.id}>
              <Link
                href={`/w/${task.id}`}
                className="flex min-h-touch items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-base font-medium text-ink">
                    {task.propertyLabel}
                  </span>
                  <span className="truncate text-sm text-muted">{task.windowLabel}</span>
                </span>
                <StatusBadge status={task.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
