import roomPlan from "./plan.js";
import worldPlan from "./world-plan.js";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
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
  assert.equal(redirect, "manual");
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
test("an older client cannot request a manual push even with a subscription", async (t) => {
  const { a, id, request } = await pair();
  const send = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 201 }),
  );
  await request(a, "subscribe", { subscription: subscription() });
  await request(a, "test-alert", {}, 403);
  await request(a, "test-alert", { id }, 404);
  assert.equal(send.mock.callCount(), 0);
  assert.equal((await request(a, "list")).enabled, true);
});

test("the house and its keepsakes persist for valley members and disappear with the valley", async () => {
  const { request, env, a, b, id } = await pair();
  const outsider = key();
  for (const name of [
    "home",
    "write",
    "photo",
    "decorate",
    "plant",
    "paint",
    "clear",
    "erase",
  ])
    await request(outsider, name, { id }, 403);
  const item = {
    id,
    author: "Lily",
    room: "kitchen",
    anchor: "Kitchen table",
    x: 1.75,
    z: 1,
    kind: "note",
    text: "Tea at dusk!",
  };
  const { id: note } = await request(a, "write", item);
  await request(b, "erase", { id, item: note }, 403);
  await request(b, "write", { ...item, room: "unknown" }, 400);
  await request(b, "write", { ...item, x: 300 }, 400);
  await request(b, "write", { ...item, text: "" }, 400);
  await request(b, "decorate", { id, name: "rug", value: 3 }, 400);
  await request(b, "decorate", { id, name: "frame", value: note }, 400);
  await request(b, "decorate", { id, name: "wallpaper", value: 1 });
  await request(a, "decorate", { id, name: "houseName", value: "The Nest" });
  const image = "data:image/jpeg;base64,/9j/AAAA";
  await request(
    a,
    "write",
    { ...item, kind: "photo", image: "data:text/html;base64,X" },
    400,
  );
  const { id: photo } = await request(b, "write", {
    ...item,
    kind: "photo",
    text: "",
    image,
  });
  await request(a, "decorate", { id, name: "frame", value: photo });
  const data = await request(b, "home", { id });
  assert.equal(data.items.length, 2);
  assert.deepEqual(data.decor, {
    wallpaper: 1,
    houseName: "The Nest",
    frame: photo,
  });
  assert.equal(data.items.find((i) => i.id === note).mine, 0);
  assert.equal(data.items.find((i) => i.id === note).text, item.text);
  assert.equal(data.items.find((i) => i.id === photo).mine, 1);
  assert.ok(!JSON.stringify(data).includes("device"));
  assert.ok(!JSON.stringify(data).includes("base64"));
  assert.equal((await request(a, "photo", { id, item: photo })).image, image);
  await request(b, "erase", { id, item: photo });
  assert.ok(!("frame" in (await request(a, "home", { id })).decor));
  await request(b, "photo", { id, item: photo }, 404);
  await request(b, "remove", { id });
  await request(b, "home", { id }, 403);
  await request(a, "remove", { id });
  for (const table of ["keepsakes", "home_decor", "brushstrokes"])
    assert.equal(
      env.DB.prepare("SELECT COUNT(*) AS n FROM " + table)
        .bind()
        .first().n,
      0,
    );
});
test("friends can take turns painting and growing a garden", async () => {
  const { request, a, b, id } = await pair();
  await request(a, "plant", { id, crop: "carrots" });
  await request(b, "plant", { id, crop: "flowers" }, 409);
  await request(b, "plant", { id, crop: "pick" }, 409);
  for (const phone of [a, b, a])
    await request(phone, "plant", { id, crop: "water" });
  assert.equal((await request(b, "home", { id })).decor.garden.water, 3);
  await request(b, "plant", { id, crop: "pick" });
  await request(a, "plant", { id, crop: "flowers" });
  const stroke = {
    id: key().slice(0, 16),
    color: 2,
    width: 1,
    points: [900, 230, 1000, 690],
  };
  await request(a, "paint", { id, stroke });
  await request(
    b,
    "paint",
    { id, stroke: { ...stroke, points: [-2, 1000] } },
    400,
  );
  await request(b, "paint", { id, stroke: { ...stroke, width: 7 } }, 400);
  assert.deepEqual((await request(b, "home", { id })).strokes, [stroke]);
  await request(b, "clear", { id });
  assert.deepEqual((await request(a, "home", { id })).strokes, []);
});

