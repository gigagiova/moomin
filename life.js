// A cutaway shows one complete floor and its connecting stair flights.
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
    piano: "Play piano",
    puzzles: "Table puzzles",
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
    tower: "Enter lighthouse",
    outside: "Step outside",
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
    ballet: "Dance ballet",
    spin: "Twirl",
    sauna: "Enter sauna",
    steamBench: "Sit down",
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
      ["Silver seashell", 27, -10],
      ["Bluebell bell", -48, 8],
      ["Wild honey", -22, 10],
      ["North star", -7, -34],
      ["Fisherman's button", 31, -15],
      ["A windmill feather", 55, -14],
      ["Orchard blossom", 80, 9],
      ["Sunflower seed", 51, 54],
      ["Cloud ribbon", 80, -47],
      ["Kite tail", -88, 49],
      ["Tea rose", 44, 94],
      ["Amber bead", 106, 2],
      ["Frosted pinecone", -16, 117],
      ["Copper spoon", -116, -32],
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
    stair = 0,
    autoClimb = false,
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
    kiss,
    kissHeart,
    blueberries = 0,
    berryGiver,
    contextAction,
    snap,
    nearTimer = 0,
    firefly;
  const { post, garden, porch } = landmarks;
  const here = () => me.root.position;
  function distance(a, b = here()) {
    return hypot(a.x - b.x, a.z - b.z);
  }
  // Positions shared with peers use one space for the whole house. Keep
  // keepsake coordinates local to the individual room for older valleys.
  const { hallX } = homeStairs,
    centres = (a) => (roomPlan.side(a) === 1 ? 0 : hallX * 2);
  let yard,
    hallModel,
    suites = {},
    camY = 0;
  const level = () => roomPlan.level(room);
  const height = () => homeStairs.rise * level();
  function clearFloor() {
    for (const obj of Object.values(suites)) obj.dispose();
    suites = {};
    hallModel?.dispose();
    hallModel = model = null;
  }
  function modelFor(a) {
    return a === "yard" ? yard : suites[a];
  }
  function positionFurniture() {
    if (yard) {
      yard.arrange(roomPlan.layout("yard", diary.decor));
      if (!room && !mode && yard.blocked(here().x, here().z))
        warp(here().x, here().z);
    }
    if (!model) return;
    for (const [a, obj] of Object.entries(suites))
      obj.arrange(roomPlan.layout(a, diary.decor));
    if (pose === "piano") atPiano();
    else if (seat >= 0 && model.seats[seat]) {
      here().fromArray(model.seats[seat]);
      me.root.rotation.y = model.seatAngles[seat] + (pose === "sleep" ? 0 : PI);
    } else if (!interiorOK(here().x, here().z)) warp(here().x, here().z);
  }
  function flight(x, z) {
    const { front, back, centre, halfWidth } = homeStairs;
    const u = x - hallX;
    if (z >= front || z <= back || abs(abs(u) - centre) > halfWidth) return -1;
    return homeStairs.flight(u, level());
  }
  function climb(z) {
    return (homeStairs.front - z) / (homeStairs.front - homeStairs.back);
  }
  function groundY(x, z) {
    const base = flight(x, z);
    return 0.033 + (base < 0 ? height() : (base + climb(z)) * homeStairs.rise);
  }
  function interiorOK(x, z) {
    const { front, back, centre, halfWidth } = homeStairs;
    const u = x - hallX,
      a = abs(u);
    if (!homeStairs.contains(u, z)) return false;
    // The boundary between rooms has no collision edge. Only block
    // the actual rails, guard and cupboard along an existing flight.
    const base = homeStairs.flight(u, level());
    const offset = abs(a - centre);
    if (base >= 0 && offset < halfWidth + 0.176) {
      if (z <= back && level() === base) return false; // under-stair cupboard
      if (z < front && z > back) {
        if (offset > halfWidth - 0.246) return false;
        if (here().z >= front && level() !== base) return false;
        if (here().z <= back && level() !== base + 1) return false;
      }
    }
    return !suites[roomPlan.floors[level()][u > 0 ? 1 : 0]]?.blocked(x, z);
  }
  function crossRoom(p) {
    const base = flight(p.x, p.z);
    let next = level();
    // Reveal the next landing while the walker is still visible above its lip.
    if (base >= 0) next = climb(p.z) > 0.76 ? base + 1 : base;
    const dest = roomPlan.floors[next][p.x > hallX ? 1 : 0];
    if (room !== dest) {
      const changedFloor = level() !== next;
      room = dest;
      if (changedFloor) furnish();
      else model = suites[dest];
      activities.location();
      clearProps();
      nearTimer = 0;
      version++;
    }
    p.y = groundY(p.x, p.z);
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
    return indoor ? { x: centres(room), z: 2.45 } : porch;
  }
  function warp(x, z) {
    const p = clearPoint(x, z);
    if (room) {
      here().set(p.x, groundY(p.x, p.z), p.z);
      me.water = swimming.make();
    } else place(p.x, p.z);
  }
  function appearance() {
    const d = diary.decor;
    return JSON.stringify([
      level(),
      d.rug,
      d.wallpaper,
      d.bedding,
      d.furniture,
      d.layout,
      d.curtains,
      d.anniversary,
      christmas.active,
      d.fire,
      d.meal,
      d.world?.bag?.home,
      d.playing,
      d.frame,
      level() === 2
        ? diary.items
            .filter((item) => item.kind === "photo")
            .slice(0, 3)
            .map((item) => item.id)
        : null,
      level() === 1 ? diary.strokes.at(-1)?.id : null,
    ]);
  }
  function furnish(force = false) {
    const stamp = appearance();
    if (!room || (!force && stamp === homeKey)) return positionFurniture();
    homeKey = stamp;
    const job = ++assetVersion;
    const d = { ...diary.decor };
    if (level() === 1 && diary.strokes.length)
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
    clearFloor();
    hallModel = makeInterior("landing", { ...d, level: level() });
    hallModel.root.position.set(hallX, height(), 0);
    stage.add(hallModel.root);
    for (const a of roomPlan.floors[level()]) {
      const suite = (suites[a] = makeInterior(a, d));
      suite.root.position.set(centres(a), height(), 0);
      stage.add(suite.root);
    }
    model = suites[room];
    positionFurniture();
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
    kite = balloon = false;
    sauna.reset();
    ballet.close();
    piano.reset();
    if (mode === "tower") lighthouse.view(null);
    if (mode === "fly") flightLantern(true);
    scrapbook.reset();
    tableGames.reset();
    arranger.reset();
    yard?.dispose();
    yard = null;
    session = false;
    studio.dispose();
    activities.reset();
    diary.reset();
    worldEdit.reset();
    mementos = [];
    treasures.clear();
    clearProps();
    for (const obj of accessories.values()) disposeAsset(obj);
    accessories.clear();
    for (const player of poolOfWalkers) {
      if (player.root.parent !== scene) scene.add(player.root);
      player.root.visible = false;
    }
    clearFloor();
    ++assetVersion;
    homeKey = "";
    room = "";
    pose = "";
    mode = "";
    seat = -1;
    standing = null;
    sittingOutside = null;
    photo = null;
    contextAction = relation = request = snap = null;
    clearKiss();
    blueberries = 0;
    berryGiver = null;
    landing = false;
    until = 0;
    nearTimer = 0;
    firefly = null;
    $("#hop").hidden = true;
    document.body.classList.remove("inside-home", "in-flight");
    frameView();
  }
  function arriveHome() {
    // Trace out from the front door. Pick the longest clear approach when
    // furniture, a new canal or a cliff breaks up the usual garden path.
    let spot = porch,
      best = 0;
    for (const side of [2.1, 0, -2.1]) {
      for (let i = 1; i <= 36; i++) {
        const { x, z } = landmarks.local(porch, (side * i) / 36, i * 0.2);
        if (ground(x, z) <= 0.1 || voxels.stack(x, z) || !valid(x, z, false, 0))
          break;
        if (i > best && roomToStand(x, z, 0.87)) {
          spot = { x, z };
          best = i;
        }
      }
      if (best === 36) break;
    }
    place(spot.x, spot.z);
    yaw = me.root.rotation.y =
      spot === porch
        ? (porch.turn * PI) / 2
        : Math.atan2(spot.x - porch.x, spot.z - porch.z);
    pitch = 0.04;
    zoom = previousDistance = 4.55;
  }
  function startTrip(walk) {
    reset();
    session = true;
    version++;
    activities.reset();
    christmas.refresh();
    yard = makeInterior("yard");
    yard.root.position.set(frontLawn.x, frontLawn.y + 0.01, frontLawn.z);
    scene.add(yard.root);
    // The first shared snapshot can relocate the house. Re-check the path
    // only if the walker hasn't already moved, looked around or met a friend.
    let arrival;
    diary.reset(walk, () => {
      const waiting =
        arrival &&
        !room &&
        !mode &&
        !pose &&
        here().x === arrival.x &&
        here().z === arrival.z &&
        yaw === arrival.yaw &&
        pitch === arrival.pitch &&
        zoom === arrival.zoom;
      arrival = null;
      changed();
      if (waiting) arriveHome();
    });
    changed();
    arriveHome();
    if (walk) arrival = { x: here().x, z: here().z, yaw, pitch, zoom };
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
    worldEdit.refresh();
    if (kite && !diary.decor.world?.bag?.items.kite) {
      kite = false;
      version++;
    }
    if (!activities.painting) furnish();
    arranger.refresh();
    studio.sync(diary.strokes);
    scrapbook.sync();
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
  function sendGesture(action, to, kind, inPlace = false) {
    if (peer && to)
      broadcast({
        kind: "gesture",
        to,
        action,
        gesture: kind,
        ...(inPlace && { inPlace: true }),
      });
  }
  function stop(tell = true) {
    if (pose === "dance") ballet.close();
    if (pose === "piano") piano.close();
    if (relation && tell) sendGesture("stop", relation.id, relation.kind);
    relation = null;
    berryGiver = null;
    if (seat >= 0 && standing) {
      if (room) warp(standing.x, standing.z);
      else here().copy(standing);
      standing = null;
    }
    seat = -1;
    sittingOutside = null;
    pose = "";
    until = 0;
    version++;
    nearTimer = 0;
  }
  function act(name, seconds = 0) {
    if (
      name === "dance" &&
      !room &&
      !mode &&
      (me.water.hop || me.water.pad || here().y === 0)
    )
      return notify("Step onto dry land to dance.");
    if (mode && name !== "fly" && name !== "row")
      return notify(
        mode === "fly"
          ? "Land first to do that."
          : mode === "tower"
            ? "Leave the lighthouse first."
            : "Step out of the boat first.",
      );
    stop();
    pose = name;
    if (name !== "spin") me.water.glide = null;
    since = performance.now() / 1000;
    until = seconds ? since + seconds : 0;
    if (pose === "dance") {
      until = 0;
      ballet.open();
    }
  }
  function travel(dest = "", x = porch.x, z = porch.z) {
    if (dest && !Object.hasOwn(rooms, dest)) return;
    kite = false;
    if (room === "lounge") piano.reset();
    if (room === "lounge") tableGames.close();
    valleyEditor.close();
    arranger.close();
    if (mode === "tower") lighthouse.view(null);
    if (mode === "fly") flightLantern(true);
    stop();
    mode = "";
    request = null;
    clearKiss();
    landing = false;
    resetInput();
    homeKey = "";
    clearFloor();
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
      here().set(centres(room), height() + 0.033, 2.25);
      me.root.rotation.y = 0;
      camX = centres(room);
      camY = height();
      camZ = 0.5;
      furnish();
    } else {
      warp(x, z);
      if (x === porch.x && z === porch.z) yaw = (porch.turn * PI) / 2;
      me.root.rotation.y = yaw + PI;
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
    if (d.h?.mode === "tower") {
      const { top, lap } = lighthouse;
      const s = d.h.stair;
      enterTower(
        s >= top ? top + ((s - top + lap - 1) % lap) : s < 1 ? s + 1 : s - 1,
      );
    } else if (there) warp(d.x + 0.85, d.z);
    else if (d.h?.mode === "row") {
      warp(d.x, d.z);
      row();
      me.root.rotation.y = yaw = d.r;
    } else if (d.h?.mode === "fly") warp(d.x + 1.1, d.z);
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
    me.root.rotation.y = model.seatAngles[seat] + (id === "bed" ? 0 : PI);
  }
  // The friend picker and invitation checks use the same positions, even
  // while the rendered guest is still interpolating towards their last packet.
  function inReach(g, range = 3.6) {
    if (!g?.state || guests.get(g.id) !== g || !g.model.root.visible)
      return false;
    const s = g.state,
      h = s.h;
    if (roomPlan.level(h?.room) !== level()) return false;
    const y = h?.y ?? g.model.root.position.y;
    if (
      !room &&
      saunaSite.inside(here()) !== saunaSite.inside({ x: s.x, y, z: s.z })
    )
      return false;
    return hypot(s.x - here().x, y - here().y, s.z - here().z) <= range;
  }
  function nearbyFriends() {
    return [...guests.values()]
      .filter((g) => inReach(g))
      .sort((a, b) => distance(a.state) - distance(b.state));
  }
  function eligible(g, kind) {
    if (kind === "kiss") return inReach(g, 4);
    return (
      g?.state &&
      g.model.root.visible &&
      roomPlan.level(g.state.h?.room) === level() &&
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
  const gestures = {
    hold: "hold hands",
    kiss: "kiss",
    dance: "dance",
    hug: "hug",
    blueberries: "give blueberries",
  };
  // A kiss is also possible when standing up or moving the other player
  // would interrupt a seat, a handhold, a boat ride or another activity.
  function stayPut(g) {
    return !!(relation || !eligible(g) || pose || g.state.h?.pose);
  }
  function clearKiss() {
    kissHeart?.removeFromParent();
    kiss = null;
  }
  function moveKiss(t) {
    if (!kiss) return;
    const a = (t - kiss.start) / 2.35;
    const g = kiss.friend;
    if (a >= 1 || !inReach(g, 4)) return clearKiss();
    const heart = (kissHeart ??= tailor("berry-heart"));
    const other = g.model.root.position;
    if (!heart.parent) {
      heart.name = "kiss-heart";
      me.root.parent.add(heart);
    }
    const u = smooth((a - 0.08) / 0.72);
    const travel = kiss.inPlace ? 0.16 + 0.68 * u : 0.5;
    heart.position.lerpVectors(
      here(),
      other,
      kiss.received ? 1 - travel : travel,
    );
    heart.position.y += 0.72 + 0.43 * sin(PI * u) + 0.36 * smooth(a);
    heart.quaternion.copy(camera.quaternion);
    heart.rotateZ(0.14 * sin(2 * PI * a));
    heart.scale.setScalar(0.76 * smooth(a * 5) * smooth((1 - a) * 4));
  }
  function ask(g, kind) {
    if (!Object.hasOwn(gestures, kind)) return;
    if (!inReach(g) || !eligible(g, kind))
      return notify("Move close to your friend first.");
    if (relation && kind !== "kiss")
      return notify("Finish your gesture first.");
    const inPlace = kind === "kiss" && stayPut(g);
    sendGesture("ask", g.id, kind, inPlace);
    request = {
      id: g.id,
      kind,
      inPlace,
      waiting: true,
      until: performance.now() + 16000,
    };
    nearTimer = 0;
    notify(
      kind === "blueberries"
        ? "You offered @" + g.name + " blueberries."
        : "Asked @" + g.name + " to " + gestures[kind] + ".",
    );
  }
  function decline(invite) {
    if (!invite || invite !== request || invite.waiting) return;
    sendGesture("decline", invite.id, invite.kind);
    request = null;
    nearTimer = 0;
  }
  function receive(id, d) {
    if (
      !session ||
      !peer ||
      d.to !== peer.id ||
      typeof d.gesture !== "string" ||
      !Object.hasOwn(gestures, d.gesture)
    )
      return;
    const friend = guests.get(id);
    if (
      d.action === "stop" &&
      relation?.id === id &&
      relation.kind === d.gesture
    ) {
      stop(false);
      return;
    }
    if (!eligible(friend, d.gesture) || distance(friend.state) > 4) return;
    if (d.action === "ask" && (!relation || d.gesture === "kiss")) {
      request = {
        id,
        kind: d.gesture,
        inPlace: d.inPlace === true,
        waiting: false,
        until: performance.now() + 16000,
      };
      notify(
        "@" +
          friend.name +
          (d.gesture === "blueberries"
            ? " is offering you blueberries."
            : " wants to " + gestures[d.gesture] + "."),
      );
      nearTimer = 0;
    }
    if (request?.waiting && request.id === id && request.kind === d.gesture) {
      if (d.action === "accept") pair(id, d.gesture, false, d.inPlace === true);
      if (d.action === "decline") {
        request = null;
        nearTimer = 0;
      }
    }
  }
  function pair(id, kind, following, keepPose = false) {
    const g = guests.get(id);
    if (
      !request ||
      request.until <= performance.now() ||
      !eligible(g, kind) ||
      distance(g.state) > 4 ||
      (relation && kind !== "kiss")
    )
      return;
    if (kind === "kiss") {
      const inPlace = keepPose || request.inPlace || stayPut(g);
      kiss = {
        friend: g,
        start: clockTime.value,
        received: following,
        inPlace,
      };
      if (inPlace) {
        request = null;
        nearTimer = 0;
        if (following) sendGesture("accept", id, kind, true);
        return;
      }
    }
    if (kind === "blueberries") {
      // An accepted gift belongs to the recipient for this walk. Movement
      // can interrupt the animation without moving either player or losing it.
      request = null;
      act(following ? "takeBerries" : "giveBerries", 3.4);
      face(g.state);
      if (following) {
        blueberries++;
        berryGiver = id;
        sendGesture("accept", id, kind);
        notify("Blueberries from @" + g.name + " ♡ Eat them in Together.");
      } else notify("@" + g.name + " took your blueberries ♡");
      valleySounds.chime();
      return;
    }
    act(kind, kind === "kiss" ? 3 : kind === "hug" ? 4 : 0);
    request = null;
    relation = { id, kind, following };
    if (!following && kind !== "hold" && kind !== "dance") face(g.state);
    if (following) sendGesture("accept", id, kind);
  }
  function eatBlueberries() {
    if (!blueberries) return;
    if (mode || me.water.swim || me.water.hop || me.water.pad || seat >= 0)
      return notify("Stand on dry land for a snack.");
    if (relation) return notify("Finish your gesture first.");
    blueberries--;
    act("eatBerries", 2.5);
  }
  function face(p) {
    me.root.rotation.y = Math.atan2(here().x - p.x, here().z - p.z);
  }
  function atPiano() {
    const spot = model.spots.find((s) => s.id === "piano");
    // Leave the other half of the keys free for a duet.
    let offset = me === mammaModel ? 0.305 : -0.305;
    for (const g of guests.values()) {
      if (g.state?.h?.room !== "lounge" || g.state.h.pose !== "piano") continue;
      const side =
        (g.state.x - spot.x) * cos(spot.angle) -
        (g.state.z - spot.z) * sin(spot.angle);
      offset = side > 0 ? -0.305 : 0.305;
      break;
    }
    warp(spot.x + cos(spot.angle) * offset, spot.z - sin(spot.angle) * offset);
    me.root.rotation.y = spot.angle;
  }
  // Stairs and gallery share a single continuous path in the outdoor scene.
  // Keep the stick relative to that path even as the camera turns around it.
  function enterTower(s = 0) {
    stop();
    resetInput();
    request = contextAction = null;
    mode = "tower";
    stair = s;
    autoClimb = false;
    me.water = swimming.make();
    $("#hop").hidden = true;
    here().copy(lighthouse.point(s));
    me.root.rotation.y = lighthouse.heading(s);
    zoom = view.distance;
    if (s >= lighthouse.top) lookout();
    else notify("Walk up to climb and down to return.");
    activities.show(null);
  }
  function lookout() {
    yaw = beaconSite.yaw + PI;
    pitch = 0.145;
    autoClimb = false;
    nearTimer = 0;
    notify("Walk left or right for the view. Down returns to the stairs.");
  }
  let sittingOutside;
  function worldChanged() {
    if (!session) return;
    contextAction = null;
    nearTimer = 0;
    version++;
    if (mode === "row" && !openWater(here().x, here().z)) {
      mode = "";
      stop();
      place(here().x, here().z);
    }
    if (room || mode || sittingOutside === saunaSite) return;
    // A pre-existing build here takes precedence over the new landing.
    const arrival = coast.piers[0];
    if (!arrival.active && arrival.x === here().x && arrival.z === here().z) {
      goto("harbour");
      return;
    }
    if (sittingOutside) {
      if (
        valleyPlots.same(sittingOutside.p, valleyPlots.get(sittingOutside.id))
      )
        return;
      stop();
    }
    const p = here();
    if (me.water.pad || me.water.hop) return;
    if (!valid(p.x, p.z)) {
      for (let i = 1; i < 510; i++) {
        const d = Math.sqrt(i) * 0.43;
        const x = p.x + d * cos(i * 2.4),
          z = p.z + d * sin(i * 2.4);
        if (valid(x, z) && floor(x, z) > 0.1) {
          place(x, z);
          break;
        }
      }
    } else {
      p.y = floor(p.x, p.z, !!me.water.swim, p.y);
      if ((p.y === 0) !== !!me.water.swim) swimming.reset(me);
    }
  }
  function relocateLandmarks(turn) {
    if (!session) return;
    // A companion can rotate the tower while we're on its stairs. Ride
    // along with it and preserve the view relative to the railing.
    if (mode === "tower") {
      here().copy(lighthouse.point(stair));
      me.root.rotation.y += turn;
      yaw += turn;
      version++;
    }
    contextAction = null;
    nearTimer = 0;
  }
  function leaveTower() {
    const gate = beaconSite.point(3.55);
    travel("", gate.x, gate.z);
    yaw = beaconSite.yaw;
    me.root.rotation.y = yaw + PI;
  }
  function stepTower(move, dt) {
    const { top, lap } = lighthouse;
    if (move.lengthSq() > 0.04) autoClimb = false;
    const up = autoClimb ? 2 : clamp(-move.z, -2.4, 2.4);
    let speed = up;
    if (stair >= top) {
      let arc = stair - top;
      if (up < -0.15 && -up > Math.abs(move.x)) {
        // Retrace the shorter arc to the opening before descending.
        if (arc > lap / 2) arc -= lap;
        const remaining = Math.abs(arc) + up * dt;
        if (remaining <= 0) stair = top + remaining;
        else {
          speed = -Math.sign(arc) * -up;
          stair = top + ((lap + Math.sign(arc) * remaining) % lap);
        }
      } else {
        speed = clamp(move.x, -2.4, 2.4);
        stair = top + ((lap + arc + speed * dt) % lap);
      }
    } else {
      if (stair <= 0 && up < -0.15) {
        leaveTower();
        return 0;
      }
      stair = clamp(stair + up * dt, 0, top);
      if (stair === top) lookout();
    }
    here().copy(lighthouse.point(stair));
    if (abs(speed) > 0.01) {
      const angle = lighthouse.heading(stair) + (speed < 0 ? PI : 0);
      steering(vec(-sin(angle), 0, -cos(angle)), dt);
    }
    return abs(speed);
  }
  let balloon = false,
    kite = false;
  function showKite(on) {
    if (on && (room || mode || !diary.decor.world?.bag?.items.kite)) return;
    if (on && pose) stop();
    kite = on;
    version++;
    notify(on ? "Walk into the wind to fly your kite." : "Kite tucked away.");
  }
  function fly(inBasket = false) {
    if (!room && !mode && saunaSite.inside(here())) goto("sauna");
    if (mode === "tower") {
      if (stair < lighthouse.top)
        return notify("Climb to the lookout to take flight.");
      const angle =
        beaconSite.yaw - ((stair - lighthouse.top) * tau) / lighthouse.lap;
      yaw = me.root.rotation.y = angle + PI;
      here().set(
        beaconSite.x + sin(angle) * 3.65,
        beaconSite.deck + 1.05,
        beaconSite.z + cos(angle) * 3.65,
      );
      pitch = 0.04;
      lighthouse.view(null);
      resetInput();
    }
    const balcony = room === "balcony";
    if (room) travel();
    act("fly");
    balloon = inBasket === true;
    mode = "fly";
    me.water = swimming.make();
    landing = false;
    if (balcony) {
      const door = landmarks.local(porch, 0, -0.35);
      here().set(
        door.x,
        cottageShell.position.y + houseForm.eaves * cottageShell.scale.y,
        door.z,
      );
      yaw = me.root.rotation.y = (porch.turn * PI) / 2 + PI;
    }
    document.body.classList.add("in-flight");
    $("#hop").hidden = true;
    notify("Steer through the air. Choose Land over an open spot.");
  }
  function faceSea(pier) {
    yaw = me.root.rotation.y = pier.yaw;
    pitch = 0.245;
    zoom = previousDistance = 4.85;
  }
  function row() {
    const p = here();
    const pier = coast.pier(p.x, p.z);
    for (let i = 0; i < 260; i++) {
      const r = i === 0 ? 0 : Math.sqrt(i) * 0.27,
        a = 2.4 * i;
      const { x, z } = (i === 0 && pier?.boat) || {
        x: p.x + sin(a) * r,
        z: p.z + cos(a) * r,
      };
      if (openWater(x, z) && roomToStand(x, z, 1.9)) {
        act("row");
        mode = "row";
        me.water = swimming.make();
        p.set(x, 0.2, z);
        if (pier) faceSea(pier);
        $("#hop").hidden = true;
        return;
      }
    }
    notify("Move closer to open water.");
  }
  function openWater(x, z) {
    return (
      !coast.pier(x, z, 0.46) &&
      valid(x, z, true, -1) &&
      ground(x, z) < -0.045 &&
      !pond.pads.some((q) => hypot(q.x - x, q.z - z) < q.r + 0.42)
    );
  }
  function disembark() {
    const { x, z } = here();
    mode = "";
    stop();
    // Step off over the gunwale if a dry landing is within reach. Out at
    // sea you can still slip into the water and swim as before.
    for (let i = 1; i <= 9; i++)
      for (let j = 0; j < 20; j++) {
        const a = yaw + (j * tau) / 20;
        const u = x - 0.3 * i * sin(a),
          v = z - 0.3 * i * cos(a);
        if (
          terrainFloor(u, v) > 0.09 &&
          valid(u, v, false, 0) &&
          floor(u, v) < 0.85
        ) {
          place(u, v);
          return;
        }
      }
    place(x, z, true);
  }
  function fish() {
    const p = here();
    const aim = fishingSpot(p);
    if (!aim) return;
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
    if (catchName !== "Lost gold button")
      activities.gather("fish").catch((e) => notify(e.message));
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
    if (request) {
      const friend = guests.get(request.id);
      if (
        request.until <= performance.now() ||
        !eligible(friend, request.kind) ||
        distance(friend.state) > 4
      ) {
        request = null;
        nearTimer = 0;
      }
    }
    if (until && t >= until) stop();
    const p = here(),
      root = me.root;
    if (relation) {
      const g = guests.get(relation.id);
      if (!eligible(g) || distance(g.state) > 4) stop();
      else if (
        (relation.following || relation.kind === "dance") &&
        move.lengthSq()
      )
        stop();
      else if (relation.following && relation.kind !== "dance") {
        me.water.glide = null;
        const q = g.model.root.position,
          r = g.model.root.rotation.y,
          k = relation.kind;
        const d = k === "hug" ? 0.55 : k === "kiss" ? 0.69 : 1.02;
        const x = q.x + (k === "hold" ? 0.77 * cos(r) : -d * sin(r)),
          z = q.z + (k === "hold" ? -0.77 * sin(r) : -d * cos(r));
        if (room ? !interiorOK(x, z) : !valid(x, z) || floor(x, z) === 0)
          stop();
        else {
          if (room) {
            p.set(x, p.y, z);
            crossRoom(p);
          } else {
            p.set(x, floor(x, z, false, p.y), z);
            lilies.move(move, dt);
          }
          root.rotation.y = r + (k === "hold" ? 0 : PI);
          return g.state.s;
        }
      }
    }
    if (mode === "tower") return stepTower(move, dt);
    if (mode === "fly" || mode === "row") {
      const speed = move.length(),
        flying = mode === "fly";
      const stride = dt * (flying ? 3 : 1.75);
      const dx = move.x * stride,
        dz = move.z * stride;
      steering(move, dt);
      if (flying) {
        if (
          inValley(p.x + dx, p.z + dz) &&
          hypot(p.x + dx - beaconSite.x, p.z + dz - beaconSite.z) > 3.2
        ) {
          p.x += dx;
          p.z += dz;
        }
        if (landing && (!valid(p.x, p.z) || saunaSite.covers(p.x, p.z, 0.46))) {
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
          flightLantern(true);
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
    if (pose === "spin") {
      if (!icePond.onIce(p)) stop();
    } else if (move.lengthSq() && pose && !relation) stop();
    if (sittingOutside) {
      // A seated walker rides the cushion or blanket, above the soil.
      lilies.move(move, dt);
      return 0;
    }
    if (relation && relation.kind !== "hold") {
      if (!room) lilies.move(move, dt);
      return 0;
    }
    if (room) {
      if (!move.lengthSq()) return 0;
      let dx = move.x * dt;
      const dz = move.z * dt;
      // Guide slightly off-centre touch input between the newels as the
      // walker approaches an open flight. Walking across remains unassisted.
      if (abs(dx) < abs(dz) * 0.68) {
        const { front, back, centre, halfWidth } = homeStairs;
        const u = p.x - hallX,
          base = homeStairs.flight(u, level());
        const off = u - Math.sign(u) * centre;
        if (
          base >= 0 &&
          abs(off) < halfWidth &&
          ((level() === base && dz < 0 && p.z >= front && p.z < front + 0.58) ||
            (level() !== base && dz > 0 && p.z <= back && p.z > back - 0.58))
        )
          dx = clamp(-off, -abs(dz), abs(dz));
      }
      if (interiorOK(p.x + dx, p.z)) p.x += dx;
      if (interiorOK(p.x, p.z + dz)) p.z += dz;
      crossRoom(p);
      steering(move, dt);
      return move.length();
    }
    return swimming.position(move, dt);
  }
  function flightLantern(visible) {
    beaconShell.lantern.visible = sweepLight.visible = visible;
  }
  function cameraPosition(dt) {
    if (mode === "tower") return lighthouse.view(stair);
    const p = here();
    if (!room && !mode && saunaSite.inside(p))
      return sauna.view(p, dt, sittingOutside === saunaSite);
    if (!room && pose === "dance" && balletSite.covers(p.x, p.z))
      return ballet.frame(p);
    if (room) {
      const q = 1 - Math.exp(-dt * 6);
      const scale = clamp(zoom / view.distance, 0.77, 1.21) * 1.18;
      // A shared tracking target avoids a camera kick when the room label
      // changes at the centre of the hall. Follow deeper into the stair bay.
      const limit = max(3.2, homeStairs.radiusX - 2.57 * scale * camera.aspect);
      camX += (clamp(p.x, hallX - limit, hallX + limit) - camX) * q;
      camY += ((seat >= 0 ? height() : p.y - 0.033) - camY) * q;
      const depth =
        p.z * 0.38 + min(0, p.z + 1) * 0.52 + max(0, p.z - 2.25) * 0.57;
      camZ += (depth - camZ) * q;
      warm.position.set(camX - 3, camY + 6, camZ + 3);
      warm.target.position.set(camX, camY, camZ);
      if (pose === "piano") return piano.frame();
      // A long pinch or scroll reveals the whole storey. Keep ordinary
      // walking close and frame the rim even with a narrow call viewport.
      const close = view.distance * 1.21;
      const reveal = smooth((zoom - close) / (view.farthest - close));
      const fit =
        5 +
        max(9.25, (homeStairs.radiusX + 1) / camera.aspect) /
          Math.tan((camera.fov * PI) / 360);
      const x = camX + (hallX - camX) * reveal;
      const y = camY + (height() - camY) * reveal;
      const z = camZ * (1 - reveal);
      const dy = 5.25 * scale + 0.32,
        dz = 8.45 * scale;
      camera.position.set(
        x,
        y + dy + (fit * 0.86 - dy) * reveal,
        z + dz + (fit * 0.51 - dz) * reveal,
      );
      target.set(x, y + 0.88, z);
      camera.lookAt(target);
      return camera.position.distanceTo(p);
    }
    if (mode === "fly") {
      // When leaving the gallery, the eye can be inside the lens or
      // beyond it at long zoom. Test the whole line back to the walker.
      const h = clamp(pitch + 0.46, 0.18, 1.02),
        r = zoom * (balloon ? 2 : 1.37),
        reach = r * cos(h),
        u = sin(yaw),
        v = cos(yaw),
        x = beaconSite.x - p.x,
        z = beaconSite.z - p.z,
        closest = clamp(x * u + z * v, 0, reach),
        clearance = hypot(x - closest * u, z - closest * v);
      flightLantern(clearance > 2.03);
      // Below the lookout the regular chase camera clears the tower wall.
      if (p.y < beaconSite.deck && clearance < 3.1) return follow(p, dt);
      target.copy(p);
      target.y += 1.02;
      camera.position.set(
        p.x + u * reach,
        target.y + sin(h) * r,
        p.z + v * reach,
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
      g.model.root.visible = roomPlan.level(g.state.h?.room) === level();
      if (g.model.root.parent !== parent) parent.add(g.model.root);
      if (!g.model.root.visible) g.badge.hidden = true;
    }
  }
  function orientation(g) {
    const state = g.state;
    const h = state.h;
    if (h?.room || h?.mode || h?.pose === "sit" || h?.pose === "picnic")
      return h.y;
    return floor(state.x, state.z, state.swim > 0 || state.air > 0, h?.y);
  }
  function animation(player, h, t, speed, step) {
    const kind = h?.pose;
    const giver =
      kind === "takeBerries"
        ? h.berryGiver === peer?.id
          ? me
          : guests.get(h.berryGiver)?.model
        : null;
    player.style(
      h?.costume || {},
      kind === "picnic" ? "sit" : kind || "",
      t,
      step,
      giver?.root,
    );
    const item =
      kind === "fly"
        ? h.balloon
          ? "balloon"
          : "seed"
        : kind === "row"
          ? "boat"
          : kind === "fish"
            ? "rod"
            : kind === "picnic" && !(h.seat >= 0)
              ? "picnic"
              : h?.kite && !kind && !player.water?.swim
                ? "kite"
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
    if (christmas.refresh() && room) {
      furnish();
      arranger.refresh();
    }
    christmas.light(night);
    refreshRoots();
    moveKiss(t);
    for (const [player, asset] of accessories)
      if (!player.root.visible) {
        asset.dispose();
        accessories.delete(player);
      }
    if (pose === "dance" && ballet.tick(t)) version++;
    animation(
      me,
      { pose, costume, seat, berryGiver, kite, balloon },
      t,
      v,
      ballet.current,
    );
    for (const g of guests.values())
      if (g.state && g.model.root.visible)
        animation(g.model, g.state.h, t, g.state.s, g.dance);
    ballet.lights(t, night);
    sauna.controls();
    if (room) {
      stage.background.set(0x6da391).lerp(rgb(0x263555), night);
      hallModel.move(t, night);
      for (const obj of Object.values(suites)) obj.move(t, night);
      if (room === "lounge" && diary.decor.playing && !piano.playing)
        valleySounds.record();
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
      (d.balloon === undefined || (d.balloon === true && d.mode === "fly")) &&
      (d.kite === undefined || (d.kite === true && !d.room && !d.mode)) &&
      (d.ballet === undefined ||
        (d.pose === "dance" && ballet.valid(d.ballet))) &&
      (d.pose === "takeBerries"
        ? typeof d.berryGiver === "string" &&
          d.berryGiver.length > 0 &&
          d.berryGiver.length <= 128
        : d.berryGiver === undefined) &&
      typeof d.room === "string" &&
      (d.room === "" || Object.hasOwn(rooms, d.room)) &&
      ["", "fly", "row", "tower"].includes(d.mode) &&
      [
        "",
        "wave",
        "sit",
        "sleep",
        "kiss",
        "hug",
        "hold",
        "dance",
        "spin",
        "fish",
        "feed",
        "picnic",
        "fly",
        "row",
        "eat",
        "giveBerries",
        "takeBerries",
        "eatBerries",
        "paint",
        "piano",
      ].includes(d.pose) &&
      (!d.mode ||
        (!d.room &&
          (d.mode === "tower"
            ? !d.pose &&
              Number.isFinite(d.stair) &&
              d.stair >= 0 &&
              d.stair < lighthouse.top + lighthouse.lap
            : d.mode === d.pose))) &&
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
    return {
      room,
      pose,
      mode,
      y: here().y,
      seat,
      costume,
      ...(mode === "tower" && { stair }),
      ...(mode === "fly" && balloon && { balloon: true }),
      ...(kite && !room && !mode && { kite: true }),
      ...(pose === "dance" && ballet.packet()),
      ...(pose === "takeBerries" && { berryGiver }),
    };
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
        ...landmarks.local(porch, 0.57, -1.11),
        y: cottageShell.position.y + 1.18,
        angle: (porch.turn * PI) / 2,
      };
    }
  }
  function objects(t) {
    const active = new Set(),
      parent = room ? stage : scene;
    const p = valleyEditor.active ? valleyView.centre : here();
    function put(id, kind, x, z, y, amount = 0) {
      if ((x - p.x) ** 2 + (z - p.z) ** 2 > 21 * 21) return;
      active.add(id);
      let obj = props.get(id);
      if (!obj) {
        obj = makeKeepsake(kind);
        parent.add(obj.root);
        props.set(id, obj);
      }
      obj.root.position.set(x, y, z);
      obj.root.visible = distance(obj.root.position, p) < 17;
      if (!obj.root.visible) return;
      obj.move(t, amount);
      return obj.root;
    }
    if (!room) {
      const box = put(
        "post",
        "post",
        post.x,
        post.z,
        floor(post.x, post.z),
        diary.unread() > 0,
      );
      if (box) {
        box.rotation.y = (post.turn * PI) / 2;
        box.scale.setScalar(landmarks.scale.post);
      }
      const crop = diary.decor.garden?.crop;
      const bed = put(
        "garden-" + crop,
        crop === "carrots" ? "carrots" : "patch",
        garden.x,
        garden.z,
        floor(garden.x, garden.z),
        growth(),
      );
      if (bed) {
        bed.quaternion.copy(landmarks.gardenRotation);
        bed.scale.setScalar(landmarks.scale.garden);
      }
      for (const [name, x, z] of charms) {
        if (
          hypot(p.x - x, p.z - z) > 21 ||
          treasures.has(name) ||
          ground(x, z) < 0.06 ||
          !valid(x, z)
        )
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
        y = room ? height() + 0.06 : floor(x, z);
      if (room) x += centres(room);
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
  function nearest(t) {
    if (request && !request.waiting) {
      const label =
        request.kind === "blueberries"
          ? "Take blueberries"
          : "Accept " +
            { hold: "hand", dance: "dance", hug: "hug", kiss: "kiss" }[
              request.kind
            ];
      return { id: "pair", subject: request, label };
    }
    return localAction(t);
  }
  function localAction(t = performance.now() / 1000) {
    function action(id, subject, label = labels[id]) {
      return { id, subject, label };
    }
    if (mode === "tower") {
      if (stair >= lighthouse.top)
        return action("launch", null, "Fly from the lookout");
      if (stair < 0.25 && !autoClimb) return action("outside");
      return action(
        "climb",
        null,
        autoClimb ? "Pause climb" : "Climb to the top",
      );
    }
    if (!room && !mode && distance(beaconSite.point(3.2)) < 1.38)
      return action("tower");
    if (relation) return action("untie");
    if (pose === "dance") return null;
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
      if (level() === 0)
        consider("out", { x: hallX, z: homeStairs.radiusZ - 0.7 }, 1.06);
      if (option?.id === "piano" || option?.id === "puzzles") return option;
    } else {
      if (saunaSite.inside(p)) {
        if (saunaSite.z - p.z > 1.17 && abs(p.x - saunaSite.x) < 0.68)
          return action("leaveSauna", null, "Go outside");
        return action("steamBench");
      }
      if (saunaSite.porch(p)) return action("sauna");
      if (icePond.onIce(p) && (!pose || pose === "spin")) return action("spin");
      if (!me.water.hop && balletSite.covers(p.x, p.z)) return action("ballet");
      consider("home", porch, 2.38);
      consider("post", post, 1.82);
      consider("patch", garden, 2.05);
      const tiny = valleyPlots.nearby();
      if (tiny)
        consider(
          "outdoor",
          tiny.site,
          2.1,
          tiny,
          {
            sit: "Sit on the bench",
            picnic: "Have a picnic",
            pick: "Pick an apple",
            wish: "Make a wish",
          }[tiny.action],
        );
      for (const [name] of charms) {
        const obj = props.get(name);
        if (obj) consider("charm", obj.root.position, 1.5, name);
      }
      const animal = wildlife.nearby();
      if (animal) consider("feed", animal, 2.42, animal);
    }
    if (option) return option;
    if (!room && !me.water.pad && (p.y === 0 || coast.pier(p.x, p.z)))
      return action("water");
    if (!room && !me.water.hop && nearWater()) return action("cast");
    const outing = outings.nearby();
    if (outing) return outing;
    for (const g of guests.values())
      if (eligible(g) && inReach(g)) consider("greet", g.state, 1.45, g);
    return option || null;
  }
  function fishingSpot(p) {
    if (room || p.y > 2.6) return;
    // Look for actual water along the bank, even on a hand-dug canal.
    for (const reach of [1, 1.9])
      for (let i = 0; i < 12; i++) {
        const a = me.root.rotation.y + (i * PI) / 6;
        const x = p.x - reach * sin(a),
          z = p.z - reach * cos(a);
        if (ground(x, z) < -0.01 && !voxels.stack(x, z)) return { x, z };
      }
  }
  function nearWater() {
    return (!room && !!coast.pier(here().x, here().z)) || !!fishingSpot(here());
  }
  function use(choice = contextAction) {
    if (!choice) return;
    const { id, subject } = choice;
    switch (id) {
      case "sauna":
        if (!room && !mode && saunaSite.porch(here())) {
          const spot = sauna.mark(true);
          travel("", spot.x, spot.z);
          yaw = me.root.rotation.y = PI;
        }
        return;
      case "leaveSauna":
        if (!room && !mode && saunaSite.inside(here())) {
          goto("sauna");
          yaw = me.root.rotation.y = 0;
        }
        return;
      case "steamBench": {
        if (room || mode || relation || seat >= 0 || !saunaSite.inside(here()))
          return;
        const chair = sauna.freePlace();
        if (!chair) return notify("Both cushions are taken.");
        act("sit");
        standing = here().clone();
        sittingOutside = saunaSite;
        seat = chair.id;
        here().set(chair.x, chair.y, chair.z);
        me.root.rotation.y = chair.id ? 0.102 : -0.102;
        return;
      }
      case "spin":
        if (!room && !mode && !pose && icePond.onIce(here())) act("spin", 1.4);
        return;
      case "ballet":
        if (!room && !mode && balletSite.covers(here().x, here().z))
          act("dance");
        return;
      case "outdoor": {
        if (
          room ||
          mode ||
          !subject ||
          !valleyPlots.same(subject.p, valleyPlots.get(subject.id)) ||
          distance(subject.site) > 2.35 ||
          abs(here().y - voxels.surface(subject.site.x, subject.site.z)) >= 1.1
        )
          return;
        const { site: p, action } = subject,
          angle = (p.turn * PI) / 2;
        if (action === "sit" || action === "picnic") {
          const spots = [-0.4, 0.4].map((side) =>
            landmarks.local(p, side, 0.09),
          );
          const free = spots.findIndex(
            (q) =>
              ![...guests.values()].some((g) => {
                const w = g.state;
                return w && !w.h?.room && !w.h?.mode && distance(w, q) < 0.58;
              }),
          );
          if (free < 0) return notify("Both places are taken.");
          act(action === "sit" ? "sit" : "picnic");
          sittingOutside = subject;
          standing = here().clone();
          seat = free;
          const q = spots[seat];
          const y =
            action === "sit"
              ? voxels.surface(p.x, p.z) + 0.51
              : voxels.surface(q.x, q.z) + 0.045;
          here().set(q.x, y, q.z);
          me.root.rotation.y = angle + PI;
          me.water = swimming.make();
        } else {
          face(p);
          act(action === "pick" ? "eat" : "wave", 2.5);
          gardenArt[action](p.x, p.z);
          if (action === "pick")
            activities.gather("apples").catch((e) => notify(e.message));
          valleySounds.chime();
          notify(
            action === "pick"
              ? "A sweet apple, straight from the tree."
              : "A little wish for the valley ♡",
          );
        }
        return;
      }
      case "tower":
        if (!room && !mode && distance(beaconSite.point(3.2)) < 1.38)
          enterTower();
        return;
      case "outside":
        if (mode === "tower" && stair < 0.25) leaveTower();
        return;
      case "climb":
        if (mode === "tower" && stair < lighthouse.top) {
          autoClimb = !autoClimb;
          nearTimer = 0;
        }
        return;
      case "pair":
        if (subject === request && request && !request.waiting)
          return pair(subject.id, subject.kind, true);
        return;
      case "untie":
      case "stand":
      case "cancel":
        return stop();
      case "land":
        landing = true;
        return;
      case "beach":
        return disembark();
      case "water":
        return row();
      case "cast":
        return fish();
      case "fish":
      case "reel":
        return cast(performance.now() / 1000);
      case "outing":
        if (subject && outings.near() === subject)
          return activities.outing(subject);
        return;
      case "post":
        return activities.mailbox();
      case "patch":
        return activities.garden();
      case "home":
        return goto("house");
      case "out":
        return travel();
      case "launch":
        return fly();
      case "piano":
        if (room !== "lounge" || arranger.active) return;
        act("piano");
        atPiano();
        return piano.open();
      case "puzzles":
        if (room === "lounge" && !arranger.active) tableGames.open();
        return;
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
    if (name === "sauna") {
      const spot = sauna.mark(false);
      travel("", spot.x, spot.z);
      yaw = me.root.rotation.y = PI;
      pitch = -0.077;
      zoom = previousDistance = 3.55;
      return;
    }
    if (name === "skating") {
      const mark = skating.mark();
      travel("", mark.x, mark.z);
      me.root.rotation.y = yaw = 0;
      pitch = 0.044;
      zoom = previousDistance = 3.92;
      notify(
        touchScreen
          ? "Steer with the joystick · Let go to glide"
          : "Skate with WASD or arrows · Let go to glide",
      );
      return;
    }
    if (name === "ballet") {
      const mark = ballet.mark();
      travel("", mark.x, mark.z);
      return act("dance");
    }
    if (name === "house") {
      travel("lounge");
      // Face the stairs from just inside the porch. The room picker
      // still takes you straight to the furniture in the selected wing.
      camX = here().x = hallX + 0.16;
      here().z = homeStairs.radiusZ - 1.48;
      camZ = 3.36;
      return;
    }
    if (name === "lighthouse") {
      const island = landmarks.isOriginal("lighthouse");
      const coast = island ? beaconSite.beach : beaconSite.point(3.55);
      travel("", coast.x, coast.z);
      yaw = me.root.rotation.y = beaconSite.yaw;
      if (island) notify("Swim straight ahead to the lighthouse island.");
      return;
    }
    let pt = {
      post,
      garden,
      porch,
      water: { x: 4.15, z: 14.5 },
      harbour: coast.piers.find((p) => p.active) || porch,
      animal: { x: 1.75, z: 11.2 },
    }[name];
    if (!pt) return;
    if (name === "post" || name === "garden") {
      const approach = landmarks.local(pt, 0, name === "garden" ? 1.2 : 1);
      travel("", approach.x, approach.z);
      yaw = me.root.rotation.y = (pt.turn * PI) / 2;
    } else {
      travel("", pt.x, pt.z);
      if (name === "harbour" && pt.active) faceSea(pt);
    }
  }

  return {
    startTrip,
    relocateLandmarks,
    worldChanged,
    reset,
    step,
    openWater,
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
    danceStep(index) {
      if (pose === "dance" && ballet.choose(index)) version++;
    },
    fly,
    showKite,
    get kite() {
      return kite;
    },
    row,
    ask,
    decline,
    nearbyFriends,
    canPair(g) {
      return !relation && pose !== "dance" && eligible(g);
    },
    get invitation() {
      return request;
    },
    eatBlueberries,
    get blueberries() {
      return blueberries;
    },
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
    modelFor,
    get originX() {
      return room ? centres(room) : 0;
    },
    get model() {
      return model;
    },
    get context() {
      return contextAction;
    },
    use,
    nearest,
    localAction,
    face,
    fish,
    goto,
    nearWater,
    labels,
    noteAnchor,
  };
})();
