// Piece positions and sizes are fractions of a page, independent of the device.
const scrapbook = (() => {
  const width = 800,
    height = 1000;
  const papers = [
    ["Honey", "#fff3d3", "#a8713c", "#e79a56"],
    ["Fern", "#e2f2da", "#477458", "#68aa8c"],
    ["Rose", "#ffe4df", "#97535b", "#e78280"],
    ["Lake", "#dceff6", "#416b88", "#65a5b8"],
    ["Lilac", "#efe4fa", "#7d5b89", "#b487bb"],
    ["Ivory", "#fffdf1", "#877259", "#d6ba76"],
  ];
  const paths = {
    back: "M14 5l-7 7 7 7",
    next: "M10 5l7 7-7 7",
    undo: "M8 4L3 9l5 5M3 9h11a6 6 0 0 1 0 12h-2",
    add: "M12 5v14M5 12h14",
    photo: "M18 11v9H3V5h9M3 16l5-5 5 5 2-2 3 3M18 2v7M14.5 5.5h7",
    paper: "M4 3h16v13l-5 5H4zM15 21v-5h5M8 8h8M8 12h4",
    front: "M4 10v10h10v-4M4 10h4M9 4h11v11H9z",
    edit: "M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4",
    remove: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
    check: "M4 12l5 5L20 6",
    close: "M6 6l12 12M6 18L18 6",
  };
  const blank = () => ({ title: "", paper: 0, pieces: [] });
  const bound = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const serif = '"Caprasimo", Georgia, serif';
  const rounded = '"Nunito", system-ui, sans-serif';
  let active, refreshShared;

  function ellipse(c, x, y, rx, ry, angle, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    c.fill();
  }
  function flower(c, x, y, r) {
    c.save();
    c.translate(x, y);
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      ellipse(c, 0, -r * 0.55, r * 0.33, r * 0.51, 0, "#ca956344");
      ellipse(c, 0, -r * 0.62, r * 0.29, r * 0.48, 0, "#fffdf3");
    }
    ellipse(c, 0, 0, r * 0.39, r * 0.39, 0, "#eba23c");
    ellipse(c, -r * 0.08, -r * 0.1, r * 0.17, r * 0.15, 0, "#ffe483");
    c.restore();
  }
  function paper(c, page, index) {
    const [, base, ink, accent] = papers[page.paper];
    c.fillStyle = base;
    c.fillRect(0, 0, width, height);
    const shade = c.createLinearGradient(0, 0, width, 0);
    shade.addColorStop(0, "#c18a5140");
    shade.addColorStop(0.065, "#fffcf044");
    shade.addColorStop(0.87, "#fff8e400");
    shade.addColorStop(1, "#eab9841c");
    c.fillStyle = shade;
    c.fillRect(0, 0, width, height);
    c.fillStyle = ink + "20";
    for (let y = 42; y < height - 34; y += 26)
      for (let x = 45; x < width - 30; x += 26) c.fillRect(x, y, 2, 2);
    c.save();
    c.strokeStyle = ink + "61";
    c.lineWidth = 2.3;
    c.setLineDash([6, 8]);
    c.beginPath();
    c.roundRect(24, 22, width - 48, height - 46, 23);
    c.stroke();
    c.restore();
    for (const dir of [-1, 1]) {
      c.save();
      c.translate(dir < 0 ? 62 : width - 62, 59);
      c.scale(-dir, 1);
      ellipse(c, 10, 17, 11, 29, -0.42, "#78a884");
      ellipse(c, 26, -3, 25, 10, -0.44, "#488168");
      ellipse(c, 37, 8, 7.5, 7.5, 0, accent);
      flower(c, 0, 0, 26);
      c.restore();
    }
    c.fillStyle = base;
    c.fillRect(width / 2 - 61, height - 47, 122, 40);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "900 22px " + rounded;
    c.fillStyle = ink;
    c.fillText(String(index + 1), width / 2, height - 30);
    for (const sx of [-1, 1]) {
      ellipse(c, width / 2 + sx * 36, height - 30, 4, 4, 0, accent);
      ellipse(c, width / 2 + sx * 49, height - 30, 2, 2, 0, accent);
    }
    if (!page.title) return 36;
    const label = typeset(c, page, page.title, 526, 103, 43, serif, "400");
    const start = 40 + label.step / 2;
    paintText(c, label, width / 2, start, "#315449");
    return Math.max(92, start + label.step * (label.lines.length - 0.34));
  }

  // Wrap at word boundaries, also splitting strings without spaces. Keep every
  // line on its print, even for long handwritten captions.
  const layouts = new WeakMap();
  function typeset(c, item, text, boxWidth, boxHeight, maximum, font, weight) {
    // Position changes every frame while dragging. The words normally don't.
    const cached = layouts.get(item);
    if (cached?.text === text) return cached;
    for (let size = maximum; size >= 1; size--) {
      const style = weight + " " + size + "px " + font;
      c.font = style;
      const lines = [];
      for (const row of text.trim().split(/\r?\n/)) {
        let line = "";
        for (const word of row.split(/\s+/)) {
          const together = line ? line + " " + word : word;
          if (c.measureText(together).width <= boxWidth) {
            line = together;
            continue;
          }
          if (line) lines.push(line);
          line = "";
          for (const ch of word) {
            if (line && c.measureText(line + ch).width > boxWidth) {
              lines.push(line);
              line = "";
            }
            line += ch;
          }
        }
        lines.push(line);
      }
      const step = Math.min(size * 1.24, boxHeight / lines.length);
      if (lines.length * size * 1.24 <= boxHeight || size === 1) {
        const layout = { style, lines, step, text };
        if (document.fonts?.status === "loaded") layouts.set(item, layout);
        return layout;
      }
    }
  }
  function paintText(c, layout, x, y, color) {
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = layout.style;
    layout.lines.forEach((s, i) => c.fillText(s, x, y + i * layout.step));
  }

  function bounds(c, piece, image, top) {
    const ratio = image.naturalWidth / image.naturalHeight;
    const imageW = Math.min(372, 500 * ratio),
      imageH = imageW / ratio;
    const label = piece.caption.trim()
      ? typeset(c, piece, piece.caption, 364, 158, 24, rounded, "800")
      : null;
    const w = 400,
      h = 38 + imageH + (label ? label.lines.length * label.step + 7 : 0);
    const angle = radians(piece.angle),
      sinA = Math.abs(Math.sin(angle)),
      cosA = Math.abs(Math.cos(angle));
    const rw = w * cosA + h * sinA,
      rh = w * sinA + h * cosA;
    const scale = Math.min(
      (piece.w * width) / w,
      (width - 48) / rw,
      (height - 60 - top) / rh,
    );
    const dx = (rw * scale) / 2,
      dy = (rh * scale) / 2;
    return {
      imageW,
      imageH,
      label,
      w,
      h,
      angle,
      scale,
      x: bound(piece.x * width, 24 + dx, width - 24 - dx),
      y: bound(piece.y * height, top + dy, height - 60 - dy),
    };
  }
  function print(c, rect, image, idx, selected) {
    const { w, h, imageW, imageH, angle, scale, x, y, label } = rect;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    c.save();
    const px = (scale * c.canvas.width) / width;
    c.shadowBlur = 10 * px;
    c.shadowOffsetY = 6 * px;
    c.shadowColor = "#70391f4d";
    c.fillStyle = "#fffef6";
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 7);
    c.fill();
    c.restore();
    c.drawImage(image, -imageW / 2, -h / 2 + 14, imageW, imageH);
    if (label)
      paintText(c, label, 0, -h / 2 + imageH + 24 + label.step / 2, "#5d4940");
    // Tinted paper tape with clipped edges and a hand-stamped dot pattern.
    c.save();
    c.translate(-3, -h / 2 + 2);
    c.rotate(idx % 2 ? 0.08 : -0.057);
    c.fillStyle = ["#e78f81db", "#6baa8cdb", "#efbb57db", "#7ca9c8db"][idx % 4];
    c.beginPath();
    c.moveTo(-62, -14);
    c.lineTo(63, -14);
    c.lineTo(59, 0);
    c.lineTo(63, 14);
    c.lineTo(-64, 14);
    c.lineTo(-60, 0);
    c.fill();
    for (let i = -51; i <= 52; i += 13)
      ellipse(c, i, i % 2 ? 4 : -4, 2.8, 2.8, 0, "#fff9e2b8");
    c.restore();
    if (selected) {
      const offset = 6 / scale;
      c.strokeStyle = "#266b56";
      c.lineWidth = 4 / scale;
      c.setLineDash([9 / scale, 7 / scale]);
      c.strokeRect(
        -w / 2 - offset,
        -h / 2 - offset,
        w + 2 * offset,
        h + 2 * offset,
      );
    }
    c.restore();
  }
  function prepare(canvas, page, index) {
    const c = canvas.getContext("2d");
    c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    c.imageSmoothingQuality = "high";
    return { c, top: paper(c, page, index) };
  }
  function compose(canvas, page, index, imgs, selected = -1) {
    const { c, top } = prepare(canvas, page, index);
    return page.pieces.map((piece, i) => {
      const img = imgs.get(piece.id);
      if (!img) return null;
      const r = bounds(c, piece, img, top);
      print(c, r, img, i, i === selected);
      return r;
    });
  }
  async function load(id) {
    const src = await diary.photo(id);
    if (!src) return null;
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }
  async function readyFonts() {
    const fonts = document.fonts;
    if (fonts)
      await Promise.all([
        fonts.load("400 40px Caprasimo"),
        fonts.load("800 24px Nunito"),
      ]);
  }
  const hasPhoto = (id) =>
    diary.items.some((p) => p.id === id && p.kind === "photo");
  async function pictures(page, current, cancelled) {
    await readyFonts();
    const result = new Map();
    for (const id of new Set(page.pieces.map((p) => p.id))) {
      if (cancelled()) break;
      if (!hasPhoto(id)) continue;
      result.set(id, current.get(id) || (await load(id)));
    }
    return result;
  }
  function element(parent, tag, cls = "", label = "") {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (label) e.textContent = label;
    if (parent) parent.append(e);
    return e;
  }
  function button(parent, label, fn, icon = "", cls = "", iconOnly = false) {
    const el = element(parent, "button", cls);
    el.type = "button";
    el.onclick = fn;
    if (icon) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      const path = document.createElementNS(svg.namespaceURI, "path");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      path.setAttribute("d", paths[icon]);
      svg.append(path);
      el.append(svg);
    }
    if (iconOnly) {
      el.setAttribute("aria-label", label);
      el.title = label;
    } else element(el, "span", "", label);
    return el;
  }

  function reset() {
    if (!active) return;
    active.close();
    active.remove();
    active = null;
    refreshShared = null;
  }

  function open(onBack) {
    reset();
    resetInput();
    const source = diary.decor.scrapbook;
    let pages = source?.pages?.length ? clone(source.pages) : [blank()];
    let revision = source?.revision || 0,
      saved = JSON.stringify(pages);
    let index = 0,
      selected = -1,
      picturesById = new Map(),
      rects = [],
      pending = 0;
    let curtain,
      modal,
      returnFocus,
      busy = false,
      drag = null;
    const history = [];
    const page = () => pages[index];
    const dirty = () => saved !== JSON.stringify(pages);
    const total = () => pages.reduce((n, p) => n + p.pieces.length, 0);

    const dialog = (active = element(document.body, "dialog"));
    dialog.id = "scrapbook";
    dialog.setAttribute("aria-label", "Our scrapbook");
    const main = element(dialog, "div", "sb-main");
    const header = element(main, "div", "sb-header");
    button(header, "Back to photos", leave, "back", "sb-round", true);
    const heading = element(header, "div", "sb-heading");
    element(heading, "h2", "", "Our scrapbook");
    const status = element(heading, "div", "sb-status");
    status.setAttribute("aria-live", "polite");
    const saveButton = button(
      header,
      "Save",
      () => save(false),
      "check",
      "sb-green",
    );
    const stage = element(main, "div", "sb-stage");
    const leaf = element(stage, "div", "sb-leaf");
    const canvas = element(leaf, "canvas");
    canvas.width = 960;
    canvas.height = 1200;
    canvas.tabIndex = 0;
    const rings = element(leaf, "div", "sb-rings");
    for (let i = 0; i < 5; i++) element(rings, "i");
    const invitation = element(leaf, "div", "sb-invitation");
    const stamp = element(invitation, "div", "sb-stamp");
    element(stamp, "i");
    element(invitation, "strong", "", "A page of your own");
    button(invitation, "Choose a photo", pick, "photo", "sb-green");
    const warning = element(main, "div", "sb-error");
    warning.setAttribute("role", "alert");
    warning.hidden = true;
    const nav = element(main, "div", "sb-nav");
    const undo = button(
      nav,
      "Undo",
      () => {
        const snapshot = history.pop();
        pages = JSON.parse(snapshot.pages);
        index = snapshot.index;
        refresh();
      },
      "undo",
      "sb-round",
      true,
    );
    const prev = button(
      nav,
      "Previous page",
      () => {
        index--;
        refresh();
      },
      "back",
      "sb-round",
      true,
    );
    const counter = element(nav, "span", "sb-counter");
    const next = button(
      nav,
      "Next page",
      () => {
        index++;
        refresh();
      },
      "next",
      "sb-round",
      true,
    );
    const add = button(
      nav,
      "New page",
      () => {
        remember();
        pages.splice(++index, 0, blank());
        refresh();
      },
      "add",
      "sb-cream",
    );
    const toolbar = element(main, "div", "sb-toolbar");

    // Saving triggers a household refresh before saveBook returns. Wait for
    // that promise, or the end of a gesture, before accepting a new revision.
    let warnedRevision = 0;
    function receive() {
      if (busy || active !== dialog) return;
      const current = diary.decor.scrapbook;
      if (!current || current.revision <= revision) return;
      if (dirty()) {
        status.textContent = "New version available";
        if (warnedRevision !== current.revision) {
          warnedRevision = current.revision;
          warn(
            "The book changed. Your edits are still here. Reopen to see the new version.",
          );
        }
        return;
      }
      if (curtain || drag || toolbar.querySelector("input:active")) return;
      pages = current.pages.length ? clone(current.pages) : [blank()];
      revision = current.revision;
      saved = JSON.stringify(pages);
      index = Math.min(index, pages.length - 1);
      history.length = 0;
      refresh();
    }
    refreshShared = receive;
    toolbar.onpointerup = toolbar.onpointercancel = () =>
      queueMicrotask(receive);

    function remember() {
      const snapshot = JSON.stringify(pages);
      if (history.at(-1)?.pages === snapshot) return;
      history.push({ pages: snapshot, index });
      if (history.length > 25) history.shift();
    }
    function sync() {
      const modified = dirty();
      undo.disabled = !history.length;
      saveButton.disabled = !modified;
      counter.textContent = index + 1 + " / " + pages.length;
      prev.disabled = !index;
      next.disabled = index === pages.length - 1;
      add.disabled = pages.length >= 48;
      const behind = diary.decor.scrapbook?.revision > revision;
      status.textContent =
        modified && behind
          ? "New version available"
          : modified
            ? "Unsaved changes"
            : diary.shared
              ? "Shared with this valley"
              : "Only on this walk";
      if (behind && !modified) queueMicrotask(receive);
    }
    function draw() {
      rects = compose(canvas, page(), index, picturesById, selected);
      invitation.hidden = page().pieces.length > 0;
      canvas.setAttribute(
        "aria-label",
        "Page " +
          (index + 1) +
          (page().title ? ", " + page().title : "") +
          ". " +
          page().pieces.length +
          " photos. " +
          (selected < 0
            ? "Use Layers to select a photo."
            : "Use arrow keys to move the photo."),
      );
    }
    async function refresh(selection = -1) {
      const turn = ++pending;
      warning.hidden = true;
      selected = selection;
      drag = null;
      sync();
      draw();
      tools();
      try {
        const cancelled = () => turn !== pending || dialog !== active;
        const loaded = await pictures(page(), picturesById, cancelled);
        if (cancelled()) return;
        picturesById = loaded;
        draw();
        if (rects.some((r) => !r))
          warn("A photo is missing. Remove it in Layers.");
      } catch {
        if (turn === pending && dialog === active)
          warn("A photo didn’t load. Tap to retry.", true);
      }
    }
    function warn(message, retry = false) {
      warning.textContent = message;
      warning.hidden = false;
      warning.onclick = () => {
        warning.hidden = true;
        if (retry) refresh();
      };
    }
    function dismiss() {
      if (busy || !curtain) return;
      curtain.remove();
      modal = curtain = null;
      main.inert = false;
      main.removeAttribute("aria-hidden");
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      queueMicrotask(receive);
    }
    function panel(title) {
      dismiss();
      returnFocus = document.activeElement;
      main.inert = true;
      curtain = element(dialog, "div", "sb-curtain");
      curtain.onclick = (e) => {
        if (e.target === curtain) dismiss();
      };
      modal = element(curtain, "section", "sb-sheet");
      modal.setAttribute("aria-label", title);
      const top = element(modal, "div", "sb-sheet-top");
      element(top, "h3", "", title);
      const close = button(top, "Close", dismiss, "close", "sb-round", true);
      close.focus({ preventScroll: true });
      main.setAttribute("aria-hidden", "true");
      const msg = element(modal, "div", "sb-feedback");
      msg.setAttribute("role", "status");
      return modal;
    }
    function feedback(message, error = false) {
      const msg = modal.querySelector(".sb-feedback");
      msg.classList.toggle("sb-failed", error);
      msg.textContent = message;
    }
    function lock(value) {
      busy = value;
      dialog.setAttribute("aria-busy", String(value));
      (modal || main).inert = value;
    }
    function finish() {
      reset();
      onBack?.();
    }
    function leave() {
      if (busy) return;
      if (curtain) {
        dismiss();
        return;
      }
      if (!dirty()) {
        finish();
        return;
      }
      panel("Keep your edits?");
      element(
        modal,
        "p",
        "",
        diary.shared
          ? "Save these pages for everyone in this valley."
          : "In a quick room, saved pages last only for this walk.",
      );
      button(modal, "Save and return", () => save(true), "check", "sb-green");
      button(modal, "Keep editing", dismiss, "edit", "sb-cream");
      button(modal, "Discard edits", finish, "", "sb-red");
    }
    async function save(andReturn) {
      if (busy) return;
      lock(true);
      status.textContent = "Saving…";
      if (modal) feedback("Saving…");
      try {
        revision = await diary.saveBook(clone(pages), revision);
        if (active !== dialog) return;
        saved = JSON.stringify(pages);
        lock(false);
        sync();
        warning.hidden = true;
        if (andReturn) finish();
      } catch (err) {
        if (active !== dialog) return;
        lock(false);
        sync();
        const text = err.message || "Your pages couldn’t be saved. Try again.";
        if (modal) feedback(text, true);
        else warn(text);
      }
    }
    function field(label, obj, key, limit) {
      const wrap = element(modal, "label", "sb-field", label);
      const input = element(wrap, limit > 100 ? "textarea" : "input");
      input.maxLength = limit;
      input.placeholder =
        limit > 100 ? "A little story about this photo…" : "A day to remember";
      input.value = obj[key];
      let changed = false;
      input.oninput = () => {
        if (!changed) remember();
        changed = true;
        obj[key] = input.value;
        sync();
        draw();
      };
      return input;
    }
    function editPage() {
      panel("Edit page " + (index + 1));
      const title = field("Page title", page(), "title", 100);
      title.onkeydown = (e) => {
        if (e.key === "Enter") dismiss();
      };
      const palette = element(modal, "div", "sb-papers");
      for (const [i, [name, color, ink]] of papers.entries()) {
        const swatch = button(
          palette,
          name,
          () => {
            if (page().paper === i) return;
            remember();
            page().paper = i;
            for (const s of palette.children)
              s.setAttribute("aria-pressed", String(s === swatch));
            sync();
            draw();
          },
          "check",
          "",
          true,
        );
        swatch.style.backgroundColor = color;
        swatch.style.color = ink;
        swatch.setAttribute("aria-pressed", String(i === page().paper));
      }
      function move(delta) {
        remember();
        const [p] = pages.splice(index, 1);
        index += delta;
        pages.splice(index, 0, p);
        dismiss();
        refresh();
      }
      if (pages.length > 1) {
        const row = element(modal, "div", "sb-row");
        button(
          row,
          "Move earlier",
          () => move(-1),
          "back",
          "sb-cream",
        ).disabled = !index;
        button(row, "Move later", () => move(1), "next", "sb-cream").disabled =
          index === pages.length - 1;
      }
      button(modal, "Done", dismiss, "check", "sb-green");
      button(
        modal,
        "Remove page",
        () => {
          panel("Remove page " + (index + 1) + "?");
          element(modal, "p", "", "All the photos stay in your album.");
          button(modal, "Keep page", dismiss, "", "sb-green");
          button(
            modal,
            "Remove page",
            () => {
              remember();
              pages.splice(index, 1);
              if (!pages.length) pages = [blank()];
              index = Math.min(index, pages.length - 1);
              dismiss();
              refresh();
            },
            "remove",
            "sb-red",
          );
        },
        "remove",
        "sb-red",
      );
    }
    function addPrint(item) {
      const n = page().pieces.length;
      remember();
      const p = {
        id: item.id,
        x: n ? [0.33, 0.65, 0.38, 0.62][n % 4] : 0.5,
        y: n ? [0.32, 0.68, 0.41, 0.59][n % 4] : 0.46,
        w: n ? 0.46 : 0.6,
        angle: [-5, 5, 3, -3][n % 4],
        caption: (item.text || "").slice(0, 500),
      };
      page().pieces.push(p);
      dismiss();
      refresh(n);
    }
    function preview(url) {
      const sheet = panel("A little memory");
      const { img, caption, date } = activities.photoFields(sheet, url);
      button(
        sheet,
        diary.shared ? "Share and add to page" : "Add to page",
        async () => {
          if (busy || !date.reportValidity()) return;
          lock(true);
          feedback("Adding your photo…");
          try {
            const text = caption.value.trim();
            const { id } = await diary.write(
              "photo",
              text,
              "Photo album",
              img.src,
              date.value,
            );
            if (active !== dialog) return;
            lock(false);
            valleySounds.chime();
            addPrint({ id, text });
          } catch (e) {
            if (active !== dialog) return;
            lock(false);
            feedback(e.message || "Try adding that photo again.", true);
          }
        },
        "check",
        "sb-green",
      );
      button(sheet, "Back to pictures", pick, "back", "sb-cream");
    }
    function pick() {
      const sheet = panel("Choose a photo");
      if (page().pieces.length >= 10 || total() >= 100) {
        element(
          sheet,
          "p",
          "",
          total() >= 100
            ? "The book holds 100 photos. Remove a piece to add another."
            : "Ten photos fill a page. Add a new page for more.",
        );
        return;
      }
      const photos = diary.items.filter((item) => item.kind === "photo");
      const current = () => active === dialog && modal === sheet;
      const fromPhone = activities.choosePhoto(
        sheet,
        "From this device",
        (url) => {
          if (current()) preview(url);
        },
        null,
        (e) => {
          if (current()) feedback(e.message, true);
        },
      );
      fromPhone.classList.add("sb-green");
      if (!photos.length) return;
      const grid = element(sheet, "div", "sb-picker");
      let offset = 0;
      const row = element(sheet, "div", "sb-row");
      row.hidden = photos.length <= 6;
      const previous = button(
        row,
        "Newer",
        () => fill(offset - 6),
        "back",
        "sb-cream",
      );
      const more = button(
        row,
        "Older",
        () => fill(offset + 6),
        "next",
        "sb-cream",
      );
      async function fill(start) {
        offset = start;
        grid.replaceChildren();
        previous.disabled = !offset;
        more.disabled = offset + 6 >= photos.length;
        const cancelled = () =>
          active !== dialog || modal !== sheet || offset !== start;
        for (const item of photos.slice(offset, offset + 6)) {
          if (cancelled()) return;
          const date = new Date(
            item.memoryDate ? item.memoryDate + "T12:00:00" : item.created,
          );
          const label =
            item.text ||
            date.toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
          const cell = button(grid, label, () => addPrint(item));
          const img = element(null, "img");
          img.alt = "";
          cell.prepend(img);
          cell.disabled = true;
          // Keep requests bounded on phones and stop loading when the picker closes.
          try {
            const src = await diary.photo(item.id);
            if (cancelled()) return;
            if (!src) throw new Error();
            img.src = src;
            cell.disabled = false;
          } catch {
            if (cancelled()) return;
            feedback(
              "A photo didn’t load. Reopen this list to try again.",
              true,
            );
          }
        }
      }
      fill(0);
    }
    function layers() {
      panel("Photo layers");
      const list = element(modal, "div", "sb-layers");
      for (let i = page().pieces.length - 1; i >= 0; i--) {
        const p = page().pieces[i],
          img = picturesById.get(p.id);
        const row = button(
          list,
          p.caption || "Photo " + (i + 1),
          () => {
            dismiss();
            select(i);
            canvas.focus({ preventScroll: true });
          },
          "",
          "sb-cream",
        );
        if (img) row.prepend(img.cloneNode());
      }
    }
    function select(i) {
      if (selected === i) return;
      selected = i;
      draw();
      tools();
    }
    function tools() {
      toolbar.replaceChildren();
      if (selected < 0) {
        element(
          toolbar,
          "div",
          "sb-hint",
          page().pieces.length
            ? "Tap a photo to edit. Drag to move it."
            : "Choose a photo, then drag it into place.",
        );
        const row = element(toolbar, "div", "sb-actions");
        button(row, "Add photo", pick, "photo", "sb-green");
        button(row, "Edit page", editPage, "paper");
        button(row, "Layers", layers, "front").disabled = !page().pieces.length;
        return;
      }
      const piece = page().pieces[selected];
      const sliders = element(toolbar, "div", "sb-sliders");
      function slider(label, key, min, max, unit, factor) {
        const box = element(sliders, "label", "", label);
        const out = element(box, "span");
        const input = element(box, "input");
        input.type = "range";
        input.min = min;
        input.max = max;
        input.value = Math.round(piece[key] * factor);
        input.setAttribute("aria-label", label);
        out.textContent = input.value + unit;
        let editing = false;
        input.oninput = () => {
          if (!editing) remember();
          editing = true;
          piece[key] = Number(input.value) / factor;
          out.textContent = input.value + unit;
          draw();
          sync();
        };
        input.onchange = () => {
          editing = false;
        };
      }
      slider("Size", "w", 10, 100, "%", 100);
      slider("Rotate", "angle", -180, 180, "°", 1);
      const row = element(toolbar, "div", "sb-actions");
      button(
        row,
        "Caption",
        () => {
          panel("Photo caption");
          const input = field("Caption", piece, "caption", 500);
          button(modal, "Done", dismiss, "check", "sb-green");
          input.focus();
        },
        "edit",
      );
      button(
        row,
        "To front",
        () => {
          remember();
          const pieces = page().pieces;
          pieces.push(...pieces.splice(selected, 1));
          select(pieces.length - 1);
          sync();
        },
        "front",
      ).disabled = selected === page().pieces.length - 1;
      button(
        row,
        "Remove",
        () => {
          remember();
          page().pieces.splice(selected, 1);
          refresh();
        },
        "remove",
        "sb-red",
      );
      button(row, "Done", () => select(-1), "check", "sb-green");
    }

    function point(e) {
      const box = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - box.left) * width) / box.width,
        y: ((e.clientY - box.top) * height) / box.height,
      };
    }
    // Keep a drag from consuming the next tap on a toolbar button.
    canvas.addEventListener("touchstart", (e) => e.preventDefault(), {
      passive: false,
    });
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || busy || curtain) return;
      const { x, y } = point(e);
      for (let i = rects.length - 1; i >= 0; i--) {
        const r = rects[i];
        if (!r) continue;
        const dx = x - r.x,
          dy = y - r.y,
          c = Math.cos(r.angle),
          s = Math.sin(r.angle);
        if (
          Math.abs(dx * c + dy * s) > (r.w * r.scale) / 2 ||
          Math.abs(-dx * s + dy * c) > (r.h * r.scale) / 2
        )
          continue;
        canvas.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, dx, dy, moved: false };
        select(i);
        return;
      }
      select(-1);
      if (y < 115) editPage();
    };
    function place(x, y) {
      const p = page().pieces[selected];
      p.x = bound(x / width, 0, 1);
      p.y = bound(y / height, 0, 1);
      draw();
      // Keep the stored position where the card actually landed at the edge.
      const r = rects[selected];
      p.x = r.x / width;
      p.y = r.y / height;
      sync();
    }
    canvas.onpointermove = (e) => {
      if (!drag || drag.id !== e.pointerId || busy || curtain) return;
      if (!drag.moved) remember();
      drag.moved = true;
      const p = point(e);
      place(p.x - drag.dx, p.y - drag.dy);
    };
    canvas.onlostpointercapture =
      canvas.onpointerup =
      canvas.onpointercancel =
        (e) => {
          if (drag?.id === e.pointerId) drag = null;
          receive();
        };
    canvas.onkeydown = (e) => {
      if (busy || curtain || !rects[selected]) return;
      const r = rects[selected];
      const step = e.shiftKey ? 28 : 6;
      const dx = (e.key === "ArrowRight") - (e.key === "ArrowLeft");
      const dy = (e.key === "ArrowDown") - (e.key === "ArrowUp");
      if (dx || dy) {
        e.preventDefault();
        if (!e.repeat) remember();
        place(r.x + dx * step, r.y + dy * step);
      }
    };
    dialog.oncancel = (e) => {
      e.preventDefault();
      leave();
    };
    dialog.showModal();
    refresh();
  }
  return { open, reset, sync: () => refreshShared?.() };
})();
