// Houses store small changes independently. The data channel carries a refresh
// cue after a write. Photos stay out of movement packets and load on demand.
const diary = (() => {
  let decor = {},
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
  async function load() {
    if (!current) return;
    const generation = ++seq;
    const data = await valleyHome.inside("home");
    if (generation !== seq) return;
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
        break;
      case "plant":
        if (data.crop === "pick") decor.garden = null;
        else if (data.crop === "water")
          decor.garden.water = Math.min(3, decor.garden.water + 1);
        else decor.garden = { crop: data.crop, start: now, water: 0 };
        break;
      case "erase":
        items = items.filter((x) => x.id !== data.item);
        if (data.item === decor.frame) delete decor.frame;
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
  function write(kind, text, anchor = "", image) {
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
    });
  }
  return {
    reset,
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
