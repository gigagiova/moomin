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
  const pieces = Object.freeze({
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
  const kinds = Object.freeze(Object.keys(pieces));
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
    return kinds.includes(kind);
  }
  function valid(world) {
    if (
      !record(world) ||
      !revisionOK(world.revision) ||
      Object.keys(world).length !== 3 ||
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
    return { format, revision: world.revision, chunks, objects: world.objects };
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
    const world = { revision: data.revision, cells, objects: data.objects };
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
    if (!tiles.length && !ids.length) fail("Choose something to change.");
    if (tiles.length + ids.length > limits.stroke)
      fail("Choose a smaller area.");
    const prev = world ?? empty();
    if (prev.revision !== revision) fail(stale, 409);
    const next = {
      revision: revision + 1,
      cells: prev.cells,
      objects: prev.objects,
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
    pieces,
    empty,
    valid,
    merge,
    stale,
  };
})();
if (typeof module !== "undefined") module.exports = worldPlan;