test("every preset fits the same square grid and an odd turn swaps the footprint", () => {
  for (const name in roomPlan.definitions) {
    for (const layout of [0, 1, 2])
      assert.ok(roomPlan.valid(name, roomPlan.layout(name, { layout })), name);
  }
  const sofa = roomPlan.definitions.lounge.sofa;
  for (let turn = 0; turn < 4; turn++) {
    const { w, h } = roomPlan.rect(sofa, [2, 1, turn]);
    assert.deepEqual([w, h], turn % 2 ? [1, 3] : [3, 1]);
  }
});
test("private grid edits merge, preserve old keepsakes and reject stale moves and blocked landings", async () => {
  const { request, id, a, b } = await pair();
  const move = {
    id,
    area: "lounge",
    item: "sofa",
    before: [2, 1, 0],
    at: [3, 0, 1],
  };
  await request(key(), "arrange", move, 403);
  await request(a, "decorate", { id, name: "plan.lounge", value: {} }, 400);
  await request(a, "decorate", { id, name: "wallpaper", value: 2 });
  const note = await request(a, "write", {
    id,
    author: "Birch",
    text: "A note for tomorrow",
    kind: "note",
    anchor: "Sofa",
    room: "lounge",
    x: 0,
    z: 0,
  });
  for (const at of [[0.5, 0, 0], [1, 1, 4], [1, 1, -1], [0, 2, 0, 0], null])
    await request(a, "arrange", { ...move, at }, 400);
  for (const at of [
    [0, 0, 0],
    [3, 5, 0],
    [7, 2, 0],
    [3, 3, 0],
  ])
    await request(a, "arrange", { ...move, at }, 409);
  await request(a, "arrange", { ...move, item: "toString" }, 400);
  await Promise.all([
    request(a, "arrange", move),
    request(b, "arrange", {
      ...move,
      item: "lamp",
      before: [7, 4, 0],
      at: [6, 3, 0],
    }),
  ]);
  await request(b, "arrange", { ...move, at: [1, 2, 0] }, 409);
  await request(
    a,
    "arrange",
    { ...move, item: "pot", before: [0, 0, 0], at: [2, 0, 0] },
    409,
  );
  await request(a, "arrange", {
    ...move,
    item: "pot",
    before: [0, 0, 0],
    at: [0, 1, 0],
  });
  await request(a, "arrange", {
    ...move,
    area: "yard",
    item: "bench",
    before: [1, 2, 0],
    at: [0, 2, 1],
  });
  const { decor, items } = await request(b, "home", { id });
  assert.deepEqual(decor["plan.lounge"].sofa, [3, 0, 1]);
  assert.deepEqual(decor["plan.lounge"].lamp, [6, 3, 0]);
  assert.deepEqual(decor["plan.lounge"].pot, [0, 1, 0]);
  assert.deepEqual(decor["plan.yard"].bench, [0, 2, 1]);
  assert.equal(decor.wallpaper, 2);
  assert.equal(items[0].id, note.id);
});

test("an existing lounge gains a movable piano without displacing saved furniture", async () => {
  const { request, env, a, b, id } = await pair();
  const old = roomPlan.layout("lounge");
  delete old.piano;
  old.lamp = [5, 1, 0];
  env.DB.prepare("INSERT INTO home_decor(valley,name,value) VALUES(?,?,?)")
    .bind(id, "plan.lounge", JSON.stringify(old))
    .run();
  const plan = (await request(a, "home", { id })).decor["plan.lounge"];
  assert.ok(roomPlan.valid("lounge", plan));
  assert.deepEqual(plan, roomPlan.layout("lounge", { "plan.lounge": old }));
  assert.deepEqual({ ...plan, piano: undefined }, { ...old, piano: undefined });
  assert.notDeepEqual(plan.piano, old.lamp);
  const move = {
    id,
    area: "lounge",
    item: "piano",
    before: plan.piano,
    at: [6, 2, 1],
  };
  await request(a, "arrange", move);
  const updated = (await request(b, "home", { id })).decor["plan.lounge"];
  assert.deepEqual(updated, { ...old, piano: move.at });
  await request(b, "arrange", { ...move, at: [5, 2, 0] }, 409);
});

