import { api } from "./valleys.mjs";
import assets from "game-assets";

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/valley/")) {
      try {
        return await api(request, env, ctx);
      } catch (err) {
        console.error("Valley service error", err?.name);
        return Response.json(
          { error: "The valley service is taking a break. Please try again." },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
      }
    }
    const asset = assets[path === "/" ? "/index.html" : path];
    if (!asset || !["GET", "HEAD"].includes(request.method))
      return new Response("Not found", { status: 404 });
    const [type, data, binary] = asset;
    const body =
      request.method === "HEAD"
        ? null
        : binary
          ? Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
          : data;
    return new Response(body, {
      headers: {
        "Content-Type": type,
        "Cache-Control": /^\/(art|vendor)\//.test(path)
          ? "public, max-age=86400"
          : "no-cache",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};
