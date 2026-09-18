"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, TaskCard } from "@foumn/ui";
import type { DevBoardTask } from "@/lib/dev-data";
import { broadcastToBackup } from "@/lib/actions/dispatch-actions";

/** One board column — مقبولة / جارية / مكتملة — sharing the same TaskCard as every other surface. */
export function BoardSection({
  titleKey,
  tasks,
}: {
  titleKey: "accepted" | "inProgress" | "completed";
  tasks: DevBoardTask[];
}) {
  const t = useTranslations("partner.board");

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-ink">
        {t(titleKey)} <span className="text-muted">{tasks.length}</span>
      </h2>
      <ul className="flex flex-col gap-3">
        {tasks.map((task) => (
          <li key={task.id}>
            <TaskCard
              propertyLabel={task.propertyLabel}
              district={task.district}
              status={task.status}
              window={task.windowLabel}
              worker={task.worker}
              checklist={task.checklist}
              kitTier={task.kitTier}
              className={task.predictedLate ? "border-status-failed" : undefined}
              footer={
                task.predictedLate ? (
                  <div className="flex flex-col gap-2 rounded-md bg-status-failed-soft p-2">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-status-failed-text">
                      <AlertTriangle aria-hidden="true" className="size-3.5" />
                      {task.predictionNote}
                    </p>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => broadcastToBackup({ taskId: task.id })}
                    >
                      {t("broadcastBackup")}
                    </Button>
                  </div>
                ) : undefined
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
