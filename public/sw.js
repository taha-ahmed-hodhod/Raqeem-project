/**
 * Raqeem | رقيم — Admin PWA & Web Push Service Worker (v2)
 *
 * Security & Caching Rules:
 * - Network-only pass-through fetch handler: NEVER caches private admin HTML,
 *   orders, notifications, API responses, or signed child photos.
 * - Cleans up any legacy caches on activate while keeping existing push subscriptions intact.
 * - Lock-screen safe push previews (zero customer/child PII).
 * - Handles `push`, `notificationclick`, and `pushsubscriptionchange` with `event.waitUntil()`.
 */

const SW_VERSION = "raqeem-sw-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SW_VERSION && key.startsWith("raqeem-"))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Network-only pass-through: satisfies PWA installability without ever serving stale admin data
self.addEventListener("fetch", () => {
  // Browser handles requests directly with fresh session cookies and server headers.
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "رقيم — طلب جديد",
    body: "وصل طلب جديد. اضغط لعرض التفاصيل",
    url: "/admin/orders",
    tag: "raqeem-new-order",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          title:
            typeof parsed.title === "string" && parsed.title.trim()
              ? parsed.title.trim()
              : payload.title,
          body:
            typeof parsed.body === "string" && parsed.body.trim()
              ? parsed.body.trim()
              : payload.body,
          url:
            typeof parsed.url === "string" &&
            parsed.url.startsWith("/admin") &&
            !parsed.url.startsWith("//")
              ? parsed.url
              : "/admin/orders",
          tag:
            typeof parsed.tag === "string" && parsed.tag.trim()
              ? parsed.tag.trim()
              : payload.tag,
        };
      }
    } catch {
      const text = event.data.text();
      if (text && text.trim()) {
        payload.body = text.trim().slice(0, 160);
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/admin-icon-192.png",
      badge: "/icons/admin-icon-192.png",
      dir: "rtl",
      lang: "ar",
      tag: payload.tag,
      renotify: true,
      data: {
        url: payload.url,
      },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl =
    event.notification &&
    event.notification.data &&
    typeof event.notification.data.url === "string"
      ? event.notification.data.url
      : "/admin/orders";

  // Restrict click navigation strictly to internal /admin paths on the current official origin
  const targetPath =
    rawUrl.startsWith("/admin") && !rawUrl.startsWith("//")
      ? rawUrl
      : "/admin/orders";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin)) {
            if ("navigate" in client && typeof client.navigate === "function") {
              return client.navigate(targetUrl).then((navigated) => {
                if (navigated && "focus" in navigated) {
                  return navigated.focus();
                }
                return client.focus();
              });
            }
            if ("focus" in client) {
              return client.focus();
            }
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});

// Automatically resubscribe if the browser rotates the push endpoint in the background
self.addEventListener("pushsubscriptionchange", (event) => {
  const oldSub = event.oldSubscription;
  const appServerKey = oldSub && oldSub.options ? oldSub.options.applicationServerKey : null;
  if (!appServerKey) return;

  event.waitUntil(
    self.registration.pushManager
      .subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      })
      .then((newSub) => {
        const json = newSub.toJSON();
        if (!json.endpoint || !json.keys) return;
        return fetch("/api/admin/notifications/subscription", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: json.endpoint,
            expirationTime: json.expirationTime ?? null,
            keys: json.keys,
            oldEndpoint: oldSub ? oldSub.endpoint : undefined,
          }),
        }).catch(() => {
          // Will resync automatically on next dashboard open
        });
      })
      .catch(() => {
        // Ignore if permission was revoked
      }),
  );
});
