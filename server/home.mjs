import roomPlan from "./plan.js";
import worldPlan from "./world-plan.js";
// Membership is checked before calling this handler. No device id, subscription,
// camera frame or caller-supplied HTML is ever included in a scrapbook response.
const rooms = [
  "",
  "kitchen",
  "lounge",
  "bedroom",
  "library",
  "attic",
  "balcony",
];
const kinds = [
  "photo",
  "letter",
  "note",
  "journal",
  "flowers",
  "bottle",
  "firefly",
  "souvenir",
];
const themes = [
  "rug",
  "wallpaper",
  "bedding",
  "curtains",
  "furniture",
  "layout",
];
const oneOf = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
function text(s, n) {
  return typeof s === "string" && s.length <= n
    ? s.replace(/[\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/g, "").trim()
    : "";
}
function setting(key, value) {
  if (themes.includes(key)) return oneOf(value, 2);
  if (["fire", "playing", "anniversary"].includes(key))
    return typeof value === "boolean";
  if (key === "meal") return ["", "tea", "breakfast", "cake"].includes(value);
  if (key === "houseName")
    return !!text(value, 32) && text(value, 32) === value;
  if (key === "frame")
    return (
      value === "" ||
      (typeof value === "string" && /^[a-f0-9]{32}$/.test(value))
    );
  return false;
}
function validStroke(s) {
  return (
    typeof s?.id === "string" &&
    /^[a-f0-9]{16}$/.test(s.id) &&
    oneOf(s.color, 7) &&
    oneOf(s.width, 3) &&
    s.width > 0 &&
    Array.isArray(s.points) &&
    s.points.length >= 2 &&
    s.points.length <= 256 &&
    s.points.length % 2 === 0 &&
    s.points.every((n) => oneOf(n, 1000))
  );
}
export const photoKey = (valley, id) =>
  "memories/" + valley + "/" + id + ".jpg";
const jpeg = "data:image/jpeg;base64,";
function dataURL(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 16384)
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return jpeg + btoa(binary);
}
// Store a bounded, versioned book with no arbitrary external image references.
function bookData({ revision, pages }) {
  if (
    !oneOf(revision, Number.MAX_SAFE_INTEGER - 1) ||
    !Array.isArray(pages) ||
    pages.length > 48
  )
    return;
  const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  const book = { revision: revision + 1, pages: [] };
  let count = 0;
  for (const p of pages) {
    if (
      typeof p?.title !== "string" ||
      p.title.length > 100 ||
      !oneOf(p.paper, 5) ||
      !Array.isArray(p.pieces) ||
      p.pieces.length > 10
    )
      return;
    const pieces = [];
    for (const piece of p.pieces) {
      if (
        ++count > 100 ||
        typeof piece?.id !== "string" ||
        !/^[a-f0-9]{32}$/.test(piece.id)
      )
        return;
      const { id, x, y, w, angle, caption } = piece;
      if (
        !within(x, 0, 1) ||
        !within(y, 0, 1) ||
        !within(w, 0.1, 1) ||
        !within(angle, -180, 180) ||
        typeof caption !== "string" ||
        caption.length > 500
      )
        return;
      pieces.push({ id, x, y, w, angle, caption: text(caption, 500) });
    }
    book.pages.push({ title: text(p.title, 100), paper: p.paper, pieces });
  }
  return book;
}
// Keep the original bed under existing work. One integer encodes the
// square (two bytes) and the radius to protect. Never take this from a
// client patch. In particular a new build mustn't revive the old terrain.
function originalGround(board, items, cutoff = Infinity) {
  const places = new Set();
  function keep(x, z, radius) {
    places.add(
      Math.round(x) + 128 + (Math.round(z) + 128) * 256 + radius * 65536,
    );
  }
  if (board) {
    for (const id of Object.keys(board.cells)) {
      const [x, z] = id.split(",").map(Number);
      keep(x, z, board.cells[id][0] ? 6 : 4);
    }
    for (const { kind, x, z } of Object.values(board.objects)) {
      if (kind !== "stump")
        keep(x, z, kind === "house" ? 10 : kind === "lighthouse" ? 7 : 3);
    }
  }
  for (const item of items) {
    if (
      !item.room &&
      ["note", "flowers"].includes(item.kind) &&
      item.created < cutoff
    )
      keep(item.x, item.z, 3);
  }
  return [...places].sort((a, b) => a - b);
}

