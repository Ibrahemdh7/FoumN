/**
 * Local photo upload queue for the worker PWA — spec §07 "الصور تُصغَّر
 * على الجهاز وتُرفع من طابور محلي، والمهمة تصبح completed بعلامة
 * «بانتظار الرفع» حتى يكتمل" (C11/M6). Everything here runs in the
 * browser only (IndexedDB + canvas + fetch); there is no server import.
 *
 * iOS limitation (read before changing the flush strategy): iOS Safari/
 * WKWebView has no Background Sync API and can silently evict IndexedDB
 * data for a PWA that has not been foregrounded in ~7 days (Intelligent
 * Tracking Prevention's storage eviction). There is no reliable way to
 * upload while the app is backgrounded or closed on iOS. This queue is
 * therefore **foreground-only by design**: it flushes when the document
 * becomes visible/focused (see useUploadQueue's effect) and while a
 * flush is actively running, never via a service-worker background sync
 * registration. The worker-facing consequence — spec's own accepted
 * tradeoff — is the "بانتظار الرفع" (pending upload) state on a finished
 * task: `finishTask` (worker-actions.ts) is accepted once every required
 * photo is queued locally, not once it's actually reached S3.
 */

const DB_NAME = "foumn-upload-queue";
const DB_VERSION = 1;
const STORE = "photos";

export type PhotoPhase = "before" | "after" | "issue" | "kit" | "linen";
export type QueueItemStatus = "pending" | "uploading" | "done" | "error";

export interface QueuedPhoto {
  id: string;
  taskId: string;
  phase: PhotoPhase;
  room?: string;
  blob: Blob;
  contentType: string;
  createdAt: number;
  status: QueueItemStatus;
  attempts: number;
  lastError?: string;
}

/** Downscale target — spec: "تُصغَّر على الجهاز" to keep uploads viable on weak/metered connections. */
const MAX_DIMENSION_PX = 1280;
const TARGET_BYTES = 300 * 1024;
const MIN_JPEG_QUALITY = 0.4;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("taskId", "taskId");
        store.createIndex("status", "status");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const req = fn(store);
    tx.oncomplete = () => resolve((req?.result as T) ?? (undefined as T));
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Canvas-based downscale: resizes to at most `MAX_DIMENSION_PX` on the
 * longest side, then steps JPEG quality down until the blob is at/under
 * `TARGET_BYTES` or `MIN_JPEG_QUALITY` is hit (never invisible — a very
 * detailed photo may end up a bit over target rather than unusable).
 */
export async function downscalePhoto(input: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(input);
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("[upload-queue] 2D canvas context unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.82;
  let blob = await canvasToBlob(canvas, quality);
  while (blob.size > TARGET_BYTES && quality > MIN_JPEG_QUALITY) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, quality);
  }
  return blob;
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("[upload-queue] toBlob failed"))),
      "image/jpeg",
      quality,
    );
  });
}

/** Adds a photo to the local queue, downscaling it first. Returns the queued item's id. */
export async function enqueuePhoto(params: {
  taskId: string;
  phase: PhotoPhase;
  room?: string;
  file: Blob;
}): Promise<string> {
  const id = `${params.taskId}:${params.phase}:${params.room ?? ""}:${crypto.randomUUID()}`;
  const blob = await downscalePhoto(params.file);
  const item: QueuedPhoto = {
    id,
    taskId: params.taskId,
    phase: params.phase,
    room: params.room,
    blob,
    contentType: "image/jpeg",
    createdAt: Date.now(),
    status: "pending",
    attempts: 0,
  };
  await withStore("readwrite", (store) => store.put(item));
  return id;
}

export async function listQueuedPhotos(taskId: string): Promise<QueuedPhoto[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const index = tx.objectStore(STORE).index("taskId");
    const req = index.getAll(IDBKeyRange.only(taskId));
    req.onsuccess = () => resolve(req.result as QueuedPhoto[]);
    req.onerror = () => reject(req.error);
  });
}

async function updateItem(id: string, patch: Partial<QueuedPhoto>): Promise<void> {
  await withStore("readwrite", (store) => {
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const current = getReq.result as QueuedPhoto | undefined;
      if (current) store.put({ ...current, ...patch });
    };
  });
}

export interface FlushProgress {
  total: number;
  uploaded: number;
  failed: number;
}

/**
 * Uploads every `pending`/`error` item for `taskId`: asks
 * app/api/uploads/sign for a short-lived S3 PUT URL (issued only now, at
 * upload time — not at capture time, per spec §07 "الروابط الموقّعة...
 * تُصدر لحظة الرفع لا لحظة الالتقاط"), then PUTs the blob directly to S3.
 * Foreground-only: callers (useUploadQueue) invoke this from a visibility/
 * focus listener, never a background timer — see the iOS note above.
 */
export async function flushQueue(
  taskId: string,
  onProgress?: (p: FlushProgress) => void,
): Promise<FlushProgress> {
  const items = (await listQueuedPhotos(taskId)).filter((i) => i.status !== "done");
  const progress: FlushProgress = { total: items.length, uploaded: 0, failed: 0 };
  onProgress?.(progress);

  for (const item of items) {
    await updateItem(item.id, { status: "uploading" });
    try {
      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: item.taskId,
          phase: item.phase,
          room: item.room,
          contentType: item.contentType,
        }),
      });
      if (!signRes.ok) throw new Error(`sign failed: ${signRes.status}`);
      const { uploadUrl } = (await signRes.json()) as { uploadUrl: string };

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": item.contentType },
        body: item.blob,
      });
      if (!putRes.ok) throw new Error(`upload failed: ${putRes.status}`);

      await updateItem(item.id, { status: "done" });
      progress.uploaded += 1;
    } catch (err) {
      await updateItem(item.id, {
        status: "error",
        attempts: item.attempts + 1,
        lastError: err instanceof Error ? err.message : String(err),
      });
      progress.failed += 1;
    }
    onProgress?.({ ...progress });
  }

  return progress;
}
