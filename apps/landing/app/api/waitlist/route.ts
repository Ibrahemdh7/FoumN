import { NextResponse, type NextRequest } from "next/server";
import { mkdir, appendFile } from "node:fs/promises";
import path from "node:path";
import { waitlistSchema } from "@/lib/waitlist-schema";

/**
 * POST /api/waitlist — collects landing-page waitlist signups.
 *
 * TODO(M1): this writes to a local JSON-lines file instead of a real
 * database. Replace the `appendFile` call below with an insert into a
 * `waitlist_signups` table (Postgres/Supabase, per CONTRACT.md's stack
 * change) once @foumn/db exposes one — apps/landing has no dependency on
 * @foumn/db today, so that wiring is intentionally left for whoever owns
 * that package/migration.
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "waitlist.jsonl");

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
      { ok: false, error: "validation_failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const entry = {
    ...parsed.data,
    submittedAt: new Date().toISOString(),
  };

  // TODO(M1): replace with pino once this moves to @foumn/db (matches
  // CONTRACT.md's pinned logger) — console output is the interim audit trail.
  console.log("[waitlist] new signup", entry);

  try {
    await mkdir(DATA_DIR, { recursive: true });
    await appendFile(DATA_FILE, `${JSON.stringify(entry)}\n`, "utf8");
  } catch (error) {
    // Local persistence failing (read-only filesystem, e.g. some
    // deployment targets) shouldn't hide a valid, logged signup from the
    // person who submitted it — TODO(M1) makes this durable regardless.
    console.error("[waitlist] failed to persist signup locally", error);
  }

  return NextResponse.json({ ok: true });
}
