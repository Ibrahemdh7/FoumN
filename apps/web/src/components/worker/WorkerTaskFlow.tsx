"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  Button,
  ChecklistItem,
  IssueButton,
  PhotoGrid,
  ProgressBar,
  type IssueKind,
} from "@foumn/ui";
import type { DevWorkerTaskDetail, WorkerStep } from "@/lib/dev-data";
import { useUploadQueue } from "@/hooks/use-upload-queue";
import { finishTask, markArrived, markEnRoute, reportIssue } from "@/lib/actions/worker-actions";

const STEP_ORDER: WorkerStep[] = [
  "en_route",
  "arrived",
  "before_photos",
  "checklist",
  "linen",
  "kit",
  "issue",
  "after_photos",
  "finish",
];

const ISSUE_KINDS: IssueKind[] = [
  "damage",
  "missing",
  "heavy_soiling",
  "cannot_enter",
  "guest_present",
];

/**
 * The worker step flow — spec §08's one-step-per-screen sequence: en-route
 * -> arrived (reveals code) -> before photos -> checklist -> linen -> kit
 * -> issue reporting -> after photos -> finish -> upload status. All state
 * lives client-side (a signed-in worker on one phone, one task at a time);
 * every photo goes through useUploadQueue (IndexedDB + downscale + queued
 * upload — spec C11/M6), so "إنهاء" never blocks on network.
 */
