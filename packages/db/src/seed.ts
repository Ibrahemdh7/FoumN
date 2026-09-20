/**
 * Realistic Arabic seed data for local development.
 *
 * Run with `npm run seed --workspace=@foumn/db` AFTER `npm run sql --workspace=@foumn/db`
 * (the SQL functions/triggers/RLS must exist first — this script drives
 * every task through the real fn_* RPCs, exactly like the app would, so it
 * doubles as a smoke test of sql/020_functions_task_transitions.sql and
 * sql/030_triggers_turnover_engine.sql).
 *
 * Everything is written as the `ops` role (withOps) — RLS only lets `ops`
 * freely INSERT across every table; host/partner/worker rows come to life
 * later, through their own scoped requests.
 */
import { sql } from "drizzle-orm";

import { closeDb, withOps, type Tx } from "./client";
import {
  bookings,
  channelConnections,
  kitItems,
  kits,
  memberships,
  organizations,
  partnerSlots,
  partners,
  plans,
  properties,
  workers,
} from "./schema";

const ACTOR = "seed-script";
const TODAY = new Date();

/**
 * First row of a raw `tx.execute` result, or a loud failure. A seed that
 * silently proceeds on a missing row hides a broken trigger or function;
 * stopping here points straight at the SQL that did not fire.
 */
function firstRow<T>(result: unknown, what: string): T {
  const row = (result as T[])[0];
  if (!row) {
    throw new Error(`Seed failed: expected a ${what} row back, got none.`);
  }
  return row;
}

