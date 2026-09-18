import { requireRole } from "@/lib/require-role";
import { getPartnerBoard, getPartnerOffers } from "@/lib/dev-data";
import { OffersList } from "@/components/partner/OffersList";
import { BoardSection } from "@/components/partner/BoardSection";

/**
 * لوحة الشريك — عروض جديدة (عدّاد) → مقبولة → جارية (تحذير التنبؤ) →
 * مكتملة, per FOUMN-SPEC.txt's wireframe (id FN-2418 etc.).
 */
export default async function PartnerBoardPage() {
  const active = await requireRole("partner_admin");

  // TODO(M1): withRole("partner_admin", ...) queries against task_offers / turnover_tasks.
  const [offers, board] = await Promise.all([
    getPartnerOffers(active.scopeId ?? "dev-partner"),
    getPartnerBoard(active.scopeId ?? "dev-partner"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <OffersList offers={offers} />
      <BoardSection titleKey="accepted" tasks={board.accepted} />
      <BoardSection titleKey="inProgress" tasks={board.inProgress} />
      <BoardSection titleKey="completed" tasks={board.completed} />
    </div>
  );
}
