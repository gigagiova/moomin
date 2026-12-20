import { createServer } from "node:http";
import { localEnv } from "./local.mjs";
import "./build.mjs";
const { default: worker } = await import("../build/server/index.js");
const env = localEnv();
// A local preview never sends external notifications.
delete env.VALLEY_PUSH;
function flag(name, defaultValue) {
  const index = process.argv.indexOf("--" + name);
  return index > -1 ? process.argv[index + 1] : defaultValue;
}
const port = Number(flag("port", process.env.PORT || 3000));
createServer(async (req, res) => {
  const data = [];
  for await (const chunk of req) data.push(chunk);
  const request = new Request("http://localhost" + req.url, {
    headers: req.headers,
    method: req.method,
    body: data.length ? Buffer.concat(data) : undefined,
  });
  const result = await worker.fetch(request, env, { waitUntil: () => {} });
  res.writeHead(result.status, Object.fromEntries(result.headers));
  res.end(Buffer.from(await result.arrayBuffer()));
}).listen(port, flag("host", "127.0.0.1"), () =>
  console.log("Moomin space is ready on port", port),
);