function isoDate(daysFromNow: number): string {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

async function callFn(tx: Tx, query: ReturnType<typeof sql>): Promise<void> {
  await tx.execute(query);
}

async function main() {
  console.log("[seed] starting FoumN dev seed (org: أبو فهد)...");

  // ── organization ─────────────────────────────────────────────────────
  const org = await withOps(ACTOR, async (tx) => {
    const [row] = await tx
      .insert(organizations)
      .values({
        name: "أبو فهد",
        billingMode: "per_task",
        whatsappOptInAt: new Date(),
      })
      .returning();
    if (!row) {
      throw new Error("Seed failed: expected 1 organization/partner row(s) back, got none.");
    }
    return row;
  });

  await withOps(ACTOR, async (tx) => {
    await tx.insert(memberships).values({ orgId: org.id, userId: "seed-user-abu-fahad", role: "host_owner" });
  });

  // ── partners ─────────────────────────────────────────────────────────
  const partnerNetwork = await withOps(ACTOR, async (tx) => {
    const [row] = await tx
      .insert(partners)
      .values({
        type: "network",
        name: "نقاء شبكة",
        crNumber: "7001234567",
        districts: ["العزيزية", "قربان"],
        score: "96.50",
        phone: "+966500000001",
      })
      .returning();
    if (!row) {
      throw new Error("Seed failed: expected 1 organization/partner row(s) back, got none.");
    }
    return row;
  });

  const partnerPrivate = await withOps(ACTOR, async (tx) => {
    const [row] = await tx
      .insert(partners)
      .values({
        type: "private",
        orgId: org.id,
        name: "أبو سالم خاص",
        crNumber: "7009876543",
        districts: ["قربان"],
        score: "100.00",
        phone: "+966500000002",
      })
      .returning();
    if (!row) {
      throw new Error("Seed failed: expected 1 organization/partner row(s) back, got none.");
    }
    return row;
  });

  // ── workers (ar + ur langs) ──────────────────────────────────────────
  const [workerRashid, , workerSalem] = await withOps(ACTOR, async (tx) =>
    tx
      .insert(workers)
      .values([
        {
          partnerId: partnerNetwork.id,
          phone: "+966501111111",
          lang: "ar",
          displayName: "راشد العتيبي",
          consentAt: new Date(),
        },
        {
          partnerId: partnerNetwork.id,
          phone: "+966501111112",
          lang: "ur",
          displayName: "Rashid Ali",
          consentAt: new Date(),
        },
        {
          partnerId: partnerPrivate.id,
          phone: "+966501111113",
          lang: "ar",
          displayName: "سالم الحربي",
          consentAt: new Date(),
        },
      ])
      .returning(),
  );
  if (!workerRashid || !workerSalem) {
    throw new Error("Seed failed: expected 2 worker row(s) back, got none.");
  }
  // The second row (Urdu-speaking worker) is seeded for language coverage
  // and isn't otherwise referenced below.

  await withOps(ACTOR, async (tx) => {
    const rows = Array.from({ length: 10 }, (_, i) => isoDate(i)).flatMap((date) => [
      { partnerId: partnerNetwork.id, date, slot: "12:00-16:00", capacity: 6 },
      { partnerId: partnerPrivate.id, date, slot: "12:00-16:00", capacity: 2 },
    ]);
    await tx.insert(partnerSlots).values(rows);
  });

  // ── kits ─────────────────────────────────────────────────────────────
  // ⟨price-02⟩ `priceHalalas` هنا هو **المصدر الوحيد** لسعر الحقيبة في
  // الفاتورة: `fn_price_turnover_task` (sql/030) تقرأه عبر
  // `properties.defaultKitId`، لا من `price_book`. ولهذا فرق الرقمين تحت
  // (2500 للاستوديو · 4500 للعائلية) يظهر فعلاً في سعر كل دوران — وكان
  // يضيع حين كان السعر يُقرأ من `price_book` بقيمة واحدة لكل الأنواع:
  // نقص 20.00 ر.س في كل دوران على «بيت العائلة - قربان» (3br) أدناه.
  const [kitStudio, kitFamily] = await withOps(ACTOR, async (tx) =>
    tx
      .insert(kits)
      .values([
        { name: "حقيبة استوديو / غرفة واحدة", unitType: "studio", priceHalalas: 2500 },
        { name: "حقيبة عائلية", unitType: "3br", priceHalalas: 4500 },
      ])
      .returning(),
  );
  if (!kitStudio || !kitFamily) {
    throw new Error("Seed failed: expected 2 kit row(s) back, got none.");
  }

  await withOps(ACTOR, async (tx) => {
    await tx.insert(kitItems).values([
      { kitId: kitStudio.id, name: "أكياس قمامة", quantity: 4, unit: "piece" },
      { kitId: kitStudio.id, name: "معطر جو", quantity: 1, unit: "piece" },
      { kitId: kitStudio.id, name: "مناشف يد", quantity: 2, unit: "piece" },
      { kitId: kitFamily.id, name: "أكياس قمامة", quantity: 8, unit: "piece" },
      { kitId: kitFamily.id, name: "مناشف يد", quantity: 6, unit: "piece" },
      { kitId: kitFamily.id, name: "مناشف حمام", quantity: 4, unit: "piece" },
    ]);
  });

  // ── pricing reference data ──────────────────────────────────────────
  // ⟨price-02⟩ بنية الجدول بعد حسم الدلالة: **صفّ واحد لكل نوع وحدة، ولا
  // صفّ عام إطلاقاً**. كل صفّ يحمل سعر الأساس `paygPriceHalalas` ورسومه
  // كاملةً، و`fn_price_turnover_task` (sql/030) تقرأ صفّ نوع الوحدة وحده.
  // كان هنا صفّ عام (`unitType` غير مضبوط ⇒ null) يحمل الرسوم المشتركة: وهو
  // ما لا يقرأه أحد بعد أن صار لكل نوع صفّه — فكل تعديل عليه كان يضيع بصمت.
  // `sql/030` يحذف الصفّ العام على أي قاعدة قائمة بعد ترحيل رسومه؛ وهذا
  // الملف لا يُعيد إنشاءه. تعديل رسم الاستعجال = أربعة تعديلات، تُطبَّق.
  //
  // ⚠️ `kitPriceHalalas` أدناه **لا يُقرأ في التسعير**: مصدر سعر الحقيبة
  // الوحيد هو `kits.priceHalalas` عبر `properties.defaultKitId` (سطر kits
  // أعلاه: «حقيبة عائلية» لنوع 3br بـ4500 هللة). يُكتب هنا فقط ليطابق ما
  // يزرعه `sql/030` على النسخة الحيّة — بند مفتوح: إسقاط العمود.
  //
  // الأسعار كلّها integer بالهللة و**شاملة ضريبة 15٪** (الثابت رقم 3): لا
  // تُضاف ضريبة فوقها لاحقاً، بل تُستخرَج من داخلها عند الفوترة.
  const FEES = {
    kitPriceHalalas: 2500,
    urgentFeeHalalas: 3000,
    seasonPct: "0",
    cancellationLadder: [
      { hoursBefore: 24, feePct: 0 },
      { hoursBefore: 6, feePct: 50 },
      { hoursBefore: 0, feePct: 100 },
    ],
  } as const;

  // سعر أساس الدفع-عند-الطلب لكل نوع وحدة. مرساة الاستوديو 7000 هللة
  // (70.00 ر.س) تطابق `plans.payg_price_halalas` أدناه ويثبّتها عقد
  // `openspec/changes/0003-runtime-integrity/specs/billing-and-vat/spec.md`
  // نصّاً، وما فوقها سلّم متصاعد بحجم الوحدة.
  // ⚠️ `docs/product/02-pricing.md` يذكر سلّماً أدنى (49/59/75 ر.س) وهو
  // مُعلَّم فيه صراحةً كتقدير ما-قبل-الأسبوع-صفر يُراجَع بعد W0؛ العقد أعلى
  // منه مرتبةً، فهذه الأرقام هي المعتمدة حتى يُحسم التسعير.
  const PAYG_BY_UNIT_TYPE = [
    { unitType: "studio", paygPriceHalalas: 7000 }, // 70.00 ر.س
    { unitType: "1br", paygPriceHalalas: 8000 }, //  80.00 ر.س
    { unitType: "2br", paygPriceHalalas: 9000 }, //  90.00 ر.س
    { unitType: "3br", paygPriceHalalas: 11000 }, // 110.00 ر.س
  ] as const;

  await withOps(ACTOR, async (tx) => {
    // ⚠️ إدراج مشروط لا مطلق: `sql/030` يزرع هذه الصفوف نفسها على النسخة
    // الحيّة (المُسعِّر يرفض التسعير بدونها، والبذر لا يُعاد تشغيله على نسخة
    // مأهولة)، فبذرٌ غير مشروط هنا يُنتج صفّين لكل نوع وحدة على قاعدة
    // طُبّقت عليها الهجرات أولاً — وهو ترتيب رأس هذا الملف نفسه.
    for (const row of PAYG_BY_UNIT_TYPE) {
      await tx.execute(sql`
        insert into price_book (
          unit_type, payg_price_halalas, kit_price_halalas, urgent_fee_halalas,
          season_pct, cancellation_ladder
        )
        select ${row.unitType}::unit_type, ${row.paygPriceHalalas},
               ${FEES.kitPriceHalalas}, ${FEES.urgentFeeHalalas},
               ${FEES.seasonPct}::numeric,
               ${JSON.stringify(FEES.cancellationLadder)}::jsonb
        where not exists (
          select 1 from price_book pb
          where pb.unit_type = ${row.unitType}::unit_type
            and pb.payg_price_halalas is not null
        )
      `);
    }

    await tx.insert(plans).values({
      name: "باقة استوديو",
      unitType: "studio",
      monthlyGrossHalalas: 45000,
      includedTurnovers: 8,
      overagePriceHalalas: 6000,
      paygPriceHalalas: 7000,
      deepPriceHalalas: 10500,
      partnerSharePct: 70,
    });
  });

  // ── properties (4 units across العزيزية / قربان) ────────────────────
  const [prop1, prop2, prop3, prop4] = await withOps(ACTOR, async (tx) =>
    tx
      .insert(properties)
      .values([
        {
          orgId: org.id,
          label: "الشقة أ - العزيزية",
          district: "العزيزية",
          unitType: "studio",
          checkoutTime: "12:00:00",
          checkinTime: "16:00:00",
          accessMode: "lockbox",
          accessSecretEncrypted: "enc:v1:seed-placeholder-not-a-real-secret-1",
          linenMode: "host_stock",
          linenSetsOnSite: 3,
          defaultKitId: kitStudio.id,
          primaryPartnerId: partnerNetwork.id,
          backupPartnerId: partnerPrivate.id,
        },
        {
          orgId: org.id,
          label: "الشقة ب - العزيزية",
          district: "العزيزية",
          unitType: "1br",
          checkoutTime: "12:00:00",
          checkinTime: "15:00:00",
          accessMode: "smart_lock",
          accessSecretEncrypted: "enc:v1:seed-placeholder-not-a-real-secret-2",
          linenMode: "partner_laundry",
          linenSetsOnSite: 0,
          defaultKitId: kitStudio.id,
          primaryPartnerId: partnerNetwork.id,
        },
        {
          orgId: org.id,
          label: "شقة قربان الفاخرة",
          district: "قربان",
          unitType: "2br",
          checkoutTime: "11:00:00",
          checkinTime: "16:00:00",
          accessMode: "reception",
          accessSecretEncrypted: "enc:v1:seed-placeholder-not-a-real-secret-3",
          linenMode: "host_stock",
          linenSetsOnSite: 4,
          primaryPartnerId: partnerPrivate.id,
          backupPartnerId: partnerNetwork.id,
        },
        {
          orgId: org.id,
          label: "بيت العائلة - قربان",
          district: "قربان",
          unitType: "3br",
          checkoutTime: "12:00:00",
          checkinTime: "17:00:00",
          accessMode: "handover",
          accessSecretEncrypted: "enc:v1:seed-placeholder-not-a-real-secret-4",
          linenMode: "host_stock",
          linenSetsOnSite: 6,
          defaultKitId: kitFamily.id,
          primaryPartnerId: partnerPrivate.id,
        },
      ])
      .returning(),
  );
  if (!prop1 || !prop2 || !prop3 || !prop4) {
    throw new Error("Seed failed: expected 4 property row(s) back, got none.");
  }

  // channel_connections — one gathern + one airbnb per property; property 1's
  // airbnb feed is seeded already-stale (consecutive_failures) to exercise
  // the "متأخرة المزامنة" (late sync) alert path.
  await withOps(ACTOR, async (tx) => {
    await tx.insert(channelConnections).values([
      { propertyId: prop1.id, source: "gathern", icalUrl: "https://example.com/ical/gathern/prop1.ics", lastSyncedAt: new Date(), consecutiveFailures: 0 },
      { propertyId: prop1.id, source: "airbnb", icalUrl: "https://example.com/ical/airbnb/prop1.ics", lastSyncedAt: new Date(Date.now() - 6 * 60 * 60 * 1000), consecutiveFailures: 3 },
      { propertyId: prop2.id, source: "airbnb", icalUrl: "https://example.com/ical/airbnb/prop2.ics", lastSyncedAt: new Date(), consecutiveFailures: 0 },
      { propertyId: prop3.id, source: "gathern", icalUrl: "https://example.com/ical/gathern/prop3.ics", lastSyncedAt: new Date(), consecutiveFailures: 0 },
      { propertyId: prop3.id, source: "airbnb", icalUrl: "https://example.com/ical/airbnb/prop3.ics", lastSyncedAt: new Date(), consecutiveFailures: 0 },
      { propertyId: prop4.id, source: "manual", icalUrl: "manual://prop4", lastSyncedAt: new Date(), consecutiveFailures: 0 },
    ]);
  });

  // ── bookings spanning the next 10 days, two sources ─────────────────
  // Inserting a `bookings` row fires trg_bookings_turnover_engine
  // (sql/030_triggers_turnover_engine.sql), which creates the matching
  // turnover_tasks row automatically — exactly like a real iCal sync would.
  const [bookingA, , bookingDeep, bookingMerged] = await withOps(ACTOR, async (tx) =>
    tx
      .insert(bookings)
      .values([
        // prop1: two consecutive short stays — booking A's task window_end
        // should land on booking B's check-in (the engine recomputes it).
        {
          propertyId: prop1.id,
          checkinDate: isoDate(0),
          checkoutDate: isoDate(2),
          status: "confirmed",
          sources: [{ connectionId: null, uid: "gathern-evt-1001", summaryHash: "a1b2c3" }],
        },
        {
          propertyId: prop1.id,
          checkinDate: isoDate(2),
          checkoutDate: isoDate(5),
          status: "confirmed",
          sources: [{ connectionId: null, uid: "airbnb-evt-2001", summaryHash: "d4e5f6" }],
        },
        // prop2: a 7-night stay -> the turnover engine tags the task `deep`.
        {
          propertyId: prop2.id,
          checkinDate: isoDate(1),
          checkoutDate: isoDate(8),
          status: "confirmed",
          sources: [{ connectionId: null, uid: "airbnb-evt-2002", summaryHash: "112233" }],
        },
        // prop3: the SAME stay reported by both Gathern and Airbnb — this is
        // what channel-sync merging (jobs/sync-ical, outside packages/db)
        // resolves into one row with two `sources` entries before the
        // Turnover Engine ever sees it; seeded here already-merged so a
        // single task is created, not two ("الحجز نفسه في تقويم جاذر إن
        // وAirbnb يُدمج ... مهمة واحدة").
        {
          propertyId: prop3.id,
          checkinDate: isoDate(3),
          checkoutDate: isoDate(6),
          status: "confirmed",
          sources: [
            { connectionId: null, uid: "gathern-evt-1003", summaryHash: "998877" },
            { connectionId: null, uid: "airbnb-evt-2003", summaryHash: "998877" },
          ],
        },
        // prop4: host manual entry.
        {
          propertyId: prop4.id,
          checkinDate: isoDate(7),
          checkoutDate: isoDate(9),
          status: "confirmed",
          sources: [{ connectionId: null, uid: "manual-1", summaryHash: "manual" }],
        },
      ])
      .returning(),
  );
  if (!bookingA || !bookingDeep || !bookingMerged) {
    throw new Error("Seed failed: expected 4 booking rows back, got fewer.");
  }

  // ── drive several tasks through the real state-machine RPCs ─────────
  // (fn_* from sql/020_functions_task_transitions.sql) so the seeded data
  // covers most of task_status, not just the freshly-created 'scheduled'.
  async function taskIdForBooking(tx: Tx, bookingId: string): Promise<string> {
    const rows = (await tx.execute(
      sql`select id from turnover_tasks where booking_id = ${bookingId}::uuid and status <> 'cancelled' limit 1`,
    )) as unknown as Array<{ id: string }>;
    if (!rows[0]) throw new Error(`[seed] no task found for booking ${bookingId}`);
    return rows[0].id;
  }

  // T1 (prop1, booking A) -> offered -> accepted -> assigned -> en_route ->
  // arrived -> started -> completed -> verified -> billed.
  await withOps(ACTOR, async (tx) => {
    const taskId = await taskIdForBooking(tx, bookingA.id);
    await callFn(tx, sql`select fn_offer_task(${taskId}::uuid, ${partnerNetwork.id}::uuid, 'sequential'::offer_mode, 30)`);
    const offer = firstRow<{ id: string }>(
      await tx.execute(
        sql`select id from task_offers where task_id = ${taskId}::uuid order by created_at desc limit 1`,
      ),
      "task_offer",
    );
    await callFn(tx, sql`select fn_accept_offer(${offer.id}::uuid)`);
    await callFn(tx, sql`select fn_assign_worker(${taskId}::uuid, ${workerRashid.id}::uuid)`);
    await callFn(tx, sql`select fn_mark_en_route(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_mark_arrived(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_start_task(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_complete_task(${taskId}::uuid, false)`);
    await callFn(tx, sql`select fn_verify_task(${taskId}::uuid)`);
    const invoiceLine = firstRow<{ invoice_id: string }>(
      await tx.execute(
        sql`select invoice_id from invoice_lines where task_id = ${taskId}::uuid limit 1`,
      ),
      "invoice_line",
    );
    await callFn(tx, sql`select fn_bill_invoice(${invoiceLine.invoice_id}::uuid)`);
  });
  // T2 (prop1, booking B) is left untouched at its auto-created 'scheduled'.

  // T3 (prop2, deep task) -> offered -> accepted -> assigned -> en_route ->
  // arrived -> started, left `in_progress`.
  await withOps(ACTOR, async (tx) => {
    const taskId = await taskIdForBooking(tx, bookingDeep.id);
    await callFn(tx, sql`select fn_offer_task(${taskId}::uuid, ${partnerNetwork.id}::uuid, 'sequential'::offer_mode, 30)`);
    const offer = firstRow<{ id: string }>(
      await tx.execute(
        sql`select id from task_offers where task_id = ${taskId}::uuid order by created_at desc limit 1`,
      ),
      "task_offer",
    );
    await callFn(tx, sql`select fn_accept_offer(${offer.id}::uuid)`);
    await callFn(tx, sql`select fn_assign_worker(${taskId}::uuid, ${workerRashid.id}::uuid)`);
    await callFn(tx, sql`select fn_mark_en_route(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_mark_arrived(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_start_task(${taskId}::uuid)`);
  });

  // T4 (prop3, merged booking) -> ... -> completed, pending_upload=true
  // (offline worker whose photos haven't finished uploading yet).
  await withOps(ACTOR, async (tx) => {
    const taskId = await taskIdForBooking(tx, bookingMerged.id);
    await callFn(tx, sql`select fn_offer_task(${taskId}::uuid, ${partnerPrivate.id}::uuid, 'sequential'::offer_mode, 30)`);
    const offer = firstRow<{ id: string }>(
      await tx.execute(
        sql`select id from task_offers where task_id = ${taskId}::uuid order by created_at desc limit 1`,
      ),
      "task_offer",
    );
    await callFn(tx, sql`select fn_accept_offer(${offer.id}::uuid)`);
    await callFn(tx, sql`select fn_assign_worker(${taskId}::uuid, ${workerSalem.id}::uuid)`);
    await callFn(tx, sql`select fn_mark_en_route(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_mark_arrived(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_start_task(${taskId}::uuid)`);
    await callFn(tx, sql`select fn_complete_task(${taskId}::uuid, true)`);
  });

  // T5..T9: manual tasks created purely to demonstrate the remaining
  // statuses (offered, accepted, en_route, disputed, escalated, cancelled)
  // with realistic events, via fn_create_manual_task.
  await withOps(ACTOR, async (tx) => {
    async function newManualTask(propertyId: string, daysFromNow: number): Promise<string> {
      const start = new Date(TODAY);
      start.setDate(start.getDate() + daysFromNow);
      const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
      return firstRow<{ id: string }>(
        await tx.execute(
          sql`select id from fn_create_manual_task(${propertyId}::uuid, ${start.toISOString()}::timestamptz, ${end.toISOString()}::timestamptz, 'manual'::task_kind)`,
        ),
        "manual task",
      ).id;
    }

    // T5: offered only.
    const t5 = await newManualTask(prop4.id, 8);
    await callFn(tx, sql`select fn_offer_task(${t5}::uuid, ${partnerPrivate.id}::uuid, 'sequential'::offer_mode, 30)`);

    // T6: accepted only.
    const t6 = await newManualTask(prop1.id, 9);
    await callFn(tx, sql`select fn_offer_task(${t6}::uuid, ${partnerNetwork.id}::uuid, 'sequential'::offer_mode, 30)`);
    const offer6 = firstRow<{ id: string }>(
      await tx.execute(
        sql`select id from task_offers where task_id = ${t6}::uuid order by created_at desc limit 1`,
      ),
      "task_offer",
    );
    await callFn(tx, sql`select fn_accept_offer(${offer6.id}::uuid)`);

    // T7: en_route only.
    const t7 = await newManualTask(prop2.id, 9);
    await callFn(tx, sql`select fn_offer_task(${t7}::uuid, ${partnerNetwork.id}::uuid, 'sequential'::offer_mode, 30)`);
    const offer7 = firstRow<{ id: string }>(
      await tx.execute(
        sql`select id from task_offers where task_id = ${t7}::uuid order by created_at desc limit 1`,
      ),
      "task_offer",
    );
    await callFn(tx, sql`select fn_accept_offer(${offer7.id}::uuid)`);
    await callFn(tx, sql`select fn_assign_worker(${t7}::uuid, ${workerRashid.id}::uuid)`);
    await callFn(tx, sql`select fn_mark_en_route(${t7}::uuid)`);

    // T8: disputed.
    const t8 = await newManualTask(prop3.id, 6);
    await callFn(tx, sql`select fn_offer_task(${t8}::uuid, ${partnerPrivate.id}::uuid, 'sequential'::offer_mode, 30)`);
    const offer8 = firstRow<{ id: string }>(
      await tx.execute(
        sql`select id from task_offers where task_id = ${t8}::uuid order by created_at desc limit 1`,
      ),
      "task_offer",
    );
    await callFn(tx, sql`select fn_accept_offer(${offer8.id}::uuid)`);
    await callFn(tx, sql`select fn_assign_worker(${t8}::uuid, ${workerSalem.id}::uuid)`);
    await callFn(tx, sql`select fn_mark_en_route(${t8}::uuid)`);
    await callFn(tx, sql`select fn_mark_arrived(${t8}::uuid)`);
    await callFn(tx, sql`select fn_start_task(${t8}::uuid)`);
    await callFn(tx, sql`select fn_complete_task(${t8}::uuid, false)`);
    await callFn(tx, sql`select fn_verify_task(${t8}::uuid)`);
    await callFn(tx, sql`select fn_dispute_task(${t8}::uuid, 'الضيف يقول إن الشقة لم تُنظف جيداً — صور بعد غير مطابقة')`);

    // T9: escalated (offer timed out without acceptance).
    const t9 = await newManualTask(prop4.id, 5);
    await callFn(tx, sql`select fn_offer_task(${t9}::uuid, ${partnerPrivate.id}::uuid, 'sequential'::offer_mode, 30)`);
    await callFn(tx, sql`select fn_escalate_task(${t9}::uuid, 'لم يقبل الشريك الأساسي والاحتياطي خلال المهلة')`);

    // T10: cancelled directly from `scheduled`.
    const t10 = await newManualTask(prop1.id, 4);
    await callFn(tx, sql`select fn_cancel_task(${t10}::uuid, 'الضيف ألغى الحجز قبل موعد الدوران')`);
  });

  console.log("[seed] done: 1 org, 4 properties, 2 partners, 3 workers, 2 kits, 5 bookings, 10 tasks across every task_status.");
}

main()
  .then(() => closeDb())
  .catch(async (err) => {
    console.error("[seed] failed:", err);
    await closeDb();
    process.exit(1);
  });