// A single player can have one easel or book open. Multiplayer data stays
// with the valley service; this module owns only its little sheet of paper.
const studio = (() => {
  const cream = "#fffdf2";
  const paints = [
    ["Juniper", "#254f49"],
    ["Strawberry", "#df5863"],
    ["Marigold", "#f7b740"],
    ["Fern", "#72a347"],
    ["Kingfisher", "#429bcb"],
    ["Iris", "#8261aa"],
    ["Rose", "#f6a8b8"],
    ["Eraser", cream],
  ];
  const weights = [5, 14, 33];
  let sheet,
    ink = 0,
    nib = 2;

  function element(tag, parent, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = "keepsake-" + cls;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  }
  function button(parent, label, action, iconOnly = false) {
    const b = element("button", parent, "button", iconOnly ? undefined : label);
    b.type = "button";
    if (iconOnly) {
      b.setAttribute("aria-label", label);
      b.title = label;
    }
    b.onclick = action;
    return b;
  }
  function dispose() {
    sheet?.root.remove();
    sheet = undefined;
  }
  function mount(container) {
    dispose();
    const root = element("div", container, "root");
    root.id = "keepsake-studio";
    // Painting keys should never turn the player or trigger a jump.
    root.onkeydown = (e) => e.stopPropagation();
    sheet = { root };
    return sheet;
  }
  function showError(owner) {
    if (sheet !== owner) return;
    const message =
      owner.root.querySelector(".keepsake-error") ||
      element("div", owner.root, "error");
    message.setAttribute("role", "alert");
    message.textContent = "Couldn’t save that change. Please try again.";
  }
  function confirm(owner, bar, label, action) {
    const prompt = element("div", null, "confirm");
    bar.replaceWith(prompt);
    let cancel;
    const yes = button(prompt, label, async () => {
      cancel.disabled = yes.disabled = true;
      try {
        await action();
      } catch {
        showError(owner);
      } finally {
        prompt.replaceWith(bar);
      }
    });
    yes.classList.add("keepsake-danger");
    cancel = button(prompt, "Cancel", () => prompt.replaceWith(bar));
    cancel.focus();
  }

  // One rasterizer for the interactive sheet and the texture on the easel.
  // The coordinate space is independent of the painter's viewport.
  function draw(ctx, stroke) {
    const p = stroke?.points,
      tone = paints[stroke?.color]?.[1];
    if (
      !tone ||
      !weights[stroke.width - 1] ||
      !Array.isArray(p) ||
      p.length < 2 ||
      p.length > 256 ||
      p.length % 2 ||
      !p.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)
    )
      return;
    const w = ctx.canvas.width / 1000,
      h = ctx.canvas.height / 1000;
    ctx.lineWidth = weights[stroke.width - 1] * w;
    ctx.strokeStyle = ctx.fillStyle = tone;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    if (p.length === 2) {
      ctx.arc(p[0] * w, p[1] * h, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.moveTo(p[0] * w, p[1] * h);
    for (let i = 2; i < p.length - 2; i += 2) {
      ctx.quadraticCurveTo(
        p[i] * w,
        p[i + 1] * h,
        ((p[i] + p[i + 2]) * w) / 2,
        ((p[i + 1] + p[i + 3]) * h) / 2,
      );
    }
    ctx.lineTo(p.at(-2) * w, p.at(-1) * h);
    ctx.stroke();
  }
  function paper(width) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = width * 0.75;
    return canvas;
  }
  function fill(ctx, strokes) {
    ctx.fillStyle = cream;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const s of strokes) draw(ctx, s);
  }
  function image(strokes) {
    const canvas = paper(320);
    fill(canvas.getContext("2d"), strokes);
    return canvas.toDataURL("image/png");
  }
  function startStroke() {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    return { id, color: ink, width: nib, points: [] };
  }
  function addPoint(points, x, y) {
    const n = points.length;
    if (n && points[n - 2] === x && points[n - 1] === y) return;
    points.push(x, y);
    if (n < 256) return;
    // Keep the end of long pencil marks. Retire the least significant
    // corner whenever we exceed the per-stroke network budget.
    let drop = 2,
      best = Infinity;
    for (let i = 2; i < n; i += 2) {
      const ax = points[i] - points[i - 2],
        ay = points[i + 1] - points[i - 1],
        bx = points[i + 2] - points[i],
        by = points[i + 3] - points[i + 1];
      const cost =
        Math.abs(ax * by - ay * bx) + 0.05 * ((ax - bx) ** 2 + (ay - by) ** 2);
      if (cost < best) {
        drop = i;
        best = cost;
      }
    }
    points.splice(drop, 2);
  }

  function paint(container, strokes, onStroke, onClear) {
    const owner = mount(container),
      { root } = owner;
    const surface = element("div", root, "easel");
    const canvas = paper(800),
      backing = paper(800);
    surface.append(canvas);
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "Shared canvas. Draw with your finger or pointer. With a keyboard, use arrow keys to move and Space to start or finish a brushstroke.",
    );
    const ctx = canvas.getContext("2d"),
      dry = backing.getContext("2d");
    let mark,
      pointer,
      keyboard,
      x = 500,
      y = 500,
      revision = 0;
    const palette = element("div", root, "palette");
    palette.setAttribute("role", "group");
    palette.setAttribute("aria-label", "Paint colors");
    const bar = element("div", root, "bar");
    const sizes = element("div", bar, "sizes");
    sizes.setAttribute("role", "group");
    sizes.setAttribute("aria-label", "Brush size");
    const clear = button(bar, "Clear", () =>
      confirm(owner, bar, "Clear for everyone?", async () => {
        const before = revision;
        await onClear();
        // A newer remote snapshot might already have arrived.
        if (sheet === owner && before === revision) owner.update([]);
      }),
    );
    function choose() {
      Array.from(palette.children).forEach((b, i) =>
        b.setAttribute("aria-pressed", String(i === ink)),
      );
      Array.from(sizes.children).forEach((b, i) =>
        b.setAttribute("aria-pressed", String(i + 1 === nib)),
      );
      root.style.setProperty(
        "--studio-ink",
        ink === 7 ? paints[0][1] : paints[ink][1],
      );
    }
    paints.forEach(([name, color], i) => {
      const b = button(
        palette,
        name,
        () => {
          ink = i;
          choose();
        },
        true,
      );
      b.style.setProperty("--studio-drop", color);
      if (i === 7) b.classList.add("keepsake-rubber");
      if ([2, 6, 7].includes(i)) b.classList.add("keepsake-light");
    });
    ["Fine brush", "Round brush", "Broad brush"].forEach((name, i) => {
      const b = button(
        sizes,
        name,
        () => {
          nib = i + 1;
          choose();
        },
        true,
      );
      b.style.setProperty("--studio-tip", [5, 11, 19][i] + "px");
    });
    choose();

    function preview() {
      ctx.drawImage(backing, 0, 0);
      if (mark) draw(ctx, mark);
      if (keyboard) {
        ctx.beginPath();
        ctx.arc(
          x * 0.8,
          y * 0.6,
          Math.max(7, weights[nib - 1] * 0.4),
          0,
          Math.PI * 2,
        );
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = paints[0][1];
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    const pending = new Map();
    owner.update = (next) => {
      revision++;
      for (const row of next) pending.delete(row.id);
      fill(dry, next);
      for (const stroke of pending.values()) draw(dry, stroke);
      clear.disabled = !next.length;
      preview();
    };
    owner.update(strokes);
    owner.paper = backing;
    async function finish() {
      const stroke = mark;
      mark = pointer = null;
      if (!stroke?.points.length) return;
      revision++;
      pending.set(stroke.id, stroke);
      draw(dry, stroke);
      clear.disabled = false;
      preview();
      try {
        await onStroke(stroke);
      } catch {
        pending.delete(stroke.id);
        showError(owner);
      }
    }
    function sample(e) {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const coordinate = (v, size) =>
        Math.max(0, Math.min(1000, Math.round((v * 1000) / size)));
      x = coordinate(e.clientX - bounds.left, bounds.width);
      y = coordinate(e.clientY - bounds.top, bounds.height);
      addPoint(mark.points, x, y);
      preview();
    }
    canvas.onpointerdown = (e) => {
      if (mark || e.button !== 0) return;
      e.preventDefault();
      keyboard = false;
      pointer = e.pointerId;
      canvas.setPointerCapture?.(pointer);
      mark = startStroke();
      sample(e);
    };
    canvas.onpointermove = (e) => {
      if (mark && e.pointerId === pointer) sample(e);
    };
    canvas.onpointerup = (e) => {
      if (mark && e.pointerId === pointer) {
        sample(e);
        finish();
      }
    };
    canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
      if (e.pointerId === pointer) finish();
    };
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onfocus = () => {
      keyboard = true;
      preview();
    };
    canvas.onblur = () => {
      keyboard = false;
      if (mark && pointer == null) finish();
      else preview();
    };
    canvas.onkeydown = (e) => {
      if (pointer != null) return;
      const dx =
        Number(e.code === "ArrowRight") - Number(e.code === "ArrowLeft");
      const dy = Number(e.code === "ArrowDown") - Number(e.code === "ArrowUp");
      if (!dx && !dy && e.code !== "Space") return;
      e.preventDefault();
      keyboard = true;
      if (e.code === "Space") {
        if (e.repeat) return;
        if (mark) return finish();
        mark = startStroke();
      }
      const step = e.shiftKey ? 30 : 8;
      x = Math.max(0, Math.min(1000, x + step));
      y = Math.max(0, Math.min(1000, y + step));
      if (mark) addPoint(mark.points, x, y);
      preview();
    };
  }
  function sync(strokes) {
    sheet?.update?.(strokes);
  }

  function album(container, items, onHang, onDelete, loadPhoto) {
    const previous =
      sheet?.root.parentNode === container ? sheet.page : undefined;
    const owner = mount(container),
      { root } = owner;
    const pages = items.slice(),
      photos = new Map();
    // Load only the page being read and ignore late responses after the
    // book closes or turns. Photo bytes stay out of routine valley refreshes.
    async function showPhoto(item, picture, hang) {
      try {
        let url = item.image;
        if (!url && loadPhoto) {
          picture.textContent = "Developing…";
          if (!photos.has(item.id))
            photos.set(item.id, Promise.resolve(loadPhoto(item.id)));
          const result = await photos.get(item.id);
          url = typeof result === "string" ? result : result?.image;
        }
        if (sheet !== owner || !root.contains(picture)) return;
        if (
          typeof url !== "string" ||
          !/^data:image\/(?:jpeg|jpg|webp|png);base64,/i.test(url)
        )
          throw new Error("Missing photo");
        picture.replaceChildren();
        const img = element("img", picture);
        img.alt = item.text || "A day in the valley";
        img.draggable = false;
        img.onerror = () => {
          picture.textContent = "The photo couldn’t load.";
          if (hang) hang.hidden = true;
        };
        img.src = url;
        if (hang) hang.hidden = false;
      } catch {
        photos.delete(item.id);
        picture.textContent = "The photo couldn’t load.";
      }
    }
    let index = Math.max(
      0,
      pages.findIndex((item) => item.id === previous),
    );
    const controls = element("div", root, "turn");
    const newer = button(controls, "Newer", () => {
      index--;
      render();
    });
    const number = element("span", controls);
    number.setAttribute("aria-live", "polite");
    const older = button(controls, "Older", () => {
      index++;
      render();
    });
    const leaf = element("div", root, "leaf");
    const date = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    function render() {
      const item = pages[index];
      controls.hidden = pages.length < 2;
      if (!item) {
        leaf.replaceChildren();
        const empty = element("div", leaf, "empty");
        element("strong", empty, null, "A blank page");
        element(
          "p",
          empty,
          null,
          "Take a photo, write a letter or leave a journal entry to start your album.",
        );
        return;
      }
      owner.page = item.id;
      newer.disabled = index === 0;
      older.disabled = index === pages.length - 1;
      number.textContent = index + 1 + " of " + pages.length;
      const kind =
        item.kind === "photo"
          ? "photo"
          : item.kind === "journal"
            ? "journal"
            : "letter";
      leaf.replaceChildren();
      const entry = element("article", leaf, kind);
      let picture, hang;
      if (kind === "photo") {
        picture = element("div", entry, "picture");
      } else {
        element(
          "strong",
          entry,
          "heading",
          {
            journal: "Journal",
            souvenir: "A little treasure",
            note: item.anchor || "Sticky note",
            bottle: "From the river",
            flowers: "A bouquet",
            firefly: "Firefly post",
          }[item.kind] || "A little letter",
        );
      }
      if (item.text) element("div", entry, "writing", item.text).dir = "auto";
      const signed = element("div", entry, "signed");
      element(
        "bdi",
        signed,
        null,
        "@" + String(item.author || "").replace(/^@+/, ""),
      );
      if (Number.isFinite(item.created) && Math.abs(item.created) <= 8.64e15)
        element("time", signed, null, date.format(item.created));
      const actions = element("div", leaf, "actions");
      if (picture && onHang) {
        hang = button(actions, "Hang photo", async () => {
          hang.disabled = true;
          try {
            await onHang(item.id);
            hang.textContent = "Photo hung";
          } catch {
            showError(owner);
            hang.disabled = false;
          }
        });
        hang.classList.add("keepsake-hang");
        hang.hidden = true;
      }
      if (picture) showPhoto(item, picture, hang);
      if ((item.mine === true || item.mine === 1) && onDelete) {
        const remove = button(actions, "Remove", () =>
          confirm(owner, actions, "Delete this page?", async () => {
            await onDelete(item.id);
            if (sheet !== owner) return;
            pages.splice(pages.indexOf(item), 1);
            photos.delete(item.id);
            const selected = pages.findIndex((p) => p.id === owner.page);
            index =
              selected >= 0
                ? selected
                : Math.max(0, Math.min(pages.length - 1, index));
            render();
          }),
        );
        remove.classList.add("keepsake-remove");
      }
    }
    let from;
    leaf.ontouchstart = (e) => {
      from =
        e.touches.length === 1 && !e.target.closest("button")
          ? e.touches[0]
          : null;
    };
    leaf.ontouchend = (e) => {
      if (!from) return;
      const dx = e.changedTouches[0].clientX - from.clientX,
        dy = e.changedTouches[0].clientY - from.clientY;
      from = null;
      if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(dy))
        (dx < 0 ? older : newer).click();
    };
    render();
  }

  return {
    paint,
    sync,
    image,
    album,
    dispose,
    get paper() {
      return sheet?.paper;
    },
  };
})();
