// Shared by the browser and the valley service. A placement is the column,
// row and clockwise quarter turns of the piece, counted from the upper left.
const roomPlan = (() => {
  const floors = [
    ["kitchen", "lounge"],
    ["library", "bedroom"],
    ["attic", "balcony"],
  ];
  const level = (area) => floors.findIndex((pair) => pair.includes(area));
  const side = (area) => (floors[level(area)]?.[0] === area ? -1 : 1);
  const definitions = {};
  function add(area, id, title, w, h, x, z, layer = "solid") {
    (definitions[area] ??= {})[id] = { title, w, h, layer, pose: [x, z, 0] };
  }
  function wings(area, a, b) {
    add(area, a[0], a[1], 2, 1, 0, 0);
    add(area, b[0], b[1], 2, 1, 6, 0);
  }
  add("lounge", "sofa", "Sofa", 3, 1, 2, 1);
  wings("lounge", ["fire", "Hearth"], ["music", "Record player"]);
  add("lounge", "piano", "Daisy piano", 2, 1, 5, 1);
  add("lounge", "tea", "Tea table", 2, 1, 3, 3);
  add("lounge", "pot", "Teapot", 1, 1, 0, 0, "table");
  add("lounge", "flowers", "Wildflowers", 1, 1, 2, 0, "table");
  add("lounge", "cup", "Teacup", 1, 1, 1, 1, "table");
  add("kitchen", "dining", "Dining table", 2, 2, 3, 2);
  wings("kitchen", ["range", "Stove"], ["pantry", "Pantry"]);
  add("bedroom", "bed", "Double bed", 3, 2, 2, 0);
  add("bedroom", "night", "Bedside lamp", 1, 1, 1, 1);
  add("bedroom", "cabinet", "Wardrobe", 2, 1, 6, 0);
  add("library", "writing", "Writing desk", 2, 1, 3, 1);
  wings("library", ["case", "Bookcase"], ["art", "Easel"]);
  add("attic", "scope", "Telescope", 2, 1, 3, 1);
  wings("attic", ["chest", "Treasure chest"], ["album", "Album desk"]);
  wings("balcony", ["basket", "Balloon basket"], ["pots", "Flower box"]);
  for (const name of floors.flat()) {
    if (name !== "balcony")
      add(name, "rug", "Braided rug", 4, 3, 2, 2, "floor");
    add(name, "lamp", "Reading lamp", 1, 1, 7, 4);
    add(name, "plant", "Potted daisies", 1, 1, 0, 4);
  }
  add("yard", "bench", "Garden bench", 2, 1, 1, 2);
  add("yard", "pots", "Flower box", 2, 1, 5, 2);
  add("yard", "lamp", "Garden lantern", 1, 1, 6, 4);
  for (let i = 0; i < 3; i++) {
    add("yard", "fence" + i, "Picket fence " + (i + 1), 2, 1, [0, 4, 6][i], 0);
    add("yard", "path" + i, "Stone path " + (i + 1), 1, 1, 3, i + 3, "floor");
    add("yard", "bloom" + i, "Daisies " + (i + 1), 1, 1, 7, i + 2);
  }
  const known = (a, id) =>
    typeof a === "string" &&
    Object.hasOwn(definitions, a) &&
    typeof id === "string" &&
    Object.hasOwn(definitions[a], id);
  // Give an already decorated living room a piano without moving anything.
  // Try the usual spot first, then a free pair of squares facing the room.
  function complete(area, plan) {
    if (
      area !== "lounge" ||
      !plan ||
      Object.hasOwn(plan, "piano") ||
      Object.keys(plan).length !== Object.keys(definitions.lounge).length - 1 ||
      !Object.entries(plan).every(([id, at]) => shape(area, id, at))
    )
      return plan;
    const free = (at) => !check(area, plan, "piano", at);
    // Prefer a second clear row where two players can stand at the keys.
    // Test an empty row with the same footprint and clearance rules.
    const usual = definitions.lounge.piano.pose;
    const candidates = [usual];
    for (let z = 0; z < 5; z++)
      for (let x = 0; x < 7; x++) candidates.push([x, z, 0]);
    const spot =
      candidates.find((at) => free(at) && free([at[0], at[1] + 1, 0])) ||
      candidates.find(free);
    return spot ? { ...plan, piano: [...spot] } : plan;
  }
  function layout(area, decor = {}) {
    if (decor["plan." + area]) return complete(area, decor["plan." + area]);
    return Object.fromEntries(
      Object.entries(definitions[area]).map(([id, item]) => {
        let [x, z, r] = item.pose;
        // Preserve the intent of the earlier Mirror and Cozy presets until
        // the first individual edit in this room.
        if (area !== "yard" && item.layer !== "table") {
          if (decor.layout === 1) x = 8 - x - item.w;
          if (decor.layout === 2 && item.w === 2 && z === 0) z = 1;
          if (decor.layout === 2 && id === "piano") z = 2;
        }
        return [id, [x, z, r]];
      }),
    );
  }
  function rect(item, [x, z, r]) {
    const [w, h] = r % 2 ? [item.h, item.w] : [item.w, item.h];
    return { x, z, w, h, cx: x + w / 2 - 4, cz: z + h / 2 - 3 };
  }
  const same = (a, b) =>
    Array.isArray(a) && a.length === 3 && a.every((v, i) => v === b?.[i]);
  function shape(area, item, at) {
    return (
      known(area, item) &&
      Array.isArray(at) &&
      at.length === 3 &&
      at.every(Number.isInteger) &&
      at[0] >= 0 &&
      at[0] < 8 &&
      at[1] >= 0 &&
      at[1] < 6 &&
      at[2] >= 0 &&
      at[2] < 4
    );
  }
  function check(area, plan, id, at) {
    if (!shape(area, id, at)) return "Choose a square on the grid";
    const list = definitions[area],
      item = list[id],
      { x, z, w, h } = rect(item, at);
    if (item.layer === "table") {
      if (x + w > 3 || z + h > 2) return "Keep it on the table";
    } else if (x + w > 8 || z + h > 6) return "Keep it on the grid";
    if (item.layer === "solid" && area !== "yard") {
      if (z + h === 6 && (side(area) === 1 ? x < 5 : x + w > 3))
        return "Leave a path to the stairs";
      if (area === "balcony" && z === 0 && x < 5 && x + w > 3)
        return "Leave room to see the stars";
    }
    for (const [other, p] of Object.entries(plan)) {
      const b = list[other];
      if (other === id || b.layer !== item.layer) continue;
      const t = rect(b, p);
      if (x < t.x + t.w && x + w > t.x && z < t.z + t.h && z + h > t.z)
        return "Occupied by " + b.title.toLowerCase();
    }
    return "";
  }
  const valid = (area, plan) =>
    typeof area === "string" &&
    Object.hasOwn(definitions, area) &&
    plan &&
    typeof plan === "object" &&
    Object.keys(plan).length === Object.keys(definitions[area]).length &&
    Object.keys(plan).every((k) => shape(area, k, plan[k])) &&
    Object.entries(plan).every(([k, p]) => !check(area, plan, k, p));
  return {
    definitions,
    complete,
    floors,
    level,
    side,
    layout,
    rect,
    check,
    same,
    known,
    valid,
    shape,
  };
})();
if (typeof module !== "undefined") module.exports = roomPlan;
