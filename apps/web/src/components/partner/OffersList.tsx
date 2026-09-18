"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Card, CardBody, CardHeader, CountdownTimer } from "@foumn/ui";
import type { DevOffer } from "@/lib/dev-data";
import { acceptOffer, declineOffer } from "@/lib/actions/dispatch-actions";

/** عروض جديدة (عدّاد المهلة) — accept/decline, one countdown per offer. */
export function OffersList({ offers }: { offers: DevOffer[] }) {
  const t = useTranslations("partner.offers");
  const [now, setNow] = useState(() => Date.now());
  const [resolved, setResolved] = useState<Record<string, "accepted" | "declined">>({});

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const pending = offers.filter((offer) => !resolved[offer.id]);
  if (pending.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-ink">
        {t("title")} <span className="text-muted">{pending.length}</span>
      </h2>
      <ul className="flex flex-col gap-3">
        {pending.map((offer) => (
          <li key={offer.id}>
            <Card>
              <CardHeader>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-ink">
                    {offer.propertyLabel}
                  </span>
                  <span className="truncate text-xs text-muted">{offer.windowLabel}</span>
                </span>
                <CountdownTimer expiresAt={offer.expiresAt} now={now} />
              </CardHeader>
              <CardBody className="flex items-center justify-between gap-3">
                <span className="flex flex-col text-sm">
                  <span className="font-mono text-ink">{offer.priceLabel}</span>
                  <span className="text-xs text-muted">{t(`mode.${offer.mode}`)}</span>
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={async () => {
                      setResolved((prev) => ({ ...prev, [offer.id]: "accepted" }));
                      await acceptOffer({ offerId: offer.id });
                    }}
                  >
                    {t("accept")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      setResolved((prev) => ({ ...prev, [offer.id]: "declined" }));
                      await declineOffer({ offerId: offer.id });
                    }}
                  >
                    {t("decline")}
                  </Button>
                </div>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
