import { NextResponse, type NextRequest } from "next/server";
import { waitlistSchema } from "@/lib/waitlist-schema";
import { saveWaitlistSignup } from "@/lib/waitlist-store";

/**
 * POST /api/waitlist — collects landing-page waitlist signups.
 *
 * This route is **live in production** (https://foumn-landing-4r9gql.cranl.net)
 * and is the page's only purpose, so three earlier behaviours are gone for
 * good — do not reintroduce them:
 *
 *  ⟨`wl-01`⟩ it appended to `.data/waitlist.jsonl` on the container disk.
 *            CranL Applications has no persistent disks, so every deploy
 *            deleted every signup. Storage now lives behind
 *            `@/lib/waitlist-store` (Supabase over PostgREST).
 *  ⟨`wl-02`⟩ it `console.log`ed the full name and Saudi mobile number, which
 *            turned CranL's platform logs into an unintended personal-data
 *            store. Nothing here logs anything that identifies a person.
 *  ⟨`wl-03`⟩ it answered `{ ok: true }` even when persistence failed, so the
 *            visitor saw a green success screen while the row went nowhere.
 *            The store's result now decides the status code.
 */

// Service-role credentials are read at request time; keep this on Node and
// out of any static/edge evaluation.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const parsed = waitlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "validation_failed",
        // Path + message only. Zod issues can carry the raw input back, and
        // the client already holds its own data — no reason to mirror it.
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path,
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const result = await saveWaitlistSignup(parsed.data);

  if (result.ok) {
    // Stored (inserted, or already present from an earlier submission).
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  // ⟨`wl-03`⟩ Nothing was stored ⇒ nothing claims success. The store has
  // already written a shape-only line to stderr saying why.
  if (result.reason === "rejected") {
    return NextResponse.json({ ok: false, error: "storage_rejected" }, { status: 502 });
  }

  // `not_configured` (env vars absent) and `unreachable` are both "try again
  // later" from the visitor's side — and both are loud in the logs.
  return NextResponse.json({ ok: false, error: "storage_unavailable" }, { status: 503 });
}
