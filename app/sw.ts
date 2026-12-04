/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const supabaseApiPath = /^\/(?:auth|rest|realtime)\/v1(?:\/|$)/;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ url }) => supabaseApiPath.test(url.pathname),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const requestedUrl =
        typeof event.notification.data?.url === "string"
          ? event.notification.data.url
          : "/";
      const targetUrl = new URL(requestedUrl, self.location.origin);
      const safeUrl =
        targetUrl.origin === self.location.origin ? targetUrl.href : "/";
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const client = windows[0];

      if (client) {
        await client.navigate(safeUrl);
        await client.focus();
        return;
      }

      await self.clients.openWindow(safeUrl);
    })().catch((error: unknown) => {
      console.error("Unable to open the notification destination:", error);
    }),
  );
});

serwist.addEventListeners();
