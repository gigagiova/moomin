import { homeAPI } from "./home.mjs";
import { buildPushPayload } from "@block65/webcrypto-web-push";

// A phone holds a random, unlisted membership key. The server stores its digest,
// never the key itself. Usernames are labels, never authorization.
const LEASE = 55000;
const COOLDOWN = 30000;
const HEX = /^[0-9a-f]{32}$/;
const KEY = /^[0-9a-f]{64}$/;
function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
const random = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
async function digest(key) {
  return hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
  );
}
function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
const fail = (error, status = 400) => reply({ error }, status);
const unavailable = () =>
  fail("This device doesn’t have a key to that valley.", 403);
const expired = () =>
  fail("That walk has ended. Enter the valley to start a new one.", 410);
function label(value, n) {
  if (typeof value !== "string" || value.length > n) return "";
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim();
}

// Only send to browser push services, never arbitrary user-supplied URLs.
function validSubscription(s) {
  if (
    typeof s?.endpoint !== "string" ||
    s.endpoint.length > 2048 ||
    !/^[\w-]{87}$/.test(s.keys?.p256dh) ||
    !/^[\w-]{22}$/.test(s.keys?.auth)
  )
    return false;
  try {
    const url = new URL(s.endpoint);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      ([
        "web.push.apple.com",
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
      ].includes(url.hostname) ||
        url.hostname.endsWith(".push.apple.com") ||
        url.hostname.endsWith(".notify.windows.com"))
    );
  } catch {
    return false;
  }
}
// A provider acknowledgement is different from a notification being displayed.
// Return a small diagnostic code, never a private push endpoint or a response body.
async function sendPush(env, row, data, topic) {
  const { device, endpoint, p256dh, auth } = row;
  const sub = { endpoint, keys: { p256dh, auth } };
  if (!validSubscription(sub)) return "expired";
  let stage = "prepare";
  try {
    const payload = await buildPushPayload(
      {
        data,
        options: { ttl: 90, urgency: "high", topic },
      },
      sub,
      JSON.parse(env.VALLEY_PUSH),
    );
    // Workers support manual or follow. Never forward a signed push to a
    // redirect target. Let the runtime calculate Content-Length for the body.
    stage = "transport";
    delete payload.headers["content-length"];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    let res;
    try {
      res = await fetch(endpoint, {
        ...payload,
        redirect: "manual",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }
    await res.body?.cancel().catch(() => {});
    if (res.status === 404 || res.status === 410) {
      await env.DB.prepare(
        "DELETE FROM subscriptions WHERE device=? AND endpoint=?",
      )
        .bind(device, endpoint)
        .run();
      return "expired";
    }
    return res.ok ? "accepted" : "provider-" + res.status;
  } catch (error) {
    if (error?.name === "AbortError") return "timeout";
    if (/redirect/i.test(error?.message)) return "redirect";
    if (/denied|blocked|not allowed|disallowed/i.test(error?.message))
      return "restricted";
    if (/dns|resolve/i.test(error?.message)) return "dns";
    if (/ssl|tls|certificate/i.test(error?.message)) return "tls";
    return stage;
  }
}

async function alertMembers(env, visit, device) {
  const { results } = await env.DB.prepare(
    `SELECT s.* FROM subscriptions s JOIN members m ON m.device=s.device
    JOIN valleys v ON v.id=m.valley WHERE v.id=? AND v.visit=? AND v.lease>? AND m.device<>?`,
  )
    .bind(visit.id, visit.visit, Date.now(), device)
    .all();
  let accepted = 0;
  async function sendNext() {
    while (results.length) {
      const outcome = await sendPush(env, results.pop(), visit, visit.id);
      if (outcome === "accepted") accepted++;
      else console.error("Arrival push", outcome);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(4, results.length) }, sendNext),
  );
  if (!accepted)
    await env.DB.prepare(
      "UPDATE members SET last_alert=0 WHERE valley=? AND device=? AND EXISTS(SELECT 1 FROM valleys WHERE id=? AND visit=?)",
    )
      .bind(visit.id, device, visit.id, visit.visit)
      .run();
}

export async function api(request, env, ctx) {
  const action = new URL(request.url).pathname.slice("/api/valley/".length);
  if (
    request.method !== "POST" ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Use the game to open a valley.", 403);
  const limit = action === "write" ? 132000 : 8192;
  if (Number(request.headers.get("content-length")) > limit)
    return fail("Request is too large.", 413);
  const raw = await request.text();
  if (raw.length > limit) return fail("Request is too large.", 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("Invalid request.");
  }
  if (typeof body?.key !== "string" || !KEY.test(body.key))
    return unavailable();
  const device = await digest(body.key);
  const db = env.DB;
  const sql = (q, ...args) => db.prepare(q).bind(...args);
  const now = Date.now();
  const id = body.id;
  const membership = `EXISTS(SELECT 1 FROM members WHERE valley=valleys.id AND device=?)`;
  if (action === "list") {
    const { results } = await sql(
      `SELECT v.id,v.title,v.owner=? AS owner,
       (SELECT COUNT(*) FROM members WHERE valley=v.id) AS members,
       CASE WHEN v.lease>? THEN v.username END AS active
       FROM valleys v JOIN members m ON m.valley=v.id WHERE m.device=? ORDER BY m.joined DESC`,
      device,
      now,
      device,
    ).all();
    const enabled = !!(await sql(
      "SELECT 1 AS yes FROM subscriptions WHERE device=?",
      device,
    ).first());
    return reply({
      valleys: results,
      enabled,
      publicKey: env.VALLEY_PUSH ? JSON.parse(env.VALLEY_PUSH).publicKey : null,
    });
  }
  if (action === "create") {
    const title = label(body.title, 36);
    if (!title) return fail("Give your valley a name.");
    const newId = random();
    const [added] = await db.batch([
      sql(
        `INSERT INTO valleys(id,title,owner) SELECT ?,?,?
        WHERE (SELECT COUNT(*) FROM members WHERE device=?)<64 RETURNING id`,
        newId,
        title,
        device,
        device,
      ),
      sql(
        "INSERT INTO members(valley,device,joined) SELECT id,?,? FROM valleys WHERE id=?",
        device,
        now,
        newId,
      ),
    ]);
    if (!added.results.length)
      return fail("Remove an old valley before making another.", 409);
    return reply({ id: newId });
  }
  if (action === "accept") {
    if (typeof body.invite !== "string" || !KEY.test(body.invite))
      return fail("Paste a complete valley invitation.");
    const token = await digest(body.invite);
    // Redeem once, atomically. Preview crawlers and the creator cannot consume it.
    const [added, , existing] = await db.batch([
      sql(
        `INSERT OR IGNORE INTO members (valley,device,joined)
        SELECT valley,?,? FROM invitations WHERE token=? AND expires>? RETURNING valley`,
        device,
        now,
        token,
        now,
      ),
      sql(
        "DELETE FROM invitations WHERE token=? AND (changes()>0 OR expires<=?)",
        token,
        now,
      ),
      sql(
        "SELECT valley FROM invitations JOIN members USING(valley) WHERE token=? AND device=?",
        token,
        device,
      ),
    ]);
    const row = added.results[0] || existing.results[0];
    return row
      ? reply({ id: row.valley })
      : fail("That invitation was used or expired. Ask for a new one.", 410);
  }
  if (action === "subscribe") {
    const sub = body.subscription;
    if (!env.VALLEY_PUSH || !validSubscription(sub))
      return fail("This browser’s push service isn’t available.");
    if (
      !(await sql(
        "SELECT valley FROM members WHERE device=? LIMIT 1",
        device,
      ).first())
    )
      return unavailable();
    const result = await sql(
      `INSERT OR IGNORE INTO subscriptions(device,endpoint,p256dh,auth) VALUES (?,?,?,?)
      ON CONFLICT(device) DO UPDATE SET endpoint=excluded.endpoint,p256dh=excluded.p256dh,auth=excluded.auth
      RETURNING device`,
      device,
      sub.endpoint,
      sub.keys.p256dh,
      sub.keys.auth,
    ).first();
    return result
      ? reply({ enabled: true })
      : fail("Reset notifications on this device and try again.", 409);
  }
  if (action === "test-alert") {
    if (!env.VALLEY_PUSH)
      return fail("This installation has no notification service.", 503);
    // Always use the requesting installation's registered endpoint.
    const sub = await sql(
      "SELECT * FROM subscriptions WHERE device=?",
      device,
    ).first();
    if (!sub)
      return fail("Save a valley on this phone first, then retry.", 409);
    const testId =
      typeof body.testId === "string" && HEX.test(body.testId)
        ? body.testId
        : random();
    const result = await sendPush(
      env,
      sub,
      { test: true, testId },
      "device-test",
    );
    if (result !== "accepted") console.error("Notification test", result);
    return reply({ result });
  }
  if (action === "unsubscribe") {
    await sql("DELETE FROM subscriptions WHERE device=?", device).run();
    return reply({ enabled: false });
  }
  if (typeof id !== "string" || !HEX.test(id)) return unavailable();
  if (
    [
      "home",
      "decorate",
      "plant",
      "write",
      "photo",
      "erase",
      "paint",
      "clear",
    ].includes(action)
  ) {
    if (
      !(await sql(
        "SELECT 1 AS yes FROM members WHERE valley=? AND device=?",
        id,
        device,
      ).first())
    )
      return unavailable();
    return homeAPI(action, body, { device, sql, reply, fail, now, random, db });
  }
  if (action === "invite") {
    const token = random(32);
    const [, issued] = await db.batch([
      sql(
        "DELETE FROM invitations WHERE valley=? AND expires<=? AND EXISTS(SELECT 1 FROM valleys WHERE id=? AND owner=?)",
        id,
        now,
        id,
        device,
      ),
      sql(
        `INSERT INTO invitations SELECT ?,id,? FROM valleys WHERE id=? AND owner=?
        AND (SELECT COUNT(*) FROM invitations WHERE valley=?)<100 RETURNING valley`,
        await digest(token),
        now + 86400000,
        id,
        device,
        id,
      ),
    ]);
    return issued.results.length
      ? reply({ invite: token })
      : fail(
          "Only the creator can invite people. Unused links expire after a day.",
          403,
        );
  }
  if (action === "remove") {
    const [deleted, left] = await db.batch([
      sql(
        "DELETE FROM valleys WHERE id=? AND owner=? RETURNING id",
        id,
        device,
      ),
      sql(
        "DELETE FROM members WHERE valley=? AND device=? RETURNING valley",
        id,
        device,
      ),
      sql(
        "UPDATE valleys SET lease=0,host=NULL,peer=NULL,proof=NULL,visit=NULL,username=NULL WHERE id=? AND host=?",
        id,
        device,
      ),
      sql(
        "DELETE FROM subscriptions WHERE device=? AND NOT EXISTS(SELECT 1 FROM members WHERE device=?)",
        device,
        device,
      ),
    ]);
    return deleted.results.length || left.results.length
      ? reply({})
      : unavailable();
  }
  if (action === "renew" || action === "release") {
    if (typeof body.visit !== "string" || !HEX.test(body.visit))
      return expired();
    const fields =
      action === "renew"
        ? "lease=?"
        : "lease=?,host=NULL,peer=NULL,proof=NULL,visit=NULL,username=NULL";
    const updated = await sql(
      `UPDATE valleys SET ${fields} WHERE id=? AND host=? AND visit=? RETURNING id`,
      action === "renew" ? now + LEASE : 0,
      id,
      device,
      body.visit,
    ).first();
    return updated ? reply({}) : expired();
  }
  if (action !== "enter") return fail("Unknown action.", 404);
  const username = label(body.username, 24);
  if (!username || typeof body.peer !== "string" || !HEX.test(body.peer))
    return fail("Choose a username to enter.");
  // A push tap is only valid for the original walk. It can never create a new
  // walk and send the other person a fresh notification.
  const tapped = body.visit !== undefined;
  if (tapped && (typeof body.visit !== "string" || !HEX.test(body.visit)))
    return expired();
  const visit = random(),
    proof = random(32);
  const read = sql(
    `SELECT id,title,peer,visit,proof,username,host=? AS hosting FROM valleys
    WHERE id=? AND lease>? AND ${membership}`,
    device,
    id,
    now,
    device,
  );
  if (tapped) {
    const row = await read.first();
    if (!row || row.visit !== body.visit || row.hosting) return expired();
    return reply(row);
  }
  // Serialize the empty-to-occupied transition and its alert decision in one
  // D1 transaction. The first Peer is already reachable when this runs.
  const [claimed, alerted, current] = await db.batch([
    sql(
      `UPDATE valleys SET host=?,peer=?,visit=?,proof=?,username=?,lease=?
      WHERE id=? AND lease<=? AND ${membership} RETURNING id`,
      device,
      body.peer,
      visit,
      proof,
      username,
      now + LEASE,
      id,
      now,
      device,
    ),
    sql(
      `UPDATE members SET last_alert=? WHERE valley=? AND device=? AND last_alert<=?
       AND EXISTS(SELECT 1 FROM valleys WHERE id=? AND visit=?) RETURNING valley`,
      now,
      id,
      device,
      now - COOLDOWN,
      id,
      visit,
    ),
    read,
  ]);
  const row = current.results[0];
  if (!row) return unavailable();
  if (row.hosting && !claimed.results.length)
    return fail(
      "This phone is already hosting. Close the other window or wait a minute.",
      409,
    );
  if (alerted.results.length && env.VALLEY_PUSH) {
    ctx.waitUntil(
      alertMembers(
        env,
        { id, visit, username, title: row.title },
        device,
      ).catch(() => console.warn("Valley alerts unavailable")),
    );
  }
  return reply(row);
}
