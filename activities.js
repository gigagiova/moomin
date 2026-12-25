// The thumb menu holds immediate actions. Longer activities live in the book.
const activities = (() => {
  const dialog = $("#daybook"),
    body = $("#book-body"),
    err = $("#book-error");
  let page = 0,
    painting = false,
    inboxOpen = false,
    photoPending = false;
  const roomIcons = {
    lounge: "🛋️",
    kitchen: "🫖",
    bedroom: "🌙",
    library: "📚",
    attic: "🧸",
    balcony: "🔭",
  };
  const kinds = {
    letter: "Letter",
    note: "Sticky note",
    bottle: "Message in a bottle",
    flowers: "Bouquet",
    firefly: "Firefly",
    journal: "Journal entry",
  };
  const icons = {
    letter: "💌",
    note: "📝",
    bottle: "🍾",
    flowers: "💐",
    firefly: "✨",
    journal: "📓",
  };
  function node(tag, text = "", cls = "", parent = body) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  }
  function error(e) {
    err.hidden = false;
    err.textContent = e.message || "Something went wrong. Try again.";
    err.scrollIntoView?.({ block: "nearest" });
  }
  function button(parent, title, icon, fn, cls = "") {
    const b = node("button", "", "", parent);
    b.type = "button";
    b.className = cls;
    if (icon) node("span", icon, "seal", b).setAttribute("aria-hidden", "true");
    node("span", title, "", b);
    b.onclick = async () => {
      const token = page;
      err.hidden = true;
      b.disabled = true;
      try {
        await fn();
      } catch (e) {
        if (token === page) error(e);
        else notify(e.message);
      } finally {
        b.disabled = false;
      }
    };
    return b;
  }
  const action = (title, fn, cls = "") =>
    button(body, title, "", fn, cls || "primary");
  const grid = (variant = "") => node("div", "", "book-grid " + variant);
  const hint = (text) => node("p", text, "book-hint");
  function release() {
    packPage = null;
    inboxOpen = false;
    studio.dispose();
    if (painting) {
      painting = false;
      if (life.pose === "paint") life.stop();
      life.furnish();
    }
  }
  function open(title, back = main) {
    hideActions();
    resetInput();
    release();
    page++;
    body.replaceChildren();
    err.hidden = true;
    $("#book-title").textContent = title;
    $("#book-back").hidden = !back;
    $("#book-back").onclick = () => back?.();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector(".book-scroll").scrollTop = 0;
    $("#book-title").focus({ preventScroll: true });
  }
  function close() {
    release();
    dialog.close();
    page++;
    body.replaceChildren();
    resetInput();
  }
  function go(fn) {
    return () => {
      close();
      return fn();
    };
  }
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  $("#book-close").onclick = close;
  $("#rucksack").onclick = () => backpack();
  $("#trail-stop").onclick = () => outing(outings.near());
  $("#open-book").onclick = () => main();
  $("#sea-map").onclick = () => chart(null);
  $("#launch-boat").onclick = () => {
    if (!life.mode && life.nearWater()) life.row();
  };
  $("#floor-label").onclick = () => house();
  const bag = $("#daypack"),
    toggle = $("#actions-toggle"),
    menu = $("#action-menu"),
    interact = $("#interact"),
    picker = $("#choose-friend");
  let chosen,
    people = [],
    shown,
    incoming,
    unread = 0;
  const marks = {
    untie: "🤝",
    steamBench: "🪵",
    stand: "🌿",
    sauna: "🧖",
    leaveSauna: "🚪",
    home: "🏡",
    out: "🚪",
    spin: "⛸️",
    ballet: "🩰",
    feed: "🥕",
    tower: "🗼",
    climb: "🪜",
    launch: "🪶",
    piano: "🎹",
    puzzles: "🧩",
    water: "🛶",
    beach: "🏝️",
    cast: "🎣",
    fish: "🎣",
    reel: "🐟",
    post: "💌",
    patch: "🌷",
    read: "💌",
    bed: "🌙",
    sofa: "🛋️",
    stove: "🍲",
    table: "🫖",
    wardrobe: "🎀",
    album: "📖",
    charm: "✨",
  };
  function hideActions(focus = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    if (focus) toggle.focus({ preventScroll: true });
  }
  function toggleActions() {
    if (!menu.hidden) return hideActions(true);
    if (chosen && !life.nearbyFriends().includes(chosen)) chosen = null;
    menu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    show(life.nearest());
    $("#action-list").scrollTop = 0;
  }
  toggle.onclick = toggleActions;
  toggle.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" && !e.isPrimary) {
      e.preventDefault();
      toggleActions();
    }
  });
  // Keep the stick live for steering and hopping with the other thumb.
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (menu.hidden || bag.contains(e.target) || stick.contains(e.target))
        return;
      hideActions();
    },
    true,
  );
  document.addEventListener("focusin", (e) => {
    if (!bag.contains(e.target)) hideActions();
  });
  document.addEventListener("keydown", (e) => {
    if (menu.hidden || e.key !== "Escape") return;
    e.preventDefault();
    hideActions(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hideActions();
  });
  // Capture before the action opens a dialog or moves the player. Repeated
  // hops are the exception so the button can stay under the same thumb.
  menu.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (b && b.id !== "hop") hideActions(true);
    },
    true,
  );
  interact.onclick = () => {
    const current = life.localAction();
    if (!current || current.id !== shown?.id || current.label !== shown.label)
      return;
    life.use(current);
  };
  $("#accept-invite").onclick = () => {
    if (incoming) life.use(incoming);
  };
  $("#decline-invite").onclick = () => life.decline(incoming?.subject);
  $("#quick-wave").onclick = () => life.act("wave", 2.5);
  $("#quick-dance").onclick = () => life.act("dance");
  $("#quick-photo").onclick = cameraShot;
  $("#kiss").onclick = () => life.ask(chosen, "kiss");
  $("#hug").onclick = () => life.ask(chosen, "hug");
  $("#more-together").onclick = () => together(chosen);
  picker.onchange = () => {
    chosen = guests.get(picker.value);
    show(life.nearest());
  };
  function badge() {
    const el = $("#action-count");
    const message =
      life.invitation && !life.invitation.waiting
        ? "♥"
        : unread
          ? unread > 9
            ? "9+"
            : String(unread)
          : "";
    if (el.textContent !== message) el.textContent = message;
    if (el.hidden === !!message) el.hidden = !message;
  }
  function reset() {
    hideActions();
    if (dialog.open) close();
    $("#interact").hidden = $("#floor-label").hidden = true;
    waypoint = null;
    people = [];
    chosen = shown = incoming = null;
    interact.textContent = "";
    $("#invitation").hidden = true;
    bag.classList.remove("has-partner");
    picker.replaceChildren();
    $("#action-hint").hidden = true;
    photoPending = false;
    mail();
  }
  function mail() {
    studio.refreshPhotos(diary.items);
    syncPack();
    const n = diary.unread();
    unread = n;
    badge();
    if (inboxOpen && n) return mailbox();
    const label = body.querySelector(".mailbox-label");
    if (label) label.textContent = "Mailbox" + (n ? " · " + n : "");
    $("#post-count").textContent = n > 9 ? "9+" : String(n);
    $("#post-count").hidden = !n;
    $("#open-book").setAttribute(
      "aria-label",
      n ? "Valley book · " + n + " new letters" : "Valley book",
    );
  }
  function location() {
    hideActions();
    const room = life.rooms[life.room];
    $("#floor-label").hidden = !room;
    $("#floor-label").textContent = room || "";
    document.body.classList.add("walking");
  }
  function visible(element, show) {
    if (element.hidden === !!show) element.hidden = !show;
  }
  function show(option) {
    // Replying to a friend and using the surroundings are independent.
    // Keep the original request for the identity check at the moment of acceptance.
    const invite = option?.id === "pair" ? option : null;
    if (invite?.subject !== incoming?.subject) {
      incoming = invite;
      $("#invitation").hidden = !invite;
      if (invite) {
        $("#accept-invite").textContent = invite.label;
        $("#invite-from").textContent =
          "From @" + guests.get(invite.subject.id)?.name;
        $("#action-list").scrollTop = 0;
      }
    }
    shown = invite ? life.localAction() : option;
    visible($("#launch-boat"), shown?.id === "cast");
    const bearing = pointToOuting();
    visible(
      $("#sea-map"),
      !!bearing || life.mode === "row" || shown?.id === "water",
    );
    const stop = $("#trail-stop"),
      trip = shown?.id === "outing" ? null : outings.nearby();
    visible(stop, !!trip && !life.mode && !life.invitation);
    if (trip && stop.textContent !== trip.label) {
      stop.textContent = trip.label;
      stop.setAttribute("aria-label", trip.label);
      stop.dataset.icon = trip.subject.icon;
    }
    const label = shown?.id === "greet" ? "" : shown?.label || "";
    if (interact.textContent !== label) {
      interact.hidden = !label;
      interact.textContent = label;
      interact.setAttribute("aria-label", label);
      interact.dataset.icon =
        shown?.id === "outing" ? shown.subject.icon : marks[shown?.id] || "🌼";
    }
    const hint = $("#action-hint");
    const caption = invite
      ? invite.subject.kind === "blueberries"
        ? "Blueberries"
        : invite.label
      : !$("#hop").hidden
        ? "Hop"
        : bearing || shown?.label || "";
    if (hint.textContent !== caption) hint.textContent = caption;
    visible(hint, caption.length > 0 && caption.length <= 12);
    badge();
    const dancing = life.pose === "dance";
    if (menu.hidden && !dancing) return;
    const nearby = life.nearbyFriends();
    if (dancing)
      bag.classList.toggle("has-partner", !!(nearby.length || invite));
    if (menu.hidden) return;
    if (chosen && !nearby.includes(chosen)) {
      // Never redirect a kiss to the next person as someone walks away.
      chosen = null;
      hideActions(true);
      return;
    }
    chosen ??= nearby[0];
    if (
      nearby.length !== people.length ||
      nearby.some((g) => !people.includes(g))
    ) {
      people = nearby;
      picker.replaceChildren();
      for (const g of people)
        node("option", "@" + g.name, "", picker).value = g.id;
      picker.hidden = people.length < 2;
    }
    if (chosen) {
      const name = $("#friend-name");
      if (
        name.textContent !== "@" + chosen.name ||
        picker.value !== chosen.id
      ) {
        name.textContent = "@" + chosen.name;
        $("#friend-choice img").src = chosen.mamma
          ? "art/mamma.webp"
          : "art/pappa.webp";
        picker.value = chosen.id;
      }
      const sent =
        life.invitation?.waiting &&
        life.invitation.kind === "kiss" &&
        life.invitation.id === chosen.id;
      if ($("#kiss").disabled !== !!sent) $("#kiss").disabled = !!sent;
      const title = sent ? "Sent" : "Kiss";
      if ($("#kiss span").textContent !== title)
        $("#kiss span").textContent = title;
      const paired = life.canPair(chosen);
      visible($("#hug"), paired);
      visible($("#more-together"), paired);
    }
    const replying =
      chosen &&
      invite?.subject.kind === "kiss" &&
      invite.subject.id === chosen.id;
    visible($("#friend-choice"), chosen && (!replying || people.length > 1));
    visible($("#friend-actions"), chosen && !replying);
    visible(
      $("#solo-actions"),
      !chosen &&
        !life.mode &&
        !life.pose &&
        !me.water.swim &&
        !me.water.ride &&
        !me.water.hop,
    );
    visible($("#quick-dance"), shown?.id !== "ballet");
  }
  function main() {
    open(diary.decor.houseName || "Valley book", null);
    if (life.room) action("Arrange furniture", go(arranger.open));
    else if (!life.mode) action("Shape the valley", go(valleyEditor.open));
    if (!life.room) action("Island chart", () => chart(main), "paper-link");
    if (life.room) {
      const g = grid("tasks");
      for (const s of life.model.spots)
        button(
          g,
          life.labels[s.id] || s.id,
          "✦",
          go(() => life.use({ id: s.id })),
          "local-task",
        );
    }
    const g = grid(life.room || life.mode ? "" : "tiles");
    button(
      g,
      life.room ? "Change room" : "Visit home",
      "🏡",
      life.room ? house : go(() => life.goto("house")),
    );
    button(g, "Adventures", "🌼", adventures);
    button(g, "Our backpack", "🎒", backpack);
    button(g, "Together", "💞", () => together());
    button(
      g,
      "Mailbox" + (diary.unread() ? " · " + diary.unread() : ""),
      "💌",
      () => mailbox(),
    ).lastElementChild.className = "mailbox-label";
    button(g, "Scrapbook", "📖", () => album());
    button(g, "Take a photo", "📷", cameraShot);
    button(g, "Wardrobe", "🎀", wardrobe);
    button(
      g,
      life.room ? "Decorate" : "Garden",
      life.room ? "🪴" : "🌱",
      life.room ? decorate : garden,
    );
    if (!life.room && !life.mode)
      button(g, "Arrange garden", "🪴", go(arranger.open));
    if (life.room)
      action(
        "Step outside",
        go(() => life.travel()),
        "paper-link",
      );
    if (!diary.shared)
      hint("Quick room · Use a shared valley to keep your changes.");
  }
  function house() {
    open(diary.decor.houseName || "Our house");
    const g = grid("tiles");
    for (const [id, title] of Object.entries(life.rooms)) {
      const b = button(
        g,
        title,
        roomIcons[id],
        go(() => life.travel(id)),
      );
      if (id === life.room) b.classList.add("book-selected");
    }
    action("Arrange furniture", go(arranger.open));
    action("Decorate the house", decorate);
    action(
      "Step outside",
      go(() => life.travel()),
      "paper-link",
    );
  }
  function select(title, names, value, choose) {
    const set = node("fieldset", "", "swatches");
    node("legend", title, "", set);
    names.forEach((s, i) => {
      const b = button(set, s, "", async () => {
        await choose(i);
        for (const [idx, btn] of [...set.querySelectorAll("button")].entries())
          btn.setAttribute("aria-pressed", String(idx === i));
      });
      const swatch = {
        Honey: "#e9ba73",
        Mint: "#90ccb9",
        Blush: "#e9a29e",
        Sage: "#72ab99",
        Rose: "#cf7777",
        Sky: "#7da4cd",
        Cider: "#cc7751",
        Lagoon: "#57989b",
        Lilac: "#9d81b1",
        Peach: "#ffad85",
        Fern: "#74985a",
        Iris: "#8e77bd",
        Petal: "#ffb3ba",
        Apple: "#9dbc63",
        Berry: "#8473a8",
      }[s];
      if (swatch) b.style.setProperty("--fabric", swatch);
      b.setAttribute("aria-pressed", String((value || 0) === i));
    });
  }
  function wardrobe() {
    open("Wardrobe");
    const choose = (key, title, values) =>
      select(title, values, life.costume[key], (i) => life.putOn(key, i));
    choose("hat", "Headwear", ["Classic", "Beret", "Daisies"]);
    choose("outfit", "Outfit", ["Classic", "Mint", "Berry"]);
    choose("accessory", "Accessories", ["None", "Scarf", "Bow"]);
    action("Wear it", close);
  }
  function decorate() {
    open("Make it yours", house);
    const d = diary.decor;
    const choose = (key, title, values) =>
      select(title, values, d[key], (i) => diary.set(key, i));
    choose("wallpaper", "Wallpaper", ["Honey", "Mint", "Blush"]);
    choose("furniture", "Furniture", ["Sage", "Rose", "Sky"]);
    choose("rug", "Rug", ["Cider", "Lagoon", "Lilac"]);
    choose("curtains", "Curtains", ["Peach", "Fern", "Iris"]);
    choose("bedding", "Bedding", ["Petal", "Sky", "Apple"]);
    const links = grid("links");
    const option = (title, fn) => button(links, title, "", fn);
    option("Arrange furniture", go(arranger.open));
    option(
      d.anniversary ? "Put away the hearts" : "Hang anniversary hearts",
      async () => {
        await diary.set("anniversary", !d.anniversary);
        decorate();
      },
    );
    option("Name your house", () =>
      written(
        "House name",
        "Our little house",
        32,
        d.houseName || "",
        async (value) => {
          await diary.set("houseName", value);
          house();
        },
        decorate,
      ),
    );
    if (d.frame)
      option("Take down the photo", async () => {
        await diary.set("frame", "");
        decorate();
      });
    action("Done", close);
  }
  function written(
    title,
    placeholder,
    limit,
    value,
    save,
    back,
    help,
    submit = "Save name",
  ) {
    open(title, back);
    if (help) hint(help);
    const field = node(limit === 32 ? "input" : "textarea", "", "stationery");
    field.maxLength = limit;
    field.value = value;
    field.placeholder = placeholder;
    field.setAttribute("aria-label", title);
    field.dir = "auto";
    action(submit, async () => {
      if (!field.value.trim()) throw new Error("Write a few words first.");
      await save(field.value.trim());
    });
    field.focus();
  }
  function compose(kind, anchor = "") {
    const attached =
      anchor ||
      (kind === "note" ? life.noteAnchor() : life.rooms[life.room] || "Valley");
    const detail =
      kind === "bottle"
        ? "Your bottle floats along the river."
        : kind === "flowers"
          ? "Leave your flowers and note here."
          : kind === "firefly"
            ? "A glowing firefly carries your message."
            : kind === "note"
              ? "Pinned here · " + attached
              : "";
    const submit = {
      letter: "Send letter",
      note: "Pin note",
      bottle: "Float downriver",
      flowers: "Leave bouquet",
      firefly: "Send by firefly",
      journal: "Save journal entry",
    }[kind];
    written(
      kinds[kind],
      "A few words for your favourite person…",
      500,
      "",
      async (text) => {
        await diary.write(kind, text, attached);
        close();
        valleySounds.chime();
        notify(
          diary.shared ? "Saved for your valley ♡" : "Saved for this visit",
        );
      },
      () => mailbox(),
      detail +
        " " +
        (diary.shared
          ? "Everyone in this valley can read this."
          : "Only you can read this in a quick room."),
      submit,
    );
  }
  function mailbox(first) {
    open("Mailbox");
    diary.markRead();
    inboxOpen = true;
    mail();
    const rows = diary.items.filter(diary.letter);
    if (first) rows.sort((a, b) => (a === first ? -1 : b === first ? 1 : 0));
    if (rows.length) {
      const inbox = node("div");
      studio.album(inbox, rows, null, erase);
    } else hint("Leave a little something for their next walk.");
    const g = grid("tiles");
    for (const kind of [
      "letter",
      "note",
      "flowers",
      "bottle",
      "firefly",
      "journal",
    ])
      button(g, kinds[kind], icons[kind], () => compose(kind));
  }
  async function erase(id) {
    await diary.save("erase", { item: id });
    mail();
  }
  function tapAlbum(e) {
    const desk = life.model?.pieces.album;
    if (!desk || arranger.active) return false;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      camera,
    );
    if (
      !ray
        .intersectObject(desk, true)
        .some((hit) => !hit.object.material.transparent)
    )
      return false;
    album("board");
    return true;
  }
  function album(type = "all", selected) {
    const board = type === "board",
      detail = type === "photo";
    open(
      type === "journal"
        ? "Our journal"
        : type === "souvenir"
          ? "Little treasures"
          : detail
            ? "Photo album"
            : "Scrapbook",
      detail ? () => album("board", selected) : main,
    );
    if (board || type === "all") {
      const tabs = node("div", "", "memory-tabs");
      for (const [mode, label] of [
        ["board", "Photo board"],
        ["all", "All pages"],
      ]) {
        const tab = button(tabs, label, "", () => album(mode));
        tab.setAttribute("aria-pressed", String(mode === type));
      }
      const tools = node("div", "", "memory-tools");
      choosePhoto(tools, "Add photo", (image) => previewPhoto(image, type));
      button(tools, "Take a photo", "", cameraShot);
      button(
        tools,
        "Arrange pages",
        "",
        go(() => scrapbook.open(() => album())),
        "memory-arrange",
      );
    }
    const items = diary.items.filter((i) => type === "all" || i.kind === type);
    if (type === "souvenir" && !items.length)
      hint("Look for golden hearts on the trails, or try fishing near water.");
    const mount = node("div");
    if (board) {
      studio.board(
        mount,
        diary.items,
        diary.photo,
        (id) => album("photo", id),
        selected,
      );
    } else {
      studio.album(
        mount,
        items,
        (id) => diary.set("frame", id),
        erase,
        diary.photo,
        selected,
        detail ? () => album("board") : null,
      );
    }
    if (type === "journal") action("Write a page", () => compose("journal"));
    if (board || type === "all")
      hint(
        diary.shared
          ? "Everyone in this valley can see these memories. The latest three photos appear on the attic desk."
          : "Quick room · Memories stay on this device until you leave.",
      );
  }

  // Open the native picker in the tap handler, including in an iPhone PWA.
  function choosePhoto(parent, label, ready, save, report = error) {
    const input = node("input", "", "", parent);
    input.type = "file";
    input.accept = "image/*";
    input.hidden = true;
    const pick = button(parent, label, "", () => input.click(), "choose-photo");
    let preparing = false;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || preparing) return;
      input.value = "";
      const ticket = page;
      preparing = pick.disabled = true;
      if (save) save.disabled = true;
      pick.lastElementChild.textContent = "Preparing…";
      try {
        const image = await studio.importPhoto(file);
        if (ticket === page) ready(image);
      } catch (e) {
        if (ticket === page) report(e);
      } finally {
        preparing = pick.disabled = false;
        if (save) save.disabled = false;
        pick.lastElementChild.textContent = label;
      }
    };
    return pick;
  }
  function photoFields(parent, url, imported = true) {
    const img = node("img", "", "developed", parent);
    img.alt = imported ? "Your selected photo" : "Your valley photo";
    img.src = url;
    const caption = node("textarea", "", "stationery memory-caption", parent);
    caption.maxLength = 500;
    caption.rows = 2;
    caption.placeholder = "What do you want to remember?";
    const dateLine = node("label", "Memory date", "memory-date", parent);
    const date = node("input", "", "stationery", dateLine);
    date.type = "date";
    date.max = "9999-12-31";
    const now = new Date();
    date.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
    caption.setAttribute("aria-label", "Photo caption");
    node(
      "p",
      diary.shared
        ? "Saving shares this photo, caption and date with everyone in this valley."
        : "Quick room · This photo stays on this device until you leave.",
      "book-hint",
      parent,
    );
    return { img, caption, date };
  }
  function previewPhoto(url, back) {
    const imported = !!back;
    open("A little memory", imported ? () => album(back) : main);
    const ticket = page;
    const { img, caption, date } = photoFields(body, url, imported);
    const save = action("Save to scrapbook", async () => {
      if (!date.reportValidity()) return;
      save.lastElementChild.textContent = "Saving…";
      caption.disabled = date.disabled = replace.disabled = true;
      try {
        await diary.write(
          "photo",
          caption.value.trim(),
          imported ? "Photo album" : life.rooms[life.room] || "Valley",
          img.src,
          date.value,
        );
      } finally {
        save.lastElementChild.textContent = "Save to scrapbook";
        caption.disabled = date.disabled = replace.disabled = false;
      }
      if (ticket !== page) return;
      valleySounds.chime();
      album("board");
    });
    const replace = imported
      ? choosePhoto(
          body,
          "Choose another",
          (image) => {
            img.src = image;
          },
          save,
        )
      : action("Retake", cameraShot, "paper-link");
  }
  function easel() {
    open("Paint together");
    life.act("paint");
    painting = true;
    const holder = node("div");
    studio.paint(
      holder,
      diary.strokes,
      (stroke) => diary.save("paint", { stroke }),
      () => diary.save("clear", {}),
    );
    action(
      "Save painting to album",
      async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 360;
        // Include wet brushstrokes still on their way to the valley.
        canvas.getContext("2d").drawImage(studio.paper, 0, 0, 480, 360);
        await diary.write(
          "photo",
          "Our painting",
          "Library",
          canvas.toDataURL("image/jpeg", 0.76),
        );
        close();
        notify("Painting saved in the scrapbook.");
      },
      "paper-link",
    );
  }
  function cameraShot() {
    if (photoPending) return;
    close();
    photoPending = true;
    life.capture((source) => {
      photoPending = false;
      try {
        // The call portrait lives in the HTML overlay, outside the canvas.
        previewPhoto(studio.encodePhoto(source));
      } catch {
        notify("Couldn’t take that photo. Try a different view.");
      }
    });
  }
  function together(g) {
    open("Together");
    const nearby = life.nearbyFriends();
    if (g && !nearby.includes(g))
      return hint("Move close to your friend first.");
    g ??= nearby[0];
    if (g) {
      hint("With @" + g.name + " · They can accept in Actions.");
      if (nearby.length > 1) {
        const friends = grid();
        for (const friend of nearby)
          button(
            friends,
            "@" + friend.name,
            "",
            () => together(friend),
            friend === g ? "book-selected" : "",
          );
      }
      const menu = grid();
      for (const [id, label, icon] of [
        ["hold", "Hold hands", "🤝"],
        ["hug", "Hug", "🤗"],
        ["kiss", "Kiss", "💗"],
        ["dance", "Dance together", "🩰"],
        ["blueberries", "Give blueberries", "🫐"],
      ]) {
        if (id !== "kiss" && !life.canPair(g)) continue;
        button(
          menu,
          label,
          icon,
          go(() => life.ask(g, id)),
        );
      }
    } else
      hint(
        "Stand near a friend to give blueberries, hug, kiss, dance or hold hands.",
      );
    if (life.blueberries)
      action(
        "Eat blueberries" +
          (life.blueberries > 1 ? " (" + life.blueberries + ")" : ""),
        go(life.eatBlueberries),
      );
    if (guests.size && !nearby.length)
      action(
        "Find my friends",
        go(() => regroup()),
      );
    action(
      "Wave",
      go(() => life.act("wave", 2.5)),
      "paper-link",
    );
    action(
      "Dance",
      go(() => life.act("dance")),
      "paper-link",
    );
  }
  function garden() {
    open("Kitchen garden");
    const patch = diary.decor.garden,
      stage = life.growth();
    if (!patch) {
      hint(
        "Plant by the front steps. Water together, or come back in half an hour.",
      );
      const g = grid();
      for (const seed of ["flowers", "carrots"])
        button(
          g,
          seed === "flowers" ? "Plant flowers" : "Plant carrots",
          seed === "flowers" ? "🌷" : "🥕",
          async () => {
            await diary.save("plant", { crop: seed });
            close();
            life.goto("garden");
            life.act("feed", 2);
          },
        );
    } else {
      hint(
        "Your " +
          patch.crop +
          (stage === 3
            ? " are ready to pick!"
            : " are growing. " + stage + " of 3 stages."),
      );
      const bar = node("div", "", "garden-steps");
      for (let i = 0; i < 3; i++)
        node(
          "span",
          i < stage ? (patch.crop === "flowers" ? "🌷" : "🥕") : "🌱",
          "",
          bar,
        );
      action(
        stage === 3 ? "Pick " + patch.crop : "Water the garden",
        async () => {
          const harvest = stage === 3;
          await diary.save("plant", { crop: harvest ? "pick" : "water" });
          close();
          life.goto("garden");
          life.act("feed", 2);
          if (harvest && patch.crop === "flowers")
            compose("flowers", "Kitchen garden");
          else if (harvest) {
            await diary.write("souvenir", "Homegrown carrots", "Garden");
            notify("Carrots harvested! Feed the animals by the bridge.");
          } else
            valleySounds.animal(
              "splash",
              me.root.position.x,
              me.root.position.z,
            );
        },
      );
    }
    action(
      "Walk to the beds",
      go(() => life.goto("garden")),
      "paper-link",
    );
  }
  // Book pages share one inventory with the ground editor and the house.
  // Keep the visible page current when another walker contributes an item.
  let packPage,
    latestBag,
    waypoint,
    busyPacking = false;
  // Follow the view even when rowing backwards or rotating the camera.
  // A pin belongs to this walk and never changes the household's map.
  function pointToOuting() {
    if (!waypoint || life.room) return "";
    if (!waypoint.active) {
      waypoint = null;
      return "";
    }
    const p = me.root.position,
      dx = waypoint.x - p.x,
      dz = waypoint.z - p.z;
    const distance = hypot(dx, dz);
    if (
      distance <= waypoint.reach &&
      !life.mode &&
      outings.near() === waypoint
    ) {
      notify("You found " + waypoint.name + " ♡");
      waypoint = null;
      return "";
    }
    const i = Math.round(((Math.atan2(dx, -dz) + yaw) * 4) / PI);
    return (
      ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][i & 7] +
      " " +
      Math.ceil(distance) +
      " m"
    );
  }
  function directions(site) {
    action(
      "Visit " + site.name,
      go(() => {
        waypoint = null;
        outings.visit(site);
      }),
    );
    action(
      waypoint === site ? "Remove pin" : "Pin on chart",
      go(() => {
        waypoint = waypoint === site ? null : site;
        if (waypoint)
          notify(
            life.room
              ? "Head outside to follow the arrow."
              : "Follow the arrow in Actions to " + site.name + ".",
          );
      }),
      "paper-link",
    );
  }
  const stock = () => diary.decor.world?.bag || worldPlan.starter();
  const goods = { ...worldPlan.supplies, ...worldPlan.crafts };
  const amount = (k) => stock().items[k] || 0;
  const slots = { table: "Kitchen table", mantel: "Fireplace mantel" };
  function syncPack() {
    const next = diary.decor.world?.bag;
    if (next === latestBag) return;
    const before = latestBag;
    latestBag = next;
    const present = next?.gifts.find((g) => g.to === nickname);
    $("#rucksack").textContent = present ? "Backpack · Gift" : "Backpack";
    $("#rucksack").setAttribute("aria-label", $("#rucksack").textContent);
    $("#rucksack").dataset.icon = present ? "🎁" : "🎒";
    if (present && !before?.gifts.some((g) => g.id === present.id))
      notify("@" + present.from + " left you a present in the backpack.");
    if (packPage && !busyPacking && dialog.open) {
      const offset = dialog.querySelector(".book-scroll").scrollTop;
      packPage();
      dialog.querySelector(".book-scroll").scrollTop = offset;
    }
  }
  async function trade(op, done) {
    if (busyPacking) return;
    const token = page;
    busyPacking = true;
    try {
      await worldEdit.trade(op);
      if (page !== token) return;
      valleySounds.chime();
      done?.();
    } finally {
      busyPacking = false;
    }
  }
  function gather(item, done) {
    return trade({ action: "gather", item }, done);
  }
  function iconFor(k, parent, large = false) {
    const art = node("span", "", "bag-art" + (large ? " large" : ""), parent);
    art.setAttribute("aria-hidden", "true");
    art.style.backgroundPosition = valleyEditor.artPosition(k);
    return art;
  }
  function card(g, k, caption, fn) {
    const b = button(g, goods[k][0], "", fn);
    b.prepend(iconFor(k, b));
    if (caption) node("small", caption, "", b);
    return b;
  }
  function ready(k) {
    return Object.entries(worldPlan.crafts[k][2]).every(
      ([id, n]) => amount(id) >= n,
    );
  }
  function collection(keys) {
    const row = grid("bag-items");
    for (const k of keys) card(row, k, "× " + amount(k), () => detail(k));
  }
  function backpack() {
    open("Our backpack", null);
    packPage = backpack;
    const { items, gifts, home } = stock();
    const tools = grid("bag-tabs");
    button(tools, "Make", "🧵", () => recipes());
    button(tools, "Explore", "🧭", guide);
    if (life.kite)
      action(
        "Reel in kite",
        go(() => life.showKite(false)),
        "paper-link",
      );
    for (const gift of gifts) {
      const mine = gift.to === nickname;
      if (!mine && gift.from !== nickname) continue;
      action(
        mine
          ? "🎁  Open gift from @" + gift.from
          : "Unwrap gift for @" + gift.to,
        () =>
          trade({ action: "open", id: gift.id }, () => {
            detail(gift.item);
            if (mine) notify("From @" + gift.from + " with love ♡");
          }),
        mine ? "primary" : "paper-link",
      );
    }
    const made = Object.keys(items).filter((k) => worldPlan.crafts[k]),
      raw = Object.keys(items).filter((k) => worldPlan.supplies[k]);
    if (made.length) {
      node("h3", "Made together", "bag-title");
      collection(made);
    }
    if (raw.length) {
      node("h3", "Gathered", "bag-title");
      collection(raw);
    }
    if (!made.length && !raw.length) {
      const first = outings.closest("apples");
      node("div", "🧺", "bag-empty");
      hint(
        "Share one backpack. Pick apples together and press your first jug of juice.",
      );
      if (first)
        action(
          "Visit " + first.name,
          go(() => outings.visit(first)),
        );
    }
    for (const [slot, k] of Object.entries(home)) {
      action(
        slots[slot] + " · Pack up " + goods[k][0].toLowerCase(),
        () => trade({ action: "display", slot, item: null }, backpack),
        "paper-link",
      );
    }
    hint(
      diary.shared
        ? "Everyone in this valley can use what you gather."
        : "Quick room · Items last until the host leaves.",
    );
  }
  function recipes() {
    open("Make together", backpack);
    packPage = recipes;
    const row = grid("bag-items");
    const keys = Object.keys(worldPlan.crafts).sort(
      (a, b) => Number(ready(b)) - Number(ready(a)),
    );
    for (const item of keys) {
      const needs = Object.entries(goods[item][2]);
      const text = ready(item)
        ? "Ready to make"
        : needs
            .map(
              ([k, n]) => goods[k][1] + " " + Math.min(amount(k), n) + "/" + n,
            )
            .join("  ");
      card(row, item, text, () => recipe(item)).classList.toggle(
        "can-make",
        ready(item),
      );
    }
  }
  function recipe(item, back = recipes) {
    const [name, , ingredients] = goods[item];
    open(name, back);
    packPage = () => recipe(item, back);
    iconFor(item, body, true);
    const row = grid("bag-items");
    for (const [k, n] of Object.entries(ingredients))
      card(row, k, amount(k) + " / " + n, () =>
        locate(k, () => recipe(item, back)),
      ).classList.toggle("can-make", amount(k) >= n);
    if (ready(item))
      action("Make " + name.toLowerCase(), () =>
        trade({ action: "make", item }, () => detail(item)),
      );
    else hint("Tap an ingredient to find it on the map.");
  }
  function detail(item) {
    if (!amount(item)) return backpack();
    const [name, , , use] = goods[item];
    open(name, backpack);
    packPage = () => detail(item);
    iconFor(item, body, true);
    hint(amount(item) + " in our backpack");
    if (worldPlan.crafts[item]) {
      if (use === "fly" && !life.room && !life.mode)
        action(
          life.kite ? "Reel in kite" : "Fly the kite",
          go(() => life.showKite(!life.kite)),
        );
      if (use === "food" && !life.mode)
        action("Enjoy a serving", () =>
          trade(
            { action: "eat", item },
            go(() => life.act("eat", 3)),
          ),
        );
      const row = grid("bag-tabs");
      if (worldPlan.tableware.includes(item)) {
        for (const [slot, label] of Object.entries(slots)) {
          if (stock().home[slot] === item) continue;
          button(row, label, slot === "table" ? "🍽️" : "🔥", () =>
            trade(
              { action: "display", slot, item },
              go(() => {
                life.travel(slot === "table" ? "kitchen" : "lounge");
                notify("Placed on the " + label.toLowerCase() + ".");
              }),
            ),
          );
        }
      }
      if (!life.room && !life.mode)
        button(
          row,
          "Place outside",
          "🌿",
          go(() => valleyEditor.placeCraft(item)),
        );
      else hint("Step outside to place this in the valley.");
    } else {
      action("Find more", () => locate(item, () => detail(item)));
    }
    const friends = life.nearbyFriends();
    for (const g of friends)
      action(
        "🎁  Give to @" + g.name,
        () => {
          if (!life.nearbyFriends().includes(g))
            throw Error("Move close to your friend first.");
          return trade(
            { action: "wrap", item, to: g.name, from: nickname },
            () => {
              backpack();
              notify("Wrapped for @" + g.name + " ♡");
            },
          );
        },
        "paper-link",
      );
    if (!friends.length) hint("Stand near a friend to wrap one as a gift.");
    if (worldPlan.supplies[item]) {
      node("h3", "Make with this", "bag-title");
      const row = grid("bag-items");
      for (const [k, [, , needs]] of Object.entries(worldPlan.crafts))
        if (needs[item]) card(row, k, "", () => recipe(k, () => detail(item)));
    }
  }
  function locate(item, back) {
    open(goods[item][0], back);
    const site =
      item === "fish"
        ? outings.stops.find((s) => s.id === "pier" && s.active)
        : outings.closest(item);
    if (!site) return hint("Look for water and use Go fishing on the bank.");
    const map = node("canvas", "", "island-chart");
    drawIslandChart(map, site);
    hint(
      (item === "fish" ? "Cast near the shore at " : "Follow the heart to ") +
        site.name +
        ".",
    );
    directions(site);
  }
  function guide() {
    open("Island outings", backpack);
    const map = node("canvas", "", "island-chart");
    drawIslandChart(map);
    hint(
      "Choose a stop to visit or pin on your chart. Daisies mark supplies along the way.",
    );
    const row = grid("bag-tabs");
    for (const site of outings.stops)
      if (site.active)
        button(row, site.name, site.icon, () => destination(site));
  }
  function destination(site) {
    open(site.name, guide);
    const map = node("canvas", "", "island-chart");
    drawIslandChart(map, site);
    hint(site.story);
    directions(site);
    hint(site.items.map((k) => goods[k][1] + " " + goods[k][0]).join("  ·  "));
  }
  function outing(site, picked) {
    if (!site || outings.near() !== site) return backpack();
    open(site.name, backpack);
    packPage = () => outing(site);
    if (site.story) hint(site.story);
    if (site.id === "basket")
      action(
        "Ride a balloon",
        go(() => life.fly(true)),
      );
    if (["picnic", "tea"].includes(site.id))
      action(
        "Spread a picnic",
        go(() => life.act("picnic")),
      );
    if (site.id === "lighthouse") action("Look at the stars", sky);
    if (site.id === "pier")
      action(
        "Cast a line",
        go(() => {
          if (!life.nearWater()) life.goto("harbour");
          life.fish();
        }),
      );
    if (site.id === "tent" && amount("kite"))
      action(
        "Fly the kite",
        go(() => life.showKite(true)),
      );
    const row = grid("bag-items");
    for (const item of site.items) {
      const b = button(
        row,
        outings.labels[item],
        "",
        async () => {
          if (outings.near() !== site) throw Error("Step close again.");
          return gather(item, () => {
            life.act("wave", 1.3);
            if (item === "apples") gardenArt.pick(site.x, site.z);
            else gardenArt.wish(me.root.position.x, me.root.position.z);
            outing(site, item);
          });
        },
        "can-make",
      );
      b.prepend(iconFor(item, b));
      const count = node("small", amount(item) + " in backpack", "", b);
      count.setAttribute("aria-live", "polite");
      if (item === picked) b.classList.add("gathered");
    }
    const local = site.recipes.length
      ? site.recipes
      : Object.keys(worldPlan.crafts).filter((k) => goods[k][2][site.items[0]]);
    if (local.length) {
      node("h3", "Make here", "bag-title");
      const g = grid("bag-items");
      for (const k of local)
        card(g, k, ready(k) ? "Ready to make" : "Recipe", () =>
          recipe(k, () => outing(site)),
        );
    }
    action("Open backpack", backpack, "paper-link");
  }
  function chart(back) {
    open("Island chart", back);
    const map = node("canvas", "", "island-chart");
    map.setAttribute("role", "img");
    map.setAttribute(
      "aria-label",
      "North is up. The pink arrow points where you are looking. Gold rings mark the boat landings.",
    );
    drawIslandChart(map, waypoint);
    if (waypoint) {
      hint(
        "The heart marks " + waypoint.name + ". Follow the arrow in Actions.",
      );
      action(
        "Remove pin",
        () => {
          waypoint = null;
          chart(null);
        },
        "paper-link",
      );
    }
    hint(
      "The pink arrow shows your view. Look for gold rings to find a landing. You can also step ashore on any beach.",
    );
    if (life.mode === "row") action("Keep rowing", close);
    else if (life.nearWater() && !life.mode)
      action(
        "Row a boat",
        go(() => life.row()),
      );
    else action("Return to the walk", close);
    action("Island outings", guide, "paper-link");
  }
  function adventures() {
    open("Out for a walk");
    const g = grid("tiles");
    const jump = (title, icon, run) => button(g, title, icon, go(run));
    jump("Harbour", "⚓", () => life.goto("harbour"));
    button(g, "Island outings", "🧭", guide);
    jump(life.mode === "fly" ? "Land" : "Dandelion flight", "🌼", () =>
      life.mode === "fly" ? life.use({ id: "land" }) : life.fly(),
    );
    jump(
      landmarks.isOriginal("lighthouse") ? "Lighthouse beach" : "Lighthouse",
      "🌊",
      () => life.goto("lighthouse"),
    );
    jump("Fishing", "🎣", () => {
      if (!life.nearWater() || life.mode) life.goto("water");
      if (!life.nearWater()) {
        notify("Step closer to the water to cast.");
        return;
      }
      life.fish();
    });
    jump(life.mode === "row" ? "Leave boat" : "Rowboat", "🛶", () => {
      if (life.mode === "row") return life.use({ id: "beach" });
      if (!life.nearWater() || life.mode) life.goto("harbour");
      life.row();
    });
    jump("Picnic", "🧺", () => {
      if (life.room || life.mode || me.water.swim || me.water.pad)
        life.travel("", -2.8, 13.4);
      life.act("picnic");
    });
    jump("Feed animals", "🐑", () => {
      if (life.room || life.mode || !wildlife.nearby()) life.goto("animal");
      const animal = wildlife.nearby();
      if (animal) life.use({ id: "feed", subject: animal });
      else notify("Move close to the sheep or ducks.");
    });
    button(g, "Pick flowers", "💐", () =>
      compose("flowers", "Wildflower meadow"),
    );
    button(g, "Treasures", "💛", () => album("souvenir"));
    jump("Stargaze", "✨", () => {
      life.travel("balcony");
      sky();
    });
    jump("Ballet pavilion", "🩰", () => life.goto("ballet"));
    jump("Ice skating", "⛸️", () => life.goto("skating"));
    jump("Sauna house", "🧖", () => life.goto("sauna"));
    action(
      "Back to the trail",
      go(() => life.travel("", -0.85, 13.8)),
      "paper-link",
    );
  }
  function sky() {
    open("Through the telescope");
    const field = node("div", "", "telescope");
    field.setAttribute("role", "img");
    field.setAttribute(
      "aria-label",
      "A moving star field and a hidden constellation",
    );
    const sky = node("canvas", "", "", field),
      ctx = sky.getContext("2d");
    sky.width = sky.height = 480;
    const start = performance.now(),
      ticket = page;
    const stars = [
      [0.2, 0.43],
      [0.38, 0.26],
      [0.5, 0.4],
      [0.64, 0.26],
      [0.8, 0.43],
      [0.5, 0.72],
      [0.2, 0.43],
    ];
    function paint(now) {
      if (page !== ticket || !dialog.open) return;
      const elapsed = (now - start) * 0.001;
      ctx.fillStyle = "#23355b";
      ctx.fillRect(0, 0, 480, 480);
      ctx.fillStyle = "#ffe6aa";
      for (let i = 1; i < 200; i++) {
        ctx.globalAlpha = 0.6 + 0.37 * sin(elapsed * 2 + i);
        const x = (i * 347.36 + elapsed * 2) % 480,
          y = (i * i * 31.49) % 480;
        ctx.fillRect(x, y, (i % 3) + 1, (i % 3) + 1);
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let i = 0; i < stars.length; i++) {
        const [x, y] = stars[i];
        ctx.lineTo(x * 480, y * 480);
        ctx.fillRect(x * 480 - 4, y * 480 - 4, 9, 9);
      }
      ctx.strokeStyle = "#ffe9ad";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.stroke();
      requestAnimationFrame(paint);
    }
    requestAnimationFrame(paint);
    hint("The heart constellation shines over the valley.");
    action("Keep a star", async () => {
      await diary.write(
        "souvenir",
        "A star from the heart constellation",
        "Balcony",
      );
      close();
      valleySounds.chime();
    });
  }
  function food() {
    open("Kitchen");
    const g = grid();
    for (const [meal, name, icon] of [
      ["tea", "Brew tea", "🫖"],
      ["cake", "Bake a cake", "🍰"],
      ["breakfast", "Make breakfast", "🍳"],
    ])
      button(g, name, icon, async () => {
        await diary.set("meal", meal);
        close();
        life.act("eat", 3);
        valleySounds.chime();
        notify("Served on the kitchen table.");
      });
    button(g, "Make together", "🥧", recipes);
    button(g, "Leave a note", "📝", () => compose("note", "Kitchen table"));
    if (diary.decor.meal)
      action("Enjoy the " + diary.decor.meal, async () => {
        await diary.set("meal", "");
        close();
        life.act("eat", 4);
      });
  }
  function spot(id) {
    switch (id) {
      case "stove":
      case "table":
        return food();
      case "books":
        return album("journal");
      case "desk":
        return compose("letter", "Writing desk");
      case "easel":
        return easel();
      case "album":
        return album("board");
      case "trunk":
        return album("souvenir");
      case "telescope":
      case "stars":
        return sky();
      case "bedside":
        return compose("note", "Bedside");
      case "wardrobe":
        return wardrobe();
      case "fireplace":
      case "record": {
        const k = id === "record" ? "playing" : "fire";
        return diary.set(k, !diary.decor[k]).catch((e) => notify(e.message));
      }
    }
  }
  return {
    main,
    outing,
    gather,
    backpack,
    hideActions,
    tapAlbum,
    choosePhoto,
    photoFields,
    spot,
    together,
    garden,
    mailbox,
    show,
    location,
    reset,
    mail,
    get painting() {
      return painting;
    },
  };
})();
