import { notFound } from "next/navigation";
import { requireRole } from "@/lib/require-role";
import { getWorkerTask } from "@/lib/dev-data";
import { WorkerTaskFlow } from "@/components/worker/WorkerTaskFlow";

export default async function WorkerTaskPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  await requireRole("worker");
  const { taskId } = await params;

  // TODO(M1): withRole("worker", ...) query joining turnover_tasks +
  // checklist_results (with property checklist_overrides applied) by id,
  // scoped to assigned_worker_id = the caller's worker row.
  const task = await getWorkerTask(taskId);
  if (!task) notFound();

  return <WorkerTaskFlow task={task} />;
}