test("the private book retains phone photos, protects concurrent edits and removes withdrawn prints", async () => {
  const { request, env, a, b, id } = await pair();
  const image = "data:image/jpeg;base64,/9j/" + "AbcD".repeat(78000);
  const fields = {
    id,
    author: "Fern",
    kind: "photo",
    image,
    room: "attic",
    x: 1,
    z: 0,
    text: "Bridge",
    anchor: "Album desk",
    memoryDate: "2024-02-29",
  };
  await request(a, "write", { ...fields, memoryDate: "2025-02-29" }, 400);
  const { id: first } = await request(a, "write", fields);
  const { id: second } = await request(b, "write", {
    ...fields,
    text: "Meadow",
  });
  const keyFor = (item) => "memories/" + id + "/" + item + ".jpg";
  assert.ok(await env.BUCKET.get(keyFor(first)));
  const outsider = key();
  await request(outsider, "photo", { id, item: first }, 403);
  assert.equal((await request(b, "photo", { id, item: first })).image, image);
  const piece = {
    id: first,
    x: 0.36,
    y: 0.5,
    w: 0.65,
    angle: -5,
    caption: "In the sunshine 🌤",
  };
  const page = {
    title: "Our day",
    paper: 1,
    pieces: [piece, { ...piece, id: second }],
  };
  const pages = [page, { ...page, pieces: [piece] }];
  const book = { id, revision: 0, pages };
  await request(outsider, "book", book, 403);
  await request(b, "decorate", { id, name: "scrapbook", value: book }, 400);
  await request(
    b,
    "book",
    { ...book, pages: [{ ...page, pieces: [{ ...piece, w: 100 }] }] },
    400,
  );
  await request(
    b,
    "book",
    {
      ...book,
      pages: [{ ...page, pieces: [{ ...piece, id: key().slice(0, 32) }] }],
    },
    409,
  );
  assert.equal((await request(a, "book", book)).revision, 1);
  await request(b, "book", book, 409);
  const { items, decor } = await request(b, "home", { id });
  assert.equal(items[0].memoryDate, fields.memoryDate);
  assert.ok(!JSON.stringify(items).includes("base64"));
  assert.deepEqual(decor.scrapbook, { revision: 1, pages });
  await request(b, "erase", { id, item: first }, 403);
  assert.ok(await env.BUCKET.get(keyFor(first)));
  await request(a, "erase", { id, item: first });
  assert.equal(await env.BUCKET.get(keyFor(first)), null);
  const updated = (await request(b, "home", { id })).decor.scrapbook;
  assert.equal(updated.revision, 2);
  assert.deepEqual(updated.pages[0].pieces, [page.pieces[1]]);
  assert.deepEqual(updated.pages[1].pieces, []);
  await request(b, "book", { ...book, revision: 2 }, 409);
  await request(b, "book", { ...book, revision: 2, pages: updated.pages });
  await request(b, "remove", { id });
  assert.ok(await env.BUCKET.get(keyFor(second)));
  await request(a, "remove", { id });
  assert.equal(await env.BUCKET.get(keyFor(second)), null);
});
test("older inline photos remain readable when the shared bucket is enabled", async () => {
  const { request, env, a, b, id } = await pair();
  const bucket = env.BUCKET;
  delete env.BUCKET;
  const image = "data:image/jpeg;base64,/9j/AAAA";
  const { id: item } = await request(a, "write", {
    id,
    author: "Fern",
    kind: "photo",
    x: 0,
    z: 0,
    text: "",
    image,
    room: "",
  });
  env.BUCKET = bucket;
  assert.equal((await request(b, "photo", { id, item })).image, image);
});

