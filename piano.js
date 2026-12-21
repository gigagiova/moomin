// The keyboard stays on this device. Only note changes travel over the
// existing room connection, so a duet works even with both microphones off.
const piano = (() => {
  const panel = $("#piano"),
    board = $("#piano-register"),
    slider = $("#piano-slide"),
    sustain = $("#piano-sustain"),
    midiButton = $("#piano-midi"),
    status = $("#piano-status"),
    soundButton = $("#piano-sound");

  // Standard 88-key compass. Use the same positions for the physical
  // instrument, the overview strip and the touch keyboard.
  const lowest = 21,
    highest = 108;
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
  ];
  const pitchName = (n) => names[n % 12] + (Math.floor(n / 12) - 1);
  const notes = [];
  let whites = 0;
  for (let n = lowest; n <= highest; n++) {
    const black = names[n % 12].includes("♯");
    const x = whites + (black ? 0 : 0.5);
    if (!black) whites++;
    const el = document.createElement("i");
    el.style.left = (x * 100) / 52 + "%";
    if (black) el.className = "ebony";
    $("#piano-mini").append(el);
    notes.push({ n, x, black, el });
  }

  const fingers = new Map(),
    voices = new Map(),
    pedals = new Set(),
    paws = new WeakMap(),
    pointers = new Set(),
    flights = [];
  const pressed = new Int8Array(notes.length),
    controls = [];
  let base = 60,
    serial = 0;
  function refresh() {
    pressed.fill(0);
    for (const voice of voices.values()) {
      if (voice.held) continue;
      const i = voice.note - lowest;
      pressed[i] |= voice.id === null ? 1 : 2;
    }
    if (!panel.open) return;
    for (const [i, note] of notes.entries()) {
      note.el.classList.toggle("played", !!(pressed[i] & 1));
      note.el.classList.toggle("heard", !!(pressed[i] & 2));
    }
    for (const { n, el } of controls) {
      const flags = pressed[n - lowest];
      el.classList.toggle("played", !!(flags & 1));
      el.classList.toggle("heard", !!(flags & 2));
      el.classList.toggle("ringing", !!voices.get(":" + n)?.held);
      el.setAttribute("aria-pressed", String(!!flags));
    }
    sustain.setAttribute("aria-pressed", String(!!pedals.size));
  }
  function finish(key) {
    const v = voices.get(key);
    if (!v) return;
    voices.delete(key);
    clearTimeout(v.timer);
    v.damp?.();
    if (v.id === null) broadcast({ kind: "piano", note: v.note, down: false });
  }
  // Release the visible key immediately. Under the pedal the string keeps
  // ringing until a second note-off, or a fresh attack on the same note.
  function strike(id, note, down, velocity, held = false) {
    const local = id === null,
      key = (id ?? "") + ":" + note,
      voice = voices.get(key);
    if (!down) {
      if (!voice) return;
      if (held) {
        voice.held = true;
        if (local) broadcast({ kind: "piano", note, down: false, held: true });
      } else finish(key);
    } else {
      if (voice && !voice.held) return;
      if (voice) finish(key);
      if (voices.size >= 40) {
        const firstHeld = [...voices].find(([, v]) => v.held);
        finish(firstHeld?.[0] ?? voices.keys().next().value);
      }
      const now = performance.now(),
        player = local ? me : guests.get(id)?.model;
      if (player) {
        const hits = paws.get(player.root) || [-1000, -1000];
        hits[note < 60 ? 0 : 1] = now;
        paws.set(player.root, hits);
      }
      flights[serial++ % 3] = { time: now, key: note - lowest };
      const damp = valleySounds.pianoNote(note, local, velocity);
      const timer = setTimeout(() => {
        finish(key);
        refresh();
      }, 12000);
      voices.set(key, { id, note, damp, timer, held: false });
      if (local) broadcast({ kind: "piano", note, down: true, velocity });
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
      d.note < lowest ||
      d.note > highest ||
      typeof d.down !== "boolean" ||
      (d.held !== undefined && typeof d.held !== "boolean") ||
      (d.velocity !== undefined &&
        (!Number.isFinite(d.velocity) || d.velocity < 0 || d.velocity > 1))
    )
      return false;
    if (d.down) {
      const now = performance.now();
      if (!g.pianoBurst || now - g.pianoBurst.start >= 1000)
        g.pianoBurst = { start: now, count: 0 };
      if (++g.pianoBurst.count > 60) return false;
    }
    if (life.room === "lounge" && (!document.hidden || !d.down))
      strike(g.id, d.note, d.down, d.velocity, d.held);
    return true;
  }
  function pedal(id, on) {
    if (on) pedals.add(id);
    else pedals.delete(id);
    if (!pedals.size)
      for (const [key, v] of voices) if (v.id === null && v.held) finish(key);
    refresh();
  }
  sustain.onclick = () => pedal("touch", !pedals.has("touch"));

  function finger(id, note, velocity = 0.84) {
    const old = fingers.get(id);
    if (old === note) return;
    fingers.delete(id);
    if (old != null && ![...fingers.values()].includes(old))
      strike(null, old, false, undefined, !!pedals.size);
    if (note == null) return;
    if (context?.state !== "running" && effects.checked) resumeAudio();
    fingers.set(id, note);
    strike(null, note, true, velocity);
  }

  // Keep the familiar middle C on A. The lower octave is available on the
  // bottom row, with its sharps on the number row.
  const shortcuts = "Z2X3CV5B6N7MAWSEDFTGYHUJKOLP;'";
  const codes = Array.from(shortcuts, (c) =>
    c === ";"
      ? "Semicolon"
      : c === "'"
        ? "Quote"
        : /[0-9]/.test(c)
          ? "Digit" + c
          : "Key" + c,
  );
  function drawKeys(row, first, last) {
    row.replaceChildren();
    const start = notes[first - lowest].x - 0.5;
    const count = notes[last - lowest].x + 0.5 - start;
    row.style.setProperty("--whites", count);
    for (let n = first; n <= last; n++) {
      const { x, black } = notes[n - lowest];
      const key = document.createElement("button");
      key.type = "button";
      key.className = black ? "sharp" : "natural";
      key.style.left = ((x - start) * 100) / count + "%";
      key.dataset.note = String(n);
      const name = pitchName(n);
      key.setAttribute("aria-label", name.replace("♯", " sharp "));
      const label = document.createElement("span");
      label.textContent = n % 12 === 0 || n === lowest ? name : names[n % 12];
      key.append(label);
      const code = shortcuts[n - base + 12];
      if (code) {
        const hint = document.createElement("kbd");
        hint.textContent = code;
        key.setAttribute("aria-keyshortcuts", code);
        key.append(hint);
      }
      key.onclick = (e) => {
        if (e.detail !== 0) return;
        const id = Symbol();
        finger(id, n);
        setTimeout(() => finger(id, null), 250);
      };
      row.append(key);
      controls.push({ n, el: key });
    }
  }
  // Narrow phones get two stacked rows to preserve finger-sized keys. A
  // wide keyboard shows a third octave if there is enough room.
  let layout;
  function range(next) {
    const width = board.clientWidth || innerWidth;
    const stacked = width < 530 && innerHeight > innerWidth;
    const first = next === 36 ? lowest : next - 12;
    const last = Math.min(highest, next + (width >= 850 ? 24 : 12));
    const signature = [next, stacked, last].join();
    if (signature === layout) return;
    layout = signature;
    pointers.clear();
    // Let a pedalled chord ring through an octave change. A MIDI player's
    // hands stay on the same physical keys even when the screen rotates.
    for (const id of fingers.keys())
      if (typeof id !== "string" || !id.startsWith("midi:")) finger(id, null);
    base = next;
    controls.length = 0;
    board.classList.toggle("stacked", stacked);
    drawKeys($("#piano-bass"), first, stacked ? base : base - 1);
    drawKeys($("#piano-keys"), base, last);
    slider.value = String(base / 12 - 1);
    slider.setAttribute(
      "aria-valuetext",
      pitchName(first) + " to " + pitchName(last),
    );
    const selection = $("#piano-window");
    selection.style.left =
      ((notes[first - lowest].x - 0.5) * 100) / whites + "%";
    selection.style.right =
      ((whites - notes[last - lowest].x - 0.5) * 100) / whites + "%";
    $("#piano-lower").disabled = base === 36;
    $("#piano-higher").disabled = base === 96;
    $("#piano-octave").textContent = pitchName(base);
    refresh();
  }
  slider.oninput = () => range((Number(slider.value) + 1) * 12);
  $("#piano-lower").onclick = () => range(max(36, base - 12));
  $("#piano-higher").onclick = () => range(min(96, base + 12));
  new ResizeObserver(() => {
    if (panel.open) range(base);
  }).observe(board);

  function slide(e) {
    if (!pointers.has(e.pointerId)) return;
    const key = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-note]");
    if (!key || !board.contains(key)) return finger(e.pointerId, null);
    // Touch toward the front of a key to play forte. A pressure-sensitive
    // pen or MIDI controller can send its own velocity instead.
    const rect = key.getBoundingClientRect();
    const pressure =
      e.pointerType === "pen"
        ? e.pressure
        : (e.clientY - rect.top) / rect.height;
    finger(
      e.pointerId,
      Number(key.dataset.note),
      0.48 + 0.52 * clamp(pressure, 0, 1),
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
    if (!panel.open) return;
    const down = e.type === "keydown";
    if (down && (e.altKey || e.ctrlKey || e.metaKey)) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) pedal("space", down);
      return;
    }
    const i = codes.indexOf(e.code);
    if (i === -1 || base - 12 + i > highest) return;
    e.preventDefault();
    if (!e.repeat)
      finger(e.code, down ? base - 12 + i : null, e.shiftKey ? 1 : 0.84);
  }
  function allUp() {
    pointers.clear();
    pedals.clear();
    release(null);
  }
  window.addEventListener("keydown", keyboard);
  window.addEventListener("keyup", keyboard);
  window.addEventListener("blur", allUp);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) allUp();
  });

  // Web MIDI is optional and is never queried until this player's explicit
  // click. Only pitched notes go to friends, never device names or events.
  let midi = null,
    request = 0;
  midiButton.hidden = typeof navigator.requestMIDIAccess !== "function";
  function message(e) {
    if (!panel.open || document.hidden) return;
    const [byte, n, v] = e.data,
      type = byte & 0xf0;
    if (!Number.isInteger(n) || !Number.isInteger(v) || v < 0 || v > 127)
      return;
    const id = "midi:" + e.target.id + ":" + (byte % 16);
    if (type === 0xb0) {
      if (n === 64) pedal(id, v >= 64);
      if (n === 120 || n === 123) allUp();
    } else if (n >= lowest && n <= highest && (type === 0x80 || type === 0x90))
      finger(id + ":" + n, type === 0x90 && v ? n : null, v / 127);
  }
  function connectInputs() {
    let count = 0;
    for (const input of midi.inputs.values()) {
      if (input.state === "connected") {
        if (input.onmidimessage !== message) input.onmidimessage = message;
        count++;
      }
    }
    status.hidden = !!count;
    status.textContent = count ? "" : "Plug in a MIDI keyboard to play.";
    midiButton.setAttribute("aria-pressed", "true");
  }
  function disconnectMidi() {
    request++;
    if (midi) {
      midi.onstatechange = null;
      for (const input of midi.inputs.values()) input.onmidimessage = null;
      midi = null;
      allUp();
    }
    status.hidden = true;
    midiButton.disabled = false;
    midiButton.setAttribute("aria-pressed", "false");
  }
  midiButton.onclick = async () => {
    if (midi) return disconnectMidi();
    const ticket = ++request;
    midiButton.disabled = true;
    try {
      const access = await navigator.requestMIDIAccess();
      if (ticket !== request || !panel.open) return;
      midi = access;
      midi.onstatechange = (event) => {
        if (event.port.type !== "input") return;
        if (event.port.state === "disconnected") {
          event.port.onmidimessage = null;
          allUp();
        }
        connectInputs();
      };
      connectInputs();
    } catch {
      if (ticket !== request) return;
      status.hidden = false;
      status.textContent = "MIDI unavailable. You can still play on screen.";
    } finally {
      if (ticket === request) midiButton.disabled = false;
    }
  };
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
    refresh();
    if (effects.checked) resumeAudio();
    checkAudio();
    context?.addEventListener?.("statechange", checkAudio);
    document.body.classList.add("at-piano");
  }
  function close() {
    disconnectMidi();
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
    key: (i) => pressed[60 + i - lowest],
    notes,
    flight: (i) => flights[i],
    paw: (root, i) =>
      max(0, 1 - (performance.now() - (paws.get(root)?.[i] ?? -1000)) / 245),
  };
})();
