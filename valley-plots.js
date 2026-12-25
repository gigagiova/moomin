// The ground, picking and walker collision tests all use valley coordinates.
// Each build has a stable id. Its shape, artwork and location are independent.
const valleyPlots = (() => {
  const special = {
    house: { label: "Moominhouse", icon: "🏡", w: 9, d: 9, height: 14 },
    lighthouse: { label: "Lighthouse", icon: "🗼", w: 6, d: 6, height: 15 },
    garden: { label: "Kitchen garden", icon: "🥕", w: 2, d: 1, height: 0.75 },
    post: { label: "Mailbox", icon: "💌", w: 1, d: 1, height: 1.55 },
    tree: {
      label: "Woodland tree",
      icon: "🌳",
      w: 2,
      d: 2,
      height: 5,
      removable: true,
    },
  };
  let kinds;
  function catalogue() {
    if (!kinds) {
      kinds = { ...special };
      for (const [kind, meta] of Object.entries(gardenArt.kinds))
        kinds[kind] = { ...meta, placeable: true, removable: true };
    }
    return kinds;
  }
  const empty = worldPlan.empty();
  const state = () => diary.decor.world || empty;
  const original = (id) =>
    Object.hasOwn(landmarks.defaults, id)
      ? landmarks.defaults[id]
      : nativeGrove.defaults[id];
  function get(id) {
    const p = state().objects[id] || original(id);
    return p?.kind !== "stump" ? p : undefined;
  }
  function dimensions(p) {
    const { w, d } = catalogue()[p.kind];
    return p.turn % 2 ? [d, w] : [w, d];
  }
  // The saved anchor always names one square. A piece spanning an even
  // number of squares straddles the next grid line. Recompute the centre on
  // rotation so a 2×1 bench ends flush against a 1×1 flower pot.
  function centre(p) {
    if (!gardenArt.kinds[p.kind]) return p;
    const [w, d] = dimensions(p);
    if (w % 2 && d % 2) return p;
    return { ...p, x: p.x + (w % 2 ? 0 : 0.5), z: p.z + (d % 2 ? 0 : 0.5) };
  }
  function footprint(id, p) {
    if (Object.hasOwn(landmarks.defaults, id))
      return landmarks.footprint(id, p.x, p.z, p.turn);
    if (p.kind === "tree")
      return [{ x: p.x, z: p.z, r: nativeGrove.defaults[id]?.radius || 0.65 }];
    const [w, d] = dimensions(p),
      pos = centre(p),
      shape = [];
    for (let i = 0; i < w; i++)
      for (let j = 0; j < d; j++)
        shape.push({
          x: pos.x + i - (w - 1) / 2,
          z: pos.z + j - (d - 1) / 2,
          r: 0.45,
        });
    return shape;
  }
  const overlaps = (x, z, a, b, r) => (a - x) ** 2 + (b - z) ** 2 < r * r;
  const threshold = (x, z, r = 0) =>
    abs(across(x, z)) < 1.98 + r && abs(along(x, z)) < bridgeEnd + 0.32 + r;
  const dry = (x, z) =>
    inValley(x, z) &&
    !coast.pier(x, z, 0.7) &&
    !atlas.covers(x, z, 0.49) &&
    ground(x, z) > 0.07 &&
    !voxels.stack(x, z) &&
    !threshold(x, z) &&
    lawnEdge(x, z) > 0.06;
  // A separate physical outline lets friends walk through an arch, sit on a
  // blanket or follow stepping stones while their plots stay reserved.
  let reserved = [],
    extras = [],
    interactive = [];
  function rebuild(objects) {
    for (const list of [obstacles, lowObstacles])
      for (let i = list.length - 1; i >= 0; i--)
        if (list[i].gardenPiece) list.splice(i, 1);
    reserved = [];
    extras = [];
    interactive = [];
    for (const id of Object.keys(landmarks.defaults)) {
      const p = objects[id] || landmarks.defaults[id];
      for (const f of footprint(id, p)) reserved.push({ ...f, id });
    }
    for (const [id, p] of Object.entries(objects)) {
      const meta = gardenArt.kinds[p.kind];
      if (!meta) continue;
      const site = centre(p);
      extras.push({ id, p, site });
      if (meta.action) interactive.push({ id, p, site, action: meta.action });
      for (const f of footprint(id, p)) reserved.push({ ...f, id });
      const { x, z } = site;
      const add = (a, b, r, height) => {
        const list = height > 1.8 ? obstacles : lowObstacles;
        const row = [a, b, r, voxels.surface(a, b) + height];
        if (voxels.stack(a, b)) row.deck = voxels.surface(a, b);
        row.gardenPiece = id;
        list.push(row);
      };
      if (meta.posts) {
        for (const [side, front, r] of meta.posts) {
          const q = landmarks.local(site, side, front);
          add(q.x, q.z, r, meta.height || 0.77);
        }
      } else if (meta.radius) add(x, z, meta.radius, meta.height || 0.77);
    }
    indexValley();
  }
  function hit(x, z, id, r, terrain = false) {
    for (const obstacle of tallAt(x, z)) {
      if (
        obstacle.landmark ||
        obstacle.gardenPiece ||
        (obstacle.treeId && (terrain || obstacle.treeId === id))
      )
        continue;
      if (overlaps(x, z, obstacle[0], obstacle[1], r + obstacle[2] - 0.06))
        return true;
    }
    for (const o of lowAt(x, z)) {
      if (o.gardenPiece || (terrain && o.rooted)) continue;
      if (overlaps(x, z, o[0], o[1], r + o[2] - 0.09)) return true;
    }
    return false;
  }
  function placement(id, p) {
    const { x, z, kind } = p;
    const isTree = kind === "tree";
    if (isTree && !Object.hasOwn(nativeGrove.defaults, id))
      return "Choose another tree.";
    if (kind === "stump") return null;
    const home = kind === "house" || kind === "lighthouse";
    const clear = footprint(id, p);
    // The complete footprint rests on one deck. Derive the height from
    // the blocks so existing saved objects need no extra coordinates.
    const deck = gardenArt.kinds[kind] && voxels.stack(x, z).length;
    let lo = Infinity,
      hi = -Infinity;
    for (const f of clear) {
      if (saunaSite.covers(f.x, f.z, f.r + 1))
        return "Keep the sauna and its entrance clear.";
      if (icePond.covers(f.x, f.z, 1.9 + f.r))
        return "Keep the skating pond clear.";
      if (balletSite.covers(f.x, f.z, f.r))
        return "Keep the ballet stage clear.";
      if (lawnEdge(f.x, f.z) < f.r - 0.08)
        return "The front lawn has its own garden grid.";
      if (
        deck &&
        (voxels.stack(f.x, f.z).length !== deck ||
          ground(f.x, f.z) >= deck * worldPlan.step)
      )
        return "Make a level platform under the whole piece.";
      if (!(deck || dry(f.x, f.z)) || threshold(f.x, f.z, f.r))
        return "Find dry ground away from a crossing.";
      const sample = (a, b) => {
        const y = deck ? deck * worldPlan.step : ground(a, b);
        lo = min(lo, y);
        hi = max(hi, y);
        return dry(a, b);
      };
      sample(f.x, f.z);
      if (!deck && (f.r > 0.5 || home)) {
        for (let i = 0; i < 8; i++) {
          const a = (PI * i) / 4;
          if (!sample(f.x + f.r * sin(a), f.z + f.r * cos(a)))
            return "The whole base needs dry ground.";
        }
      }
      if (hit(f.x, f.z, id, f.r))
        return "Find a clearing or move the tree first.";
      if (
        reserved.some(
          (q) => q.id !== id && overlaps(f.x, f.z, q.x, q.z, f.r + q.r - 0.04),
        )
      )
        return "Leave space for the other piece and its doorway.";
      if (overlaps(f.x, f.z, -0.85, 13.8, f.r + 0.48))
        return "Keep the bridge approach clear.";
    }
    if (hi - lo > (home ? 0.55 : isTree ? 0.53 : 0.35))
      return "Find a gentler slope for this piece.";
    return null;
  }
  function protectedCell(x, z, shore = false, block = false) {
    if (atlas.covers(x, z, 0.65))
      return "Leave space for the waterfront buildings and stalls.";
    if (saunaSite.covers(x, z, 1))
      return "Keep the sauna and its entrance clear.";
    if (icePond.covers(x, z, 2)) return "Keep the skating pond clear.";
    if (
      !(shore || block
        ? softGround.sculptable(x, z)
        : softGround.editable(x, z))
    )
      return "Keep water, bridges, the front lawn and stage clear.";
    if (
      (shore || block) &&
      (overlaps(x, z, -0.85, 13.8, 1.55) ||
        lilyPads.some(([a, b, r]) => overlaps(x, z, a, b, r + 1.6)) ||
        pond.pads.some((p) => overlaps(x, z, p.x, p.z, p.r + 1.3)))
    )
      return "Keep the landing and lilies clear.";
    if (
      hit(x, z, null, 0.7, !block) ||
      (shore &&
        tallAt(x, z).some(
          (t) => t.treeId && overlaps(x, z, t[0], t[1], t[2] + 0.32),
        ))
    )
      return "Leave the ground under this spot undisturbed.";
    if (!block && voxels.stack(x, z))
      return "Remove the blocks before reshaping their base.";
    if (
      reserved.some((q) =>
        overlaps(
          x,
          z,
          q.x,
          q.z,
          q.r +
            (block
              ? 0.3
              : shore
                ? 3.8
                : q.id === "house" || q.id === "lighthouse"
                  ? 1.5
                  : 0.2),
        ),
      )
    )
      return "Move the piece before reshaping its ground.";
    return null;
  }
  const same = (a, b) =>
    a === b ||
    !!(
      a &&
      b &&
      a.kind === b.kind &&
      a.x === b.x &&
      a.z === b.z &&
      a.turn === b.turn
    );
  function paint(edit) {
    const cells = {};
    const before = state().cells;
    let reason = "";
    if (edit.cells.length > worldPlan.limits.stroke)
      return { reason: "Try a shorter stroke." };
    for (const [x, z] of edit.cells) {
      const key = x + "," + z;
      const [old, ink, alt = null, blocks = ""] = before[key] || [0, 0];
      let level = old,
        surface = alt,
        stack = blocks,
        color = ink;
      const block = edit.tool === "block";
      if (block) {
        stack = voxels.edit(x, z, edit.paint, edit.layer);
        if (stack === undefined) {
          reason = edit.paint
            ? "Pick a higher layer or another square."
            : "Choose a block to remove.";
          continue;
        }
      } else if (edit.tool === "paint") {
        color = edit.paint;
      } else if (edit.tool === "fill" || edit.tool === "water") {
        surface = edit.tool === "water" ? -1 : 1;
        level = 0;
      } else if (edit.tool === "reset") {
        level = 0;
        surface = null;
      } else if (edit.tool === "raise" || edit.tool === "lower") {
        const up = edit.tool === "raise";
        if (alt !== null || !softGround.editable(x, z)) {
          surface = up
            ? min(12, alt > 0 ? alt + 1 : 1)
            : alt > 1
              ? alt - 1
              : -1;
          level = 0;
        } else level = clamp(old + (up ? 1 : -1), -3, 5);
      }
      if (
        old === level &&
        ink === color &&
        alt === surface &&
        stack === blocks
      ) {
        reason = "This square is already there.";
        continue;
      }
      // Skip protected squares within a drag so paths can end at doorsteps.
      const blocked =
        edit.tool === "paint"
          ? !paintable(x, z) && "Try a dry square away from the bridge."
          : protectedCell(x, z, alt !== null || surface !== null, block);
      if (blocked) {
        reason = blocked;
        continue;
      }
      cells[key] = worldPlan.column(level, color, surface, stack);
    }
    if (!Object.keys(cells).length)
      return { reason: reason || "Choose a patch of ground." };
    return { patch: { cells } };
  }
  function change(edit, createId = false) {
    if (edit.tool) return paint(edit);
    const { kind, x, z, turn = 0, remove } = edit;
    const meta = catalogue()[kind];
    if (!meta) return { reason: "Choose an item." };
    if (meta.crafted && !edit.id && !state().bag?.items[kind])
      return { reason: "Make this in your backpack first." };
    const id =
      edit.id ||
      (createId
        ? "p" + crypto.randomUUID().replaceAll("-", "").slice(0, 16)
        : "new");
    const old = edit.id ? get(id) : null;
    if (edit.id ? old?.kind !== kind : !meta.placeable)
      return { reason: "That item moved. Choose it again." };
    let p = { kind, x: Math.round(x), z: Math.round(z), turn };
    if (remove) {
      if (!meta.removable || !old)
        return { reason: "Keep this piece in the valley." };
      if (kind === "tree") {
        const base = original(id);
        p = {
          kind: "stump",
          x: Math.trunc(base.x),
          z: Math.trunc(base.z),
          turn: 0,
        };
      } else p = null;
    } else {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z))
        return { reason: "Choose a square." };
      if (same(old, p)) return { reason: "Choose a new spot or rotate." };
      const reason = placement(id, p);
      if (reason) return { reason };
    }
    return { patch: { objects: { [id]: p } } };
  }
  function paintable(x, z) {
    return softGround.sculptable(x, z) && ground(x, z) > 0;
  }
  function check(patch) {
    for (const [key, value] of Object.entries(patch.cells || {})) {
      const [x, z] = key.split(",").map(Number);
      const old = state().cells[key];
      const block = old?.[3] !== value?.[3];
      const grade =
        (old?.[0] || 0) !== (value?.[0] || 0) ||
        (old?.[2] ?? null) !== (value?.[2] ?? null);
      if (block && grade) return "Finish the terrain before placing blocks.";
      if (grade || block) {
        const reason = protectedCell(
          x,
          z,
          old?.[2] != null || value?.[2] != null,
          block,
        );
        if (reason) return reason;
      } else if (!paintable(x, z)) return "Choose a dry square.";
    }
    for (const [id, value] of Object.entries(patch.objects || {})) {
      const p = value || original(id);
      if (!p) continue;
      if (id.startsWith("tree") && !Object.hasOwn(nativeGrove.defaults, id))
        return "This tree is out of reach.";
      if (value === null) {
        // Native trees and buildings sometimes share authored riverbanks,
        // shrubs or paths. Only edits made since the move can block a return.
        const changes = state().objects;
        for (const f of footprint(id, p)) {
          if (
            !dry(f.x, f.z) &&
            (voxels.stack(f.x, f.z) ||
              ground(f.x, f.z) !== softGround.base(f.x, f.z))
          )
            return "Clear the original plot before restoring this piece.";
          for (const q of reserved)
            if (
              q.id !== id &&
              changes[q.id] &&
              overlaps(f.x, f.z, q.x, q.z, f.r + q.r - 0.04)
            )
              return "Move the new piece before restoring this one.";
          for (const tree of tallAt(f.x, f.z))
            if (
              tree.treeId &&
              tree.treeId !== id &&
              changes[tree.treeId] &&
              overlaps(f.x, f.z, tree[0], tree[1], f.r + tree[2] - 0.06)
            )
              return "Move the new tree before restoring this piece.";
        }
        continue;
      }
      const reason = placement(id, p);
      if (reason) return reason;
    }
  }
  function nearby() {
    if (!interactive.length) return;
    const q = me.root.position;
    let best,
      dist = 2.1;
    for (const o of interactive) {
      const d = hypot(q.x - o.site.x, q.z - o.site.z);
      if (d < dist && abs(q.y - voxels.surface(o.site.x, o.site.z)) < 1.1) {
        best = o;
        dist = d;
      }
    }
    return best;
  }
  return {
    catalogue,
    original,
    get,
    dimensions,
    centre,
    footprint,
    state,
    change,
    check,
    rebuild,
    nearby,
    same,
    get reserved() {
      return reserved;
    },
    get extras() {
      return extras;
    },
  };
})();
