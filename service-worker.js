// Leave scripts, room traffic and calls alone. A cold launch without a
// network connection should give a way back in, even in standalone mode.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const page = new URL(request.url);
  if (
    page.origin !== self.location.origin ||
    !["/", "/index.html"].includes(page.pathname)
  )
    return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <title>Moomin space</title>
    <style>body{display:grid;place-items:center;min-height:100dvh;margin:0;
    font:600 1rem/1.5 system-ui;text-align:center;color:#fff7e0;background:#264d42}
    main{max-width:22em;padding:1.75rem;
    padding-block:max(1.75rem,env(safe-area-inset-top)) max(1.75rem,env(safe-area-inset-bottom))}
    h1{font:900 2.2rem Georgia,serif}
    a{display:inline-block;background:#fff7e0;color:#264d42;padding:.8em 2em;
    border-radius:1em;text-decoration:none}</style>
    <main><h1>Moomin space</h1><p>We couldn’t reach the valley. Check your internet connection and try again.</p>
    <a href="">Try again</a></main></html>`,
          {
            headers: {
              "Content-Type": "text/html;charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});

// Push data contains a valley id and the walk's short-lived identifier.
// Neither grants entry. The app must present its own membership key.
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("push", (event) => {
  let arrival;
  try {
    arrival = event.data?.json();
  } catch {}
  const test = arrival?.test === true;
  const valid =
    arrival &&
    /^[a-f0-9]{32}$/.test(arrival.id) &&
    /^[a-f0-9]{32}$/.test(arrival.visit);
  event.waitUntil(
    (async () => {
      await self.registration.showNotification("Moomin space", {
        body: test
          ? "Your test alert arrived. You’re ready for a walk!"
          : valid
            ? "@" +
              arrival.username +
              " is in " +
              arrival.title +
              ". Tap to join!"
            : "A friend is in the valley.",
        tag: test ? "device-test" : valid ? "walk-" + arrival.id : "valley",
        icon: "./art/home-192.png",
        data: valid ? { id: arrival.id, visit: arrival.visit } : null,
      });
      // Tell only this app on this device when the OS accepted the test.
      // The test id cannot open a valley and never leaves this installation again.
      if (test && /^[a-f0-9]{32}$/.test(arrival.testId)) {
        const pages = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        for (const page of pages)
          if (page.url.startsWith(self.registration.scope))
            page.postMessage({ kind: "test-received", testId: arrival.testId });
      }
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data;
  event.notification.close();
  event.waitUntil(
    (async () => {
      const scope = self.registration.scope;
      // Keep auto-join out of URLs so a link sent by a stranger cannot start
      // a walk. A tap can be claimed once, even on a cold Home Screen launch.
      if (data) {
        try {
          const cache = await caches.open("valley-taps");
          await cache.put(
            new URL("arrival", scope),
            Response.json({ ...data, time: Date.now() }),
          );
        } catch {}
      }
      if (!data) return;
      const pages = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const page = pages.find((c) => c.url.startsWith(scope));
      if (page) {
        await page.focus();
        page.postMessage("valley-arrival");
      } else await self.clients.openWindow(scope);
    })(),
  );
});
