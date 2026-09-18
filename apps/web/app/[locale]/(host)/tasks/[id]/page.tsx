import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PhotoGrid, ProgressBar, StatusBadge, WorkerCard } from "@foumn/ui";
import { requireRole } from "@/lib/require-role";
import { getHostTask } from "@/lib/dev-data";
import { DisputeAction } from "@/components/host/DisputeAction";

/**
 * المهمة → التقرير — opens on before/after photos side by side, then the
 * checklist, then linen + kit, then notes, then the "اعتراض" action (spec
 * §08 "الدليل قبل الرأي": "تقرير المهمة يفتح على صور قبل/بعد جنباً إلى
 * جنب، ثم قائمة التحقق، ثم الملاءات والحقيبة، وأخيراً الملاحظات").
 */
export default async function TaskReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("host_owner");
  const { id } = await params;
  const t = await getTranslations("host.taskReport");

  // TODO(M1): withRole query joining turnover_tasks + task_photos +
  // checklist_results + task_kit_usage by task id.
  const task = await getHostTask(id);
  if (!task) notFound();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">{task.propertyLabel}</h1>
          <p className="text-sm text-muted">{task.windowLabel}</p>
        </div>
        <StatusBadge status={task.status} />
      </header>

      <WorkerCard
        name={task.worker.name}
        partnerName={task.worker.partnerName}
        verified={task.worker.verified}
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-ink">{t("beforeAfter")}</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted">{t("before")}</p>
            <PhotoGrid slots={task.beforePhotos} />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted">{t("after")}</p>
            <PhotoGrid slots={task.afterPhotos} />
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-ink">{t("checklist")}</h2>
        {task.checklist.map((group) => (
          <div key={group.room} className="flex flex-col gap-1.5">
            <ProgressBar label={group.room} value={group.done} max={group.total} />
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-4 text-sm">
        <h2 className="text-sm font-semibold text-ink">{t("linenAndKit")}</h2>
        <p className="text-muted">{t("linenSetsUsed", { count: task.linenSetsUsed })}</p>
        <p className="text-muted">
          {t("kitTier")}: {t(`kitTierOptions.${task.kitTier}`)} —{" "}
          {task.kitConfirmed ? t("kitConfirmed") : t("kitNotConfirmed")}
        </p>
      </section>

      <section className="flex flex-col gap-1">
        <h2 className="text-sm font-semibold text-ink">{t("notes")}</h2>
        <p className="text-sm text-muted">{task.notes ?? t("noNotes")}</p>
      </section>

      <section className="flex flex-col gap-2 border-t border-line pt-4">
        <p className="text-xs text-muted">{t("disputeWindow", { window: task.disputeOpenUntil })}</p>
        <DisputeAction taskId={task.id} />
      </section>
    </div>
  );
}
