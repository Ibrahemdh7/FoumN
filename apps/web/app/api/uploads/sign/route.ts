import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/require-role";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const signRequestSchema = z.object({
  taskId: z.string().min(1),
  phase: z.enum(["before", "after", "issue", "kit", "linen"]),
  room: z.string().max(100).optional(),
  contentType: z.string().min(1).max(100),
});

/**
 * Issues a short-lived Supabase Storage signed upload URL for one task
 * photo — spec §07: "روابط S3 موقّعة مسبقاً قصيرة العمر للرفع... تُصدر من
 * الـ API بعد التحقق من صلاحية المهمة" (.env.example: storage moved to
 * self-hosted Supabase Storage, S3-compatible, so the interface — a URL
 * the client PUTs the photo blob straight to — is unchanged from the
 * spec's own S3 wording). Called by src/lib/upload-queue.ts's flush,
 * never at the moment a photo is captured.
 *
 * Uses the service-role admin client (bypasses RLS/storage policies by
 * design — Storage has no per-row RLS equivalent for signed uploads) —
 * safe only because the ownership check below runs first.
 *
 * TODO(M1): the ownership check below only confirms the caller is a
 * signed-in worker; it does not yet confirm `taskId` is actually assigned
 * to `active.scopeId` (workers.id). Add
 * `withRole("worker", active.userId, active.scopeId, tx => tx.select().from(turnoverTasks)
 *   .where(and(eq(id, taskId), eq(assignedWorkerId, active.scopeId))))`
 * and 404 on no match before signing, once `turnover_tasks` exists.
 */
export async function POST(request: Request): Promise<Response> {
  const active = await requireRole("worker");

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = signRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  // TODO(M1): verify `parsed.data.taskId` belongs to `active.scopeId` — see doc comment above.
  void active;

  const { taskId, phase, room } = parsed.data;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;
  if (!bucket) {
    return NextResponse.json({ error: "storage_misconfigured" }, { status: 500 });
  }

  const path = [
    "tasks",
    taskId,
    phase,
    room ? `${room}-${Date.now()}.jpg` : `${Date.now()}.jpg`,
  ].join("/");

  const { data, error } = await getSupabaseAdminClient()
    .storage.from(bucket)
    .createSignedUploadUrl(path);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "sign_failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    uploadUrl: data.signedUrl,
    path: data.path,
    token: data.token,
  });
}
