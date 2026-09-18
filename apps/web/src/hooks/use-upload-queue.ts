"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  enqueuePhoto,
  flushQueue,
  listQueuedPhotos,
  type FlushProgress,
  type PhotoPhase,
  type QueuedPhoto,
} from "@/lib/upload-queue";

export interface UseUploadQueueResult {
  photos: QueuedPhoto[];
  progress: FlushProgress;
  /** Downscales + stores a captured photo locally, then requests a flush. */
  addPhoto: (params: { phase: PhotoPhase; room?: string; file: Blob }) => Promise<void>;
  /** Manual retry, e.g. a "أعد المحاولة" button once back online. */
  retry: () => void;
}

/**
 * Client hook over src/lib/upload-queue.ts for one task's photo capture
 * screens. Flushes automatically whenever the tab becomes visible/focused
 * (foreground-only — see upload-queue.ts's iOS note; there is
 * deliberately no `setInterval`/background-sync path here), and once
 * right after each photo is added while the app is already foregrounded.
 */
export function useUploadQueue(taskId: string): UseUploadQueueResult {
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const [progress, setProgress] = useState<FlushProgress>({ total: 0, uploaded: 0, failed: 0 });
  const flushing = useRef(false);

  const refresh = useCallback(async () => {
    setPhotos(await listQueuedPhotos(taskId));
  }, [taskId]);

  const flush = useCallback(async () => {
    if (flushing.current || document.visibilityState !== "visible") return;
    flushing.current = true;
    try {
      await flushQueue(taskId, setProgress);
    } finally {
      flushing.current = false;
      await refresh();
    }
  }, [taskId, refresh]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    void flush();
    const onVisible = () => {
      if (document.visibilityState === "visible") void flush();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [flush]);

  const addPhoto = useCallback(
    async (params: { phase: PhotoPhase; room?: string; file: Blob }) => {
      await enqueuePhoto({ taskId, ...params });
      await refresh();
      void flush();
    },
    [taskId, refresh, flush],
  );

  return useMemo(
    () => ({ photos, progress, addPhoto, retry: () => void flush() }),
    [photos, progress, addPhoto, flush],
  );
}
