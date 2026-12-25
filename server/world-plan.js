// The generated valley is the base. Both quick rooms and saved valleys send
// only edited squares and stable object IDs. Null restores an authored value.
const worldPlan = (() => {
  const limits = Object.freeze({
    cells: 6000,
    objects: 200,
    stroke: 96,
    layers: 24,
    blocks: 8192,
  });
  const format = 2,
    size = 16,
    step = 0.5;
  const chunk = (x, z) => Math.floor(x / size) + "," + Math.floor(z / size);
  const slot = (x, z) => (x & 15) + (z & 15) * size;
  const radius = 150;
  const within = (x, z) => x * x + z * z < radius * radius;
  // One catalogue supplies the menu, footprint, picking, walking shape and
  // save validation. Posts can outline a gate with a clear passage between.
  // Overlapping brush strokes in world coordinates. Leave the sailing lanes
  // open. Never raise a historic landing, canal, build or memory under a save.
  // prettier-ignore
  const headlands = [
    [33,-49,7],[30,-55,6],[34,-44,5.5],[39,-49,4],
    [63,-48,7],[56,-41,6],[67,-93,6],[76,-99,7],
    [89,15,7],[93,21,6],[98,23,6],[119,31,9],
    [58,44,5],[54,37.5,5],[62,39.5,5.25],[71,42,6],
    [88,75,7],[95,81,7],[100,72,8],[76,100,6],[84,93,5],
    [-14,72,10],[-5,75,7],[-19,82,9],[-27,96,7],[-37,99,6],
    [-102,61,9],[-109,68,8],[-95,81,10],[-102,86,7],[-46,83,8],
    [-119,24,8],[-112,29,6],[-84,25,7],[-92,-81,9],[-92,-88,7],
    [-46,-101,9],[-41,-111,9],[-31,-118,9],[5,-81,7],[10,-80,6],
    [14,34,6],[16,39,5],[-5,36,7],[-15,33,6]
  ];
  function protectedBays(world, notes) {
    const keep = new Set();
    function check(x, z, r) {
      headlands.forEach(([a, b, d], i) => {
        if ((x - a) ** 2 + (z - b) ** 2 < (r + d + 11) ** 2) keep.add(i);
      });
    }
    for (const key of Object.keys(world?.cells || {}))
      check(...key.split(",").map(Number), 3);
    for (const p of Object.values(world?.objects || {}))
      check(p.x, p.z, p.kind === "house" ? 10 : 5);
    for (const p of notes)
      if (!p.room && ["note", "flowers"].includes(p.kind)) check(p.x, p.z, 2);
    return [...keep].sort((a, b) => a - b);
  }
  // The host and the saved-valley service run the same operations. A client
  // requests a recipe or a placement, never a replacement inventory.
  const supplies = {
    apples: ["Apples", "🍎"],
    honeycomb: ["Honeycomb", "🍯"],
    blooms: ["Wildflowers", "🌼"],
    clay: ["Clay", "🟤"],
    shells: ["Seashells", "🐚"],
    wood: ["Driftwood", "🪵"],
    silk: ["Ribbon", "🎀"],
    fish: ["Fish", "🐟"],
    snow: ["Snow", "❄️"],
    berries: ["Berries", "🫐"],
  };
  const crafts = {
    pie: ["Honey apple pie", "🥧", { apples: 2, honeycomb: 1 }, "food"],
    cider: ["Fresh apple juice", "🍹", { apples: 2 }, "food"],
    posy: ["Meadow bouquet", "💐", { blooms: 2, silk: 1 }],
    taper: ["Beeswax candle", "🕯️", { honeycomb: 2 }],
    bluepot: ["Bluebell vase", "🏺", { clay: 2, blooms: 1 }],
    pinkpot: ["Rose vase", "🌷", { clay: 2, berries: 1 }],
    beacon: ["Shell lantern", "🐚", { shells: 2, wood: 1 }],
    loveseat: ["Blossom seat", "🪑", { wood: 3, blooms: 1 }, "seat"],
    kite: ["Swallowtail kite", "🪁", { silk: 2, wood: 1 }, "fly"],
    snowfriend: ["Snow friend", "⛄", { snow: 2, wood: 1 }, "snow"],
    supper: ["Fisherman's supper", "🍲", { fish: 1, wood: 1 }, "food"],
    tart: ["Berry tart", "🫐", { berries: 2, honeycomb: 1 }, "food"],
  };
  const tableware = Object.keys(crafts).filter(
    (k) => !["seat", "snow", "fly"].includes(crafts[k][3]),
  );
  const known = (k) =>
    typeof k === "string" &&
    (Object.hasOwn(supplies, k) || Object.hasOwn(crafts, k));
  const starter = () => ({ items: {}, home: {}, gifts: [] });
  function bagOK(b) {
    const name = (s) => typeof s === "string" && s.length > 0 && s.length <= 32;
    return (
      record(b) &&
      Object.keys(b).length === 3 &&
      record(b.items) &&
      Object.entries(b.items).every(
        ([k, n]) => known(k) && integer(n, 1, 999),
      ) &&
      record(b.home) &&
      Object.entries(b.home).every(
        ([s, k]) => ["table", "mantel"].includes(s) && tableware.includes(k),
      ) &&
      Array.isArray(b.gifts) &&
      b.gifts.length <= 24 &&
      b.gifts.every(
        (g) =>
          record(g) &&
          Object.keys(g).length === 4 &&
          known(g.item) &&
          name(g.from) &&
          name(g.to) &&
          revisionOK(g.id),
      )
    );
  }
  function inventory(next, prev, op, ids) {
    if (
      !op &&
      !ids.some((id) =>
        [next, prev].some((s) => Object.hasOwn(crafts, s.objects[id]?.kind)),
      )
    )
      return;
    const old = prev.bag || starter();
    const bag = {
      items: { ...old.items },
      home: { ...old.home },
      gifts: [...old.gifts],
    };
    function add(k, n) {
      if (!known(k)) fail("Choose something from the backpack.");
      const count = (bag.items[k] || 0) + n;
      if (count < 0) fail("There isn't enough in the backpack.");
      if (count > 999) fail("Make a little room first.");
      if (count) bag.items[k] = count;
      else delete bag.items[k];
    }
    for (const id of ids) {
      const was = prev.objects[id]?.kind,
        now = next.objects[id]?.kind;
      if (was === now) continue;
      if (Object.hasOwn(crafts, was)) add(was, 1);
      if (Object.hasOwn(crafts, now)) add(now, -1);
    }
    if (op) {
      if (!record(op)) fail("Check the backpack action.");
      const { action, item, slot } = op;
      switch (action) {
        case "gather":
          if (!Object.hasOwn(supplies, item)) fail("Choose a material.");
          add(item, 1);
          break;
        case "make":
          if (!Object.hasOwn(crafts, item)) fail("Choose a recipe.");
          for (const [k, n] of Object.entries(crafts[item][2])) add(k, -n);
          add(item, 1);
          break;
        case "eat":
          if (!known(item) || crafts[item]?.[3] !== "food")
            fail("Pick a meal.");
          add(item, -1);
          break;
        case "display":
          if (
            !["mantel", "table"].includes(slot) ||
            !(item === null || tableware.includes(item))
          )
            fail("Pick a shelf or table.");
          if ((bag.home[slot] || null) === item) fail("It's already there.");
          if (bag.home[slot]) add(bag.home[slot], 1);
          if (item) {
            add(item, -1);
            bag.home[slot] = item;
          } else delete bag.home[slot];
          break;
        case "wrap":
          add(item, -1);
          bag.gifts.push({ id: next.revision, item, from: op.from, to: op.to });
          break;
        case "open": {
          const found = bag.gifts.findIndex((g) => g.id === op.id);
          if (found < 0) fail("That present has already been opened.");
          add(bag.gifts.splice(found, 1)[0].item, 1);
          break;
        }
        default:
          fail("Check the backpack action.");
      }
    }
    if (!bagOK(bag)) fail("Check the gift and make room in the backpack.");
    next.bag = bag;
  }
  const originals = Object.freeze({
    bench: {
      label: "Garden bench",
      icon: "🪑",
      w: 2,
      d: 1,
      radius: 0.65,
      height: 1.1,
      action: "sit",
    },
    arbor: {
      label: "Rose arch",
      icon: "🌹",
      w: 3,
      d: 1,
      radius: 0,
      height: 2.9,
      posts: [
        [-1.22, 0, 0.12],
        [1.22, 0, 0.12],
      ],
    },
    fence: {
      label: "Picket fence",
      icon: "🏡",
      w: 1,
      d: 1,
      radius: 0.38,
      slope: 0.71,
    },
    lantern: {
      label: "Honey lantern",
      icon: "🏮",
      w: 1,
      d: 1,
      radius: 0.18,
      height: 1.65,
    },
    daisies: { label: "Daisy pot", icon: "🌼", w: 1, d: 1, radius: 0.22 },
    tulips: { label: "Tulips", icon: "🌷", w: 1, d: 1, radius: 0 },
    mushroom: { label: "Toadstools", icon: "🍄", w: 1, d: 1, radius: 0.22 },
    apple: {
      label: "Apple tree",
      icon: "🍎",
      w: 3,
      d: 3,
      radius: 0.42,
      height: 4,
      action: "pick",
    },
    fir: { label: "Fir tree", icon: "🌲", w: 3, d: 3, radius: 0.48, height: 5 },
    hydrangea: { label: "Hydrangeas", icon: "🪻", w: 2, d: 1, radius: 0.51 },
    fountain: {
      label: "Duck fountain",
      icon: "⛲",
      w: 2,
      d: 2,
      radius: 0.87,
      height: 1.45,
      slope: 0.71,
      action: "wish",
    },
    birdhouse: {
      label: "Birdhouse",
      icon: "🐦",
      w: 1,
      d: 1,
      radius: 0.17,
      height: 1.65,
    },
    picnic: {
      label: "Picnic quilt",
      icon: "🧺",
      w: 2,
      d: 2,
      radius: 0,
      action: "picnic",
      slope: 0.71,
    },
    stepping: {
      label: "Stepping stone",
      icon: "🪨",
      w: 1,
      d: 1,
      radius: 0,
      slope: 0.32,
    },
  });
  const kinds = Object.freeze(Object.keys(originals));
  const pieces = { ...originals };
  for (const [key, [label, icon, , use]] of Object.entries(crafts)) {
    pieces[key] = {
      label,
      icon,
      w: use === "seat" ? 2 : 1,
      d: 1,
      radius: use === "seat" ? 0.65 : 0.25,
      height: use === "fly" ? 2 : 1,
      crafted: true,
      ...(use === "seat" && { action: "sit" }),
    };
  }
  Object.freeze(pieces);
  const specials = ["house", "lighthouse", "post", "garden"];
  const tree = /^tree(?:0|[1-9]\d{0,8})$/;
  const placed = /^p[a-f0-9]{16}$/;
  const tile = /^(0|-?[1-9]\d{0,2}),(0|-?[1-9]\d{0,2})$/;
  const empty = () => ({ revision: 0, cells: {}, objects: {} });
  function record(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return false;
    const proto = Object.getPrototypeOf(value);
    return proto === null || Object.getPrototypeOf(proto) === null;
  }
  const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
  const revisionOK = (n) => Number.isSafeInteger(n) && n >= 0;
  const inside = (x, z) =>
    Number.isInteger(x) && Number.isInteger(z) && within(x, z);

  // The old two-number terrace remains lossless. An optional third entry
  // records a sea-relative soil layer. The fourth is a sparse vertical stack
  // from sea level upwards. 0 is air, so arches don't need invisible pillars.
  function column(delta, ink, grade = null, stack = "") {
    if (stack) return [delta, ink, grade, stack];
    if (grade !== null) return [delta, ink, grade];
    return delta || ink ? [delta, ink] : null;
  }
  const count = (v) => v?.[3]?.replaceAll("0", "").length || 0;
  function cell(id, value, patch) {
    const m = tile.exec(id);
    if (!m || !inside(Number(m[1]), Number(m[2]))) return false;
    if (patch && value === null) return true;
    return (
      Array.isArray(value) &&
      integer(value.length, 2, 4) &&
      integer(value[0], -3, 5) &&
      integer(value[1], 0, 4) &&
      (value.length === 2 ||
        (value[2] === null && value.length === 4) ||
        (value[0] === 0 && integer(value[2], -1, 12) && value[2] !== 0)) &&
      (value.length < 4 ||
        (typeof value[3] === "string" &&
          value[3].length <= limits.layers &&
          /^[0-4]*[1-4]$/.test(value[3]))) &&
      (patch || value.length > 2 || value[0] !== 0 || value[1] !== 0)
    );
  }
  function object(id, value, patch) {
    const landmark = specials.includes(id);
    const original = tree.test(id);
    if (!landmark && !original && !placed.test(id)) return false;
    if (patch && value === null) return true;
    if (!record(value) || Object.keys(value).length !== 4) return false;
    const { kind, x, z, turn } = value;
    if (!inside(x, z) || !integer(turn, 0, 3)) return false;
    if (landmark) return kind === id;
    if (original) return kind === "tree" || kind === "stump";
    return typeof kind === "string" && Object.hasOwn(pieces, kind);
  }
  function valid(world) {
    if (
      !record(world) ||
      !revisionOK(world.revision) ||
      Object.keys(world).length !== (Object.hasOwn(world, "bag") ? 4 : 3) ||
      (Object.hasOwn(world, "bag") && !bagOK(world.bag)) ||
      !record(world.cells) ||
      !record(world.objects)
    )
      return false;
    const cells = Object.keys(world.cells),
      objects = Object.keys(world.objects);
    return (
      cells.length <= limits.cells &&
      objects.length <= limits.objects &&
      cells.every((k) => cell(k, world.cells[k], false)) &&
      cells.reduce((n, k) => n + count(world.cells[k]), 0) <= limits.blocks &&
      objects.every((k) => object(k, world.objects[k], false))
    );
  }
  function fail(message, status = 400) {
    throw Object.assign(new Error(message), { status });
  }
  const stale = "The valley changed. Try that edit again.";
  // Chunk addresses are floor-divided, including west and north of zero.
  // Preserve revision, object identities, unmodified columns and legacy
  // terrace heights exactly. Invalid snapshots must never become blank maps.
  function pack(world) {
    const chunks = {};
    for (const [id, v] of Object.entries(world.cells)) {
      const [x, z] = id.split(",").map(Number);
      (chunks[chunk(x, z)] ??= {})[slot(x, z)] = v;
    }
    return {
      format,
      revision: world.revision,
      chunks,
      objects: world.objects,
      ...(world.bag && { bag: world.bag }),
    };
  }
  function unpack(data) {
    const bad = () =>
      fail(
        "The valley has an unreadable layout. Your saved version is unchanged.",
        409,
      );
    if (data?.format === undefined) {
      if (!valid(data)) bad();
      return data;
    }
    if (data.format !== format || !record(data.chunks)) bad();
    const cells = {};
    for (const [id, entries] of Object.entries(data.chunks)) {
      const m = tile.exec(id);
      if (!m || !record(entries)) bad();
      for (const [key, v] of Object.entries(entries)) {
        const n = Number(key);
        if (!integer(n, 0, size * size - 1) || key !== String(n)) bad();
        const x = Number(m[1]) * size + (n % size),
          z = Number(m[2]) * size + Math.floor(n / size);
        cells[x + "," + z] = v;
      }
    }
    const world = {
      revision: data.revision,
      cells,
      objects: data.objects,
      ...(Object.hasOwn(data, "bag") && { bag: data.bag }),
    };
    if (!valid(world)) bad();
    return world;
  }
  // The previous snapshot is trusted. Validate every entry at the boundary
  // on import, then just the patch for each stroke. Copy only changed layers.
  function merge(world, patch, revision = world?.revision ?? 0) {
    if (
      !record(patch) ||
      !revisionOK(revision) ||
      revision === Number.MAX_SAFE_INTEGER
    )
      fail("Check this valley edit.");
    const { cells = {}, objects = {} } = patch;
    if (!record(cells) || !record(objects)) fail("Check this valley edit.");
    const tiles = Object.keys(cells),
      ids = Object.keys(objects);
    if (patch.trade && (tiles.length || ids.length))
      fail("Finish one change first.");
    if (!patch.trade && !tiles.length && !ids.length)
      fail("Choose something to change.");
    if (tiles.length + ids.length > limits.stroke)
      fail("Choose a smaller area.");
    const prev = world ?? empty();
    if (prev.revision !== revision) fail(stale, 409);
    const next = {
      revision: revision + 1,
      cells: prev.cells,
      objects: prev.objects,
      ...(prev.bag && { bag: prev.bag }),
    };
    if (tiles.length) {
      next.cells = { ...prev.cells };
      for (const id of tiles) {
        const v = cells[id];
        if (!cell(id, v, true)) fail("Check the ground you selected.");
        if (!v || (v.length === 2 && !v[0] && !v[1])) delete next.cells[id];
        else next.cells[id] = v.slice();
      }
      if (Object.keys(next.cells).length > limits.cells)
        fail("Restore a few squares before changing more ground.");
      if (
        Object.values(next.cells).reduce((n, v) => n + count(v), 0) >
        limits.blocks
      )
        fail("Remove a few blocks before adding more.");
    }
    if (ids.length) {
      next.objects = { ...prev.objects };
      for (const id of ids) {
        const v = objects[id];
        if (!object(id, v, true)) fail("Check the item and its position.");
        if (!v) delete next.objects[id];
        else next.objects[id] = { kind: v.kind, x: v.x, z: v.z, turn: v.turn };
      }
      if (Object.keys(next.objects).length > limits.objects)
        fail("Put a few items away before adding more.");
    }
    inventory(next, prev, patch.trade, ids);
    return next;
  }
  return {
    radius,
    isleFlag: 1 << 20,
    format,
    size,
    step,
    chunk,
    slot,
    within,
    column,
    pack,
    unpack,
    limits,
    kinds,
    headlands,
    protectedBays,
    pieces,
    supplies,
    crafts,
    starter,
    tableware,
    empty,
    valid,
    merge,
    stale,
  };
})();
if (typeof module !== "undefined") module.exports = worldPlan;