// The first shoreline used the low twenty bits. Tag the second
// generation separately so new work on an island keeps its own grade.
// A read never writes the board. The edit below freezes this union in
// the same conditional write as the user's next change.
function shoreline(stored, board, items, decor) {
  if (stored?.atlas === 1) return stored.foundations;
  const since = (name) =>
    Number(decor.find((d) => d.name === name)?.value ?? Infinity);
  const old = since("shoreSince"),
    current = since("atlasSince");
  const legacy =
    stored?.foundations ?? originalGround(board, items, Math.min(old, current));
  const recent = originalGround(
    stored?.foundations ? board : null,
    items.filter((item) => item.created >= old),
    current,
  );
  return [...legacy, ...recent.map((code) => code + worldPlan.isleFlag)];
}

export async function homeAPI(
  action,
  b,
  { device, sql, reply, fail, now, random, db, bucket },
) {
  const v = b.id;
  const bad = () => fail("Check your selection and try again.");
  if (action === "home") {
    const [decor, notes, lines] = await db.batch([
      // An unchanged world can be much larger than the other settings.
      // Clients that already have that revision retain their local snapshot.
      sql(
        `SELECT name,value FROM home_decor WHERE valley=?
         AND (name<>'world' OR json_extract(value,'$.revision')<>?)`,
        v,
        Number.isSafeInteger(b.worldRevision) ? b.worldRevision : -1,
      ),
      sql(
        "SELECT id,kind,message AS text,author,created,memory_date AS memoryDate,room,anchor,x,z,device=? AS mine FROM keepsakes WHERE valley=? ORDER BY created DESC",
        device,
        v,
      ),
      sql(
        "SELECT stroke FROM brushstrokes WHERE valley=? ORDER BY created,rowid",
        v,
      ),
    ]);
    const settings = {};
    let foundations, protectedBays;
    for (const s of decor.results) {
      if (s.name === "shoreSince" || s.name === "atlasSince") continue;
      const value = JSON.parse(s.value);
      if (s.name === "world") {
        try {
          const world = worldPlan.unpack(value);
          if (b.outings === true)
            protectedBays =
              value.protectedBays ??
              worldPlan.protectedBays(world, notes.results);
          if (b.isles === true)
            foundations = shoreline(value, world, notes.results, decor.results);
          // Only the active board goes over the wire, never the checkpoint.
          settings.world =
            b.worldFormat === worldPlan.format ? worldPlan.pack(world) : world;
        } catch (e) {
          return fail(e.message, 409);
        }
      } else {
        settings[s.name] =
          s.name === "plan.lounge" ? roomPlan.complete("lounge", value) : value;
      }
    }
    if (b.isles === true && b.worldRevision === undefined && !settings.world)
      foundations = shoreline(null, null, notes.results, decor.results);
    return reply({
      ...(foundations && { foundations }),
      ...(b.outings === true &&
        foundations && {
          protectedBays:
            protectedBays ?? worldPlan.protectedBays(null, notes.results),
        }),
      decor: settings,
      items: notes.results,
      strokes: lines.results.map((s) => JSON.parse(s.stroke)),
    });
  }
  if (action === "photo") {
    if (typeof b.item !== "string") return bad();
    const row = await sql(
      "SELECT photo FROM keepsakes WHERE valley=? AND id=? AND kind='photo'",
      v,
      b.item,
    ).first();
    if (row?.photo) return reply({ image: row.photo }); // original inline albums
    const saved = row && bucket && (await bucket.get(photoKey(v, b.item)));
    return saved
      ? reply({ image: dataURL(new Uint8Array(await saved.arrayBuffer())) })
      : fail("This photo is gone.", 404);
  }
  if (action === "book") {
    const book = bookData(b);
    if (!book) return bad();
    const value = JSON.stringify(book);
    // Compare revisions and verify every picture belongs to this valley in
    // the same statement. An erase or another save can never race the check.
    const saved = await sql(
      `INSERT INTO home_decor(valley,name,value)
       SELECT ?,'scrapbook',?
       WHERE COALESCE((SELECT json_extract(value,'$.revision') FROM home_decor WHERE valley=? AND name='scrapbook'),0)=?
       AND NOT EXISTS (
         SELECT 1 FROM json_each(?,'$.pages') p, json_each(p.value,'$.pieces') i
         WHERE NOT EXISTS (SELECT 1 FROM keepsakes k WHERE k.valley=? AND k.kind='photo' AND k.id=json_extract(i.value,'$.id'))
       )
       ON CONFLICT(valley,name) DO UPDATE SET value=excluded.value RETURNING name`,
      v,
      value,
      v,
      b.revision,
      value,
      v,
    ).first();
    return saved
      ? reply({ revision: book.revision })
      : fail(
          "The book or photos changed. Your edits are still here. Reopen to see the latest pages.",
          409,
        );
  }
  if (action === "world") {
    if (!Number.isSafeInteger(b.revision) || b.revision < 0) return bad();
    const row = await sql(
      "SELECT value FROM home_decor WHERE valley=? AND name='world'",
      v,
    ).first();
    let next;
    try {
      const stored = row && JSON.parse(row.value);
      const prev = row ? worldPlan.unpack(stored) : null;
      if (
        b.worldFormat !== worldPlan.format &&
        prev &&
        Object.keys(b.cells || {}).some((k) => prev.cells[k]?.length > 2)
      )
        return fail("Reopen the game before editing these blocks.", 409);
      next = worldPlan.pack(worldPlan.merge(prev, b, b.revision));
      // Capture the footprint only once, at the same revision as the edit.
      next.atlas = 1;
      next.protectedBays =
        stored?.protectedBays ??
        worldPlan.protectedBays(
          prev,
          (
            await sql(
              "SELECT x,z,kind FROM keepsakes WHERE valley=? AND room='' AND kind IN ('note','flowers')",
              v,
            ).all()
          ).results,
        );
      if (stored?.atlas === 1) next.foundations = stored.foundations;
      else {
        const [notes, dates] = await db.batch([
          sql(
            "SELECT x,z,kind,created FROM keepsakes WHERE valley=? AND room='' AND kind IN ('note','flowers')",
            v,
          ),
          sql(
            "SELECT name,value FROM home_decor WHERE valley=? AND name IN ('shoreSince','atlasSince')",
            v,
          ),
        ]);
        next.foundations = shoreline(
          stored,
          prev,
          notes.results,
          dates.results,
        );
      }
      // The first successful edit atomically checkpoints the last flat
      // board. No batch rewrite, and no separate backup write to race.
      if (stored) next.legacy = stored.format ? stored.legacy : stored;
    } catch (e) {
      if (e.status === 400 || e.status === 409)
        return fail(e.message, e.status);
      throw e;
    }
    // A stroke, move or undo always lands atomically. Check the revision
    // again inside the write so two phones cannot replace each other's work.
    const saved = await sql(
      `INSERT INTO home_decor(valley,name,value)
       SELECT ?,'world',?
       WHERE EXISTS(SELECT 1 FROM members WHERE valley=? AND device=?)
       AND COALESCE((SELECT json_extract(value,'$.revision') FROM home_decor WHERE valley=? AND name='world'),0)=?
       ON CONFLICT(valley,name) DO UPDATE SET value=excluded.value RETURNING name`,
      v,
      JSON.stringify(next),
      v,
      device,
      v,
      b.revision,
    ).first();
    return saved
      ? reply({ revision: next.revision })
      : fail(worldPlan.stale, 409);
  }
  if (action === "arrange") {
    const { area, item, at, before } = b;
    if (!roomPlan.shape(area, item, at) || !roomPlan.shape(area, item, before))
      return bad();
    const key = "plan." + area;
    // Compare the exact version we read. Two concurrent drops on different
    // pieces can merge, but never silently overwrite another player's move.
    for (let n = 0; n < 3; n++) {
      const row = await sql(
        "SELECT value FROM home_decor WHERE valley=? AND name=?",
        v,
        key,
      ).first();
      const plan = row
        ? roomPlan.complete(area, JSON.parse(row.value))
        : roomPlan.layout(area, {
            layout: Number(
              (
                await sql(
                  "SELECT value FROM home_decor WHERE valley=? AND name='layout'",
                  v,
                ).first()
              )?.value,
            ),
          });
      if (!roomPlan.same(before, plan[item]))
        return fail("Someone already moved that piece.", 409);
      const reason = roomPlan.check(area, plan, item, at);
      if (reason) return fail(reason, 409);
      plan[item] = at;
      const saved = await sql(
        "INSERT INTO home_decor(valley,name,value) VALUES(?,?,?) ON CONFLICT(valley,name) DO UPDATE SET value=excluded.value WHERE home_decor.value=? RETURNING value",
        v,
        key,
        JSON.stringify(plan),
        row?.value || "",
      ).first();
      if (saved) return reply({ plan });
    }
    return fail("The room changed. Try moving it again.", 409);
  }
  if (action === "decorate") {
    const { name, value } = b;
    if (!setting(name, value)) return bad();
    if (
      name === "frame" &&
      value &&
      !(await sql(
        "SELECT id FROM keepsakes WHERE valley=? AND id=? AND kind='photo'",
        v,
        value,
      ).first())
    )
      return bad();
    await sql(
      "INSERT INTO home_decor(valley,name,value) VALUES(?,?,?) ON CONFLICT(valley,name) DO UPDATE SET value=excluded.value",
      v,
      name,
      JSON.stringify(value),
    ).run();
    return reply({ name, value });
  }
  if (action === "plant") {
    if (!["flowers", "carrots", "water", "pick"].includes(b.crop)) return bad();
    const row = await sql(
      "SELECT value FROM home_decor WHERE valley=? AND name='garden'",
      v,
    ).first();
    const prev = row ? JSON.parse(row.value) : null;
    let value = null;
    if (b.crop === "water" || b.crop === "pick") {
      if (!prev) return fail("Plant some seeds first.", 409);
      if (b.crop === "water")
        value = { ...prev, water: Math.min(3, prev.water + 1) };
      else if (prev.water < 3 && now - prev.start < 1800000)
        return fail("Water the garden or give it a little longer.", 409);
    } else {
      if (prev) return fail("Harvest the current crop first.", 409);
      value = { crop: b.crop, water: 0, start: now };
    }
    const result = await sql(
      `INSERT INTO home_decor(valley,name,value) VALUES(?,'garden',?)
      ON CONFLICT(valley,name) DO UPDATE SET value=excluded.value WHERE home_decor.value=? RETURNING name`,
      v,
      JSON.stringify(value),
      JSON.stringify(prev),
    ).first();
    return result
      ? reply({ name: "garden", value })
      : fail("The garden changed. Try again.", 409);
  }
  if (action === "write") {
    const author = text(b.author, 24),
      message = text(b.text, 500),
      anchor = text(b.anchor, 40);
    const { kind, room, x, z } = b,
      photo = kind === "photo" ? b.image : null;
    const memoryDate = b.memoryDate ?? null;
    if (
      memoryDate !== null &&
      (kind !== "photo" ||
        typeof memoryDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(memoryDate) ||
        !Number.isFinite(Date.parse(memoryDate)) ||
        new Date(memoryDate).toISOString().slice(0, 10) !== memoryDate)
    )
      return bad();
    const r = room ? 6 : worldPlan.radius + 2;
    if (
      !author ||
      !kinds.includes(kind) ||
      !rooms.includes(room) ||
      (!message && kind !== "photo") ||
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      Math.abs(x) > r ||
      Math.abs(z) > r
    )
      return bad();
    if (
      kind === "photo" &&
      (typeof photo !== "string" ||
        photo.length > 1200000 ||
        !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(photo))
    )
      return fail("Use a smaller JPEG photo.");
    const id = random();
    // Mark the first outdoor keepsake written after the change. A new
    // flower on a new island should never bring back the old seabed.
    if (!room && (kind === "flowers" || kind === "note"))
      await sql(
        "INSERT OR IGNORE INTO home_decor(valley,name,value) VALUES(?,'atlasSince',?)",
        v,
        JSON.stringify(now),
      ).run();
    const key = photo && bucket ? photoKey(v, id) : null;
    if (key) {
      let bytes;
      try {
        bytes = Uint8Array.from(atob(photo.slice(jpeg.length)), (c) =>
          c.charCodeAt(0),
        );
      } catch {
        return bad();
      }
      await bucket.put(key, bytes, {
        httpMetadata: { contentType: "image/jpeg" },
      });
    }
    let added;
    try {
      added = await sql(
        `INSERT INTO keepsakes(id,valley,author,device,kind,message,room,anchor,x,z,created,photo,memory_date)
     SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM keepsakes WHERE valley=?)<300
       AND (?<>'photo' OR (SELECT COUNT(*) FROM keepsakes WHERE valley=? AND kind='photo')<36) RETURNING id`,
        id,
        v,
        author,
        device,
        kind,
        message,
        room,
        anchor,
        x,
        z,
        now,
        key ? null : photo,
        memoryDate,
        v,
        kind,
        v,
      ).first();
    } finally {
      if (key && !added) await bucket.delete(key);
    }
    return added
      ? reply({ id })
      : fail(
          "Your album is full. Remove one of your earlier entries to make room.",
          409,
        );
  }
  if (action === "erase") {
    if (typeof b.item !== "string") return bad();
    // Remove every use of a withdrawn photo and its captions. Keep page,
    // layer and paper order, including empty pages, and invalidate stale edits.
    const [, deleted] = await db.batch([
      sql(
        `UPDATE home_decor SET value=json_set(value,
          '$.revision',json_extract(value,'$.revision')+1,
          '$.pages',json((SELECT json_group_array(json_set(p.value,'$.pieces',
            json((SELECT json_group_array(json(i.value)) FROM json_each(p.value,'$.pieces') i
             WHERE json_extract(i.value,'$.id')<>?))
          )) FROM json_each(home_decor.value,'$.pages') p)))
        WHERE valley=? AND name='scrapbook'
          AND EXISTS (SELECT 1 FROM keepsakes WHERE valley=? AND device=? AND id=? AND kind='photo')
          AND EXISTS (SELECT 1 FROM json_each(home_decor.value,'$.pages') p, json_each(p.value,'$.pieces') i
            WHERE json_extract(i.value,'$.id')=?)`,
        b.item,
        v,
        v,
        device,
        b.item,
        b.item,
      ),
      sql(
        "DELETE FROM keepsakes WHERE valley=? AND device=? AND id=? RETURNING id,kind,photo IS NULL AS stored",
        v,
        device,
        b.item,
      ),
      sql(
        "DELETE FROM home_decor WHERE valley=? AND name='frame' AND value=? AND NOT EXISTS(SELECT 1 FROM keepsakes WHERE valley=? AND id=?)",
        v,
        JSON.stringify(b.item),
        v,
        b.item,
      ),
    ]);
    const removed = deleted.results[0];
    if (removed?.kind === "photo" && removed.stored && bucket)
      await bucket.delete(photoKey(v, b.item));
    return deleted.results.length
      ? reply({})
      : fail("Only the author can take that back.", 403);
  }
  if (action === "paint") {
    if (!validStroke(b.stroke)) return bad();
    const { id, color, width, points } = b.stroke;
    const stroke = { id, color, width, points };
    const stored = await sql(
      `INSERT OR IGNORE INTO brushstrokes(valley,id,stroke,created)
      SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM brushstrokes WHERE valley=?)<300 RETURNING id`,
      v,
      id,
      JSON.stringify(stroke),
      now,
      v,
    ).first();
    return stored
      ? reply({ stroke })
      : fail("This canvas is full. Photograph it before you clear it.", 409);
  }
  if (action === "clear") {
    await sql("DELETE FROM brushstrokes WHERE valley=?", v).run();
    return reply({});
  }
  return bad();
}
