// Panel and gestures are local. Only a confirmed placement or a finished brush
// stroke reaches the valley. Keep both camera fingers out of the paint stroke.
const valleyEditor = (() => {
  const icons = {
    build: `<path fill="#f3bd76" d="M1 8 15 1 29 8 15 15Z"/><path fill="#cf8557" d="M1 8 15 15V29L1 22Z"/><path fill="#edaa65" d="M15 15 29 8V22L15 29Z"/><path fill="#99c86b" d="M1 8 15 1 29 8V13L15 20 1 13Z"/><path d="M1 8 15 15 29 8M15 15V20" fill="none"/><path d="M10 6 15 8 20 6" stroke="#fff4ba" fill="none"/>`,
    water: `<path d="M1 10Q5 6 10 10T20 10T29 10V24Q25 20 20 24T10 24T1 24Z" fill="#6ec7d4"/><path d="M5 15Q10 19 14 15M18 18Q22 15 25 16" stroke="#e0ffff" fill="none"/>`,
    fill: `<path fill="#e1a462" d="M3 15H27L25 24Q15 29 5 24Z"/><ellipse cx="15" cy="14" rx="13" ry="6" fill="#a2c561"/><path fill="#5f9a61" d="M15 15Q10 2 6 6Q5 12 15 15Q16 3 24 3Q25 10 15 15Z"/>`,
    move: `<path fill="#f3bf80" d="M7 22Q1 13 3 12c2-2 5 1 6 3L7 6c-.5-3 3-4 4-1l2 7-1-9c0-3 4-3 4 0l1 8 1-7c.5-3 4-2 4 1l-1 7 2-4c1-3 5-1 4 2l-3 9-5 5Z"/>
      <rect x="7" y="21" width="15" height="6" rx="2.7" fill="#df8472"/>
      <path d="M9 15q5-1 6 4m-4 5h1m4 0h1" fill="none"/>`,
    place: `<path d="M15 16Q2 17 2 7q12 0 13 9Z" fill="#83b870"/>
      <path d="M16 17q2-9 12-8-1 9-12 8Z" fill="#62a586"/>
      <path d="M15 18V7" fill="none"/>
      <path d="M12 5C8 0 24-1 19 5c7-1 6 8 0 5 3 6-7 6-7 0-5 5-10-6 0-5Z" fill="#fffbee"/>
      <circle cx="15" cy="7" r="3" fill="#ffc65e"/>
      <path d="m6 18 2 8q6 3 14 0l2-8" fill="#d77d59"/>
      <rect x="4" y="16" width="21" height="5" rx="2.5" fill="#ffa876"/>`,
    land: `<g transform="rotate(39 15 15)">
      <path d="M13 18V7h4v11" fill="#ecaf60"/>
      <path d="M9 2h12v2Q15 16 9 4Z" fill="#6ba68c"/><path d="M13 4h4l-2 2Z" fill="#fcf1d0"/>
      <path d="M7 15h16q1 10-8 13-9-3-8-13Z" fill="#9fc6cd"/>
      <path d="M15 16v7" fill="none"/><rect x="12" y="13" width="6" height="5" rx="2" fill="#ffc65c"/></g>`,
    paths: `<g transform="rotate(38 15 15)">
      <path d="M11 16Q16 1 19 0q5-1 2 7l-4 10" fill="#f9b561"/>
      <path d="M18 18Q16 31 5 28q2-1 2-5 0-7 6-7Z" fill="#e47768"/>
      <path d="M9 23q1-5 5-4" stroke="#ffe0bd" fill="none"/>
      <rect x="10" y="13" width="10" height="6" rx="2" fill="#92c8cb"/></g>`,
    compass: `<circle cx="15" cy="15" r="12" fill="#f5c168"/><circle cx="15" cy="15" r="9" fill="#fff8e4"/>
      <path d="M20 9l-3 8-7 4 3-8Z" fill="#db786b"/><path d="m10 21 3-8 4 4Z" fill="#599a81"/>`,
  };
  const lines = {
    undo: "M5 10h10a6 6 0 0 1 0 12h-2M9 4l-6 6 6 6",
    check: "m4 12 5 5L20 6",
    rotate: "M20 11a8 8 0 1 1-3-5.3L20 9m.2-6v6h-6",
    remove: "M5 7h14m-12 0 1 13h8l1-13M10 6V3h4v3m-4 5v5m4-5v5",
    close: "M6 6l12 12M6 18 18 6",
    plus: "M5 12h14M12 5v14",
    minus: "M5 12h14",
    search: "M16 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-2 5 6 6",
    raise: "M12 17V4M6 10l6-6 6 6M3 19q9-2 18 0",
    lower: "M12 4v12m-6-6 6 6 6-6M3 19q9 2 18 0",
    reset: "M3 11q4-3 9 0t9 0M3 16q4-3 9 0t9 0",
  };
  const tools = {
    move: "Move",
    place: "Place",
    build: "Build",
    land: "Land",
    paths: "Paths",
  };
  const places = {
    player: "Player",
    house: "Home",
    post: "Mailbox",
    garden: "Garden",
    lighthouse: "Lighthouse",
    coast: "Coast",
  };
  const materials = ["Original", "Grass", "Sand", "Path", "Stone"];
  // Baked with tests/render_catalog.py. Unlisted designs keep their icon.
  const thumbnails =
    "bench arbor fence lantern daisies tulips mushroom apple fir hydrangea fountain birdhouse picnic stepping pie cider posy taper bluepot pinkpot beacon loveseat kite snowfriend supper tart house lighthouse post garden apples honeycomb blooms clay shells wood silk fish snow berries".split(
      " ",
    );
  let atlas;
  const pointers = new Map();
  let panel,
    surface,
    dock,
    message,
    find,
    tray,
    top,
    sheet,
    menu,
    undo,
    focus,
    mode,
    brush,
    block,
    layer,
    radius,
    sizeButton,
    layerBar,
    paint,
    selection,
    before,
    drag,
    reason,
    displayTimer,
    busy,
    session = 0;
  const active = () => panel && !panel.hidden;
  const meta = () => worldEdit.kinds[selection?.kind] || {};
  function element(parent, tag, cls, label) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label) node.textContent = label;
    parent.append(node);
    return node;
  }
  function button(
    parent,
    title,
    action,
    icon = "",
    cls = "",
    iconOnly = false,
  ) {
    const b = element(parent, "button", cls);
    b.type = "button";
    if (icon) {
      if (icons[icon] || lines[icon]) {
        b.innerHTML = icons[icon]
          ? '<svg aria-hidden="true" class="ve-art" viewBox="-1 -1 32 32">' +
            icons[icon] +
            "</svg>"
          : '<svg aria-hidden="true" class="ve-line" viewBox="0 0 24 24"><path d="' +
            lines[icon] +
            '"/></svg>';
      } else
        element(b, "span", "ve-icon", icon).setAttribute("aria-hidden", "true");
    }
    if (iconOnly) {
      b.setAttribute("aria-label", title);
      b.title = title;
    } else element(b, "span", "", title);
    b.onclick = () => {
      if (!busy && !drag) action();
    };
    return b;
  }
  function thumbnail(button, kind) {
    const index = thumbnails.indexOf(kind);
    if (index < 0) return;
    if (!atlas) {
      atlas = new Image();
      atlas.onload = () => panel.classList.add("ve-illustrated");
      atlas.src = "art/valley-catalog.webp";
    }
    const icon = button.querySelector(".ve-icon");
    if (!icon) return;
    icon.classList.add("ve-model");
    icon.style.backgroundPosition =
      (100 * index) / (thumbnails.length - 1) + "% center";
  }
  function makeUI() {
    panel = element(document.body, "section");
    panel.id = "valley-editor";
    panel.hidden = true;
    panel.setAttribute("aria-label", "Shape the valley");
    surface = element(panel, "div");
    surface.id = "ve-surface";
    surface.tabIndex = -1;
    // Keep a fast brush stroke from swallowing the next toolbar tap.
    surface.addEventListener("touchstart", (e) => e.preventDefault(), {
      passive: false,
    });
    surface.onpointerdown = start;
    surface.onpointermove = move;
    surface.onpointerup = drop;
    surface.onpointercancel = surface.onlostpointercapture = (e) => {
      if (pointers.has(e.pointerId)) cancelDrag();
    };
    surface.oncontextmenu = (e) => e.preventDefault();
    surface.onwheel = (e) => {
      e.preventDefault();
      if (!busy && !drag)
        worldEdit.zoom(Math.exp(-clamp(e.deltaY, -240, 240) * 0.00165));
    };
    top = element(panel, "div", "ve-top");
    const go = button(top, "Go to", jump, "compass", "ve-card ve-go");
    go.setAttribute("aria-haspopup", "dialog");
    const actions = element(top, "div", "ve-actions ve-card");
    undo = button(actions, "Undo", undoMove, "undo", "", true);
    button(actions, "Done", finish, "check", "ve-green");
    const zoom = element(top, "div", "ve-zoom ve-card");
    button(zoom, "Zoom in", () => worldEdit.zoom(1.3), "plus", "", true);
    button(zoom, "Zoom out", () => worldEdit.zoom(1 / 1.3), "minus", "", true);
    dock = element(panel, "div", "ve-dock");
    const strip = element(dock, "div", "ve-strip");
    message = element(strip, "div", "ve-hint");
    message.setAttribute("role", "status");
    sizeButton = button(
      strip,
      "1 × 1",
      () => {
        radius = (radius + 1) % 3;
        controls();
        refresh();
      },
      "",
      "ve-card ve-size",
    );
    sizeButton.title = "Change brush size";
    layerBar = element(strip, "div", "ve-card ve-levels");
    find = button(strip, "Find space", findSpace, "search", "ve-card ve-find");
    const card = element(dock, "div", "ve-card ve-palette");
    tray = element(card, "div", "ve-tray");
    const toolsRow = element(card, "div", "ve-tools");
    for (const [key, name] of Object.entries(tools)) {
      const b = button(toolsRow, name, () => choose(key), key);
      b.dataset.tool = key;
      if (key === "place") b.setAttribute("aria-haspopup", "dialog");
    }
    sheet = element(panel, "div", "ve-shade");
    sheet.hidden = true;
    sheet.onclick = (e) => {
      if (e.target === sheet) dismiss();
    };
    menu = element(sheet, "section", "ve-card ve-menu");
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.setAttribute("aria-labelledby", "ve-heading");
  }
  function open() {
    if (active() || life.room || life.mode) return;
    if (!panel) makeUI();
    session++;
    busy = false;
    selection = before = drag = null;
    mode = "move";
    brush = "raise";
    block = 1;
    layer = null;
    radius = 0;
    paint = 3;
    panel.hidden = false;
    panel.inert = false;
    document.body.classList.add("editing-valley");
    worldEdit.open();
    surface.focus({ preventScroll: true });
    controls();
    refresh();
  }
  function placeCraft(kind) {
    if (!valleyPlots.state().bag?.items[kind] || life.room || life.mode) return;
    open();
    mode = "place";
    const p = valleyView.centre;
    selection = { kind, x: Math.round(p.x), z: Math.round(p.z), turn: 0 };
    controls();
    findSpace();
    refresh();
  }
  function close() {
    if (!active()) return;
    ++session;
    clearTimeout(displayTimer);
    cancelDrag();
    dismiss();
    busy = false;
    selection = before = null;
    panel.hidden = true;
    document.body.classList.remove("editing-valley");
    worldEdit.close();
  }
  function finish() {
    if (!changed()) return close();
    popup("Keep this change?");
    if (!reason)
      button(
        menu,
        "Place and finish",
        () => {
          dismiss();
          save(selection, true);
        },
        "check",
        "ve-green",
      );
    button(menu, "Keep editing", dismiss, "", "ve-cream");
    button(menu, "Discard and finish", close, "", "ve-red");
  }
  function popup(title) {
    cancelDrag();
    if (sheet.hidden) focus = document.activeElement;
    top.inert = dock.inert = surface.inert = true;
    sheet.hidden = false;
    menu.replaceChildren();
    const bar = element(menu, "div", "ve-heading");
    const heading = element(bar, "h2", "", title);
    heading.id = "ve-heading";
    heading.tabIndex = -1;
    button(bar, "Close", dismiss, "close", "ve-cream", true);
    heading.focus({ preventScroll: true });
  }
  function dismiss() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    menu.replaceChildren();
    top.inert = dock.inert = surface.inert = false;
    if (focus?.isConnected) focus.focus({ preventScroll: true });
    focus = null;
  }
  function jump() {
    popup("Go to");
    const list = element(menu, "div", "ve-destinations");
    const marks = {
      player: "🌼",
      house: "🏡",
      post: "📮",
      garden: "🌷",
      lighthouse: "🌊",
      coast: "🏝️",
    };
    for (const [id, title] of Object.entries(places)) {
      const b = button(
        list,
        title,
        () => {
          dismiss();
          worldEdit.jump(id);
          surface.focus({ preventScroll: true });
          if (!changed()) {
            if (id === "coast") {
              mode = "land";
              layer = null;
              brush = "fill";
              radius = 1;
              select(null);
            } else {
              mode = "move";
              select(id === "player" ? null : id);
            }
          }
        },
        marks[id],
        "ve-cream",
      );
      if (id === "player") b.classList.add("ve-player");
      thumbnail(b, id);
    }
    if (changed())
      element(menu, "p", "", "Tap a new square after moving the view.");
  }
  function catalog() {
    popup("Place in the valley");
    const list = element(menu, "div", "ve-list");
    for (const [kind, item] of Object.entries(worldEdit.kinds)) {
      if (!item.placeable) continue;
      const b = button(
        list,
        item.label,
        () => {
          dismiss();
          mode = "place";
          const box = surface.getBoundingClientRect();
          const p = worldEdit.pick(
            box.left + box.width * 0.5,
            box.top + box.height * 0.46,
          );
          if (!p) {
            mode = "move";
            select(null);
            return flash("Move the view over the valley first.", true);
          }
          before = null;
          selection = { kind, x: Math.round(p.x), z: Math.round(p.z), turn: 0 };
          surface.focus({ preventScroll: true });
          controls();
          refresh();
        },
        item.icon || "🌼",
        "ve-cream",
      );
      if (item.crafted && !valleyPlots.state().bag?.items[kind]) {
        b.disabled = true;
        b.title = "Make this in your backpack first";
      }
      thumbnail(b, kind);
      element(
        b,
        "small",
        "",
        b.disabled ? "Craft first" : item.w + " × " + item.d,
      ).setAttribute("aria-hidden", "true");
    }
  }
  function choose(key) {
    if (key === "place") return catalog();
    // A broad island brush shouldn't become a 25-block tower by accident.
    if (key === "build" && mode !== "build") radius = 0;
    mode = key;
    layer = null;
    select(null);
  }
  function select(id) {
    const object = id && worldEdit.get(id);
    before = object
      ? { id, kind: object.kind, x: object.x, z: object.z, turn: object.turn }
      : null;
    selection = before ? { ...before } : null;
    controls();
    refresh();
  }
  function controls() {
    clearTimeout(displayTimer);
    find.hidden = !selection;
    const building = mode === "build";
    valleyView.buildView(building, building ? layer : null);
    dock.classList.toggle("ve-building", building);
    layerBar.hidden = !building;
    sizeButton.hidden = !(building || mode === "land" || mode === "paths");
    const width = radius * 2 + 1;
    sizeButton.textContent = width + " × " + width;
    for (const b of panel.querySelectorAll("[data-tool]"))
      b.setAttribute("aria-pressed", String(b.dataset.tool === mode));
    tray.replaceChildren();
    tray.hidden = false;
    if (selection) {
      const cancel = button(
        tray,
        "Cancel placement",
        () => choose("move"),
        "close",
        "ve-cream",
        true,
      );
      cancel.title = "Cancel placement (Esc)";
      const b = button(tray, "Rotate", rotate, "rotate", "ve-cream");
      b.title = "Rotate 90° (R)";
      if (before && meta().removable)
        button(tray, "Remove", remove, "remove", "ve-red", true);
      const place = button(
        tray,
        "Place here",
        () => save(selection),
        "check",
        "ve-green",
      );
      place.id = "ve-place";
      place.setAttribute("aria-label", "Place here");
    } else if (mode === "land") {
      for (const [id, label] of [
        ["raise", "Raise"],
        ["lower", "Lower"],
        ["fill", "Fill"],
        ["water", "Water"],
        ["reset", "Reset"],
      ]) {
        const b = button(
          tray,
          label,
          () => {
            brush = id;
            controls();
            refresh();
          },
          id,
          "ve-option ve-earth",
        );
        b.setAttribute("aria-pressed", String(brush === id));
      }
    } else if (building) {
      layerBar.replaceChildren();
      function setLevel(change) {
        const { x, z } = valleyView.centre;
        const start =
          layer ?? voxels.layer(Math.round(x), Math.round(z), false);
        layer =
          change === 0
            ? layer === null
              ? min(worldPlan.limits.layers - 1, start)
              : null
            : clamp(start + change, 0, worldPlan.limits.layers - 1);
        controls();
        refresh();
      }
      button(layerBar, "Layer down", () => setLevel(-1), "minus", "", true);
      const pin = button(
        layerBar,
        layer === null ? "Auto" : "Layer " + (layer + 1),
        () => setLevel(0),
        "",
        "ve-layer",
      );
      pin.title =
        layer === null ? "Lock to this layer" : "Return to automatic stacking";
      button(layerBar, "Layer up", () => setLevel(1), "plus", "", true);
      for (const id of [1, 2, 3, 4, 0]) {
        const label = ["Erase", "Cedar", "Moss", "Pebble", "Rose"][id];
        const b = button(
          tray,
          label,
          () => {
            block = id;
            controls();
            refresh();
          },
          "",
          "ve-option",
        );
        b.prepend(element(b, "i", "ve-swatch ve-block-" + id));
        b.setAttribute("aria-pressed", String(block === id));
      }
    } else if (mode === "paths") {
      for (const id of [1, 2, 3, 4, 0]) {
        const b = button(
          tray,
          materials[id],
          () => {
            paint = id;
            controls();
            refresh();
          },
          "",
          "ve-option",
        );
        const swatch = element(b, "i", "ve-swatch ve-ink-" + id);
        b.prepend(swatch);
        b.setAttribute("aria-pressed", String(id === paint));
      }
    } else tray.hidden = true;
    surface.classList.toggle(
      "ve-brush",
      building || mode === "land" || mode === "paths",
    );
  }
  function changed() {
    return !!selection && (!before || !same(selection, before));
  }
  function same(a, b) {
    return (
      !!a &&
      a.kind === b.kind &&
      a.x === b.x &&
      a.z === b.z &&
      a.turn === b.turn
    );
  }
  function say(text, bad = false) {
    if (message.textContent !== text) message.textContent = text;
    message.classList.toggle("ve-bad", bad);
  }
  function flash(text, bad = false) {
    clearTimeout(displayTimer);
    say(text, bad);
    displayTimer = setTimeout(() => {
      if (active() && !busy && !drag) prompt();
    }, 2450);
  }
  function prompt() {
    if (reason) return say(reason, true);
    if (selection) {
      const { label, w, d } = meta();
      const dims = selection.turn % 2 ? d + " × " + w : w + " × " + d;
      return say(label + " · " + dims + (changed() ? "" : " · Tap a new spot"));
    }
    if (mode === "move") return say("Tap a piece to move it · Drag the map");
    const pan = navigator.maxTouchPoints
      ? " · Two fingers to pan"
      : " · Shift + drag to pan";
    if (mode === "paths") return say("Drag to paint" + pan);
    if (mode === "build")
      return say(
        layer === null
          ? block
            ? "Tap to stack"
            : "Remove top"
          : block
            ? "Build here"
            : "Erase here",
      );
    if (brush === "fill") return say("Drag to make land" + pan);
    if (brush === "water") return say("Drag to dig water" + pan);
    say(
      (brush === "reset"
        ? "Restore the original height"
        : "Drag to shape the land") + pan,
    );
  }
  function preview(edit = selection) {
    reason = worldEdit.preview(edit);
    if (edit?.kind && !changed()) reason = null;
    const ok = panel.querySelector("#ve-place");
    if (ok) ok.disabled = !!reason || !changed();
    prompt();
  }
  function refresh() {
    if (!active() || busy) return;
    if (before && !same(worldEdit.get(before.id), before)) {
      pointers.clear();
      drag = null;
      if (!sheet.hidden) dismiss();
      choose("move");
      return flash("Someone changed that piece. Select it again.", true);
    }
    undo.disabled = !worldEdit.canUndo || changed();
    preview(drag?.edit || selection);
  }
  function rotate() {
    if (!selection) return;
    selection.turn = (selection.turn + 1) % 4;
    selection.x = Math.round(selection.x);
    selection.z = Math.round(selection.z);
    refresh();
  }
  function findSpace() {
    if (!selection) return;
    const spot = worldEdit.findSpace(selection);
    if (!spot)
      return flash("No space nearby. Move the view and try again.", true);
    moveDraft(spot.x, spot.z);
  }
  function remove() {
    if (!before || !meta().removable) return;
    popup("Remove " + meta().label + "?");
    button(menu, "Keep it", dismiss, "", "ve-cream");
    button(
      menu,
      "Remove",
      () => {
        dismiss();
        save({ ...before, remove: true });
      },
      "remove",
      "ve-red",
    );
  }
  function undoMove() {
    if (!undo.disabled && !drag) save(null);
  }
  async function save(edit, finish = false) {
    if (busy) return;
    const token = session;
    busy = true;
    panel.inert = true;
    clearTimeout(displayTimer);
    say(edit ? "Saving…" : "Undoing…");
    let error;
    try {
      if (edit) await worldEdit.commit(edit);
      else await worldEdit.undo();
    } catch (e) {
      error = e.message || "Try that change again.";
    }
    if (token !== session) return;
    panel.inert = busy = false;
    if (!error && finish) return close();
    if (!error && selection) choose("move");
    else refresh();
    if (error) flash(error, true);
    else
      flash(
        !edit
          ? "Undone"
          : edit.remove
            ? "Removed"
            : edit.kind
              ? metaTitle(edit.kind) + " placed"
              : edit.tool === "block"
                ? edit.paint
                  ? "Built"
                  : "Erased"
                : "Done",
      );
  }
  function metaTitle(kind) {
    return worldEdit.kinds[kind]?.label || "Piece";
  }
  function moveDraft(x, z) {
    x = Math.round(x);
    z = Math.round(z);
    if (selection.x === x && selection.z === z) return;
    selection.x = x;
    selection.z = z;
    undo.disabled = !worldEdit.canUndo || changed();
    preview();
  }
  function cancelDrag() {
    pointers.clear();
    if (!drag) return;
    if (drag.prior) selection = drag.prior;
    drag = null;
    refresh();
  }
  function start(e) {
    if (busy || pointers.size >= 2 || !sheet.hidden) return;
    clearTimeout(displayTimer);
    prompt();
    const { pointerId: id, clientX: x, clientY: y } = e;
    surface.setPointerCapture?.(id);
    surface.focus({ preventScroll: true });
    pointers.set(id, e);
    if (pointers.size === 2) {
      if (drag?.prior) selection = drag.prior;
      drag = { pan: true };
      return refresh();
    }
    const p = worldEdit.pick(x, y);
    drag = { x, y, p };
    if (e.button !== 0 || !p || e.shiftKey) {
      drag.pan = true;
    } else if (mode === "land" || mode === "paths" || mode === "build") {
      drag.edit =
        mode === "build"
          ? { tool: "block", paint: block, layer, cells: [] }
          : mode === "land"
            ? { tool: brush, cells: [] }
            : { tool: "paint", paint, cells: [] };
      drag.visited = new Set();
      stroke(p);
    } else {
      if (p.id && !changed() && mode === "move") select(p.id);
      if (!selection) return;
      const { x: ox, z: oz, turn } = selection;
      const { w, d } = meta();
      // Drag from any part of the footprint without snatching its centre.
      if (
        (p.id === selection.id && selection.id && !changed()) ||
        (abs(p.x - ox) <= (turn % 2 ? d : w) * 0.5 &&
          abs(p.z - oz) <= (turn % 2 ? w : d) * 0.5)
      ) {
        drag.prior = { ...selection };
        drag.dx = p.x - ox;
        drag.dz = p.z - oz;
      }
    }
  }
  function stroke(p) {
    // Fill any gaps left by a quick swipe. Crossing the same square twice
    // in one stroke raises it only once and Undo restores the whole stroke.
    const { cells } = drag.edit;
    const [x, z] = drag.lastCell || [p.x, p.z];
    drag.lastCell = [p.x, p.z];
    const count = max(1, abs(x - p.x), abs(z - p.z));
    const previous = cells.length;
    line: for (let i = 1; i <= count; ++i) {
      const a = Math.round(x + ((p.x - x) * i) / count),
        b = Math.round(z + ((p.z - z) * i) / count);
      for (let u = a - radius; u <= a + radius; u++)
        for (let v = b - radius; v <= b + radius; v++) {
          if (cells.length >= worldPlan.limits.stroke) break line;
          const key = u + "," + v;
          if (drag.visited.has(key) || !inValley(u, v)) continue;
          drag.visited.add(key);
          cells.push([u, v]);
        }
    }
    if (previous !== cells.length) {
      preview(drag.edit);
      if (!reason)
        say(
          cells.length === worldPlan.limits.stroke
            ? "Lift to finish this stroke"
            : cells.length + " square" + (cells.length === 1 ? "" : "s"),
        );
    }
  }
  function move(e) {
    const last = pointers.get(e.pointerId);
    if (!last || !drag) return;
    pointers.set(e.pointerId, e);
    const x = e.clientX,
      y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = pointers.values();
      const other = a === e ? b : a;
      const span = (p) =>
        max(12, hypot(other.clientX - p.clientX, other.clientY - p.clientY));
      worldEdit.pan((x - last.clientX) / 2, (y - last.clientY) / 2);
      worldEdit.zoom(span(e) / span(last));
      return;
    }
    const p = worldEdit.pick(x, y);
    if (drag.edit) {
      if (p) stroke(p);
    } else if (drag.prior) {
      if (p && (drag.moving || hypot(drag.x - x, drag.y - y) > 5)) {
        drag.moving = true;
        moveDraft(p.x - drag.dx, p.z - drag.dz);
      }
    } else if (drag.pan || hypot(drag.x - x, drag.y - y) > 6) {
      const origin = drag.pan ? last : { clientX: drag.x, clientY: drag.y };
      drag.pan = true;
      worldEdit.pan(x - origin.clientX, y - origin.clientY);
    }
  }
  function drop(e) {
    if (!pointers.has(e.pointerId) || !drag) return;
    move(e);
    pointers.delete(e.pointerId);
    if (pointers.size) return;
    const action = drag;
    drag = null;
    if (action.edit) {
      const error = reason;
      if (!error) return save(action.edit);
      refresh();
      return flash(error, true);
    }
    if (!action.pan && !action.prior && selection && action.p)
      moveDraft(action.p.x, action.p.z);
  }
  function key(e) {
    if (!active() || $("dialog[open]")) return;
    if ((e.metaKey || e.ctrlKey) && e.code !== "KeyZ") return;
    e.stopImmediatePropagation();
    if (e.type === "keyup" || busy) return;
    if (e.code === "Escape" && !e.repeat) {
      if (!sheet.hidden) return dismiss();
      if (drag) return cancelDrag();
      if (selection || mode !== "move") return choose("move");
      return close();
    }
    if (!sheet.hidden || drag) return;
    const dir = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[e.code];
    if (dir) {
      e.preventDefault();
      if (selection) moveDraft(selection.x + dir[0], selection.z + dir[1]);
      else worldEdit.pan(-40 * dir[0], -40 * dir[1]);
    } else if (!e.repeat) {
      if (e.code === "KeyR") rotate();
      if (e.code === "KeyZ" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        undoMove();
      }
      if (e.code === "Delete" || e.code === "Backspace") remove();
      if (
        (e.code === "Enter" || e.code === "Space") &&
        !e.target.closest?.("button")
      ) {
        e.preventDefault();
        const ok = panel.querySelector("#ve-place");
        if (ok && !ok.disabled) ok.click();
      }
      if (e.code === "Equal" || e.code === "Minus")
        worldEdit.zoom(e.code === "Equal" ? 1.25 : 0.8);
    }
  }
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  for (const name of ["resize", "blur", "visibilitychange"])
    window.addEventListener(name, () => {
      if (active()) cancelDrag();
    });
  return {
    open,
    placeCraft,
    artPosition: (kind) =>
      (100 * thumbnails.indexOf(kind)) / (thumbnails.length - 1) + "% center",
    close,
    reset: close,
    refresh,
    get active() {
      return !!active();
    },
  };
})();
