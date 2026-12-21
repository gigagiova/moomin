import { build } from "esbuild";
import {
  existsSync,
  readFileSync,
  readdirSync,
  cpSync,
  mkdirSync,
} from "node:fs";
import { extname, join } from "node:path";

// The Sites checkout keeps the original game in dist/. The downloadable
// source uses the repository root. Only public, playable files are bundled.
const root = existsSync("dist/index.html") ? "dist" : ".";
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const files = readdirSync(root).filter(
  (name) =>
    name.endsWith(".js") ||
    [
      "index.html",
      "style.css",
      "activities.css",
      "studio.css",
      "scrapbook.css",
      "valley-editor.css",
      "manifest.webmanifest",
    ].includes(name),
);
for (const dir of ["art", "vendor"])
  for (const name of readdirSync(join(root, dir))) files.push(dir + "/" + name);
const assets = {
  "/server/world-plan.js": [
    "text/javascript",
    readFileSync("server/world-plan.js", "utf8"),
    false,
  ],
  "/server/plan.js": [
    "text/javascript",
    readFileSync("server/plan.js", "utf8"),
    false,
  ],
};
for (const name of files) {
  const suffix = extname(name);
  if (!types[suffix] && !name.endsWith("-LICENSE")) continue;
  const binary = [".png", ".jpg", ".webp", ".woff2"].includes(suffix);
  let data = readFileSync(join(root, name), binary ? "base64" : "utf8");
  if (name === "index.html")
    data = data.replace('<html lang="en">', '<html lang="en" data-valleys>');
  assets["/" + name] = [types[suffix] || "text/plain", data, binary];
}
const license = [
  "@block65/webcrypto-web-push/LICENSE.md",
  "uint8array-extras/license",
]
  .map((path) => readFileSync("node_modules/" + path, "utf8"))
  .join("\n");
await build({
  entryPoints: ["server/index.mjs"],
  format: "esm",
  platform: "browser",
  target: "es2022",
  bundle: true,
  outfile: "build/server/index.js",
  banner: { js: "/*\n" + license + "\n*/" },
  plugins: [
    {
      name: "game",
      setup(b) {
        b.onResolve({ filter: /^game-assets$/ }, () => ({
          path: "game-assets",
          namespace: "game",
        }));
        b.onLoad({ filter: /.*/, namespace: "game" }, () => ({
          contents: JSON.stringify(assets),
          loader: "json",
        }));
      },
    },
  ],
});
mkdirSync("build/.openai", { recursive: true });
if (existsSync(".openai/hosting.json"))
  cpSync(".openai/hosting.json", "build/.openai/hosting.json");
cpSync("drizzle", "build/drizzle", { recursive: true });
console.log(
  "Packed",
  Object.keys(assets).length,
  "game files and valley service.",
);
