"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@foumn/ui";
import { decideDispute } from "@/lib/actions/ops-actions";

const DECISIONS = ["approve", "partial_credit", "reclean"] as const;

export function DisputeDecision({ disputeId }: { disputeId: string }) {
  const t = useTranslations("ops.disputes");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");

  if (status === "done") {
    return <p className="text-sm text-status-done-text">{t("decided")}</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t("reasonPlaceholder")}
        rows={2}
        className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
      <div className="flex flex-wrap gap-2">
        {DECISIONS.map((decision) => (
          <Button
            key={decision}
            size="sm"
            variant={decision === "approve" ? "primary" : "secondary"}
            disabled={status === "sending" || reason.trim().length < 3}
            onClick={async () => {
              setStatus("sending");
              await decideDispute({ disputeId, decision, reason });
              setStatus("done");
            }}
          >
            {t(`decision.${decision}`)}
          </Button>
        ))}
      </div>
    </div>
  );
}
