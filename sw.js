// bump this on every deploy so old caches get cleared
const CACHE_NAME = "fxhcam-v1111-stability-r2-20261215";

// Precache only the app shell. Mode photos load on demand and are cached
// as they are fetched. Do not precache camera streams or user-created
// Gallery media (those live in IndexedDB).
const CORE_ASSETS = [
  "/",
  "/index.html",
  "/assets/fxh-v111-analog-compact.css?v=1111-ui-20261215",
  "/assets/fxh-nav-clean-v9.css?v=20261201-09",
  "/film-test.html",
  "/manifest.webmanifest",
  "/assets/app.js?v=1111-app-r2-20261215",
  "/assets/beta-control.js?v=107",
  "/assets/film-engine-v108.js?v=1111-film-20261215",
  "/assets/index.css?v=108-black-layout-restore",
  "/assets/v95-camera.css?v=108-black-layout-restore",
  "/assets/v98-welcome.css?v=107",
  "/assets/v98-welcome.js?v=102",
  "/assets/v102-footer-lab-fix.css?v=102-footer-lab-20261115",
  "/assets/v102-orientation-stable.css?v=20261115-orientation2",
  "/assets/v102-home-vhs-visibility.css?v=20261115-homevhs1",
  "/assets/fxh-v102-stable.css?v=20261116-black-background-desktopfix-v2",
  "/assets/v107-hero.png",
  "/assets/v107-cards.png",
  "/assets/v107-analog-texture.jpg",
  "/assets/v106-home-instant.png",
  "/assets/v106-home-analog.png",
  "/assets/v106-home-vhs.png",
  "/assets/v106-footer-home.png",
  "/assets/v106-footer-gallery.png",
  "/assets/v106-footer-lab.png",
  "/assets/v106-footer-profile.png",
  "/assets/v105-hero-cameras.webp",
  "/assets/v105-instant-card.webp",
  "/assets/v105-35mm-card.webp",
  "/assets/v105-vhs-card.webp",
  "/assets/fxh-v103-hero.webp",
  "/favicon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-192.png",
  "/icon-maskable-512.png",
  "/images/LogoFXH.png",
  "/images/LogoFXH-polaroid.png",
  "/sounds/shutter-a1.wav"
];

// All executable shell assets are required; decorative media can be fetched later.
const REQUIRED = CORE_ASSETS.filter(url => url === "/" || url === "/index.html" ||
  /\.(?:js|css|webmanifest)(?:\?|$)/.test(url));
const OPTIONAL = CORE_ASSETS.filter(url => !REQUIRED.includes(url));
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      await Promise.all(REQUIRED.map(async url => {
        const request = new Request(url, {cache:"reload"});
        const response = await fetch(request);
        if (!response.ok) throw Error("Missing critical asset: " + url);
        const type = response.headers.get("content-type") || "";
        if (/\.js(?:\?|$)/.test(url) && /text\/html/i.test(type)) throw Error("Invalid JS response: " + url);
        if (/\.css(?:\?|$)/.test(url) && /text\/html/i.test(type)) throw Error("Invalid CSS response: " + url);
        await cache.put(url, response);
      }));
      await Promise.allSettled(OPTIONAL.map(url => cache.add(url)));
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
  // Do not skipWaiting: never take over while an old camera/editor is open.
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("fxhcam-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    // No forced reload and no claim of open pages; IndexedDB is untouched.
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.protocol === "blob:" || url.protocol === "data:") return;
  if (["video","audio","audioworklet"].includes(request.destination) || request.headers.has("range")) return;
  if (url.pathname === "/beta-status.json") {
    event.respondWith(fetch(request,{cache:"no-store"}));return;
  }
  const appNavigation = request.mode === "navigate" && ["/","/index.html"].includes(url.pathname);
  const versioned = /\.(?:js|css)(?:$)/.test(url.pathname) && url.searchParams.has("v");
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (appNavigation) {
      const shell = await cache.match("/index.html");
      if (shell) return shell;
    }
    if (versioned) {
      const exact = await cache.match(request);
      if (exact) return exact;
    }
    try {
      const response = await fetch(request);
      if (response.ok && response.type !== "opaque") await cache.put(request,response.clone()).catch(()=>{});
      return response;
    } catch(error) {
      const exact = await cache.match(request);
      if (exact) return exact;
      return Response.error();
    }
  })());
});
