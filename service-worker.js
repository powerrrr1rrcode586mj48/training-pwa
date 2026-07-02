// Cache First方式のService Worker(データはlocalStorage管理のためキャッシュ対象外)

const CACHE_NAME = "training-app-v5";
const APP_SHELL_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json",
  "./js/app.js",
  "./js/screens.js",
  "./js/calendar.js",
  "./js/date-utils.js",
  "./js/body-parts.js",
  "./js/state.js",
  "./js/storage.js",
  "./js/exercises.js",
  "./js/records.js",
  "./js/day-notes.js",
  "./js/timer.js",
  "./js/tabs.js",
  "./js/id-utils.js",
  "./js/numeric-input.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});

// 通知バナーをタップしたら、アプリの画面を前面に出す
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((clientList) => {
      if (clientList.length > 0) {
        return clientList[0].focus();
      }
      return clients.openWindow("./index.html");
    })
  );
});
