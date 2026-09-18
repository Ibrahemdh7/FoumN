"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@foumn/ui";
import { openDispute } from "@/lib/actions/dispute-actions";

/** The task report's closing "اعتراض" action — reason required, photo optional. */
export function DisputeAction({ taskId }: { taskId: string }) {
  const t = useTranslations("host.taskReport");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (status === "sent") {
    return <p className="text-sm text-status-needs-attention-text">{t("disputeSent")}</p>;
  }

  if (!open) {
    return (
      <Button variant="danger" size="lg" onClick={() => setOpen(true)}>
        {t("disputeAction")}
      </Button>
    );
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setStatus("sending");
        const result = await openDispute({ taskId, reason });
        setStatus(result.ok ? "sent" : "error");
      }}
    >
      <label className="flex flex-col gap-1.5 text-start">
        <span className="text-sm font-medium text-ink">{t("disputeReasonLabel")}</span>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          minLength={3}
          rows={3}
          className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
      </label>
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={status === "sending"}>
          {status === "sending" ? t("disputeSending") : t("disputeSubmit")}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
      </div>
      {status === "error" ? (
        <p role="alert" className="text-sm text-status-failed-text">
          {t("disputeError")}
        </p>
      ) : null}
    </form>
  );
}
