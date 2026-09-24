const CACHE_NAME = "gestiona-shell-v1";
const CORE_FILES = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/app-icon.svg",
  "/icons/app-icon-192.png",
  "/icons/app-icon-512.png",
  "/brands/netflix.svg",
  "/brands/spotify.svg",
  "/brands/youtube.svg",
  "/brands/disney-plus.svg",
  "/brands/icloud.svg",
  "/brands/playstation.svg",
  "/brands/prime-video.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.allSettled(CORE_FILES.map((path) => cache.add(path)));
      const response = await fetch("/index.html");
      if (response.ok) {
        await cache.put("/index.html", response.clone());
        const html = await response.text();
        const assets = [
          ...html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g),
        ].map((match) => match[1]);
        await Promise.allSettled(
          assets.map(async (asset) => {
            const assetResponse = await fetch(asset);
            if (!assetResponse.ok) return;
            await cache.put(asset, assetResponse.clone());
            if (asset.endsWith(".css")) {
              const css = await assetResponse.text();
              const fonts = [
                ...css.matchAll(/url\(["']?(\/assets\/[^)"']+)["']?\)/g),
              ].map((match) => match[1]);
              await Promise.allSettled(
                fonts.map(async (font) => {
                  const fontResponse = await fetch(font);
                  if (fontResponse.ok) await cache.put(font, fontResponse);
                }),
              );
            }
          }),
        );
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(
            (name) => name.startsWith("gestiona-shell-") && name !== CACHE_NAME,
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const isOsmTile =
    url.hostname === "tile.openstreetmap.org" && url.pathname.endsWith(".png");
  if (url.origin !== self.location.origin && !isOsmTile) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok || response.type === "opaque")
          await cache.put(request, response.clone());
        return response;
      } catch (error) {
        if (request.mode === "navigate")
          return (await cache.match("/index.html")) || Response.error();
        throw error;
      }
    })(),
  );
});
