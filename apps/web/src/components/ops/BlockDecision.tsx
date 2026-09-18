"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@foumn/ui";
import { decideBlock } from "@/lib/actions/ops-actions";

export function BlockDecision({ blockId }: { blockId: string }) {
  const t = useTranslations("ops.blocks");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");

  if (status === "done") return <p className="text-sm text-status-done-text">{t("decided")}</p>;

  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        disabled={status === "sending"}
        onClick={async () => {
          setStatus("sending");
          await decideBlock({ blockId, decision: "confirm" });
          setStatus("done");
        }}
      >
        {t("confirm")}
      </Button>
      <Button
        size="sm"
        variant="secondary"
        disabled={status === "sending"}
        onClick={async () => {
          setStatus("sending");
          await decideBlock({ blockId, decision: "dismiss" });
          setStatus("done");
        }}
      >
        {t("dismiss")}
      </Button>
    </div>
  );
}
