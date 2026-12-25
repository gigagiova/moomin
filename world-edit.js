// The local editor previews changes without mutating the world. The server
// serializes shared valley edits. A quick room's host performs the same job.
const worldEdit = (() => {
  const history = [];
  let sites = {},
    applied,
    foundations,
    pending,
    serial = 0,
    generation = 0,
    busy = false;
  const { state, get, catalogue, change, check } = valleyPlots;
  function refresh() {
    const next = diary.decor.world;
    if (
      (next === applied || next?.revision === applied?.revision) &&
      foundations === diary.foundations
    )
      return;
    const { cells, objects } = next || worldPlan.empty();
    if (
      applied &&
      applied.cells === cells &&
      applied.objects === objects &&
      foundations === diary.foundations
    ) {
      applied = next;
      return;
    }
    const old = applied?.objects;
    const different =
      old !== objects &&
      (!old ||
        Object.keys(objects).length !== Object.keys(old).length ||
        Object.keys(objects).some(
          (id) => !valleyPlots.same(objects[id], old[id]),
        ));
    if (different)
      sites = Object.fromEntries(
        Object.entries(objects).map(([id, p]) => [id, valleyPlots.centre(p)]),
      );
    applied = next;
    const chartChanged = foundations !== diary.foundations;
    foundations = diary.foundations;
    softGround.apply(cells, foundations, diary.protectedBays);
    const blocksChanged = voxels.apply(cells);
    const reshape = softGround.changed.length > 0;
    // Brushing a path changes the ground material and the meadow cover.
    // It does not need to rebuild the whole village or its collision grid.
    if (different || reshape || chartChanged) {
      landmarks.apply(objects);
      nativeGrove.apply(sites, cells);
      gardenArt.apply(sites);
      valleyPlots.rebuild(objects);
      if (reshape) valleyView.invalidate();
      life.worldChanged();
    } else {
      meadowRoots.apply(sites, cells);
      if (blocksChanged) life.worldChanged();
    }
    if (blocksChanged) valleyView.invalidate();
    outings.refresh();
    valleyEditor.refresh();
  }
  function reset() {
    generation++;
    pending?.finish("You left this walk.");
    busy = false;
    history.length = 0;
    valleyEditor.reset();
    refresh();
  }
  const suggestions = [];
  function findSpace(selection) {
    const origin = valleyView.centre;
    const a = Math.round(origin.x),
      b = Math.round(origin.z);
    const { id, kind, turn = 0 } = selection;
    const step = kind === "house" ? 9 : kind === "lighthouse" ? 6 : 2;
    const candidate = { id, kind, turn };
    const building = kind === "house" || kind === "lighthouse";
    let fallback;
    function suggest(x, z) {
      suggestions.push({ x, z, kind });
      if (suggestions.length > 6) suggestions.shift();
      valleyView.focus(x, z, kind);
      return { x, z };
    }
    function consider(x, z) {
      if (
        !inValley(x, z) ||
        (x - selection.x) ** 2 + (z - selection.z) ** 2 < step * step
      )
        return;
      if (
        suggestions.some(
          (p) =>
            p.kind === kind && (x - p.x) ** 2 + (z - p.z) ** 2 < step * step,
        )
      )
        return;
      candidate.x = x;
      candidate.z = z;
      if (!change(candidate).patch) return;
      if (building) {
        // Prefer a sunny approach. The edge of a crown can hide a doorway
        // in the overhead view even when its trunk clears the porch.
        const door = valleyPlots.footprint(id, candidate).at(-1);
        for (const t of tallAt(door.x, door.z)) {
          if (t.landmark === id) continue;
          if (
            (t[0] - door.x) ** 2 + (t[1] - door.z) ** 2 <
            (t[2] + 2.65) ** 2
          ) {
            fallback ??= { x, z };
            return;
          }
        }
      }
      return suggest(x, z);
    }
    // Check nearby rings only on request, never on a frame or pointer move.
    for (let r = 0; r <= 60; r++) {
      for (let i = -r; i <= r; i++) {
        const match =
          consider(a + i, b - r) ||
          consider(a + i, b + r) ||
          (abs(i) < r && (consider(a - r, b + i) || consider(a + r, b + i)));
        if (match) return match;
      }
    }
    if (fallback) return suggest(fallback.x, fallback.z);
    suggestions.length = 0;
    return null;
  }
  function open() {
    suggestions.length = 0;
    resetInput();
    life.stop();
    valleyView.open();
  }
  function close() {
    valleyView.close();
    resetInput();
    valleyView.invalidate();
    framing = undefined;
    previousDistance = zoom;
  }
  function preview(edit) {
    if (
      !edit ||
      (!edit.tool && edit.id && valleyPlots.same(get(edit.id), edit))
    ) {
      valleyView.preview(edit);
      return null;
    }
    const { patch, reason } = change(edit);
    valleyView.preview(edit, patch, !!reason);
    return reason || null;
  }
  function accept(patch, revision, who, seq) {
    const next = worldPlan.merge(state(), patch, revision);
    const reason = check(patch);
    if (reason) throw new Error(reason);
    if (!diary.importWorld(next)) throw new Error(worldPlan.stale);
    broadcast({ kind: "land", action: "applied", who, seq, revision, patch });
  }
  function receive(id, d) {
    if (diary.shared) return;
    if (hosting) {
      const c = connections.get(id);
      if (!c?.open) return;
      if (d.action === "sync") {
        c.send({ kind: "land", action: "snapshot", world: state() });
        return;
      }
      if (d.action !== "edit" || !Number.isSafeInteger(d.seq)) return;
      try {
        accept(d.patch, d.revision, id, d.seq);
      } catch (e) {
        c.send({
          kind: "land",
          action: "reject",
          seq: d.seq,
          error: e.message,
          revision: state().revision,
        });
      }
      return;
    }
    if (id !== link?.peer) return;
    if (d.action === "snapshot") return diary.importWorld(d.world);
    const mine = pending && d.seq === pending.seq;
    if (d.action === "reject") {
      if (d.revision !== state().revision)
        link.send({ kind: "land", action: "sync" });
      if (mine) pending.finish(String(d.error || worldPlan.stale));
    } else if (d.action === "applied") {
      try {
        const next = worldPlan.merge(state(), d.patch, d.revision);
        if (!diary.importWorld(next)) throw new Error(worldPlan.stale);
        if (mine && d.who === peer.id) pending.finish();
      } catch {
        link.send({ kind: "land", action: "sync" });
        if (mine && d.who === peer.id) pending.finish(worldPlan.stale);
      }
    }
  }
  async function send(patch) {
    const revision = state().revision;
    if (diary.shared) return diary.editWorld(patch, revision);
    if (hosting) return accept(patch, revision, peer?.id || "", ++serial);
    if (!link?.open) throw new Error("Wait for your friend to connect.");
    return new Promise((resolve, reject) => {
      const seq = ++serial;
      const timer = setTimeout(
        () => finish("Your friend did not answer. Check your connection."),
        8000,
      );
      function finish(error) {
        clearTimeout(timer);
        pending = null;
        if (error) reject(new Error(error));
        else resolve();
      }
      pending = { seq, finish };
      try {
        link.send({ kind: "land", action: "edit", seq, revision, patch });
      } catch (e) {
        finish(e.message);
      }
    });
  }
  function inverse(patch) {
    const result = {};
    for (const key of ["objects", "cells"])
      if (patch[key]) {
        result[key] = {};
        for (const id of Object.keys(patch[key]))
          result[key][id] = state()[key][id] ?? null;
      }
    return result;
  }
  async function write(entry, undo) {
    if (busy) throw new Error("Finishing your last change…");
    const token = generation;
    busy = true;
    try {
      await send(undo ? entry.before : entry.after);
      if (token !== generation) return;
      if (undo) history.pop();
      else {
        history.push(entry);
        if (history.length > 40) history.shift();
      }
      valleySounds.chime();
    } finally {
      if (token === generation) {
        busy = false;
        valleyEditor.refresh();
      }
    }
  }
  async function commit(edit) {
    const { patch, reason } = change(edit, true);
    if (reason) throw new Error(reason);
    return write({ after: patch, before: inverse(patch) }, false);
  }
  async function undo() {
    const entry = history.at(-1);
    if (!entry || busy) return;
    const now = inverse(entry.after);
    for (const [key, changes] of Object.entries(entry.after)) {
      for (const [id, value] of Object.entries(changes)) {
        const current = now[key][id];
        const same =
          key === "objects"
            ? valleyPlots.same(current, value)
            : String(current) === String(value);
        if (!same) {
          history.pop();
          throw new Error("That spot changed. Your friend’s edit is safe.");
        }
      }
    }
    const reason = check(entry.before);
    if (reason) throw new Error(reason);
    return write(entry, true);
  }
  return {
    open,
    close,
    refresh,
    reset,
    get,
    receive,
    commit,
    async trade(trade) {
      if (busy) throw new Error("Finishing your last change…");
      const token = generation;
      busy = true;
      try {
        await send({ trade });
      } finally {
        if (token === generation) busy = false;
      }
    },
    undo,
    preview,
    findSpace,
    jump: valleyView.jump,
    zoom: valleyView.zoom,
    pan: valleyView.pan,
    pick: valleyView.pick,
    get kinds() {
      return catalogue();
    },
    get canUndo() {
      return !!history.length && !busy;
    },
  };
})();
