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

  // Redraw just the pixels. No filename or EXIF (including location) is
  // put in a keepsake. The service accepts JPEG data URLs up to 1,200,000 chars.
  function encodePhoto(source, maxEdge = 2200) {
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d"),
      width = source.naturalWidth || source.width,
      height = source.naturalHeight || source.height;
    if (!ctx || !width || !height)
      throw new Error("Couldn’t open that photo. Try a JPEG or PNG.");
    try {
      for (let edge = maxEdge; edge >= 300; edge = Math.floor(edge * 0.76)) {
        const ratio = Math.min(1, edge / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * ratio));
        canvas.height = Math.max(1, Math.round(height * ratio));
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = cream;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.9, 0.82, 0.74]) {
          const image = canvas.toDataURL("image/jpeg", quality);
          if (
            image.length <= 1160000 &&
            image.startsWith("data:image/jpeg;base64,/9j/")
          )
            return image;
        }
      }
      throw new Error(
        "Couldn’t fit that photo in the album. Try a smaller picture.",
      );
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  async function importPhoto(file) {
    if (
      !file.size ||
      !/^image\/(?:jpeg|jpg|png|webp|gif|avif|heic|heif|bmp)$/i.test(file.type)
    )
      throw new Error("Choose a photo, such as a JPEG or PNG.");
    if (file.size > 32 * 1024 * 1024)
      throw new Error("Choose a photo smaller than 32 MB.");
    const image = new Image(),
      url = URL.createObjectURL(file);
    try {
      // HTMLImageElement decodes in the camera's EXIF orientation, including
      // on WebKit. Drawing the result once avoids a second manual rotation.
      image.src = url;
      try {
        await image.decode();
      } catch {
        throw new Error(
          "Your device couldn’t open that photo. Try a JPEG or PNG.",
        );
      }
      return encodePhoto(image);
    } finally {
      URL.revokeObjectURL(url);
      image.removeAttribute("src");
    }
  }
  // Bytes live in diary's bounded cache, never in the movement packets.
  async function showPhoto(owner, item, picture, loadPhoto, hang) {
    const failed = () => {
      if (sheet !== owner || !owner.root.contains(picture)) return;
      picture.textContent = "The photo couldn’t load.";
      if (hang) hang.hidden = true;
    };
    try {
      picture.textContent = "Developing…";
      const url = item.image || (await loadPhoto(item.id));
      if (sheet !== owner || !owner.root.contains(picture)) return;
      if (
        typeof url !== "string" ||
        !/^data:image\/(?:jpeg|jpg|webp|png);base64,/i.test(url)
      )
        return failed();
      picture.replaceChildren();
      const img = element("img", picture);
      img.alt = item.text || "A day in the valley";
      img.draggable = false;
      img.decoding = "async";
      img.onerror = failed;
      img.src = url;
      if (hang) hang.hidden = false;
    } catch {
      failed();
    }
  }

  function board(container, items, loadPhoto, select, selected) {
    const pageSize = 4;
    const owner = mount(container),
      { root } = owner;
    const cork = element("div", root, "board"),
      controls = element("div", root, "turn");
    const newer = button(controls, "Newer", () => {
      start -= pageSize;
      draw();
    });
    const number = element("span", controls);
    number.setAttribute("aria-live", "polite");
    const older = button(controls, "Older", () => {
      start += pageSize;
      draw();
    });
    let photos = items.filter((i) => i.kind === "photo");
    let start = pageStart(selected);
    function pageStart(id) {
      const index = photos.findIndex((photo) => photo.id === id);
      return index < 0 ? 0 : index - (index % pageSize);
    }
    function draw() {
      cork.replaceChildren();
      const end = Math.min(photos.length, start + pageSize);
      controls.hidden = photos.length <= pageSize;
      newer.disabled = start === 0;
      older.disabled = end === photos.length;
      number.textContent = `${start + 1}–${end} of ${photos.length}`;
      if (!photos.length) {
        const blank = element("div", cork, "blank");
        element("strong", blank, null, "Our first memory");
        element(
          "p",
          blank,
          null,
          "Add a picture from your device or take one on your walk.",
        );
        return;
      }
      for (const item of photos.slice(start, end)) {
        const print = button(cork, "", () => select(item.id));
        print.classList.add("keepsake-print");
        const paper = element("span", print, "snapshot");
        const label = item.text || "@" + item.author;
        element("bdi", print, "caption", label);
        print.setAttribute("aria-label", "Open photo · " + label);
        showPhoto(owner, item, paper, loadPhoto);
      }
    }
    owner.refreshPhotos = (items) => {
      const list = items.filter((i) => i.kind === "photo");
      if (
        list.length === photos.length &&
        list.every((item, i) => item.id === photos[i].id)
      )
        return;
      const previous = start && photos[start]?.id;
      photos = list;
      start = pageStart(previous);
      draw();
    };
    draw();
  }

  function album(
    container,
    items,
    onHang,
    onDelete,
    loadPhoto,
    selected,
    onEmpty,
  ) {
    const previous =
      selected ??
      (sheet?.root.parentNode === container ? sheet.page : undefined);
    const owner = mount(container),
      { root } = owner;
    let pages = items.slice();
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
    function retain(keep) {
      const next = pages.filter(keep);
      if (next.length === pages.length) return;
      pages = next;
      if (!pages.length && onEmpty) return onEmpty();
      const current = pages.findIndex((item) => item.id === owner.page);
      index =
        current >= 0 ? current : Math.max(0, Math.min(pages.length - 1, index));
      render();
    }
    // Drop a withdrawn photo even while the other walker is viewing it.
    owner.refreshPhotos = (items) => {
      const available = new Set(items.map((item) => item.id));
      retain((item) => item.kind !== "photo" || available.has(item.id));
    };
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
      const memory = item.memoryDate
        ? Date.parse(item.memoryDate + "T12:00:00")
        : item.created;
      if (Number.isFinite(memory) && Math.abs(memory) <= 8.64e15)
        element("time", signed, null, date.format(memory));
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
      if (picture) showPhoto(owner, item, picture, loadPhoto, hang);
      if ((item.mine === true || item.mine === 1) && onDelete) {
        const remove = button(actions, "Remove", () =>
          confirm(
            owner,
            actions,
            picture ? "Remove from album and all pages?" : "Delete this page?",
            async () => {
              await onDelete(item.id);
              if (sheet === owner) retain((entry) => entry.id !== item.id);
            },
          ),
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
    board,
    refreshPhotos(items) {
      sheet?.refreshPhotos?.(items);
    },
    importPhoto,
    encodePhoto,
    dispose,
    get paper() {
      return sheet?.paper;
    },
  };
})();