test("the first voxel stroke checkpoints a flat valley, preserving both members' edits", async () => {
  const { request, env, a, b, id } = await pair();
  const legacy = {
    revision: 171,
    cells: { "-32,-32": [3, 4], "-17,-1": [2, 1], "-1,11": [0, 3] },
    objects: {
      lighthouse: { kind: "lighthouse", x: -2, z: -58, turn: 3 },
      p0123456789abcdef: { kind: "bench", x: -76, z: -58, turn: 0 },
      tree330713489: { kind: "tree", x: -5, z: 18, turn: 1 },
    },
  };
  const store = (value) =>
    env.DB.prepare(
      "INSERT OR REPLACE INTO home_decor(valley,name,value) VALUES(?,'world',?)",
    )
      .bind(id, JSON.stringify(value))
      .run();
  const saved = async () =>
    JSON.parse(
      (
        await env.DB.prepare(
          "SELECT value FROM home_decor WHERE valley=? AND name='world'",
        )
          .bind(id)
          .first()
      ).value,
    );
  const board = { id, worldFormat: 2 };
  await request(a, "decorate", { id, name: "houseName", value: "Willow" });
  await store(legacy);
  const initial = await request(b, "home", board);
  assert.deepEqual(worldPlan.unpack(initial.decor.world), legacy);
  const { foundations } = await request(a, "home", { ...board, isles: true });
  assert.equal(foundations.length, 6);
  assert.deepEqual(initial.decor.world.chunks["-2,-1"][255], [2, 1]);
  assert.deepEqual(await saved(), legacy);
  const patch = {
    ...board,
    revision: 171,
    cells: {
      "-1,-1": [0, 0, -1, "00001"],
      "0,0": [0, 0, 1],
      "64,32": [0, 2, null, "101"],
    },
  };
  await request(a, "world", patch);
  await request(b, "world", patch, 409);
  const updated = await saved();
  assert.deepEqual(updated.legacy, legacy);
  assert.deepEqual(updated.foundations, foundations);
  assert.deepEqual(updated.chunks["-1,-1"][255], [0, 0, -1, "00001"]);
  assert.deepEqual(updated.chunks["0,0"][0], [0, 0, 1]);
  assert.deepEqual(updated.chunks["4,2"][0], [0, 2, null, "101"]);
  const home = await request(b, "home", board);
  assert.ok(!("legacy" in home.decor.world));
  assert.equal(home.decor.houseName, "Willow");
  assert.deepEqual(
    worldPlan.unpack(home.decor.world),
    worldPlan.merge(legacy, patch),
  );
  await request(
    b,
    "world",
    { id, revision: 172, cells: { "64,32": null } },
    409,
  );
  await request(b, "world", {
    ...board,
    revision: 172,
    cells: { "64,32": null, "0,0": null, "-1,-1": null },
  });
  assert.deepEqual((await saved()).legacy, legacy);
  assert.deepEqual((await request(a, "home", { id })).decor.world, {
    ...legacy,
    revision: 173,
  });
  for (const invalid of [
    { ...updated, format: 3 },
    { ...updated, chunks: { "-1,0": { 256: [1, 1] } } },
  ]) {
    await store(invalid);
    await request(b, "home", board, 409);
    await request(a, "world", { ...patch, revision: 172 }, 409);
    assert.deepEqual(await saved(), invalid);
  }
});

test("island foundations preserve pre-existing builds and outdoor memories only", async () => {
  const { request, env, id, a, b } = await pair();
  const packed = worldPlan.pack({
    revision: 42,
    cells: { "-35,40": [0, 3], "42,8": [0, 0, 1, "010102"] },
    objects: { house: { kind: "house", x: -31, z: 46, turn: 2 } },
  });
  await env.DB.prepare(
    "INSERT INTO home_decor(valley,name,value) VALUES(?,'world',?)",
  )
    .bind(id, JSON.stringify(packed))
    .run();
  const note = {
    id,
    room: "",
    kind: "note",
    anchor: "Tree",
    text: "A note for you",
    author: "Moss",
    x: -82,
    z: 33,
  };
  const { id: pin } = await request(a, "write", note);
  // Simulate a pin predating the archipelago.
  await env.DB.prepare("UPDATE keepsakes SET created=1 WHERE id=?")
    .bind(pin)
    .run();
  const read = { id, isles: true, worldFormat: 2 };
  const initial = await request(b, "home", read);
  const at = (x, z, r) => 128 + x + 256 * (128 + z) + 65536 * r;
  assert.deepEqual(initial.foundations, [
    at(-82, 33, 3),
    at(42, 8, 4),
    at(-35, 40, 4),
    at(-31, 46, 10),
  ]);
  assert.deepEqual(initial.decor, { world: packed });
  assert.equal(initial.items[0].text, note.text);
  await request(b, "write", { ...note, x: 50, z: -15, kind: "flowers" });
  const cells = { "53,-15": [0, 2] };
  await request(a, "world", { ...read, revision: 42, cells, foundations: [] });
  const refreshed = await request(b, "home", read);
  assert.deepEqual(refreshed.foundations, initial.foundations);
  assert.deepEqual(
    worldPlan.unpack(refreshed.decor.world),
    worldPlan.merge(worldPlan.unpack(packed), { cells }),
  );
  assert.equal(refreshed.items.length, 2);
  assert.ok(
    !(
      "foundations" in
      (await request(b, "home", { ...read, worldRevision: 43 }))
    ),
  );
});

