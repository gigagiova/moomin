// The keyboard stays on this device. Only note changes travel over the
// existing room connection, so a duet works even with both microphones off.
const piano = (() => {
  const panel = $("#piano"),
    board = $("#piano-keys"),
    soundButton = $("#piano-sound");
  const names = [
    "C",
    "C♯",
    "D",
    "D♯",
    "E",
    "F",
    "F♯",
    "G",
    "G♯",
    "A",
    "A♯",
    "B",
    "C",
  ];
  const letters = "AWSEDFTGYHUJK";
  const controls = [],
    fingers = new Map(),
    voices = new Map(),
    paws = new WeakMap();
  const pressed = new Int8Array(25),
    heard = new Set(),
    flights = [];
  let base = 60,
    serial = 0;
  // The model has two octaves. Fold bass notes onto the lower keys.
  const keyIndex = (n) => (n < 60 ? n - 48 : n - 60);
  function refresh() {
    pressed.fill(0);
    heard.clear();
    for (const voice of voices.values()) {
      pressed[keyIndex(voice.note)] = voice.id === null ? 1 : 2;
      if (voice.id !== null) heard.add(voice.note);
    }
    if (!panel.open) return;
    for (const [i, el] of controls.entries()) {
      const n = base + i;
      const guest = heard.has(n);
      const own = voices.has(":" + n);
      el.classList.toggle("played", own);
      el.classList.toggle("heard", guest);
      el.setAttribute("aria-pressed", String(own || guest));
    }
  }
  function finish(key) {
    const v = voices.get(key);
    if (!v) return;
    voices.delete(key);
    clearTimeout(v.timer);
    v.damp?.();
    if (v.id === null) broadcast({ kind: "piano", note: v.note, down: false });
  }
  function strike(id, note, down) {
    const local = id === null,
      key = (id ?? "") + ":" + note;
    if (!down && !voices.has(key)) return;
    if (!down) finish(key);
    else if (!voices.has(key)) {
      if (voices.size >= 24) finish(voices.keys().next().value);
      const now = performance.now(),
        index = keyIndex(note);
      const player = local ? me : guests.get(id)?.model;
      if (player) {
        const hits = paws.get(player.root) || [-1000, -1000];
        hits[note % 12 < 6 ? 0 : 1] = now;
        paws.set(player.root, hits);
      }
      flights[serial++ % 3] = { time: now, key: index };
      const damp = valleySounds.pianoNote(note, local);
      // A missed release must never leave a key stuck down.
      const timer = setTimeout(() => {
        finish(key);
        refresh();
      }, 8400);
      voices.set(key, { id, note, damp, timer });
      if (local) broadcast({ kind: "piano", note, down: true });
    }
    refresh();
  }
  function release(id) {
    for (const [key, v] of voices) if (v.id === id) finish(key);
    if (id === null) fingers.clear();
    refresh();
  }
  function receive(g, d) {
    if (
      g.state?.h?.room !== "lounge" ||
      !Number.isInteger(d.note) ||
      d.note < 48 ||
      d.note > 84 ||
      typeof d.down !== "boolean"
    )
      return false;
    // Keep an ordinary glissando and full chords, bound bursts per peer.
    if (d.down) {
      const now = performance.now();
      if (!g.pianoBurst || now - g.pianoBurst.start >= 1000)
        g.pianoBurst = { start: now, count: 0 };
      if (++g.pianoBurst.count > 60) return false;
    }
    if (life.room === "lounge" && (!document.hidden || !d.down))
      strike(g.id, d.note, d.down);
    return true;
  }
  function finger(id, index) {
    const old = fingers.get(id);
    const next = index == null ? undefined : base + index;
    if (old === next) return;
    fingers.delete(id);
    if (old != null && ![...fingers.values()].includes(old))
      strike(null, old, false);
    if (next == null) return;
    if (context?.state !== "running" && effects.checked) resumeAudio();
    fingers.set(id, next);
    strike(null, next, true);
  }
  function range(next) {
    release(null);
    base = next;
    $("#piano-lower").disabled = base === 48;
    $("#piano-higher").disabled = base === 72;
    $("#piano-octave").textContent = "C" + (base / 12 - 1);
    controls.forEach((key, i) => {
      key.setAttribute(
        "aria-label",
        names[i].replace("♯", " sharp ") + (Math.floor((i + base) / 12) - 1),
      );
    });
    refresh();
  }
  let whites = 0;
  for (const [i, name] of names.entries()) {
    const key = document.createElement("button"),
      black = name.includes("♯");
    key.type = "button";
    key.className = black ? "sharp" : "natural";
    key.style.left = (whites - (black ? 0.31 : 0)) * 12.5 + "%";
    if (!black) whites++;
    key.dataset.note = String(i);
    key.setAttribute("aria-keyshortcuts", letters[i]);
    const note = document.createElement("span"),
      hint = document.createElement("kbd");
    note.textContent = name;
    hint.textContent = letters[i];
    key.append(note, hint);
    // Keyboard activation through the tab order and assistive touch.
    key.onclick = (e) => {
      if (e.detail !== 0) return;
      const id = Symbol();
      finger(id, i);
      setTimeout(() => finger(id, null), 250);
    };
    board.append(key);
    controls.push(key);
  }
  const pointers = new Set();
  function slide(e) {
    if (!pointers.has(e.pointerId)) return;
    const key = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-note]");
    finger(
      e.pointerId,
      key && board.contains(key) ? Number(key.dataset.note) : null,
    );
  }
  board.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    pointers.add(e.pointerId);
    board.setPointerCapture(e.pointerId);
    slide(e);
  };
  board.onpointermove = slide;
  board.onpointerup =
    board.onpointercancel =
    board.onlostpointercapture =
      (e) => {
        pointers.delete(e.pointerId);
        finger(e.pointerId, null);
      };
  board.oncontextmenu = (e) => e.preventDefault();
  function keyboard(e) {
    if (!panel.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!/^Key[A-Z]$/.test(e.code)) return;
    const i = letters.indexOf(e.code.slice(3));
    if (i === -1) return;
    e.preventDefault();
    if (!e.repeat) finger(e.code, e.type === "keydown" ? i : null);
  }
  window.addEventListener("keydown", keyboard);
  window.addEventListener("keyup", keyboard);
  function allUp() {
    pointers.clear();
    release(null);
  }
  window.addEventListener("blur", allUp);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) allUp();
  });
  // One octave per tap, keeping the white keys wide enough on a phone.
  $("#piano-lower").onclick = () => range(base - 12);
  $("#piano-higher").onclick = () => range(base + 12);
  $("#piano-close").onclick = () => life.stop();
  panel.oncancel = (e) => {
    e.preventDefault();
    life.stop();
  };
  function checkAudio() {
    soundButton.hidden = effects.checked && context?.state === "running";
    soundButton.textContent = context
      ? "Turn on game sound"
      : "Audio unavailable";
    soundButton.disabled = !context;
  }
  soundButton.onclick = () => {
    if (!effects.checked) {
      effects.checked = true;
      effects.onchange();
    } else resumeAudio();
    checkAudio();
  };
  function open() {
    resetInput();
    panel.showModal();
    range(base);
    if (effects.checked) resumeAudio();
    checkAudio();
    context?.addEventListener?.("statechange", checkAudio);
    document.body.classList.add("at-piano");
  }
  function close() {
    allUp();
    context?.removeEventListener?.("statechange", checkAudio);
    panel.close();
    document.body.classList.remove("at-piano");
    resetInput();
  }
  function reset() {
    if (panel.open) close();
    for (const key of voices.keys()) finish(key);
    flights.length = 0;
    refresh();
  }
  function tap(e) {
    const piece = life.model?.pieces.piano;
    if (!piece) return;
    const box = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - box.left)) / box.width - 1,
        y: 1 - (2 * (e.clientY - box.top)) / box.height,
      },
      camera,
    );
    if (
      ray
        .intersectObject(piece, true)
        .some((hit) => !hit.object.material.transparent)
    )
      life.use({ id: "piano" });
  }
  // Frame the keys and both players above the keyboard drawer. Follow
  // the instrument when a housemate moves it to another wall.
  function frame() {
    const obj = life.model.pieces.piano,
      p = obj.position,
      a = obj.rotation.y;
    const split = document.body.classList.contains("talking");
    const distance = max(split ? 6.6 : 5.9, 3.8 / camera.aspect);
    const angle = a - 0.32;
    camera.position.set(
      p.x + 0.85 * distance * sin(angle),
      0.6 + 0.5 * distance,
      p.z + 0.85 * distance * cos(angle),
    );
    const framing = split || camera.aspect > 1.8 ? 0.16 : 0.125;
    target.set(
      p.x + 0.18 * sin(a),
      0.69 - framing * distance,
      p.z + 0.18 * cos(a),
    );
    camera.lookAt(target);
    return camera.position.distanceTo(me.root.position);
  }
  return {
    open,
    close,
    reset,
    tap,
    receive,
    release,
    frame,
    get playing() {
      return panel.open || voices.size > 0;
    },
    key: (i) => pressed[i],
    flight: (i) => flights[i],
    paw: (root, i) =>
      max(0, 1 - (performance.now() - (paws.get(root)?.[i] ?? -1000)) / 245),
  };
})();
