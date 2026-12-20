// Both the garden and the cutaway rooms use the same walkers, controls and
// camera. Only the occupied interior is constructed. Positions are local to
// each room and shared in the existing movement packets.
const life = (() => {
  const rooms = {
    lounge: "Living room",
    kitchen: "Kitchen",
    bedroom: "Bedroom",
    library: "Library",
    attic: "Attic",
    balcony: "Balcony",
  };
  const labels = {
    table: "Tea table",
    stove: "Cook",
    sofa: "Sit together",
    fireplace: "Fireplace",
    record: "Record player",
    bed: "Sleep",
    bedside: "Bedside note",
    wardrobe: "Wardrobe",
    books: "Journal",
    desk: "Write a letter",
    easel: "Paint together",
    trunk: "Treasures",
    album: "Photo album",
    telescope: "Telescope",
    stars: "Watch the sky",
    launch: "Take flight",
    home: "Go inside",
    post: "Mailbox",
    patch: "Garden",
    drink: "Have a cup",
    feed: "Feed animal",
    pick: "Pick flowers",
    charm: "Collect",
    read: "Read note",
    out: "Go outside",
    land: "Land",
    beach: "Leave boat",
    stand: "Get up",
    reel: "Reel in",
    cast: "Go fishing",
    untie: "Let go",
    greet: "Together",
    fish: "Wait for a bite",
    cancel: "Put away",
    water: "Row a boat",
  };
  const props = new Map(),
    accessories = new Map(),
    charms = [
      ["Sunlit acorn", -2.2, 9.5],
      ["Pearl from the pond", 11.1, 23.8],
      ["Cottage key", 13.65, -13],
      ["Silver seashell", 27, -3],
      ["Bluebell bell", -48, 8],
      ["Wild honey", -22, 10],
      ["North star", -7, -34],
    ];
  const stage = new T.Scene(),
    skyLight = new T.HemisphereLight(0xffefd6, 0xffc7b9, 1.48),
    warm = new T.DirectionalLight(0xffecd4, 2.1),
    rim = new T.DirectionalLight(0xffcf99, 1.05);
  stage.background = new T.Color(0x356456);
  stage.add(warm, warm.target, rim, skyLight);
  warm.position.set(-3, 6, 3);
  rim.position.set(1, 4, -3);
  warm.castShadow = true;
  warm.shadow.mapSize.set(1024, 1024);
  Object.assign(warm.shadow.camera, {
    left: -6,
    right: 6,
    bottom: -5,
    top: 5,
    near: 0.1,
    far: 25,
  });
  warm.shadow.normalBias = 0.018;
  warm.shadow.bias = -0.0002;
  warm.shadow.radius = 2;
  const empty = () => ({ hat: 0, accessory: 0, outfit: 0 });
  let costume = empty();
  try {
    const saved = JSON.parse(localStorage.getItem("moomin-space.wardrobe"));
    for (const k in costume)
      if ([0, 1, 2].includes(saved?.[k])) costume[k] = saved[k];
  } catch {}
  let room = "",
    pose = "",
    mode = "",
    since = 0,
    until = 0,
    seat = -1,
    standing,
    session = false,
    version = 0,
    model,
    homeKey = "",
    assetVersion = 0,
    photo,
    landing = false,
    biteAt = 0,
    camX = 0,
    camZ = 0,
    request,
    relation,
    contextAction,
    snap,
    nearTimer = 0,
    firefly;
  const post = { x: 8.7, z: -14.75 },
    garden = { x: 14.5, z: -14.3 },
    porch = { x: 11, z: -14.75 };
  const here = () => me.root.position;
  function distance(a, b = here()) {
    return hypot(a.x - b.x, a.z - b.z);
  }
  function interiorOK(x, z) {
    return (
      abs(x) < 3.66 &&
      abs(z) < 2.78 &&
      !model.blocks.some(([a, b, r]) => hypot(a - x, b - z) < r + 0.12)
    );
  }
  function clearPoint(x, z, indoor = !!room, dry = false) {
    for (let i = 0; i < 220; i++) {
      const radius = 0.205 * Math.sqrt(i),
        a = x + cos(2.4 * i) * radius,
        b = z + sin(2.4 * i) * radius;
      if (
        indoor ? interiorOK(a, b) : valid(a, b) && (!dry || floor(a, b) > 0.1)
      )
        return { x: a, z: b };
    }
    return indoor ? { x: 0, z: 1.9 } : porch;
  }
  function warp(x, z) {
    const p = clearPoint(x, z);
    if (room) {
      here().set(p.x, 0.033, p.z);
      me.water = swimming.make();
    } else place(p.x, p.z);
  }
  function appearance() {
    const d = diary.decor;
    return JSON.stringify([
      room,
      d.rug,
      d.wallpaper,
      d.bedding,
      d.furniture,
      d.layout,
      d.curtains,
      d.anniversary,
      d.fire,
      d.meal,
      d.playing,
      d.frame,
      room === "library" ? diary.strokes.at(-1)?.id : null,
    ]);
  }
  function furnish(force = false) {
    const stamp = appearance();
    if (!room || (!force && stamp === homeKey)) return;
    homeKey = stamp;
    const job = ++assetVersion;
    const d = { ...diary.decor };
    if (room === "library" && diary.strokes.length)
      d.painting = studio.image(diary.strokes);
    if (d.frame === photo?.id) d.photo = photo?.src;
    else if (d.frame)
      diary
        .photo(d.frame)
        .then((src) => {
          if (!src || job !== assetVersion) return;
          photo = { id: d.frame, src };
          furnish(true);
        })
        .catch(() => {});
    const old = model;
    model = makeInterior(room, d);
    old?.dispose();
    stage.add(model.root);
    if (seat >= 0 && model.seats[seat]) here().fromArray(model.seats[seat]);
    else if (!interiorOK(here().x, here().z)) warp(here().x, here().z);
  }
  function disposeAsset(obj) {
    obj?.dispose();
  }
  function clearProps() {
    for (const obj of props.values()) disposeAsset(obj);
    props.clear();
  }
  function reset() {
    if (!session) return;
    session = false;
    studio.dispose();
    activities.reset();
    diary.reset();
    mementos = [];
    treasures.clear();
    clearProps();
    for (const obj of accessories.values()) disposeAsset(obj);
    accessories.clear();
    for (const player of poolOfWalkers) {
      if (player.root.parent !== scene) scene.add(player.root);
      player.root.visible = false;
    }
    model?.dispose();
    model = null;
    ++assetVersion;
    homeKey = "";
    room = "";
    pose = "";
    mode = "";
    seat = -1;
    standing = null;
    photo = null;
    contextAction = relation = request = snap = null;
    landing = false;
    until = 0;
    nearTimer = 0;
    firefly = null;
    $("#hop").hidden = true;
    document.body.classList.remove("inside-home", "in-flight");
    frameView();
  }
  function startTrip(walk) {
    reset();
    session = true;
    version++;
    activities.reset();
    diary.reset(walk, changed);
    changed();
  }
  let mementos = [],
    treasures = new Set();
  function changed() {
    if (!session) return;
    mementos = diary.items.filter((item) =>
      ["flowers", "bottle", "firefly", "note"].includes(item.kind),
    );
    treasures = new Set(
      diary.items
        .filter((item) => item.kind === "souvenir")
        .map((item) => item.text),
    );
    if (room && !activities.painting) furnish();
    studio.sync(diary.strokes);
    activities.mail();
    nearTimer = 0;
    firefly = diary.items.find(
      (i) => i.kind === "firefly" && diary.isUnread(i),
    )?.id;
  }
  function putOn(key, value) {
    costume[key] = value;
    version++;
    try {
      localStorage.setItem("moomin-space.wardrobe", JSON.stringify(costume));
    } catch {}
  }
  function sendGesture(action, to, kind) {
    if (peer && to) broadcast({ kind: "gesture", to, action, gesture: kind });
  }
  function stop(tell = true) {
    if (relation && tell) sendGesture("stop", relation.id, relation.kind);
    relation = null;
    if (seat >= 0 && standing) {
      here().copy(standing);
      standing = null;
    }
    seat = -1;
    pose = "";
    until = 0;
    version++;
    nearTimer = 0;
  }
  function act(name, seconds = 0) {
    if (mode && name !== "fly" && name !== "row")
      return notify(
        mode === "fly"
          ? "Land first to do that."
          : "Step out of the boat first.",
      );
    stop();
    pose = name;
    since = performance.now() / 1000;
    until = seconds ? since + seconds : 0;
  }
  function travel(dest = "", x = porch.x, z = porch.z) {
    if (dest && !Object.hasOwn(rooms, dest)) return;
    stop();
    mode = "";
    request = null;
    landing = false;
    resetInput();
    homeKey = "";
    model?.dispose();
    model = null;
    assetVersion++;
    room = dest;
    clearProps();
    $("#hop").hidden = true;
    contextAction = null;
    activities.show(null);
    yaw = 0;
    pitch = view.pitch;
    zoom = previousDistance = view.distance;
    lift = 0;
    framing = undefined;
    document.body.classList.toggle("inside-home", !!room);
    document.body.classList.remove("in-flight");
    frameView();
    if (room) {
      me.water = swimming.make();
      here().set(0, 0.033, 1.9);
      me.root.rotation.y = 0;
      camX = 0;
      camZ = 0.5;
      furnish();
    } else {
      warp(x, z);
      me.root.rotation.y = PI;
    }
    version++;
    nearTimer = 0;
    refreshRoots();
    activities.location();
  }
  function meet(g) {
    if (!g?.state) return;
    stop();
    const d = g.state,
      there = d.h?.room || "";
    if (there !== room || mode) travel(there, d.x, d.z);
    if (there) warp(d.x + 0.85, d.z);
    else if (d.h?.mode === "row" || d.h?.mode === "fly") warp(d.x + 1.1, d.z);
    else return false;
    return true;
  }
  function chair(id) {
    if (!model?.seats.length) return;
    const free = model.seats.findIndex(
      (s, i) =>
        ![...guests.values()].some(
          (g) => g.state?.h?.room === room && g.state.h.seat === i,
        ),
    );
    if (free < 0) return notify("Both places are taken.");
    act(id === "bed" ? "sleep" : "sit");
    seat = free;
    standing = here().clone();
    here().fromArray(model.seats[seat]);
    me.root.rotation.y = id === "bed" ? 0 : PI;
  }
  function eligible(g) {
    return (
      g?.state &&
      g.model.root.visible &&
      (g.state.h?.room || "") === room &&
      !mode &&
      !g.state.h?.mode &&
      seat < 0 &&
      !(g.state.h?.seat >= 0) &&
      !g.state.swim &&
      !g.state.ride &&
      !g.state.air &&
      !me.water.swim &&
      !me.water.ride &&
      !me.water.hop
    );
  }
  function ask(g, kind) {
    if (!eligible(g) || distance(g.state) > 3.6)
      return notify("Stand close to your friend first.");
    sendGesture("ask", g.id, kind);
    request = {
      id: g.id,
      kind,
      waiting: true,
      until: performance.now() + 16000,
    };
    notify(
      "Asked @" +
        g.name +
        " to " +
        { hold: "hold hands", kiss: "kiss", dance: "dance", hug: "hug" }[kind] +
        ".",
    );
  }
  function receive(id, d) {
    if (
      !session ||
      !peer ||
      d.to !== peer.id ||
      !["kiss", "hold", "hug", "dance"].includes(d.gesture)
    )
      return;
    const friend = guests.get(id);
    if (d.action === "stop" && relation?.id === id) {
      stop(false);
      return;
    }
    if (!eligible(friend) || distance(friend.state) > 4) return;
    if (d.action === "ask" && !relation) {
      request = {
        id,
        kind: d.gesture,
        waiting: false,
        until: performance.now() + 16000,
      };
      notify(
        "@" +
          friend.name +
          " wants to " +
          { hold: "hold hands", kiss: "kiss", dance: "dance", hug: "hug" }[
            d.gesture
          ] +
          ".",
      );
      nearTimer = 0;
    }
    if (
      d.action === "accept" &&
      request?.waiting &&
      request.id === id &&
      request.kind === d.gesture
    )
      pair(id, d.gesture, false);
  }
  function pair(id, kind, following) {
    const g = guests.get(id);
    if (!eligible(g) || distance(g.state) > 4 || relation) return;
    act(
      kind,
      kind === "hold" ? 0 : kind === "kiss" ? 3 : kind === "hug" ? 4 : 10,
    );
    request = null;
    relation = { id, kind, following };
    if (!following && kind !== "hold") face(g.state);
    if (following) sendGesture("accept", id, kind);
  }
  function face(p) {
    me.root.rotation.y = Math.atan2(here().x - p.x, here().z - p.z);
  }
  function fly() {
    const balcony = room === "balcony";
    if (room) travel();
    act("fly");
    mode = "fly";
    me.water = swimming.make();
    landing = false;
    if (balcony) here().set(11, 7, -15.1);
    document.body.classList.add("in-flight");
    $("#hop").hidden = true;
    notify("Steer through the air. Choose Land over an open spot.");
  }
  function row() {
    const p = here();
    for (let i = 0; i < 260; i++) {
      const r = i === 0 ? 0 : Math.sqrt(i) * 0.27,
        a = 2.4 * i;
      const x = p.x + sin(a) * r,
        z = p.z + cos(a) * r;
      if (openWater(x, z)) {
        act("row");
        mode = "row";
        me.water = swimming.make();
        p.set(x, 0.2, z);
        $("#hop").hidden = true;
        return;
      }
    }
    notify("Move closer to open water.");
  }
  function openWater(x, z) {
    return (
      valid(x, z, true) &&
      ground(x, z) < -0.045 &&
      !pond.pads.some((q) => hypot(q.x - x, q.z - z) < q.r + 0.42)
    );
  }
  function fish() {
    const p = here();
    const aim =
      abs(p.z - river(p.x)) < abs(pondEdge(p.x, p.z))
        ? { x: p.x, z: river(p.x) }
        : lilyPond;
    face(aim);
    act("fish");
    biteAt = since + 2.5 + Math.random() * 2.5;
    notify("Watch for a nibble…");
  }
  function cast(t) {
    if (t < biteAt) {
      stop();
      notify("You reeled in a little early.");
      return;
    }
    const catchName = pick([
      "Sunbeam minnow",
      "Ribbon trout",
      "Moon carp",
      "Lost gold button",
    ]);
    act("wave", 2);
    valleySounds.animal("splash", here().x, here().z);
    diary
      .write("souvenir", catchName, "Pond")
      .then(() => notify("Caught a " + catchName.toLowerCase() + "!"))
      .catch((e) => notify(e.message));
  }
  function steering(move, dt) {
    if (!move.lengthSq()) return;
    const a = Math.atan2(-move.x, -move.z) - me.root.rotation.y;
    me.root.rotation.y += Math.atan2(sin(a), cos(a)) * min(1, 12 * dt);
  }
  function step(move, dt, t) {
    // A host can spend the whole walk inside while a friend steers a lily.
    if (room || mode) lilies.move(move, dt);
    if (request && request.until < performance.now()) request = null;
    if (until && t >= until) stop();
    const p = here(),
      root = me.root;
    if (relation) {
      const g = guests.get(relation.id);
      if (!eligible(g) || distance(g.state) > 4) stop();
      else if (relation.following && move.lengthSq()) stop();
      else if (relation.following) {
        const q = g.model.root.position,
          r = g.model.root.rotation.y,
          k = relation.kind;
        const d = k === "hug" ? 0.55 : k === "kiss" ? 0.69 : 1.02;
        const x = q.x + (k === "hold" ? 0.77 * cos(r) : -d * sin(r)),
          z = q.z + (k === "hold" ? -0.77 * sin(r) : -d * cos(r));
        if (room ? !interiorOK(x, z) : !valid(x, z) || floor(x, z) === 0)
          stop();
        else {
          p.set(x, room ? 0.033 : floor(x, z), z);
          root.rotation.y = r + (k === "hold" ? 0 : PI);
          if (!room) lilies.move(move, dt);
          return g.state.s;
        }
      }
    }
    if (mode === "fly" || mode === "row") {
      const speed = move.length(),
        flying = mode === "fly";
      const dx = move.x * dt * (flying ? 3 : 0.82),
        dz = move.z * dt * (flying ? 3 : 0.82);
      steering(move, dt);
      if (flying) {
        if (
          hypot(p.x + dx, p.z + dz) < valleyRadius - 1 &&
          p.x + dx < shore(p.z + dz) - 4.5
        ) {
          p.x += dx;
          p.z += dz;
        }
        if (landing && !valid(p.x, p.z)) {
          landing = false;
          notify("Find a clearing to land.");
        }
        const y = floor(p.x, p.z);
        p.y += clamp(
          y + (landing ? 0 : 12 + 0.38 * sin(t * 1.6)) - p.y,
          -dt * 6,
          dt * 6,
        );
        if (landing && p.y <= y + 0.02) {
          mode = "";
          stop();
          place(p.x, p.z);
          landing = false;
          document.body.classList.remove("in-flight");
          pitch = view.pitch;
        }
      } else {
        const ok = openWater(p.x + dx, p.z + dz);
        if (ok || openWater(p.x + dx, p.z)) p.x += dx;
        if (ok || openWater(p.x, p.z + dz)) p.z += dz;
        p.y = 0.2 + 0.023 * sin(t * 2.7);
      }
      return min(5.9, speed);
    }
    if (move.lengthSq() && pose && !relation) stop();
    if (relation && relation.kind !== "hold") {
      if (!room) lilies.move(move, dt);
      return 0;
    }
    if (room) {
      if (!move.lengthSq()) return 0;
      const dx = move.x * dt,
        dz = move.z * dt;
      if (interiorOK(p.x + dx, p.z)) p.x += dx;
      if (interiorOK(p.x, p.z + dz)) p.z += dz;
      steering(move, dt);
      return move.length();
    }
    return swimming.position(move, dt);
  }
  function cameraPosition(dt) {
    const p = here();
    if (room) {
      const portrait = clamp(1.38 - camera.aspect, 0, 1);
      const q = 1 - Math.exp(-dt * 6);
      camX += (p.x * portrait * 0.91 - camX) * q;
      camZ += (p.z * 0.34 - camZ) * q;
      const scale = clamp(zoom / view.distance, 0.77, 1.21);
      camera.position.set(camX, 5.25 * scale + 0.32, camZ + 8.45 * scale);
      target.set(camX, 0.88, camZ);
      camera.lookAt(target);
      return camera.position.distanceTo(p);
    }
    if (mode === "fly") {
      const h = clamp(pitch + 0.46, 0.18, 1.02),
        r = zoom * 1.37;
      target.copy(p);
      target.y += 1.02;
      camera.position.set(
        p.x + sin(yaw) * r * cos(h),
        target.y + sin(h) * r,
        p.z + cos(yaw) * r * cos(h),
      );
      camera.lookAt(target);
      return r;
    }
    return follow(p, dt);
  }
  function refreshRoots() {
    const parent = room ? stage : scene;
    if (me.root.parent !== parent) parent.add(me.root);
    for (const g of guests.values()) {
      if (!g.state) continue;
      g.model.root.visible = (g.state.h?.room || "") === room;
      if (g.model.root.parent !== parent) parent.add(g.model.root);
      if (!g.model.root.visible) g.badge.hidden = true;
    }
  }
  function orientation(g) {
    const state = g.state;
    const h = state.h;
    if (h?.room || h?.mode) return h.y;
    return floor(state.x, state.z, state.swim > 0 || state.air > 0);
  }
  function animation(player, h, t, speed) {
    const kind = h?.pose;
    player.style(h?.costume || {}, kind === "picnic" ? "sit" : kind || "", t);
    const item =
      kind === "fly"
        ? "seed"
        : kind === "row"
          ? "boat"
          : kind === "fish"
            ? "rod"
            : kind === "picnic"
              ? "picnic"
              : "";
    let addon = accessories.get(player);
    if (addon && addon.kind !== item) {
      addon.dispose();
      accessories.delete(player);
      addon = null;
    }
    if (!item || !player.root.visible) return;
    if (!addon) {
      addon = makeKeepsake(item);
      addon.kind = item;
      accessories.set(player, addon);
    }
    if (addon.root.parent !== player.root.parent)
      player.root.parent.add(addon.root);
    addon.root.position.copy(player.root.position);
    if (kind === "row") addon.root.position.y -= 0.2;
    addon.root.rotation.y = player.root.rotation.y;
    addon.move(t, min(1, speed * 0.65));
  }
  function move(t, dt, v, night) {
    refreshRoots();
    for (const [player, asset] of accessories)
      if (!player.root.visible) {
        asset.dispose();
        accessories.delete(player);
      }
    animation(me, { pose, costume }, t, v);
    for (const g of guests.values())
      if (g.state && g.model.root.visible)
        animation(g.model, g.state.h, t, g.state.s);
    if (room) {
      stage.background.set(0x6da391).lerp(rgb(0x263555), night);
      model.move(t, night);
      if (room === "lounge" && diary.decor.playing) valleySounds.record();
    }
    objects(t);
    if (t > nearTimer) {
      nearTimer = t + 0.15;
      contextAction = nearest(t);
      activities.show(contextAction);
    }
  }
  function validPacket(d) {
    if (!d) return true;
    return (
      typeof d === "object" &&
      typeof d.room === "string" &&
      (d.room === "" || Object.hasOwn(rooms, d.room)) &&
      ["", "fly", "row"].includes(d.mode) &&
      [
        "",
        "wave",
        "sit",
        "sleep",
        "kiss",
        "hug",
        "hold",
        "dance",
        "fish",
        "feed",
        "picnic",
        "fly",
        "row",
        "eat",
        "paint",
      ].includes(d.pose) &&
      (!d.mode || (!d.room && d.mode === d.pose)) &&
      Number.isInteger(d.seat) &&
      d.seat >= -1 &&
      d.seat <= 1 &&
      Number.isFinite(d.y) &&
      abs(d.y) < 65 &&
      d.costume &&
      ["hat", "accessory", "outfit"].every((k) =>
        [0, 1, 2].includes(d.costume[k]),
      )
    );
  }
  function packet() {
    return { room, pose, mode, y: here().y, seat, costume };
  }
  function capture(fn) {
    snap = fn;
  }
  function afterFrame() {
    if (snap) {
      const fn = snap;
      snap = null;
      fn(gameCanvas);
    }
  }
  function growth() {
    const g = diary.decor.garden;
    if (!g) return 0;
    return min(3, max(g.water, Math.floor((Date.now() - g.start) / 600000)));
  }
  const tags = {
    table: "Kitchen table",
    bedside: "Bedside",
    desk: "Writing desk",
    album: "Album desk",
    sofa: "Sofa",
    bed: "Bed",
    books: "Bookshelf",
    wardrobe: "Wardrobe",
    trunk: "Treasure chest",
  };
  function treeAt(p) {
    let best,
      d = Infinity;
    for (const obstacle of tallAt(p.x, p.z)) {
      if (!obstacle.pin) continue;
      const gap = distance(obstacle.pin, p) - obstacle.pin.r;
      if (gap < 1.38 && gap < d) {
        best = obstacle.pin;
        d = gap;
      }
    }
    return best;
  }
  function noteAnchor() {
    if (room) {
      const spot = model.spots.find((s) => s.pin && distance(s) < s.r);
      return tags[spot?.id] || rooms[room];
    }
    if (distance(porch) < 2.4) return "Front door";
    if (treeAt(here())) return "Tree";
    return "Valley";
  }
  function pin(item) {
    if (room) {
      const spot = model.spots.find((s) => s.pin && tags[s.id] === item.anchor);
      if (spot) return { ...spot.pin, angle: spot.angle };
    } else if (item.anchor === "Tree") {
      const tree = treeAt(item);
      if (!tree) return;
      const angle = Math.atan2(item.x - tree.x, item.z - tree.z);
      return {
        x: tree.x + tree.r * sin(angle),
        y: tree.y,
        z: tree.z + tree.r * cos(angle),
        angle,
      };
    } else if (item.anchor === "Front door") {
      return {
        x: porch.x + 0.57,
        y: floor(porch.x, porch.z) + 1.2,
        z: porch.z - 1.11,
        angle: 0,
      };
    }
  }
  function objects(t) {
    const active = new Set(),
      parent = room ? stage : scene;
    function put(id, kind, x, z, y, amount = 0) {
      const p = here();
      if ((x - p.x) ** 2 + (z - p.z) ** 2 > 21 * 21) return;
      active.add(id);
      let obj = props.get(id);
      if (!obj) {
        obj = makeKeepsake(kind);
        parent.add(obj.root);
        props.set(id, obj);
      }
      obj.root.position.set(x, y, z);
      obj.root.visible = distance(obj.root.position) < 17;
      if (!obj.root.visible) return;
      obj.move(t, amount);
      return obj.root;
    }
    if (!room) {
      put(
        "post",
        "post",
        post.x,
        post.z,
        floor(post.x, post.z),
        diary.unread() > 0,
      );
      const crop = diary.decor.garden?.crop;
      put(
        "garden-" + crop,
        crop === "carrots" ? "carrots" : "patch",
        garden.x,
        garden.z,
        floor(garden.x, garden.z),
        growth(),
      );
      for (const [name, x, z] of charms) {
        if (hypot(here().x - x, here().z - z) > 21 || treasures.has(name))
          continue;
        put(name, "charm", x, z, floor(x, z));
      }
    }
    let count = 0;
    for (const item of mementos) {
      const hover = item.id === firefly && diary.isUnread(item);
      if (item.room !== room && !hover) continue;
      if (count >= 14) break;
      let { x, z, kind } = item,
        y = room ? 0.06 : floor(x, z);
      const on = kind === "note" ? pin(item) : null;
      if (on) {
        x = on.x;
        z = on.z;
        y = on.y - 0.38;
        kind = "pinned";
      }
      if (kind === "firefly") {
        const p = here();
        if (hover) {
          x = p.x + 0.75 * cos(t * 0.83);
          z = p.z + 0.75 * sin(t * 0.83);
          y = p.y + 1.12;
        } else y += 0.94;
      }
      if (kind === "bottle") {
        x += 0.86 * sin(t * 0.17);
        z = river(x) + 0.65 * cos(t * 0.31);
        y = 0.05;
      }
      if (hypot(here().x - x, here().z - z) > 14) continue;
      const root = put(item.id, kind, x, z, y);
      if (on && root) root.rotation.y = on.angle;
      count++;
    }
    for (const [key, obj] of props) {
      if (!active.has(key)) {
        obj.dispose();
        props.delete(key);
      }
    }
  }
  function nearest(t = performance.now() / 1000) {
    function action(id, subject, label = labels[id]) {
      return { id, subject, label };
    }
    if (request && !request.waiting)
      return action(
        "pair",
        request,
        "Accept " +
          { hold: "hand", dance: "dance", hug: "hug", kiss: "kiss" }[
            request.kind
          ],
      );
    if (relation) return action("untie");
    if (mode === "fly")
      return action("land", null, landing ? "Gliding down…" : "Land");
    if (mode === "row") return action("beach");
    if (pose === "fish") return action(t >= biteAt ? "reel" : "fish");
    if (seat >= 0 || pose === "picnic") return action("stand");
    const p = here();
    let shortest = Infinity,
      option;
    function consider(id, point, r, subject, label) {
      const d = distance(point);
      if (d < shortest && d <= r) {
        shortest = d;
        option = action(id, subject, label);
      }
    }
    for (const item of mementos) {
      const obj = props.get(item.id);
      if (obj) consider("read", obj.root.position, 1.3, item);
    }
    if (room) {
      for (const s of model.spots) consider(s.id, s, s.r);
      consider("out", { x: 0, z: 2.82 }, 0.6);
    } else {
      consider("home", porch, 2.38);
      consider("post", post, 1.82);
      consider("patch", garden, 2.05);
      for (const [name] of charms) {
        const obj = props.get(name);
        if (obj) consider("charm", obj.root.position, 1.5, name);
      }
      const animal = wildlife.nearby();
      if (animal) consider("feed", animal, 2.42, animal);
    }
    for (const g of guests.values())
      if (eligible(g)) consider("greet", g.state, 1.45, g);
    if (option) return option;
    if (!room && p.y === 0 && !me.water.pad) return action("water");
    if (!room && !me.water.hop && nearWater()) return action("cast");
    return null;
  }
  function nearWater() {
    const p = here();
    return (
      !room &&
      (p.y === 0 || bankDistance(p.x, p.z) < 1.9 || abs(p.z - river(p.x)) < 4.2)
    );
  }
  function use(choice = contextAction) {
    if (!choice) return;
    const { id, subject } = choice;
    switch (id) {
      case "pair":
        return pair(subject.id, subject.kind, true);
      case "untie":
      case "stand":
      case "cancel":
        return stop();
      case "land":
        landing = true;
        return;
      case "beach":
        mode = "";
        stop();
        place(here().x, here().z, true);
        return;
      case "water":
        return row();
      case "cast":
        return fish();
      case "fish":
      case "reel":
        return cast(performance.now() / 1000);
      case "post":
        return activities.mailbox();
      case "patch":
        return activities.garden();
      case "home":
        return travel("lounge");
      case "out":
        return travel();
      case "launch":
        return fly();
      case "sofa":
      case "bed":
        return chair(id);
      case "read":
        return activities.mailbox(subject);
      case "feed":
        if (!subject) return;
        face(subject);
        act("feed", 3.3);
        wildlife.feed(subject);
        return notify("A snack for the " + subject.kind + " ♡");
      case "charm":
        act("wave", 2);
        valleySounds.chime();
        return diary
          .write("souvenir", subject, "Valley trail")
          .then(() => notify("Found " + subject + "!"))
          .catch((e) => notify(e.message));
      case "greet":
        return activities.together(subject);
      default:
        return activities.spot(id);
    }
  }
  function goto(name) {
    if (name === "house") return travel("lounge");
    let pt = {
      post,
      garden,
      porch,
      water: { x: 4.15, z: 14.5 },
      animal: { x: 1.75, z: 11.2 },
    }[name];
    if (pt)
      travel("", pt.x, pt.z + (name === "post" || name === "garden" ? 1 : 0));
  }

  return {
    startTrip,
    reset,
    step,
    move,
    packet,
    validPacket,
    orientation,
    cameraPosition,
    afterFrame,
    capture,
    travel,
    meet,
    chair,
    act,
    fly,
    row,
    ask,
    receive,
    putOn,
    growth,
    furnish,
    stop,
    rooms,
    get room() {
      return room;
    },
    get stage() {
      return stage;
    },
    get mode() {
      return mode;
    },
    get pose() {
      return pose;
    },
    get version() {
      return version;
    },
    get costume() {
      return costume;
    },
    get model() {
      return model;
    },
    get context() {
      return contextAction;
    },
    use,
    nearest,
    face,
    fish,
    goto,
    nearWater,
    labels,
    noteAnchor,
  };
})();
