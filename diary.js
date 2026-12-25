// Houses store small changes independently. The data channel carries a refresh
// cue after a write. Photos stay out of movement packets and load on demand.
const diary = (() => {
  let decor = {},
    foundations = [],
    protectedBays = [],
    items = [],
    strokes = [],
    current,
    seq = 0,
    timer,
    changed = () => {},
    read = 0;
  let pictures = new Map();
  const id = () => crypto.randomUUID().replaceAll("-", "");
  const key = () => "moomin-space.letters." + (current?.id || "quick");
  function reset(walk, onChange) {
    clearTimeout(timer);
    timer = null;
    ++seq;
    current = walk;
    changed = onChange || (() => {});
    decor = {};
    foundations = [];
    protectedBays = [];
    items = [];
    strokes = [];
    pictures = new Map();
    read = 0;
    if (walk) {
      try {
        read = Number(localStorage.getItem(key())) || 0;
      } catch {}
      load().catch((e) => {
        if (current === walk) notify(e.message);
      });
    }
  }
  function sameList(a, b) {
    return a.length === b?.length && a.every((value, i) => value === b[i]);
  }
  async function load() {
    if (!current) return;
    const generation = ++seq;
    const data = await valleyHome.inside("home", {
      isles: true,
      outings: true,
      worldRevision: decor.world?.revision,
      worldFormat: worldPlan.format,
    });
    if (generation !== seq) return;
    if (data.decor.world) data.decor.world = worldPlan.unpack(data.decor.world);
    if (data.foundations) {
      const keep = data.protectedBays || [];
      if (
        !sameList(foundations, data.foundations) ||
        !sameList(protectedBays, keep)
      ) {
        foundations = data.foundations;
        protectedBays = keep;
      }
    }
    // A stroke can finish while this household refresh is in flight.
    // Keep the latest version, also reusing its identity for unrelated edits.
    if (
      decor.world &&
      decor.world.revision >= (data.decor.world?.revision ?? 0)
    )
      data.decor.world = decor.world;
    // A friend's harvest advances the same revision as a building edit.
    // Reuse unchanged terrain so picking an apple never replants the woods.
    const before = decor.world,
      after = data.decor.world;
    if (
      before &&
      after !== before &&
      after.bag &&
      Object.keys(before.cells).length === Object.keys(after.cells).length &&
      Object.keys(before.cells).every((k) =>
        sameList(before.cells[k], after.cells[k]),
      ) &&
      JSON.stringify(before.objects) === JSON.stringify(after.objects)
    ) {
      after.cells = before.cells;
      after.objects = before.objects;
    }
    decor = data.decor;
    items = data.items;
    strokes = data.strokes;
    for (const id of pictures.keys())
      if (!items.some((x) => x.id === id)) pictures.delete(id);
    changed();
  }
  function incoming() {
    if (!current || timer) return;
    timer = setTimeout(() => {
      timer = null;
      load().catch(() => notify("Reopen the house to refresh."));
    }, 240);
  }
  async function save(action, data) {
    if (current) {
      const trip = current;
      const result = await valleyHome.inside(action, data);
      if (trip !== current) throw new Error("You left this walk.");
      broadcast({ kind: "household" });
      await load();
      return result;
    }
    // A quick room deliberately has no permanent address or shared database.
    const now = Date.now();
    switch (action) {
      case "decorate":
        decor[data.name] = data.value;
        break;
      case "write":
        items.unshift({ ...data, mine: true, id: id(), created: now });
        changed();
        return { id: items[0].id };
      case "plant":
        if (data.crop === "pick") decor.garden = null;
        else if (data.crop === "water")
          decor.garden.water = Math.min(3, decor.garden.water + 1);
        else decor.garden = { crop: data.crop, start: now, water: 0 };
        break;
      case "erase":
        items = items.filter((x) => x.id !== data.item);
        if (data.item === decor.frame) delete decor.frame;
        if (decor.scrapbook) {
          const book = decor.scrapbook;
          if (
            book.pages.some((page) =>
              page.pieces.some((piece) => piece.id === data.item),
            )
          ) {
            book.revision++;
            for (const p of book.pages)
              p.pieces = p.pieces.filter((piece) => piece.id !== data.item);
          }
        }
        break;
      case "paint":
        strokes.push(data.stroke);
        break;
      case "clear":
        strokes = [];
        break;
    }
    changed();
  }
  async function editWorld(
    patch,
    revision = decor.world?.revision ?? 0,
    retry = true,
  ) {
    const next = worldPlan.merge(decor.world, patch, revision);
    if (current) {
      const trip = current;
      try {
        const { cells, objects, trade } = patch;
        const result = await valleyHome.inside("world", {
          cells,
          objects,
          trade,
          revision,
          worldFormat: worldPlan.format,
        });
        if (trip !== current) throw new Error("You left this walk.");
        if (result.revision !== next.revision)
          throw new Error("Reopen the backpack to check your last change.");
      } catch (e) {
        // Rebase a harvest or a recipe once, only on an explicit rejection.
        // Never repeat an ambiguous request or replace a new table setting.
        if (
          current === trip &&
          retry &&
          patch.trade &&
          patch.trade.action !== "display" &&
          e.message === worldPlan.stale
        ) {
          await load();
          if (current === trip && decor.world?.revision > revision)
            return editWorld(patch, decor.world.revision, false);
        }
        if (current === trip) incoming();
        throw e;
      }
      broadcast({ kind: "household" });
    }
    // The write returned a revision only. Reuse the validated local patch
    // unless a newer household snapshot already arrived.
    if ((decor.world?.revision ?? 0) < next.revision) {
      decor.world = next;
      changed();
    }
    return next.revision;
  }
  function importWorld(world) {
    if (
      current ||
      !worldPlan.valid(world) ||
      world.revision < (decor.world?.revision ?? 0)
    )
      return false;
    decor.world = world;
    changed();
    return true;
  }
  async function saveBook(pages, revision) {
    if (current) {
      try {
        return (await save("book", { pages, revision })).revision;
      } catch (err) {
        incoming();
        throw err;
      }
    }
    if (revision !== (decor.scrapbook?.revision || 0))
      throw new Error("Please reopen the book. A photo changed.");
    decor.scrapbook = {
      revision: revision + 1,
      pages: JSON.parse(JSON.stringify(pages)),
    };
    changed();
    return revision + 1;
  }
  async function photo(item) {
    const pic = items.find((i) => i.id === item && i.kind === "photo");
    if (!pic) return "";
    if (pic.image) return pic.image;
    if (!pictures.has(item)) {
      const cache = pictures;
      cache.set(
        item,
        valleyHome
          .inside("photo", { item })
          .then((r) => r.image)
          .catch((e) => {
            cache.delete(item);
            throw e;
          }),
      );
      if (cache.size > 6) cache.delete(cache.keys().next().value);
    }
    return pictures.get(item);
  }
  const letter = (i) => !["photo", "journal", "souvenir"].includes(i.kind);
  const isUnread = (i) => letter(i) && !i.mine && i.created > read;
  function unread() {
    return items.filter(isUnread).length;
  }
  function markRead() {
    read = Math.max(read, ...items.filter(letter).map((i) => i.created));
    if (current)
      try {
        localStorage.setItem(key(), String(read));
      } catch {}
  }
  function write(kind, text, anchor = "", image, memoryDate) {
    let { x, z } = me.root.position;
    if (life.room) x = clamp(x - life.originX, -4, 4);
    if (kind === "bottle") {
      if (life.room || abs(x) > 90) x = 3;
      z = river(x);
    }
    return save("write", {
      kind,
      text,
      author: nickname,
      room: kind === "bottle" ? "" : life.room,
      anchor,
      x,
      z,
      image,
      ...(memoryDate && { memoryDate }),
    });
  }
  return {
    reset,
    get protectedBays() {
      return protectedBays;
    },
    get foundations() {
      return foundations;
    },
    incoming,
    importPlans(plans) {
      if (current) return;
      for (const area of Object.keys(roomPlan.definitions)) {
        const plan = roomPlan.complete(area, plans[area]);
        if (roomPlan.valid(area, plan)) decor["plan." + area] = plan;
      }
      changed();
    },
    save,
    editWorld,
    importWorld,
    saveBook,
    photo,
    write,
    letter,
    unread,
    isUnread,
    markRead,
    set: (name, value) => save("decorate", { name, value }),
    get decor() {
      return decor;
    },
    get items() {
      return items;
    },
    get strokes() {
      return strokes;
    },
    get shared() {
      return !!current;
    },
  };
})();
