import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, generateKeyPairSync } from "node:crypto";
import { localEnv } from "./local.mjs";
import { api } from "./valleys.mjs";

const key = () => randomBytes(32).toString("hex");
const entry = (id, user = "Moss") => ({
  id,
  username: user,
  peer: key().slice(0, 32),
});
function subscription() {
  const p = generateKeyPairSync("ec", { namedCurve: "P-256" }).publicKey.export(
    { format: "jwk" },
  );
  return {
    endpoint: "https://web.push.apple.com/Q" + key(),
    keys: {
      auth: randomBytes(16).toString("base64url"),
      p256dh: Buffer.concat([
        Buffer.of(4),
        Buffer.from(p.x, "base64url"),
        Buffer.from(p.y, "base64url"),
      ]).toString("base64url"),
    },
  };
}
function context() {
  const env = localEnv(),
    promises = [];
  const request = async (device, route, payload = {}, status = 200) => {
    const req = new Request("https://test.invalid/api/valley/" + route, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: device, ...payload }),
    });
    const res = await api(req, env, { waitUntil: (p) => promises.push(p) });
    const result = await res.json();
    assert.equal(res.status, status, route + " " + (result.error || ""));
    assert.equal(res.headers.get("cache-control"), "no-store");
    await Promise.all(promises);
    return result;
  };
  return { request, env };
}
async function pair() {
  const { request, env } = context(),
    a = key(),
    b = key();
  const { id } = await request(a, "create", { title: "Our little valley" });
  const link = await request(a, "invite", { id });
  await request(b, "accept", link);
  return { request, env, a, b, id, link };
}
test("a private invitation works once, devices persist and outsiders cannot join, list or invite", async () => {
  const { request, a, b, id, link } = await pair();
  const stranger = key();
  await request(stranger, "accept", link, 410);
  await request(stranger, "enter", entry(id), 403);
  await request(b, "invite", { id }, 403);
  await request(stranger, "remove", { id }, 403);
  assert.deepEqual((await request(stranger, "list")).valleys, []);
  const list = await request(b, "list");
  assert.deepEqual(list.valleys, [
    { id, title: "Our little valley", owner: 0, members: 2, active: null },
  ]);
  assert.equal((await request(a, "list")).valleys[0].owner, 1);
  await request(b, "remove", { id });
  await request(b, "enter", entry(id), 403);
  assert.equal((await request(a, "list")).valleys[0].members, 1);
  await request(a, "remove", { id });
  assert.deepEqual((await request(a, "list")).valleys, []);
});
test("an invite can be redeemed by exactly one phone even with overlapping taps", async () => {
  const { a, id, request, env } = await pair();
  const link = await request(a, "invite", { id });
  await request(a, "accept", link);
  const c = key(),
    d = key();
  const calls = await Promise.allSettled([
    request(c, "accept", link),
    request(d, "accept", link),
  ]);
  assert.equal(calls.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await request(a, "list")).valleys[0].members, 3);
  const old = await request(a, "invite", { id });
  env.DB.prepare("UPDATE invitations SET expires=?").bind(1).run();
  await request(key(), "accept", old, 410);
});
test("overlapping arrivals share one host and secret, expired taps cannot open new walks", async () => {
  const { a, b, id, request, env } = await pair();
  const [first, second] = await Promise.all([
    request(a, "enter", entry(id)),
    request(b, "enter", entry(id, "Lily")),
  ]);
  assert.equal(first.hosting + second.hosting, 1);
  assert.equal(first.proof, second.proof);
  assert.equal(first.peer, second.peer);
  const host = first.hosting ? a : b,
    guest = first.hosting ? b : a;
  const visit = first.visit;
  const home = await request(guest, "list");
  assert.equal(home.valleys[0].active, first.username);
  assert(!JSON.stringify(home).includes(first.proof));
  await request(guest, "release", { id, visit }, 410);
  await request(host, "renew", { id, visit });
  await request(guest, "enter", { ...entry(id), visit });
  await request(host, "release", { id, visit });
  await request(guest, "enter", { ...entry(id), visit }, 410);
  assert.equal((await request(guest, "list")).valleys[0].active, null);
  const next = await request(guest, "enter", entry(id));
  assert.equal(next.hosting, 1);
  assert.notEqual(next.proof, first.proof);
  await request(host, "enter", { ...entry(id), visit }, 410);
  env.DB.prepare("UPDATE valleys SET lease=0 WHERE id=?").bind(id).run();
  const switched = await request(host, "enter", entry(id));
  assert.equal(switched.hosting, 1);
  await request(guest, "renew", { id, visit: next.visit }, 410);
});
test("only other opted-in members get encrypted Web Push, no duplicates on reconnect, prune 410", async (t) => {
  const { a, b, id, request, env } = await pair();
  const endpoints = [],
    subA = subscription(),
    subB = subscription();
  let status = 201;
  t.mock.method(globalThis, "fetch", async (url, params) => {
    endpoints.push({ url, ...params });
    return new Response(null, { status });
  });
  for (const endpoint of [
    "http://web.push.apple.com/abc",
    "https://example.net/x",
    "https://web.push.apple.com.example.com/x",
    "https://localhost:3000/",
  ]) {
    await request(b, "subscribe", { subscription: { ...subB, endpoint } }, 400);
  }
  await request(a, "subscribe", { subscription: subA });
  await request(b, "subscribe", { subscription: subB });
  const first = await request(a, "enter", entry(id));
  assert.equal(endpoints.length, 1);
  assert.equal(endpoints[0].url, subB.endpoint);
  const { headers, body, redirect } = endpoints[0];
  assert.equal(redirect, "error");
  assert.equal(headers["content-encoding"], "aes128gcm");
  assert.match(headers.authorization, /^vapid t=.+, k=.+$/);
  assert.equal(headers.ttl, "90");
  assert.equal(body.byteLength, 4096);
  assert(!Buffer.from(body).includes("Moss"));
  await request(b, "enter", entry(id, "Lily"));
  await request(a, "renew", { id, visit: first.visit });
  await request(a, "release", { id, visit: first.visit });
  await request(a, "enter", entry(id));
  assert.equal(endpoints.length, 1);
  env.DB.prepare("UPDATE valleys SET lease=0 WHERE id=?").bind(id).run();
  status = 410;
  await request(b, "enter", entry(id, "Lily"));
  assert.equal(endpoints.length, 2);
  assert.equal(endpoints[1].url, subA.endpoint);
  assert.equal((await request(a, "list")).enabled, false);
  await request(b, "unsubscribe");
  assert.equal((await request(b, "list")).enabled, false);
});