test("the larger chart preserves a previous island board and its newer notes only once", async () => {
  const { request, env, id, a, b } = await pair();
  const old = 128 + 10 + 256 * (128 - 22) + 65536 * 10;
  const board = { revision: 3, cells: { "79,5": [0, 2] }, objects: {} };
  const saved = { ...worldPlan.pack(board), foundations: [old] };
  await env.DB.prepare(
    "INSERT INTO home_decor(valley,name,value) VALUES(?,'world',?), (?,'shoreSince','1')",
  )
    .bind(id, JSON.stringify(saved), id)
    .run();
  const note = {
    id,
    room: "",
    kind: "note",
    anchor: "Tree",
    text: "From the harbour",
    author: "Moss",
    x: 36,
    z: -12,
  };
  const { id: pin } = await request(a, "write", note);
  await env.DB.prepare("UPDATE keepsakes SET created=2 WHERE id=?")
    .bind(pin)
    .run();
  const get = { id, isles: true, worldFormat: 2 };
  const expected = [
    old,
    ...[
      [36, -12, 3],
      [79, 5, 4],
    ].map(
      ([x, z, r]) => worldPlan.isleFlag + 128 + x + 256 * (128 + z) + 65536 * r,
    ),
  ];
  const read = await request(b, "home", get);
  assert.deepEqual(read.foundations, expected);
  assert.deepEqual(read.decor.world, worldPlan.pack(board));
  await request(b, "write", { ...note, x: 133, z: -8, kind: "flowers" });
  const cells = { "132,0": [0, 3, 1] };
  await request(a, "world", {
    ...get,
    revision: 3,
    cells,
    foundations: [],
    atlas: 1,
  });
  await request(b, "world", {
    ...get,
    revision: 4,
    cells: { "132,1": [0, 0, 1] },
  });
  const result = await request(a, "home", get);
  assert.deepEqual(result.foundations, expected);
  assert.ok(result.items.some((p) => p.id === pin && p.text === note.text));
  assert.deepEqual(worldPlan.unpack(result.decor.world).cells, {
    ...board.cells,
    ...cells,
    "132,1": [0, 0, 1],
  });
});

test("block layers and total block count are bounded", () => {
  const world = worldPlan.empty();
  for (const v of [
    [0, 0, 0],
    [1, 0, -1],
    [0, 1, null, "0010"],
    [0, 0, 1, "5"],
    [0, 1, 1, "3".repeat(25)],
    [0, 1, 13],
  ]) {
    assert.throws(() => worldPlan.merge(world, { cells: { "0,0": v } }));
  }
  for (let i = 0; i < 512; i++)
    world.cells[(i % 32) + "," + Math.floor(i / 32)] = [
      0,
      0,
      null,
      "2".repeat(16),
    ];
  assert.ok(worldPlan.valid(world));
  assert.throws(
    () => worldPlan.merge(world, { cells: { "-1,0": [0, 0, null, "1"] } }),
    /Remove/,
  );
});

test("members share editable land and buildings without rewriting other keepsakes", async () => {
  const { request, a, b, id } = await pair();
  await request(a, "decorate", { id, name: "houseName", value: "Willow" });
  const oldHouse = await request(b, "home", { id });
  const patch = {
    cells: { "1,2": [-3, 1], "-12,30": [5, 4] },
    objects: {
      house: { kind: "house", x: -34, z: 5, turn: 2 },
      lighthouse: { kind: "lighthouse", x: -46, z: -12, turn: 1 },
      post: { kind: "post", x: -30, z: 0, turn: 0 },
      garden: { kind: "garden", x: 7, z: -3, turn: 3 },
      tree999999999: { kind: "tree", x: 17, z: 22, turn: 0 },
      p0123456789abcdef: { kind: "bench", x: -11, z: 4, turn: 0 },
    },
  };
  await request(key(), "world", { id, revision: 0, ...patch }, 403);
  await request(a, "decorate", { id, name: "world", value: patch }, 400);
  assert.deepEqual(await request(b, "home", { id }), oldHouse);
  assert.deepEqual(await request(a, "world", { id, revision: 0, ...patch }), {
    revision: 1,
  });
  const saved = await request(b, "home", { id });
  assert.deepEqual(saved.decor.world, { revision: 1, ...patch });
  assert.deepEqual(
    await request(b, "home", { id, worldRevision: 1 }),
    oldHouse,
  );
  assert.deepEqual(await request(b, "home", { id, worldRevision: 0 }), saved);
  await request(b, "world", { id, revision: 0, ...patch }, 409);
  const undo = {
    cells: { "1,2": [0, 0], "-12,30": null },
    objects: {
      house: null,
      tree999999999: { ...patch.objects.tree999999999, kind: "stump" },
    },
  };
  await request(b, "world", { id, revision: 1, ...undo });
  const expected = worldPlan.merge(saved.decor.world, undo, 1);
  assert.equal(expected.objects.house, undefined);
  assert.deepEqual(expected.cells, {});
  assert.equal(expected.objects.tree999999999.kind, "stump");
  oldHouse.decor.world = expected;
  assert.deepEqual(await request(a, "home", { id }), oldHouse);
  await request(b, "remove", { id });
  await request(b, "world", { id, revision: 2, ...patch }, 403);
  await request(a, "remove", { id });
  await request(a, "home", { id }, 403);
});

