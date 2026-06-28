const CACHE = "ebd-vida-v4";
const CORE = [
  "./",
  "./index.html",
  "./assets/styles.css",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./config.js",
  "./src/main.js",
  "./src/controllers/EbdAppController.js",
  "./src/services/ApiClient.js",
  "./src/services/LocalStorageService.js",
  "./src/services/CsvLessonImporter.js",
  "./src/domain/policies/LessonAccessPolicy.js",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(CORE))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    new URL(e.request.url).origin !== location.origin
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return r;
      })
      .catch(() =>
        caches.match(e.request).then((r) => r || caches.match("./index.html")),
      ),
  );
});
self.addEventListener("push", (e) => {
  const data = e.data?.json() || {
    title: "EBD Vida",
    body: "Você tem uma nova atualização.",
  };
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "./icons/icon.svg",
      badge: "./icons/icon.svg",
      data: { url: data.url || "./" },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data?.url || "./"));
});
