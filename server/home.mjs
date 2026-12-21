import roomPlan from "./plan.js";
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
export async function homeAPI(
  action,
  b,
  { device, sql, reply, fail, now, random, db },
) {
  const v = b.id;
  const bad = () => fail("Check your selection and try again.");
  if (action === "home") {
    const [decor, notes, lines] = await db.batch([
      sql("SELECT name,value FROM home_decor WHERE valley=?", v),
      sql(
        "SELECT id,kind,message AS text,author,created,room,anchor,x,z,device=? AS mine FROM keepsakes WHERE valley=? ORDER BY created DESC",
        device,
        v,
      ),
      sql(
        "SELECT stroke FROM brushstrokes WHERE valley=? ORDER BY created,rowid",
        v,
      ),
    ]);
    return reply({
      decor: Object.fromEntries(
        decor.results.map((s) => {
          const value = JSON.parse(s.value);
          return [
            s.name,
            s.name === "plan.lounge"
              ? roomPlan.complete("lounge", value)
              : value,
          ];
        }),
      ),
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
    return row ? reply({ image: row.photo }) : fail("This photo is gone.", 404);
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
    const r = room ? 5 : 126;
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
        photo.length > 125000 ||
        !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(photo))
    )
      return fail("Use a smaller in-game photo.");
    const id = random();
    const added = await sql(
      `INSERT INTO keepsakes(id,valley,author,device,kind,message,room,anchor,x,z,created,photo)
     SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM keepsakes WHERE valley=?)<300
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
      photo,
      v,
      kind,
      v,
    ).first();
    return added
      ? reply({ id })
      : fail(
          "Your album is full. Remove one of your earlier entries to make room.",
          409,
        );
  }
  if (action === "erase") {
    if (typeof b.item !== "string") return bad();
    const [deleted] = await db.batch([
      sql(
        "DELETE FROM keepsakes WHERE valley=? AND device=? AND id=? RETURNING id",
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
