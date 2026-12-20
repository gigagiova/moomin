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
