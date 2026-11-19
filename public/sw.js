/* PCInbox PWA
 * Solo existe para que el navegador permita el acceso directo.
 * No guarda páginas, catálogo, carrito, sesión ni pagos.
 */
self.__pcinboxSwVersion = "pcinbox-pwa-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (!event.request.url.startsWith("http")) return;
  // No interceptar Socket.IO (polling/WS); evita ruido y fallos en Network.
  if (event.request.url.includes("/socket.io/")) return;
  if (
    event.request.cache === "only-if-cached" &&
    event.request.mode !== "same-origin"
  ) {
    return;
  }
  event.respondWith(fetch(event.request));
});