test("two phones editing the same revision cannot overwrite each other", async () => {
  const { request, env, a, b, id } = await pair();
  const first = { id, revision: 0, cells: { "3,3": [1, 1] } };
  const second = { id, revision: 0, cells: { "4,4": [2, 1] } };
  // Hold both snapshots until both readers have seen the empty world.
  const prepare = env.DB.prepare;
  const barrier = Promise.withResolvers();
  let reads = 0;
  env.DB.prepare = (query) => {
    if (!query.startsWith("SELECT value FROM home_decor"))
      return prepare(query);
    return {
      bind(...args) {
        const stmt = prepare(query).bind(...args);
        return {
          async first() {
            const before = stmt.first();
            if (++reads === 2) barrier.resolve();
            await barrier.promise;
            return before;
          },
        };
      },
    };
  };
  const writes = await Promise.allSettled([
    request(a, "world", first),
    request(b, "world", second),
  ]);
  assert.equal(reads, 2);
  assert.equal(writes.filter((w) => w.status === "fulfilled").length, 1);
  assert.match(
    writes.find((w) => w.status === "rejected").reason.message,
    /The valley changed/,
  );
  const [winner, loser] =
    writes[0].status === "fulfilled" ? [first, second] : [second, first];
  assert.deepEqual(
    (await request(a, "home", { id })).decor.world.cells,
    winner.cells,
  );
  await request(b, "world", { ...loser, revision: 1 });
  assert.deepEqual((await request(a, "home", { id })).decor.world.cells, {
    ...first.cells,
    ...second.cells,
  });
});

test("malformed terrain and unknown or mis-keyed items never enter a save", async () => {
  const { request, a, id } = await pair();
  const object = { kind: "bench", x: 4, z: 9, turn: 1 };
  const item = "p1234567890abcdef";
  const objects = [
    null,
    [],
    { tree1: object },
    { tree001: null },
    { tree3333333333: null },
    { lighthouse: object },
    { ["__proto__"]: object },
    { constructor: object },
    { xx: object },
    ...[
      { kind: "house" },
      { kind: "unknown" },
      { x: 59.5 },
      { x: 150 },
      { z: -150 },
      { turn: 4 },
      { foo: 1 },
    ].map((s) => ({ [item]: { ...object, ...s } })),
  ];
  for (const entry of objects) {
    await request(
      a,
      "world",
      { id, revision: 0, cells: { "2,1": [0, 2] }, objects: entry },
      400,
    );
  }
  for (const cells of [
    null,
    [],
    {},
    { "-0,1": null },
    { "0,01": null },
    { "123,124": [1, 0] },
    { "150,0": [1, 0] },
    { ["__proto__"]: [1, 0] },
    ...[[6, 0], [-4, 0], [0, 5], [1, 1.3], [1, "1"], {}, [1], true].map(
      (v) => ({ "0,0": v }),
    ),
  ])
    await request(a, "world", { id, revision: 0, cells }, 400);
  await request(
    a,
    "world",
    { id, revision: 0, objects: { oversized: "X".repeat(16500) } },
    413,
  );
  assert.deepEqual((await request(a, "home", { id })).decor, {});
});

