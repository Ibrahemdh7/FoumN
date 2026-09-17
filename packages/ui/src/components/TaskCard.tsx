import type { HTMLAttributes, ReactNode } from "react";
import { PackageCheck, UserRound } from "lucide-react";
import { cn } from "../lib/cn";
import type { KitTier, TaskStatus } from "../lib/types";
import { Card, CardBody, CardHeader } from "./Card";
import { ProgressBar } from "./ProgressBar";
import { StatusBadge } from "./StatusBadge";

export interface TaskCardWorker {
  name: string;
  partnerName?: string;
}

export interface TaskCardChecklist {
  done: number;
  total: number;
}

export interface TaskCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** e.g. "شقة 3 — العزيزية" */
  propertyLabel: string;
  district: string;
  status: TaskStatus;
  /** Formatted turnover window, e.g. "12:00 – 4:00 م". */
  window: string;
  worker?: TaskCardWorker | null;
  checklist?: TaskCardChecklist | null;
  kitTier?: KitTier;
  /** Extra footer content — action buttons, timestamps, etc. */
  footer?: ReactNode;
}

const KIT_LABEL: Record<Exclude<KitTier, "none">, string> = {
  basic: "حقيبة أساسية",
  extended: "حقيبة موسّعة",
};

/**
 * TaskCard — the one task card shared by host, partner and ops screens
 * (spec: "بطاقة المهمة... مكوّنات مشتركة بين الواجهات الأربع"). Property,
 * district, window, status, assigned worker, checklist progress and kit
 * indicator all in one place so the three surfaces never drift.
 */
export function TaskCard({
  propertyLabel,
  district,
  status,
  window,
  worker,
  checklist,
  kitTier = "none",
  footer,
  className,
  ...props
}: TaskCardProps) {
  return (
    <Card className={cn("w-full", className)} {...props}>
      <CardHeader>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium text-ink">{propertyLabel}</span>
          <span className="truncate text-xs text-muted">{district}</span>
        </span>
        <StatusBadge status={status} />
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <span className="text-sm text-muted">{window}</span>

        {worker ? (
          <span className="inline-flex items-center gap-2 text-sm text-ink">
            <UserRound aria-hidden="true" className="size-4 shrink-0 text-muted" />
            <span className="truncate">
              {worker.name}
              {worker.partnerName ? (
                <span className="text-muted"> · {worker.partnerName}</span>
              ) : null}
            </span>
          </span>
        ) : null}

        {checklist ? (
          <ProgressBar label="قائمة التحقق" value={checklist.done} max={checklist.total} />
        ) : null}

        {kitTier !== "none" ? (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-kit-soft px-2.5 py-1 text-xs font-medium text-kit-text">
            <PackageCheck aria-hidden="true" className="size-3.5" />
            {KIT_LABEL[kitTier]}
          </span>
        ) : null}

        {footer ? <div className="pt-1">{footer}</div> : null}
      </CardBody>
    </Card>
  );
}
