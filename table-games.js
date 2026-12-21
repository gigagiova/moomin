const tableGames = (() => {
  const R = puzzleRules,
    { icon, lid, fruit } = puzzleArt;
  const panel = $("#puzzle-table"),
    body = $("#puzzle-content"),
    heading = $("#puzzle-title"),
    back = $("#puzzle-back"),
    invite = $("#puzzle-invite");
  const summaries = [
    "Steer two pieces home",
    "Route water to every flower",
    "Uncover a stitched picture",
    "Crack a secret fruit code",
  ];
  const instructions = [
    "One tilt slides both pieces until a wall or the other piece stops them. Park the sun on the gold ring and the moon on the blue ring at the same time. One player tilts up and down, the other left and right.",
    "Tap a tile to turn it clockwise. Match the channels edge to edge so water from the spring reaches every tile. You turn the tiles marked with your badge. Crossroads already connect in every direction.",
    "Each number gives the length of one group of stitches, in order. Leave at least one empty square between groups. A 3 and a 1 could be three stitches, a space, then a single stitch. One of you sees row clues and the other sees columns. Tap to stitch, tap again to cross out, then tap to clear. Only stitches count.",
    "Tap one of your slots, then choose a fruit. Check the code together. Gold counts fruit in exactly the right place. Blue counts correct fruit in a different place. These totals describe the whole guess. Each fruit counts once. One player sees each total.",
  ];
  const fruitNames = [
    "strawberry",
    "plum",
    "pear",
    "lemon",
    "orange",
    "cherries",
  ];
  const levels = ["Tricky", "Hard", "Expert"];
  const axis = ["↕", "↔"],
    arrows = ["↑", "→", "↓", "←"];
  const number = () => crypto.getRandomValues(new Uint32Array(1))[0];
  const validId = (n) => Number.isInteger(n) && n >= 0 && n < 2 ** 32;
  const validRound = (d) =>
    validId(d.seed) &&
    [0, 1, 2, 3].includes(d.game) &&
    [0, 1, 2].includes(d.level);
  let board = null,
    role = 2,
    otherId = null,
    token = null,
    waiting = null,
    offer = null,
    timer,
    offerTimer,
    level = 0,
    kind = 0,
    activeSlot = 0,
    help = false,
    tip = null,
    notice = "",
    latest = -1,
    confirmReset = false;
  function element(tag, parent, cls = "", text = "") {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  }
  const box = (parent, cls, text) => element("div", parent, cls, text);
  function button(parent, text, fn, cls = "", label = "") {
    const el = element("button", parent, cls, text);
    el.type = "button";
    el.onclick = fn;
    if (label) el.setAttribute("aria-label", label);
    return el;
  }
  function art(parent, svg) {
    const el = element("span", parent, "game-art");
    el.innerHTML = svg;
    return el;
  }
  function title(name, goBack) {
    heading.textContent = name;
    back.style.visibility = goBack ? "visible" : "hidden";
    back.onclick = goBack || null;
    body.replaceChildren();
  }
  function open() {
    if (panel.open) return;
    life.stop();
    resetInput();
    document.body.classList.add("at-table");
    panel.showModal();
    menu();
    if (offer) panel.append(invite);
  }
  function menu(message = "") {
    leave();
    title("Table puzzles", null);
    const main = box(body, "game-menu");
    box(main, "game-sub", message || "Choose a puzzle for two");
    const books = box(main, "game-boxes");
    R.titles.forEach((name, i) => {
      const el = button(books, "", () => choose(i), "game-box box-" + i);
      art(el, lid(i));
      element("strong", el, "", name);
      element("small", el, "", summaries[i]);
    });
    const row = box(main, "game-levels");
    levels.forEach((name, i) => {
      const el = button(row, name, () => {
        level = i;
        for (const item of row.children)
          item.setAttribute("aria-pressed", String(item === el));
      });
      el.setAttribute("aria-pressed", String(level === i));
    });
  }
  function choose(i) {
    decline();
    kind = i;
    title(R.titles[i], () => menu());
    const main = box(body, "game-menu choice-page");
    art(main, lid(i)).classList.add("box-" + i);
    box(main, "game-sub", levels[level] + " · " + summaries[i]);
    box(main, "game-invites");
    updateInvites();
    button(
      main,
      "Practise both roles",
      () => begin({ game: i, seed: number(), level }, 2),
      "game-secondary",
    );
  }
  function updateInvites() {
    const people = body.querySelector(".game-invites");
    if (!people) return;
    people.replaceChildren();
    for (const g of guests.values())
      button(people, "Invite @" + g.name, () => ask(g.id), "game-primary");
    if (!guests.size)
      box(
        people,
        "game-copy",
        "Invite a friend to your walk to play together.",
      );
  }
  function showWaiting(id) {
    title(R.titles[kind], () => menu());
    const main = box(body, "game-menu choice-page");
    art(main, lid(kind)).classList.add("box-" + kind);
    box(main, "game-sub", "Waiting for @" + guests.get(id).name + "…");
    button(main, "Cancel invitation", () => menu(), "game-secondary");
  }
  function send(to, op, extra = {}, session = token) {
    const c = hosting ? connections.get(to) : link;
    if (!c?.open || !guests.has(to)) return false;
    c.send({ kind: "puzzle", to, op, token: session, ...extra });
    return true;
  }
  function ask(id) {
    decline();
    if (!guests.has(id)) return menu("Your friend left the walk.");
    token = number();
    waiting = { id, game: kind, level, seed: number() };
    if (!send(id, "offer", { game: kind, level, seed: waiting.seed }))
      return menu("Couldn’t reach your friend.");
    showWaiting(id);
    timer = setTimeout(
      () => menu("Invitation expired. Try again when you’re ready."),
      45000,
    );
  }
  function clearOffer() {
    clearTimeout(offerTimer);
    offer = null;
    invite.hidden = true;
  }
  function decline() {
    if (offer) send(offer.id, "pass", {}, offer.token);
    clearOffer();
  }
  function accept() {
    if (!offer) return;
    const d = offer;
    clearOffer();
    if (!guests.has(d.id)) return;
    if (life.room !== "lounge") life.travel("lounge");
    open();
    token = d.token;
    otherId = d.id;
    if (!send(otherId, "yes")) return menu("Your friend left the walk.");
    begin(d, 1);
  }
  $("#puzzle-join").onclick = accept;
  $("#puzzle-pass").onclick = decline;
  function receive(id, d) {
    if (!validId(d.token) || !guests.has(id)) return;
    if (d.op === "offer") {
      if (!validRound(d)) return;
      if (
        offer ||
        waiting ||
        board ||
        arranger.active ||
        ($("dialog[open]") && !panel.open)
      )
        return send(id, "pass", {}, d.token);
      offer = {
        id,
        game: d.game,
        level: d.level,
        seed: d.seed,
        token: d.token,
      };
      invite.querySelector("span").textContent =
        "@" + guests.get(id).name + " invites you to " + R.titles[d.game];
      invite.hidden = false;
      if (panel.open) panel.append(invite);
      else document.body.append(invite);
      offerTimer = setTimeout(decline, 45000);
      return;
    }
    if (d.op === "leave" && offer?.id === id && offer.token === d.token)
      return clearOffer();
    if (d.token !== token) return;
    if (waiting?.id === id) {
      if (d.op === "pass" || d.op === "leave")
        return menu("Your friend is busy. Try again later.");
      if (d.op === "yes") {
        clearTimeout(timer);
        otherId = id;
        const start = waiting;
        waiting = null;
        begin(start, 0);
      }
      return;
    }
    if (otherId !== id || !board) return;
    if (d.op === "leave") return depart(id);
    if (d.op === "round" && role === 1 && board.done && validRound(d))
      return begin(d, 1);
    if (d.seed !== board.seed) return;
    if (d.op === "again" && role === 0 && board.done)
      return another(d.switchBox === true);
    if (d.op === "play" && role === 0) commit(1, d.action, d.i, d.value);
    else if (d.op === "commit" && role === 1 && [0, 1].includes(d.role))
      commit(d.role, d.action, d.i, d.value);
  }
  function depart(id) {
    if (offer?.id === id) clearOffer();
    if (waiting?.id === id) return menu("Your friend left the walk.");
    if (id !== otherId) return;
    otherId = null;
    role = 2;
    notice = "Your partner left. You can finish both roles.";
    draw();
  }
  function leave() {
    if (otherId || waiting) send(otherId || waiting.id, "leave");
    clearTimeout(timer);
    otherId = token = waiting = board = null;
    role = 2;
  }
  function close() {
    if (!panel.open) return;
    leave();
    decline();
    panel.close();
    body.replaceChildren();
    document.body.classList.remove("at-table");
    resetInput();
  }
  function reset() {
    close();
    clearOffer();
  }
  $("#puzzle-close").onclick = close;
  panel.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  function begin(d, seat) {
    decline();
    board = R.create(d.game, d.seed, d.level);
    kind = d.game;
    level = d.level;
    role = seat;
    activeSlot = seat === 1 ? 1 : 0;
    notice = "";
    latest = -1;
    tip = null;
    help = confirmReset = false;
    if (otherId) callView.display();
    draw();
  }
  function nextKind() {
    return (kind + 1) % R.titles.length;
  }
  function another(switchBox = false) {
    if (role === 1)
      return send(otherId, "again", { seed: board.seed, switchBox });
    const round = {
      game: switchBox ? nextKind() : kind,
      level: switchBox ? level : min(2, level + 1),
      seed: number(),
    };
    if (!switchBox && kind === 2 && round.level === level) {
      for (
        let k = 0;
        k < 8 &&
        R.create(kind, round.seed, level).solution.join() ===
          board.solution.join();
        k++
      )
        round.seed = number();
    }
    if (role === 0) send(otherId, "round", round);
    begin(round, role);
  }
  // The inviter orders the moves, including simultaneous taps on two
  // devices. Both clients validate and replay that same ordered sequence.
  function play(action, i, value) {
    if (!board || board.done) return;
    if (
      kind === 0 &&
      action === "move" &&
      R.slide(board, board.cells, i).join() === board.cells.join()
    ) {
      notice = "That way is blocked.";
      return draw();
    }
    if (role === 1) {
      if (!send(otherId, "play", { action, i, value, seed: board.seed }))
        return depart(otherId);
      if (kind === 3 && action === "move") {
        nextSlot(i);
        draw();
      }
    } else commit(role, action, i, value);
  }
  function nextSlot(i) {
    for (let j = 1; j < board.n; j++) {
      const next = (i + j) % board.n;
      if (board.cells[next] === -1 && R.allowed(role, next % 2)) {
        activeSlot = next;
        break;
      }
    }
  }
  function commit(actor, action, i, value) {
    const old = board.cells;
    if (!R.apply(board, actor, action, i, value)) return;
    if (role === 0)
      send(otherId, "commit", {
        action,
        i,
        value,
        role: actor,
        seed: board.seed,
      });
    if (kind === 3 && action === "move" && actor === role && role !== 1)
      nextSlot(i);
    if (action === "reset") activeSlot = role === 1 ? 1 : 0;
    latest = action === "move" && actor !== role ? i : -1;
    tip = null;
    notice = "";
    confirmReset = false;
    valleySounds.puzzle(board.done, board.moves % 5);
    draw(action === "move" ? old : null);
  }
  function roleText() {
    if (role === 2) return "Practice · Both roles";
    const name = Array.from(guests.get(otherId)?.name || "");
    const partner =
      "@" +
      (name.length > 10 ? name.slice(0, 9).join("") + "…" : name.join(""));
    return [
      "You " + axis[role] + "  ·  " + partner + " " + axis[1 - role],
      (role ? "You turn moons" : "You turn suns") +
        "  ·  " +
        partner +
        (role ? " turns suns" : " turns moons"),
      (role ? "Your columns" : "Your rows") +
        "  ·  " +
        partner +
        (role ? " has rows" : " has columns"),
      (role ? "You see misplaced" : "You see exact") +
        "  ·  " +
        partner +
        (role ? " sees exact" : " sees misplaced"),
    ][kind];
  }
  function draw(old) {
    const s = board;
    if (!s) return;
    const focus = document.activeElement?.dataset?.cell;
    title(R.titles[kind], () => menu());
    const wrap = box(body, "game-play game-" + kind);
    const top = box(wrap, "game-top");
    box(top, "game-role", roleText());
    if (s.done) {
      const work = box(wrap, "game-work solved");
      const scene = box(work, "game-scene");
      scene.inert = true;
      [trails, garden, quilt, vault][kind](
        scene,
        document.createElement("div"),
        old,
      );
      const win = box(work, "game-side game-win");
      element(
        "h3",
        win,
        "",
        role === 2 ? "Puzzle solved!" : "You did it together!",
      );
      box(win, "game-sub", levels[level] + " · " + progress());
      button(
        win,
        level < 2
          ? "Next level · " + levels[level + 1]
          : "Another expert board",
        () => another(),
        "game-primary",
      );
      button(
        win,
        "Play " + R.titles[nextKind()],
        () => another(true),
        "game-secondary",
      );
      return;
    }
    if (help) {
      const info = box(wrap, "game-help");
      art(info, lid(kind)).classList.add("box-" + kind);
      box(
        info,
        "game-copy",
        instructions[kind] +
          (kind === 3
            ? level
              ? " Fruit can repeat."
              : " Every fruit is different."
            : ""),
      );
      button(
        info,
        "Back to the board",
        () => {
          help = false;
          draw();
        },
        "game-primary",
      );
      return;
    }
    const work = box(wrap, "game-work");
    const scene = box(work, "game-scene");
    const side = box(work, "game-side");
    const detail = box(side, "game-detail");
    box(
      detail,
      "game-goal",
      [
        "Tilt both pieces into their matching rings.",
        "Turn the channels to water every tile.",
        "Stitch the picture. Numbers give group lengths.",
        level
          ? "Crack the lock. Fruit can repeat."
          : "Crack the lock. All four fruits differ.",
      ][kind],
    );
    box(detail, "game-count", levels[level] + " · " + progress());
    [trails, garden, quilt, vault][kind](scene, side, old);
    if (tip || notice) {
      button(
        side,
        notice || tip.text,
        () => {
          tip = null;
          notice = "";
          draw();
        },
        "game-tip",
      );
    }
    const tools = box(side, "game-tools");
    if (confirmReset) {
      button(tools, "Keep playing", () => {
        confirmReset = false;
        draw();
      });
      button(tools, "Restart board", () => play("reset"));
    } else {
      button(tools, "Rules", () => {
        help = true;
        draw();
      });
      button(tools, "Hint", () => {
        tip = tip ? null : R.hint(s, role);
        notice = "";
        draw();
      });
      button(tools, "Undo", () => play("undo")).disabled = !s.history.length;
      button(tools, "Restart", () => {
        confirmReset = true;
        draw();
      });
    }
    if (focus != null)
      body
        .querySelector('[data-cell="' + focus + '"]')
        ?.focus({ preventScroll: true });
  }
  function progress() {
    const s = board;
    if (kind === 0)
      return (
        s.moves + (s.moves === 1 ? " tilt" : " tilts") + " · Best " + s.par
      );
    if (kind === 1)
      return R.watered(s).size + " / " + s.cells.length + " watered";
    if (kind === 2) {
      const n = s.cells.filter((x) => x === 1).length;
      return n + (n === 1 ? " stitch" : " stitches");
    }
    return s.guesses.length + (s.guesses.length === 1 ? " guess" : " guesses");
  }
  function mark(el, i) {
    el.dataset.cell = i;
    if (!board.done && latest === i) el.classList.add("friend-move");
    if (tip?.index === i) el.classList.add("game-hint");
    return el;
  }
  function grid(parent, cls) {
    const el = box(parent, "toy-grid " + cls);
    el.style.setProperty("--n", board.n);
    return el;
  }
  const coord = (i, n) =>
    String.fromCharCode(65 + (i % n)) + (1 + Math.floor(i / n));
  function animate(el, from, ms) {
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      el.animate?.([{ transform: from }, { transform: "none" }], {
        duration: ms,
        easing: "cubic-bezier(.2,.8,.32,1)",
      });
  }
  function trails(scene, side, old) {
    const { n, paths, cells, goal } = board;
    const el = grid(scene, "trail-grid");
    paths.forEach((mask, i) => {
      const tile = box(el, "trail-cell");
      if (i % n !== n - 1 && !(mask & 2)) tile.classList.add("east-wall");
      if (i < n * (n - 1) && !(mask & 4)) tile.classList.add("south-wall");
      const target = goal.indexOf(i);
      if (target >= 0) {
        const ring = box(tile, "trail-ring badge-" + target);
        art(ring, icon(target ? "moon" : "sun"));
        if (cells[target] === i) ring.classList.add("home");
      }
    });
    cells.forEach((pos, i) => {
      const piece = art(el.children[pos], icon(i ? "moon" : "sun"));
      piece.classList.add("trail-piece");
      if (old && old[i] !== pos) {
        const dx = (old[i] % n) - (pos % n),
          dy = Math.floor(old[i] / n) - Math.floor(pos / n);
        const unit = 100 / 0.84;
        animate(
          piece,
          "translate(" + dx * unit + "%," + dy * unit + "%)",
          150 + 25 * (Math.abs(dx) + Math.abs(dy)),
        );
      }
    });
    el.setAttribute(
      "aria-label",
      "Sun at " +
        coord(cells[0], n) +
        ", goal " +
        coord(goal[0], n) +
        ". Moon at " +
        coord(cells[1], n) +
        ", goal " +
        coord(goal[1], n),
    );
    const strip = box(side, "tilt-controls");
    for (const d of [3, 0, 2, 1]) {
      const key = mark(
        button(
          strip,
          arrows[d],
          () => play("move", d),
          "tilt",
          "Tilt " + R.directions[d],
        ),
        d,
      );
      key.disabled = !R.allowed(role, d % 2);
    }
  }
  function garden(scene, side, old) {
    const { n, cells, owners, spring } = board,
      wet = R.watered(board);
    const el = grid(scene, "water-grid");
    cells.forEach((mask, i) => {
      const own = R.allowed(role, owners[i]);
      const tile = mark(
        button(
          el,
          "",
          () => play("move", i),
          "water-tile",
          coord(i, n) +
            (owners[i] ? " moon" : " sun") +
            (wet.has(i) ? " watered" : " dry"),
        ),
        i,
      );
      tile.disabled = !own || mask === 15;
      if (wet.has(i)) tile.classList.add("wet");
      const ends = ["32 0", "64 32", "32 64", "0 32"].filter(
        (_, d) => mask & (1 << d),
      );
      const path = ends.map((end) => "M32 32L" + end).join("");
      tile.innerHTML =
        '<svg class="pipes" viewBox="0 0 64 64" aria-hidden="true"><path d="' +
        path +
        '" stroke="#685038" stroke-width="16"/><path d="' +
        path +
        '" stroke="currentColor" stroke-width="10"/></svg>';
      if (old && old[i] !== mask)
        animate(tile.querySelector(".pipes"), "rotate(-90deg)", 175);
      if (i === spring || ends.length === 1)
        art(tile, icon(i === spring ? "drop" : "flower")).classList.add(
          "blossom",
        );
      if (mask !== 15)
        art(tile, icon(owners[i] ? "moon" : "sun")).classList.add("game-owner");
    });
  }
  function quilt(scene, side, old) {
    const { n, lines, clues, cells } = board;
    const el = grid(scene, "quilt-grid");
    box(el, "quilt-corner", "✿");
    function clue(k) {
      const rows = k < n,
        show = board.done || R.allowed(role, rows ? 0 : 1);
      const line = lines[k],
        value = clues[k],
        axis = rows ? "row" : "column";
      const label = box(
        el,
        "quilt-clue " + axis,
        show ? value.join(rows ? " " : "\n") : "",
      );
      if (show) {
        const runs = R.runs(line.map((i) => cells[i]));
        if (!R.matches(line, value, cells).length)
          label.classList.add("conflict");
        else if (runs.join() === value.join()) label.classList.add("complete");
      } else {
        label.classList.add("coordinate");
        label.textContent = rows
          ? "Row " + (k + 1)
          : String.fromCharCode(65 + k - n);
      }
    }
    for (let j = 0; j < n; j++) clue(n + j);
    cells.forEach((v, i) => {
      if (i % n === 0) clue((i / n) | 0);
      const name = ["empty", "stitched", "crossed out"][v];
      const tile = mark(
        button(
          el,
          v === 2 && !board.done ? "×" : "",
          () => play("move", i),
          "quilt-tile stitch-" + v,
          coord(i, n) + " " + name,
        ),
        i,
      );
      if (old && old[i] !== v) animate(tile, "scale(.77)", 140);
      if (v === 1) tile.setAttribute("aria-pressed", "true");
    });
    box(side, "quilt-guide", "Tap to stitch · Tap twice to mark a blank");
  }
  function vault(scene, side) {
    const { n, cells, guesses } = board;
    const table = box(scene, "vault-case");
    table.style.setProperty("--n", n);
    function fruitPiece(parent, i) {
      const item = art(parent, icon(fruit[i]));
      item.setAttribute("aria-label", fruitNames[i]);
    }
    const results = box(table, "vault-history");
    if (!guesses.length) {
      art(results, lid(3));
      box(results, "vault-note", "Pick a slot, then a fruit.");
    }
    for (const g of guesses) {
      const row = box(results, "vault-row");
      for (const value of g.cells) fruitPiece(row, value);
      g.score.forEach((v, i) => {
        const count = element(
          "span",
          row,
          "vault-score score-" + i,
          board.done || R.allowed(role, i) ? String(v) : "?",
        );
        count.setAttribute(
          "aria-label",
          (i ? "Misplaced " : "Exact ") + count.textContent,
        );
      });
    }
    const legend = box(table, "vault-legend");
    element("span", legend, "", "● Exact");
    element("span", legend, "", "● Misplaced");
    const row = box(table, "vault-lock");
    cells.forEach((v, i) => {
      const el = mark(
        button(
          row,
          v < 0 ? String(i + 1) : "",
          () => {
            activeSlot = i;
            draw();
          },
          "vault-slot",
          "Slot " + (i + 1) + (v < 0 ? " empty" : " " + fruitNames[v]),
        ),
        i,
      );
      el.disabled = !R.allowed(role, i % 2);
      if (v >= 0) fruitPiece(el, v);
      el.setAttribute("aria-pressed", String(!board.done && activeSlot === i));
    });
    const palette = box(side, "vault-fruit");
    fruit.forEach((name, i) =>
      fruitPiece(
        button(
          palette,
          "",
          () => play("move", activeSlot, i),
          "",
          fruitNames[i],
        ),
        i,
      ),
    );
    const check = button(
      side,
      "Check the lock",
      () => play("try"),
      "game-primary",
    );
    check.disabled =
      cells.includes(-1) ||
      guesses.some((g) => g.cells.join() === cells.join());
    if (!check.disabled && !board.level && new Set(cells).size < n) {
      check.textContent = "Use four different fruits";
      check.disabled = true;
    }
    results.scrollTop = results.scrollHeight;
  }
  function tap(e) {
    const piece = life.model?.pieces.tea;
    if (!piece) return false;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: ((e.clientX - rect.left) * 2) / rect.width - 1,
        y: 1 - ((e.clientY - rect.top) * 2) / rect.height,
      },
      camera,
    );
    if (
      !ray
        .intersectObject(piece, true)
        .some((hit) => !hit.object.material.transparent)
    )
      return false;
    open();
    return true;
  }
  window.addEventListener("keydown", (e) => {
    if (!panel.open || help || board?.kind !== 0 || board.done || e.repeat)
      return;
    const d = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(
      e.code,
    );
    if (d < 0) return;
    e.preventDefault();
    if (R.allowed(role, d % 2)) play("move", d);
  });
  return {
    open,
    close,
    reset,
    tap,
    depart,
    updateInvites,
    receive,
    get partner() {
      return otherId;
    },
    get board() {
      return board;
    },
    get role() {
      return role;
    },
  };
})();