test("patch limits allow replacement at capacity and protect untouched layers", () => {
  const { cells, objects, stroke } = worldPlan.limits;
  const ground = Array.from({ length: cells + 1 }, (_, i) => [
    (i % 60) - 50 + "," + Math.floor(i / 60),
    [3, 1],
  ]);
  const furniture = Array.from({ length: objects }, (_, i) => [
    "p" + i.toString(16).padStart(16, "0"),
    {
      kind: worldPlan.kinds[i % worldPlan.kinds.length],
      x: (i % 50) - 40,
      z: -10 - Math.floor(i / 50),
      turn: i % 4,
    },
  ]);
  let prev = worldPlan.empty();
  const tooLarge = Object.fromEntries(ground.slice(0, stroke + 1));
  assert.throws(() => worldPlan.merge(prev, { cells: tooLarge }), /smaller/);
  for (let i = 0; i < cells; i += stroke)
    prev = worldPlan.merge(prev, {
      cells: Object.fromEntries(ground.slice(i, Math.min(cells, i + stroke))),
    });
  const squares = prev.cells;
  for (let i = 0; i < objects; i += stroke)
    prev = worldPlan.merge(prev, {
      objects: Object.fromEntries(furniture.slice(i, i + stroke)),
    });
  assert.equal(prev.cells, squares);
  assert.ok(worldPlan.valid(prev));
  const extra = Object.fromEntries(ground.slice(-1));
  assert.throws(() => worldPlan.merge(prev, { cells: extra }), /Restore/);
  const next = worldPlan.merge(prev, {
    cells: { ...extra, [ground[0][0]]: null },
  });
  assert.equal(next.objects, prev.objects);
  assert.ok(worldPlan.valid(next));
  assert.throws(
    () =>
      worldPlan.merge(next, {
        objects: { tree0: { kind: "tree", x: 0, z: 0, turn: 0 } },
      }),
    /away/,
  );
  assert.deepEqual(prev.cells[ground[0][0]], [3, 1]);
});

test("quick-room snapshots are checked and a slow home refresh cannot roll back a stroke", async () => {
  const script = readFileSync(
    existsSync("dist/diary.js") ? "dist/diary.js" : "diary.js",
    "utf8",
  );
  const home = Promise.withResolvers(),
    broadcasts = [],
    calls = [];
  const book = vm.runInNewContext(script + ";diary", {
    worldPlan,
    clearTimeout,
    setTimeout,
    broadcast: (packet) => broadcasts.push(packet),
    valleyHome: {
      inside: (action, data) => {
        calls.push({ action, data });
        return action === "home"
          ? home.promise.then((value) => structuredClone(value))
          : Promise.resolve({ revision: data.revision + 1 });
      },
    },
  });
  const patch = { cells: { "-1,2": [1, 3] } };
  assert.equal(await book.editWorld(patch, 0), 1);
  assert.equal(book.importWorld(worldPlan.empty()), false);
  assert.equal(
    book.importWorld({ revision: 2, cells: {}, objects: { tree1: {} } }),
    false,
  );
  const atTwo = worldPlan.merge(book.decor.world, { cells: { "0,1": [0, 1] } });
  assert.equal(book.importWorld(atTwo), true);
  await assert.rejects(book.editWorld(patch, 1), /valley changed/);
  assert.equal(calls.length, 0);
  book.reset({ id: "test" });
  assert.equal(book.importWorld(atTwo), false);
  assert.equal(await book.editWorld(patch, 0), 1);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].action, "world");
  assert.equal(broadcasts[0].kind, "household");
  home.resolve({ decor: { houseName: "Lily" }, items: [], strokes: [] });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(book.decor.houseName, "Lily");
  assert.deepEqual(book.decor.world.cells, patch.cells);
  await book.set("fire", true);
  assert.equal(calls.at(-1).data.worldRevision, 1);
  assert.deepEqual(book.decor.world.cells, patch.cells);
  const leaving = book.editWorld({ cells: { "0,1": [0, 1] } }, 1);
  book.reset();
  await assert.rejects(leaving, /left this walk/);
  assert.equal(book.decor.world, undefined);
});

