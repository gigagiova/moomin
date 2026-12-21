// The same meshes and materials appear in the cutaway and in edit mode.
// Only grid poses cross the data channel. Shared valleys commit on the server.
const arranger = (() => {
  const panel = document.createElement("section");
  panel.id = "arrange";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Arrange furniture");
  panel.innerHTML = `
    <div role="status" id="move-hint"></div>
    <div class="arrange-tools">
      <select aria-label="Choose a piece" id="piece"></select>
      <button id="turn-piece" title="Rotate 90° (R)" aria-label="Rotate 90 degrees"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 1-3-5.3L20 9m.2-6v6h-6"/></svg><span>Rotate</span></button>
      <button id="undo-piece" aria-label="Undo move" title="Undo move"><svg viewBox="0 0 24 24"><path d="M4 10h10a6 6 0 0 1 0 12h-2M9 4l-6 6 6 6"/></svg><span>Undo</span></button>
      <button id="finish-arrange">Done</button>
    </div>`;
  $("#game").append(panel);
  const pick = $("#piece"),
    hint = $("#move-hint"),
    undo = $("#undo-piece"),
    turn = $("#turn-piece"),
    done = $("#finish-arrange");
  const board = new T.Scene(),
    eye = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
  const sun = new T.DirectionalLight(0xffeed9, 2.1);
  sun.position.set(-4, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7 });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.0002;
  const backdrop = document.createElement("canvas");
  backdrop.width = backdrop.height = 256;
  const bg = backdrop.getContext("2d");
  const wash = bg.createRadialGradient(128, 102, 18, 128, 112, 178);
  wash.addColorStop(0, "#95b79c");
  wash.addColorStop(0.59, "#5e9483");
  wash.addColorStop(1, "#356959");
  bg.fillStyle = wash;
  bg.fillRect(0, 0, 256, 256);
  board.background = new T.CanvasTexture(backdrop);
  board.background.colorSpace = T.SRGBColorSpace;
  board.add(new T.HemisphereLight(0xfff1d8, 0xffd5c9, 1.64), sun, sun.target);
  const grass = new T.Mesh(
    new T.BoxGeometry(8.27, 0.2, 6.27),
    new T.MeshStandardMaterial({ color: 0x9aca6a }),
  );
  board.add(grass);
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const map = document.createElement("canvas");
  map.width = 1024;
  map.height = 768;
  const ctx = map.getContext("2d"),
    texture = new T.CanvasTexture(map);
  texture.colorSpace = T.SRGBColorSpace;
  const grid = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  grid.rotation.x = -PI / 2;
  grid.renderOrder = 5;
  board.add(grid);
  const holds = new Map();
  let area = "",
    id,
    drag,
    pending,
    history = [],
    stamp = "",
    notice,
    session = 0,
    waitForHost;
  const plan = (a = area) => roomPlan.layout(a, diary.decor);
  const items = () => roomPlan.definitions[area];
  const title = (k) => model()?.pieces[k]?.name || items()[k].title;
  const table = () => items()[id].layer === "table";
  const model = () => life.modelFor(area);
  const key = (a, item) => a + "/" + item;
  function show(msg = "", bad = false) {
    hint.textContent =
      msg ||
      (table()
        ? "Drag a piece · Tap outside to zoom out"
        : "Drag a piece or tap a free square");
    hint.classList.toggle("bad", bad);
  }
  function flash(msg, bad = false) {
    show(msg, bad);
    clearTimeout(notice);
    notice = setTimeout(() => {
      if (area && !drag) show();
    }, 2300);
  }
  function refresh() {
    stamp = "";
    if (!area) return;
    const at = plan()[id];
    if (drag && !roomPlan.same(drag.before, at))
      cancel("That piece just moved");
    undo.disabled = !history.length || !!pending;
    pick.disabled = turn.disabled = done.disabled = !!pending;
    for (const option of pick.options) {
      const k = option.value,
        { w, h } = roomPlan.rect(items()[k], plan()[k]);
      option.textContent = title(k) + "  " + w + "×" + h;
    }
  }
  function select(piece) {
    clearTimeout(notice);
    pick.value = id = piece;
    refresh();
    show();
    if (held(area, id)) flash("Your friend is moving this piece", true);
  }
  function open() {
    if (area) return;
    if (life.mode || (!life.room && (me.water.swim || me.water.pad)))
      return notify("Come back to land to arrange the garden.");
    life.stop();
    resetInput();
    area = life.room || "yard";
    session++;
    history = [];
    pick.replaceChildren();
    for (const k of Object.keys(items())) {
      const opt = document.createElement("option");
      opt.value = k;
      pick.append(opt);
    }
    panel.hidden = false;
    document.body.classList.add("arranging");
    select(Object.keys(items())[0]);
  }
  function close() {
    if (!area) return;
    cancel();
    session++;
    pending = null;
    area = "";
    clearTimeout(notice);
    panel.hidden = true;
    document.body.classList.remove("arranging");
    resetInput();
  }
  function reset() {
    close();
    holds.clear();
    waitForHost?.(false);
    sun.shadow.dispose();
  }
  function draw(at, reason) {
    const small = table(),
      n = small ? 3 : 8,
      m = small ? 2 : 6;
    const current = JSON.stringify([
      area,
      id,
      at,
      reason,
      ...[...holds.values()].map((h) => [h.item, h.at]),
    ]);
    if (stamp === current) return;
    stamp = current;
    const w = map.width / n,
      h = map.height / m;
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.strokeStyle = small ? "#aa794366" : "rgba(255,251,220,.72)";
    ctx.lineWidth = small ? 6 : 3;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        ctx.fillStyle = (i + j) % 2 ? "#fff1c414" : "#fffcdd09";
        ctx.fillRect(i * w, j * h, w, h);
        ctx.strokeRect(i * w, j * h, w, h);
      }
    function mark(k, pos, colour) {
      const b = roomPlan.rect(items()[k], pos);
      ctx.fillStyle = colour + "6b";
      ctx.strokeStyle = colour;
      ctx.lineWidth = small ? 16 : 9;
      ctx.fillRect(b.x * w, b.z * h, b.w * w, b.h * h);
      ctx.strokeRect(b.x * w + 5, b.z * h + 5, b.w * w - 10, b.h * h - 10);
    }
    for (const h of holds.values())
      if (h.area === area && (items()[h.item].layer === "table") === small)
        mark(h.item, h.at, "#ffbe56");
    mark(id, at, reason ? "#ef4e53" : "#80ffbc");
    texture.needsUpdate = true;
  }
  function render() {
    const obj = model(),
      root = obj.root;
    const small = table(),
      pose = plan(),
      at = drag?.at || pending?.at || pose[id];
    const reason = roomPlan.check(area, pose, id, at);
    draw(at, reason);
    const origin = small ? obj.pieces.tea : root;
    origin.updateWorldMatrix(true, false);
    const centre = origin.getWorldPosition(vec());
    const angle = small ? origin.rotation.y : 0;
    if (small) centre.y += 0.59;
    // Leave room around the model for the call panel and the thumb controls.
    const { width: w, height: h } = viewport;
    const top = max(0, (safeArea.top || 0) + 72 - viewport.top);
    const bottom = max(
      0,
      h + viewport.top - (panel.getBoundingClientRect().top || h - 112),
    );
    const sw = small ? 2.54 : 9.22,
      sh = small ? 1.84 : area === "yard" ? 6.63 : 8.43;
    const unit = max(sw / max(1, w), sh / max(h * 0.33, h - top - bottom));
    const delta =
      (top - bottom) * unit * 0.5 + (small || area === "yard" ? 0 : 0.49);
    Object.assign(eye, {
      left: (-w * unit) / 2,
      right: (w * unit) / 2,
      top: (h * unit) / 2 + delta,
      bottom: (-h * unit) / 2 + delta,
    });
    eye.updateProjectionMatrix();
    eye.position.set(
      centre.x,
      centre.y + (small ? 13 : 15),
      centre.z + (small ? 4 : 8.1),
    );
    eye.lookAt(centre);
    eye.updateMatrixWorld();
    grid.position.copy(centre);
    grid.position.y += small ? 0.014 : 0.063;
    grid.scale.set(small ? 1.68 : 8, small ? 0.788 : 6, 1);
    grid.rotation.order = "YXZ";
    grid.rotation.y = angle;
    plane.constant = -centre.y;
    grass.visible = area === "yard";
    grass.position.copy(centre);
    grass.position.y -= 0.101;
    sun.position.copy(centre).add(vec(-4, 9, 4));
    sun.target.position.copy(centre);
    const parent = root.parent;
    board.add(root);
    try {
      obj.showEditFloor(true);
      renderer.setRenderTarget(null);
      renderer.render(board, eye);
    } finally {
      obj.showEditFloor(false);
      parent.add(root);
    }
  }

  function point(e) {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - box.left) * 2) / box.width - 1,
        y: 1 - ((e.clientY - box.top) * 2) / box.height,
      },
      eye,
    );
    const hit = ray.ray.intersectPlane(plane, vec());
    if (!hit) return;
    grid.updateWorldMatrix(true, false);
    const uv = grid.worldToLocal(hit);
    return {
      x: (uv.x + 0.5) * (table() ? 3 : 8),
      z: (0.5 - uv.y) * (table() ? 2 : 6),
    };
  }
  function hitPiece() {
    for (const hit of ray.intersectObjects(
      Object.values(model().pieces),
      true,
    )) {
      let obj = hit.object;
      if (obj.material?.transparent) continue;
      while (obj && !obj.userData.piece) obj = obj.parent;
      const k = obj?.userData.piece;
      if (!k) continue;
      if (table() && items()[k].layer !== "table") continue;
      return k;
    }
  }
  function held(a, k) {
    return (
      holds.has(key(a, k)) ||
      (a === "lounge" &&
        (k === "tea"
          ? [...holds.values()].some(
              (h) => h.area === a && items()[h.item].layer === "table",
            )
          : items()[k].layer === "table" && holds.has(key(a, "tea"))))
    );
  }
  function down(e) {
    if (drag || pending || e.button !== 0) return;
    const p = point(e);
    if (!p) return;
    const small = table();
    const k = hitPiece();
    if (k) {
      if (id !== k) select(k);
      if (small !== table()) return;
    }
    if (held(area, id)) return flash("Your friend is moving this piece", true);
    if (
      !k &&
      (p.x < 0 || p.z < 0 || p.x >= (small ? 3 : 8) || p.z >= (small ? 2 : 6))
    ) {
      if (small) select("tea");
      return;
    }
    const before = plan()[id];
    const { w, h } = roomPlan.rect(items()[id], before);
    drag = {
      pointer: e.pointerId,
      x: k ? p.x - before[0] : w / 2,
      z: k ? p.z - before[1] : h / 2,
      at: before,
      before,
    };
    canvas.setPointerCapture?.(e.pointerId);
    preview(before, true);
    if (!k) move(e);
  }
  function move(e) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const p = point(e);
    if (!p) return;
    const at = [Math.round(p.x - drag.x), Math.round(p.z - drag.z), drag.at[2]];
    if (!roomPlan.same(at, drag.at)) preview(at);
  }
  function preview(at, first = false) {
    drag.at = at;
    const reason = roomPlan.check(area, plan(), id, at);
    const { w, h } = roomPlan.rect(items()[id], at);
    show(reason || title(id) + " · " + w + " × " + h, !!reason);
    model().preview(id, at);
    if (!reason || first) send("hold", at);
  }
  function cancel(message) {
    if (drag) {
      drag = null;
      model()?.preview(id, plan()[id]);
      send("release");
    }
    if (area) message ? flash(message, true) : show();
  }
  function drop(e) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const { before, at } = drag;
    if (roomPlan.same(before, at)) return cancel();
    drag = null;
    commit(before, at);
  }
  function rotate() {
    if (pending || held(area, id))
      return flash("Your friend is moving this piece", true);
    const before = drag?.at || plan()[id];
    const { x, z, w, h } = roomPlan.rect(items()[id], before);
    const at = [
      clamp(x + Math.round((w - h) / 2), 0, 8 - h),
      clamp(z + Math.round((h - w) / 2), 0, 6 - w),
      (before[2] + 1) % 4,
    ];
    if (drag) {
      preview(at);
      return;
    }
    commit(before, at);
  }
  async function commit(before, at, reverting = false) {
    const item = id,
      a = area,
      s = session,
      data = { area: a, item, before, at };
    const reason = roomPlan.check(a, plan(), item, at);
    if (reason || !roomPlan.same(plan()[item], before) || held(a, item)) {
      model().preview(item, plan()[item]);
      send("release");
      return flash(reason || "This piece changed. Try again.", true);
    }
    pending = data;
    refresh();
    model().preview(item, at);
    show("Placing " + title(id).toLowerCase() + "…");
    try {
      if (diary.shared) await diary.save("arrange", data);
      else if (hosting) {
        if (!accept(data)) throw new Error("This piece changed. Try again.");
      } else
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => waitForHost?.(false), 5000);
          waitForHost = (ok) => {
            clearTimeout(timeout);
            waitForHost = null;
            ok ? resolve() : reject(new Error("Couldn’t place it. Try again."));
          };
          broadcast({ kind: "arrange", action: "drop", ...data });
        });
      if (s !== session) return;
      if (reverting) history.pop();
      else history.push({ item, before, at });
      show();
    } catch (err) {
      if (s !== session) return;
      diary.incoming();
      flash(err.message, true);
    } finally {
      if (s === session) {
        pending = null;
        model().preview(item, plan()[item]);
        send("release");
        refresh();
      }
    }
  }
  pick.onchange = () => {
    cancel();
    select(pick.value);
  };
  turn.onclick = rotate;
  undo.onclick = () => {
    if (!history.length || pending || drag) return;
    const last = history.at(-1);
    select(last.item);
    if (!roomPlan.same(last.at, plan()[id])) {
      history.pop();
      refresh();
      return flash("Someone else moved this piece", true);
    }
    commit(last.at, last.before, true);
  };
  done.onclick = () => {
    if (!pending) close();
  };
  for (const [event, fn] of Object.entries({
    pointerdown: down,
    pointermove: move,
    pointerup: drop,
    pointercancel: () => cancel(),
    lostpointercapture: () => cancel(),
    wheel: () => {},
  })) {
    canvas.addEventListener(
      event,
      (e) => {
        if (!area) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        if (event === "lostpointercapture" && !drag) return;
        fn(e);
      },
      { capture: true, passive: false },
    );
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (!area || $("dialog[open]")) return;
      e.stopImmediatePropagation();
      if (e.code === "Escape" && !pending) return drag ? cancel() : close();
      if (e.target === pick || pending) return;
      if (e.code === "KeyR" && !e.repeat) return rotate();
      const dir = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      }[e.code];
      if (!dir || drag) return;
      e.preventDefault();
      const [x, z, r] = plan()[id];
      commit([x, z, r], [x + dir[0], z + dir[1], r]);
    },
    true,
  );

  function send(action, at) {
    broadcast({ kind: "arrange", action, area, item: id, at });
  }
  function release(who) {
    for (const [k, h] of holds)
      if (h.who === who) {
        holds.delete(k);
        life.modelFor(h.area)?.preview(h.item, plan(h.area)[h.item]);
      }
  }
  function tick() {
    const now = performance.now();
    for (const h of holds.values()) {
      if (now > h.until) release(h.who);
      else life.modelFor(h.area)?.preview(h.item, h.at);
    }
    if (area && (drag || pending)) model().preview(id, (drag || pending).at);
    if (drag && now > (drag.nextPing || 0)) {
      drag.nextPing = now + 2000;
      if (!roomPlan.check(area, plan(), id, drag.at)) send("hold", drag.at);
    }
  }
  function snapshot() {
    if (diary.shared) return;
    return Object.fromEntries(
      Object.keys(roomPlan.definitions).map((a) => [a, plan(a)]),
    );
  }
  function restore(plans) {
    if (diary.shared || !plans) return;
    diary.importPlans(plans);
  }
  function accept({ area: a, item, at, before }, who) {
    const g = plan(a);
    const holder = holds.get(key(a, item));
    const ok =
      (!holder || holder.who === who) &&
      roomPlan.same(before, g[item]) &&
      !roomPlan.check(a, g, item, at);
    if (ok) diary.importPlans({ [a]: { ...g, [item]: at } });
    broadcast({
      kind: "arrange",
      action: "placed",
      area: a,
      item,
      plan: plan(a),
      who,
      ok,
    });
    return ok;
  }
  function receive(who, d) {
    const { area: a, item, action, at } = d;
    if (!roomPlan.known(a, item)) return;
    if (
      action === "placed" &&
      !hosting &&
      !diary.shared &&
      who === link?.peer &&
      roomPlan.valid(a, d.plan)
    ) {
      diary.importPlans({ [a]: d.plan });
      if (d.who === peer.id && pending?.area === a && pending.item === item)
        waitForHost?.(d.ok && roomPlan.same(d.plan[item], pending.at));
      return;
    }
    if (action === "drop" && hosting && !diary.shared) {
      accept(d, who);
      release(who);
      return;
    }
    if (action === "release") release(who);
    else if (action === "hold" && !roomPlan.check(a, plan(a), item, at)) {
      if (area === a && id === item && (pending || drag)) {
        if (pending || peer.id < who) return;
        cancel("Your friend picked it up first");
      }
      const k = key(a, item);
      if (holds.has(k) && holds.get(k).who < who) return;
      release(who);
      holds.set(k, { area: a, item, who, at, until: performance.now() + 6500 });
    } else return;
    if (hosting)
      broadcast({ kind: "arrange", action, area: a, item, at, from: who }, who);
  }
  return {
    open,
    close,
    reset,
    refresh,
    receive,
    release,
    tick,
    render,
    snapshot,
    restore,
    get active() {
      return !!area;
    },
  };
})();
