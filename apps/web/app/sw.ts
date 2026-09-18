import { defaultCache } from "@serwist/next/worker";
import { Serwist, NetworkOnly, type RuntimeCaching } from "serwist";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/**
 * Worker app PWA service worker — spec §07 "Worker Execution": "PWA على
 * جوال العامل... تعمل مع اتصال متقطع" and §10's "definition of done":
 * "تطبيق العامل قابل للتثبيت (PWA) ويجتاز اختباراً يدوياً... بشبكة 3G مع
 * انقطاع أثناء المهمة".
 *
 * Task photo uploads never go through this service worker's fetch
 * handling — they're PUT directly to S3 by src/lib/upload-queue.ts's
 * `flushQueue`, foreground-only (see that file's iOS note: no Background
 * Sync API support). This worker's job is precaching the worker app's
 * shell/assets and keeping API calls network-only so a stale cached
 * response never silently stands in for live task state.
 */
const apiNetworkOnly: RuntimeCaching = {
  matcher: ({ url }) => url.pathname.startsWith("/api/"),
  handler: new NetworkOnly(),
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [apiNetworkOnly, ...defaultCache],
});

serwist.addEventListeners();