export function WorkerTaskFlow({ task }: { task: DevWorkerTaskDetail }) {
  const t = useTranslations("worker.task");
  const router = useRouter();
  const queue = useUploadQueue(task.id);

  const [stepIndex, setStepIndex] = useState(0);
  const step = STEP_ORDER[stepIndex] ?? "en_route";

  const [accessCode, setAccessCode] = useState<string | undefined>(
    task.accessCodeRevealed ? task.accessCode : undefined,
  );
  const [checklist, setChecklist] = useState(task.checklist);
  const [linenSetsUsed, setLinenSetsUsed] = useState(0);
  const [selectedIssue, setSelectedIssue] = useState<IssueKind | null>(null);
  const [pending, setPending] = useState(false);
  const [finished, setFinished] = useState(false);

  const beforeCount = useMemo(
    () => queue.photos.filter((p) => p.phase === "before").length,
    [queue.photos],
  );
  const afterCount = useMemo(
    () => queue.photos.filter((p) => p.phase === "after").length,
    [queue.photos],
  );
  const kitPhoto = queue.photos.find((p) => p.phase === "kit");
  const kitPhotoTaken = Boolean(kitPhoto);
  // Object URL for the locally-queued kit photo (there is no remote URL
  // yet — it uploads later via useUploadQueue's flush). Revoked whenever
  // the underlying queue item changes/unmounts to avoid leaking blobs.
  const kitPhotoUrl = useObjectUrl(kitPhoto?.blob);

  const checklistDone = checklist.every((g) => g.items.every((i) => i.done));

  function goNext() {
    setStepIndex((i) => Math.min(i + 1, STEP_ORDER.length - 1));
  }

  async function capture(
    e: ChangeEvent<HTMLInputElement>,
    phase: "before" | "after" | "kit" | "issue",
    room?: string,
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await queue.addPhoto({ phase, room, file });
  }

  return (
    <div className="flex flex-col gap-5">
      <StepHeader task={task} step={step} t={t} />

      {step === "en_route" ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">{task.addressLabel}</p>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(task.addressLabel)}`}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-touch items-center justify-center rounded-md border border-line bg-surface text-sm font-medium text-ink"
          >
            {t("openMaps")}
          </a>
          <Button
            size="worker"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              await markEnRoute({ taskId: task.id });
              setPending(false);
              goNext();
            }}
          >
            {t("enRouteAction")}
          </Button>
        </div>
      ) : null}

      {step === "arrived" ? (
        <div className="flex flex-col gap-3">
          {accessCode ? (
            <div className="rounded-lg border border-accent bg-accent-soft p-4 text-center">
              <p className="text-xs text-accent-text">{t("accessCodeLabel")}</p>
              <p dir="ltr" className="font-mono text-3xl font-semibold text-accent-text">
                {accessCode}
              </p>
            </div>
          ) : (
            <Button
              size="worker"
              disabled={pending}
              onClick={async () => {
                setPending(true);
                const result = await markArrived({ taskId: task.id });
                setPending(false);
                if (result.ok) setAccessCode(result.accessCode);
              }}
            >
              {t("arrivedAction")}
            </Button>
          )}
          {accessCode ? (
            <Button size="worker" onClick={goNext}>
              {t("continue")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {step === "before_photos" ? (
        <PhotoStep
          label={t("beforePhotos")}
          count={beforeCount}
          required={task.requiredBefore}
          onCapture={(e) => capture(e, "before")}
          captureLabel={t("takePhoto")}
          onContinue={goNext}
          continueLabel={t("continue")}
          t={t}
        />
      ) : null}

      {step === "checklist" ? (
        <div className="flex flex-col gap-4">
          {checklist.map((group, gi) => (
            <div key={group.room} className="flex flex-col gap-2">
              <ProgressBar
                label={group.room}
                value={group.items.filter((i) => i.done).length}
                max={group.items.length}
              />
              <div className="flex flex-col gap-2">
                {group.items.map((item, ii) => (
                  <ChecklistItem
                    key={item.id}
                    id={item.id}
                    label={item.label}
                    checked={item.done}
                    requiresPhoto={item.requiresPhoto}
                    onToggle={(_, checked) =>
                      setChecklist((prev) => {
                        const next = prev.map((g) => ({ ...g, items: [...g.items] }));
                        const target = next[gi]?.items[ii];
                        if (target) target.done = checked;
                        return next;
                      })
                    }
                  />
                ))}
              </div>
            </div>
          ))}
          <Button size="worker" disabled={!checklistDone} onClick={goNext}>
            {t("continue")}
          </Button>
        </div>
      ) : null}

      {step === "linen" ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink">
            {t("linenRequired", { count: task.linenSetsRequired })}
          </p>
          <div className="flex items-center justify-center gap-4">
            <Button
              size="worker"
              variant="secondary"
              onClick={() => setLinenSetsUsed((n) => Math.max(0, n - 1))}
            >
              −
            </Button>
            <span className="min-w-12 text-center font-mono text-2xl text-ink">
              {linenSetsUsed}
            </span>
            <Button size="worker" variant="secondary" onClick={() => setLinenSetsUsed((n) => n + 1)}>
              +
            </Button>
          </div>
          <Button size="worker" onClick={goNext}>
            {t("continue")}
          </Button>
        </div>
      ) : null}

      {step === "kit" ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink">{t("kitInstruction")}</p>
          <PhotoGrid
            slots={[{ id: "kit", label: t("kitPhotoLabel"), url: kitPhotoUrl }]}
            onAddPhoto={() => document.getElementById("kit-photo-input")?.click()}
          />
          <input
            id="kit-photo-input"
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => capture(e, "kit")}
          />
          <Button size="worker" disabled={!kitPhotoTaken} onClick={goNext}>
            {t("continue")}
          </Button>
        </div>
      ) : null}

      {step === "issue" ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">{t("issueInstruction")}</p>
          <div className="grid grid-cols-3 gap-2">
            {ISSUE_KINDS.map((issue) => (
              <IssueButton
                key={issue}
                issue={issue}
                selected={selectedIssue === issue}
                onSelect={setSelectedIssue}
              />
            ))}
          </div>
          {selectedIssue ? (
            <>
              <input
                id="issue-photo-input"
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  await queue.addPhoto({ phase: "issue", file });
                  await reportIssue({ taskId: task.id, issue: selectedIssue });
                }}
              />
              <Button
                size="worker"
                variant="danger"
                onClick={() => document.getElementById("issue-photo-input")?.click()}
              >
                {t("issuePhotoAction")}
              </Button>
            </>
          ) : null}
          <Button size="worker" variant={selectedIssue ? "secondary" : "primary"} onClick={goNext}>
            {selectedIssue ? t("continue") : t("skipIssue")}
          </Button>
        </div>
      ) : null}

      {step === "after_photos" ? (
        <PhotoStep
          label={t("afterPhotos")}
          count={afterCount}
          required={task.requiredAfter}
          onCapture={(e) => capture(e, "after")}
          captureLabel={t("takePhoto")}
          onContinue={goNext}
          continueLabel={t("continue")}
          t={t}
        />
      ) : null}

      {step === "finish" ? (
        <div className="flex flex-col gap-4">
          {finished ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-status-done-text">{t("finished")}</p>
              <ProgressBar
                label={t("uploadStatus")}
                value={queue.progress.uploaded}
                max={queue.progress.total || 1}
              />
              <Button size="worker" onClick={() => router.push("/w")}>
                {t("backToList")}
              </Button>
            </div>
          ) : (
            <Button
              size="worker"
              disabled={pending}
              onClick={async () => {
                setPending(true);
                await finishTask({ taskId: task.id });
                setPending(false);
                setFinished(true);
              }}
            >
              {t("finishAction")}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Local-only preview URL for a queued (not-yet-uploaded) photo blob. */
function useObjectUrl(blob: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!blob) {
      setUrl(undefined);
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  return url;
}

function StepHeader({
  task,
  step,
  t,
}: {
  task: DevWorkerTaskDetail;
  step: WorkerStep;
  t: Awaited<ReturnType<typeof useTranslations>>;
}) {
  const index = STEP_ORDER.indexOf(step) + 1;
  return (
    <header className="flex flex-col gap-1">
      <p className="text-xs text-muted">{t("stepOf", { index, total: STEP_ORDER.length })}</p>
      <h1 className="font-display text-lg font-semibold text-ink">{task.propertyLabel}</h1>
      <p className="text-sm text-muted">{task.windowLabel}</p>
    </header>
  );
}

function PhotoStep({
  label,
  count,
  required,
  onCapture,
  captureLabel,
  onContinue,
  continueLabel,
  t,
}: {
  label: string;
  count: number;
  required: number;
  onCapture: (e: ChangeEvent<HTMLInputElement>) => void;
  captureLabel: string;
  onContinue: () => void;
  continueLabel: string;
  t: Awaited<ReturnType<typeof useTranslations>>;
}) {
  const inputId = `photo-input-${label}`;
  return (
    <div className="flex flex-col gap-3">
      <ProgressBar label={label} value={Math.min(count, required)} max={required} />
      <input
        id={inputId}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onCapture}
      />
      <Button size="worker" onClick={() => document.getElementById(inputId)?.click()}>
        {captureLabel}
      </Button>
      <Button size="worker" variant="secondary" disabled={count < required} onClick={onContinue}>
        {count < required ? t("morePhotosNeeded", { count: required - count }) : continueLabel}
      </Button>
    </div>
  );
}