test("new headlands leave old shoreline edits, outdoor flowers and builds undisturbed", async () => {
  const { request, env, id, a, b } = await pair();
  const board = {
    revision: 4,
    cells: { "62,39": [0, 0, -1] },
    objects: { p1111111111111111: { kind: "lantern", x: 89, z: 15, turn: 1 } },
  };
  await env.DB.prepare(
    "INSERT INTO home_decor(valley,name,value) VALUES(?,'world',?)",
  )
    .bind(
      id,
      JSON.stringify({ ...worldPlan.pack(board), atlas: 1, foundations: [] }),
    )
    .run();
  const flower = {
    id,
    room: "",
    kind: "flowers",
    anchor: "Sea",
    text: "A daisy",
    author: "Moss",
    x: 38,
    z: -49,
  };
  const { id: pin } = await request(a, "write", flower);
  const get = { id, isles: true, outings: true, worldFormat: 2 };
  const read = await request(b, "home", get);
  const expected = worldPlan.protectedBays(board, [flower]);
  assert.deepEqual(read.protectedBays, expected);
  for (const [x, z] of [
    [62, 39.5],
    [89, 15],
    [39, -49],
  ]) {
    assert.ok(
      expected.some(
        (i) =>
          worldPlan.headlands[i][0] === x && worldPlan.headlands[i][1] === z,
      ),
    );
  }
  assert.ok(expected.length < worldPlan.headlands.length / 2);
  await request(b, "world", {
    ...get,
    revision: 4,
    protectedBays: [],
    trade: { action: "gather", item: "wood" },
  });
  await request(a, "world", {
    ...get,
    revision: 5,
    cells: { "-92,-81": [0, 4] },
  });
  const after = await request(a, "home", get);
  assert.deepEqual(after.protectedBays, expected);
  const saved = worldPlan.unpack(after.decor.world);
  assert.deepEqual(saved.cells["62,39"], [0, 0, -1]);
  assert.deepEqual(saved.objects, board.objects);
  assert.deepEqual(saved.bag.items, { wood: 1 });
  assert.ok(after.items.some((s) => s.id === pin));
});

test("the shared backpack spends ingredients once across devices, gifts and displays", async () => {
  const { request, a, b, id } = await pair();
  const change = (device, revision, trade, status = 200) =>
    request(device, "world", { id, revision, trade, worldFormat: 2 }, status);
  const read = async () =>
    worldPlan.unpack(
      (
        await request(a, "home", {
          id,
          isles: true,
          worldFormat: 2,
          outings: true,
        })
      ).decor.world,
    );
  await change(b, 0, { action: "gather", item: "pie" }, 400);
  await change(a, 0, { action: "gather", item: "apples" });
  await change(b, 1, { action: "gather", item: "apples" });
  await change(a, 2, { action: "make", item: "pie" }, 400);
  await change(b, 2, { action: "gather", item: "honeycomb" });
  await change(a, 3, { action: "make", item: "pie" });
  await change(b, 3, { action: "make", item: "pie" }, 409);
  assert.deepEqual((await read()).bag.items, { pie: 1 });
  await change(a, 4, {
    action: "wrap",
    item: "pie",
    from: "Birch",
    to: "Pine",
  });
  const gift = (await read()).bag.gifts[0];
  assert.equal(gift.to, "Pine");
  await change(a, 5, { action: "eat", item: "pie" }, 400);
  await change(b, 5, { action: "open", id: gift.id });
  await change(b, 6, { action: "open", id: gift.id }, 400);
  await change(b, 6, { action: "display", item: "pie", slot: "table" });
  assert.deepEqual((await read()).bag.home, { table: "pie" });
  await change(a, 7, { action: "display", slot: "table", item: null });
  const place = {
    id,
    revision: 8,
    worldFormat: 2,
    objects: { p1111111111111111: { kind: "pie", x: 4, z: 15, turn: 0 } },
  };
  await request(a, "world", place);
  const world = await read();
  assert.deepEqual(world.bag.items, {});
  await request(
    a,
    "world",
    {
      ...place,
      revision: 9,
      objects: { p2222222222222222: place.objects.p1111111111111111 },
    },
    400,
  );
  await request(b, "world", {
    ...place,
    revision: 9,
    objects: { p1111111111111111: null },
  });
  assert.deepEqual((await read()).bag.items, { pie: 1 });
  assert.equal(
    worldPlan.valid({ ...world, bag: { ...world.bag, items: { pie: -1 } } }),
    false,
  );
});

test("handmade pieces survive packing, consuming and moving without duplication", () => {
  for (const [item, [, , ingredients]] of Object.entries(worldPlan.crafts)) {
    let board = worldPlan.empty();
    for (const [key, n] of Object.entries(ingredients))
      for (let i = 0; i < n; i++)
        board = worldPlan.merge(board, {
          trade: { action: "gather", item: key },
        });
    const made = worldPlan.merge(board, { trade: { action: "make", item } });
    const piece = { kind: item, x: 2, z: 23, turn: 1 };
    const saved = worldPlan.merge(made, {
      objects: { p1111111111111111: piece },
    });
    const shifted = worldPlan.merge(worldPlan.unpack(worldPlan.pack(saved)), {
      objects: { p1111111111111111: { ...piece, turn: 2 } },
    });
    assert.deepEqual(shifted.bag.items, {});
    assert.deepEqual(
      worldPlan.merge(shifted, { objects: { p1111111111111111: null } }).bag,
      made.bag,
    );
  }
});
