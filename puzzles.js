// Both ends use the same small deterministic boards. Only an invite, seed
// and player actions need to cross the walk's reliable data channel.
const puzzleRules = (() => {
  const titles = [
    "Twin Trails",
    "Dewdrop Grove",
    "Picnic Quilt",
    "Berry Vault",
  ];
  const directions = ["up", "right", "down", "left"];
  const allowed = (role, owner) => role === 2 || role === owner;
  const integer = (n, max) => Number.isInteger(n) && n >= 0 && n < max;
  const array = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  function random(seed) {
    let x = seed;
    return (n) => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return Math.floor((x / 4294967296) * n);
    };
  }
  function adjacent(i, d, n) {
    if (d === 0) return i >= n ? i - n : -1;
    if (d === 1) return i % n === n - 1 ? -1 : i + 1;
    if (d === 2) return i + n < n * n ? i + n : -1;
    return i % n ? i - 1 : -1;
  }
  function join(paths, i, d, n) {
    const j = adjacent(i, d, n);
    paths[i] |= 1 << d;
    paths[j] |= 1 << ((d + 2) % 4);
  }
  // A random spanning tree. The maze gets extra doorways. For the garden
  // the tree itself is a witness that every flower can receive water.
  function tree(n, pick) {
    const tiles = Array(n * n).fill(0),
      edges = [];
    function extend(i) {
      for (let d = 0; d < 4; d++) {
        const j = adjacent(i, d, n);
        if (j >= 0 && !tiles[j]) edges.push([i, d, j]);
      }
    }
    extend(pick(n * n));
    while (edges.length) {
      const [i, d, j] = edges.splice(pick(edges.length), 1)[0];
      if (tiles[j]) continue;
      join(tiles, i, d, n);
      extend(j);
    }
    return tiles;
  }
  function slide(s, pair, d) {
    const pos = [...pair],
      { n, paths } = s;
    const start =
      d === 0 || d === 2
        ? Math.floor(pos[0] / n) - Math.floor(pos[1] / n)
        : (pos[0] % n) - (pos[1] % n);
    const first = (d === 0 || d === 3 ? start : -start) <= 0 ? 0 : 1;
    for (const i of [first, 1 - first]) {
      while (paths[pos[i]] & (1 << d)) {
        const j = adjacent(pos[i], d, n);
        if (j === pos[1 - i]) break;
        pos[i] = j;
      }
    }
    return pos;
  }
  const same = (a, b) => a.every((x, i) => x === b[i]);
  // Search pairs of positions, since a tilt always affects both pieces.
  function routes(s, from, goal) {
    const queue = [{ pair: from, steps: [] }],
      seen = new Set([from.join()]);
    for (let i = 0; i < queue.length; i++) {
      const { pair, steps } = queue[i];
      if (goal && same(pair, goal)) return steps;
      for (let d = 0; d < 4; d++) {
        const next = slide(s, pair, d),
          key = next.join();
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ pair: next, steps: steps.concat(d) });
      }
    }
    return goal ? null : queue;
  }
  function trails(s, pick) {
    const n = (s.n = 6 + s.level);
    const want = 8 + s.level * 3;
    for (let trial = 0; trial < 20; trial++) {
      s.paths = tree(n, pick);
      for (let k = 0; k < n * n * 0.55; k++) {
        const i = pick(n * n),
          d = pick(4);
        if (adjacent(i, d, n) !== -1) join(s.paths, i, d, n);
      }
      s.cells = [pick(n), n * (n - 1) + pick(n)];
      const choices = routes(s, s.cells).filter(
        (r) =>
          r.steps.length >= want &&
          r.steps.length <= want + 5 &&
          r.pair.every((i) => !s.cells.includes(i)),
      );
      if (choices.length) {
        const goal = choices[pick(choices.length)];
        s.goal = goal.pair;
        s.par = goal.steps.length;
        return;
      }
    }
    // The fallback still picks a reachable goal on an unusually short board.
    const last = routes(s, s.cells).at(-1);
    s.goal = last.pair;
    s.par = last.steps.length;
  }
  const rotate = (m) => ((m << 1) & 15) | (m >> 3);
  function garden(s, pick) {
    const n = (s.n = 5 + s.level);
    s.spring = Math.floor(n / 2) * (n + 1);
    s.solution = tree(n, pick);
    s.owners = s.solution.map((_, i) => ((i % n) + Math.floor(i / n)) % 2);
    s.cells = s.solution.map((mask) => {
      for (let k = pick(4); k > 0; k--) mask = rotate(mask);
      return mask;
    });
    for (const role of [0, 1]) {
      const tiles = s.solution
        .map((_, i) => i)
        .filter((i) => s.owners[i] === role && s.solution[i] !== 15);
      if (tiles.every((i) => s.cells[i] === s.solution[i]))
        s.cells[tiles[0]] = rotate(s.cells[tiles[0]]);
    }
  }
  function watered(s) {
    const wet = new Set([s.spring]);
    for (const i of wet)
      for (let d = 0; d < 4; d++) {
        if (!(s.cells[i] & (1 << d))) continue;
        const j = adjacent(i, d, s.n);
        if (j >= 0 && s.cells[j] & (1 << ((d + 2) % 4))) wet.add(j);
      }
    return wet;
  }
  // Rows and columns describe runs of stitches separated by blank squares.
  function runs(bits) {
    const sizes = [];
    let streak = 0;
    for (const v of bits) {
      if (v === 1) streak++;
      else if (streak) {
        sizes.push(streak);
        streak = 0;
      }
    }
    if (streak) sizes.push(streak);
    return sizes.length ? sizes : [0];
  }
  const lines = (n) =>
    array(n * 2, (r) => array(n, (c) => (r < n ? r * n + c : c * n + r - n)));
  const masks = new Map();
  function possibilities(n, clue) {
    if (!masks.has(n)) {
      const bank = new Map();
      for (let v = 0; v < 2 ** n; v++) {
        const pattern = array(n, (i) => (v & (1 << i) ? 1 : 2)),
          id = runs(pattern).join();
        if (!bank.has(id)) bank.set(id, []);
        bank.get(id).push(pattern);
      }
      masks.set(n, bank);
    }
    return masks.get(n).get(clue.join());
  }
  function matches(line, clue, cells) {
    return possibilities(line.length, clue).filter((row) =>
      line.every((i, k) => !cells[i] || cells[i] === row[k]),
    );
  }
  // Accept only pictures provable by intersecting the possible rows and
  // columns. This rejects ambiguous boards without relying on guesswork.
  function deduce(s, cells) {
    const result = cells.slice();
    let progress = true;
    while (progress) {
      progress = false;
      for (const [k, line] of s.lines.entries()) {
        const patterns = matches(line, s.clues[k], result);
        if (!patterns.length) return null;
        line.forEach((i, j) => {
          if (!result[i] && patterns.every((p) => p[j] === patterns[0][j])) {
            result[i] = patterns[0][j];
            progress = true;
          }
        });
      }
    }
    return result;
  }
  // Little cross-stitch motifs, from hearts and teacups to mushrooms.
  const motifs = [
    [
      "011110/100001/100001/111111/010010/110011",
      "010010/111111/111111/011110/001100/001100",
      "001100/011110/111111/001100/001100/011110",
      "001100/011110/110011/111111/001100/011110",
    ],
    [
      "0001000/0011100/0101010/1111111/0001000/0101000/0010000",
      "0011100/0111110/1101011/1111111/0011100/0010100/0011100",
      "0110110/1111111/1011101/1111111/0111110/0011100/0001000",
      "0001000/0111110/0101010/1111111/0101010/0111110/0001000",
    ],
    [
      "00111100/01000010/10000001/11111111/10100101/01011010/00111100/00100100",
      "01000010/00100100/01111110/11011011/11111111/01111110/00111100/00100100",
      "00011000/01111110/11100111/11111111/00011000/00111100/01111110/01100110",
      "00100100/01001000/00100100/11111110/11111001/11111110/01110000/11111111",
    ],
  ];
  function quilt(s, pick) {
    const n = (s.n = 6 + s.level);
    s.lines = lines(n);
    s.cells = Array(n * n).fill(0);
    const collection = motifs[s.level],
      offset = pick(collection.length);
    // Some rounds use a mirrored patchwork block. Check the same logical
    // solvability condition as a drawn motif, then fall back to the album.
    const blocks = pick(3) === 0 ? 12 : 0;
    for (let attempt = 0; attempt < blocks + collection.length; attempt++) {
      if (attempt < blocks) {
        const half = Math.ceil(n / 2),
          patch = array(half * half, () => (pick(100) < 55 ? 1 : 2));
        const mirror = (v) => Math.min(v, n - 1 - v);
        s.solution = array(
          n * n,
          (i) => patch[mirror(Math.floor(i / n)) * half + mirror(i % n)],
        );
        const total = s.solution.filter((v) => v === 1).length;
        if (total < n * n * 0.35 || total > n * n * 0.7) continue;
      } else {
        const rows =
          collection[(offset + attempt - blocks) % collection.length].split(
            "/",
          );
        const flip = pick(2);
        s.solution = array(n * n, (i) =>
          rows[Math.floor(i / n)][flip ? n - 1 - (i % n) : i % n] === "1"
            ? 1
            : 2,
        );
      }
      s.clues = s.lines.map((line) => runs(line.map((i) => s.solution[i])));
      if (deduce(s, s.cells)?.every(Boolean)) return;
    }
    throw new Error("Missing solvable quilt motif");
  }
  // Consume each fruit only once, including repeated fruit in the vault.
  function score(secret, guess) {
    const left = Array(6).fill(0);
    let exact = 0,
      near = 0;
    secret.forEach((v, i) => {
      if (v === guess[i]) exact++;
      else left[v]++;
    });
    guess.forEach((v, i) => {
      if (v !== secret[i] && left[v]) {
        near++;
        left[v]--;
      }
    });
    return [exact, near];
  }
  function vault(s, pick) {
    const n = (s.n = 4 + s.level);
    s.solution = [];
    while (s.solution.length < n) {
      const v = pick(6);
      if (s.level || !s.solution.includes(v)) s.solution.push(v);
    }
    s.cells = Array(n).fill(-1);
    s.guesses = [];
  }
  function create(kind, seed, level = 0) {
    if (!integer(kind, 4) || !integer(seed, 2 ** 32) || !integer(level, 3))
      return null;
    const s = { kind, level, seed, history: [], moves: 0, done: false };
    [trails, garden, quilt, vault][kind](s, random(seed));
    s.initial = s.cells.slice();
    return s;
  }
  function solved(s) {
    if (s.kind === 0) return same(s.cells, s.goal);
    if (s.kind === 1) return watered(s).size === s.cells.length;
    if (s.kind === 2)
      return s.cells.every((v, i) => (v === 1) === (s.solution[i] === 1));
    return s.guesses.at(-1)?.score[0] === s.n;
  }
  function owner(s, i) {
    if (s.kind === 0 || s.kind === 3) return i % 2;
    if (s.kind === 1) return s.owners[i];
    return 2;
  }
  function apply(s, role, action, i, value) {
    if (!s || s.done || !integer(role, 3)) return false;
    if (action === "reset") {
      s.cells = s.initial.slice();
      s.history = [];
      s.moves = 0;
      if (s.guesses) s.guesses = [];
      return true;
    }
    if (action === "undo") {
      const last = s.history.pop();
      if (!last) return false;
      s.cells = last;
      s.moves--;
      return true;
    }
    if (action === "try" && s.kind === 3) {
      if (
        s.cells.includes(-1) ||
        (!s.level && new Set(s.cells).size !== s.n) ||
        s.guesses.some((g) => same(g.cells, s.cells))
      )
        return false;
      s.guesses.push({
        cells: s.cells.slice(),
        score: score(s.solution, s.cells),
      });
      if (s.guesses.length > 48) s.guesses.shift();
      s.history = [];
    } else {
      if (action !== "move" || !integer(i, s.kind === 0 ? 4 : s.cells.length))
        return false;
      const who = owner(s, i);
      if (who !== 2 && !allowed(role, who)) return false;
      const next = s.cells.slice();
      if (s.kind === 0) next.splice(0, 2, ...slide(s, s.cells, i));
      else if (s.kind === 1) next[i] = rotate(next[i]);
      else {
        if (s.kind === 3 && !integer(value, 6)) return false;
        // Cycle in commit order, even for rapid double taps from a guest.
        next[i] = s.kind === 2 ? (next[i] + 1) % 3 : value;
      }
      if (same(next, s.cells)) return false;
      s.history.push(s.cells);
      if (s.history.length > 160) s.history.shift();
      s.cells = next;
    }
    s.moves++;
    s.done = solved(s);
    return true;
  }
  function hint(s, role) {
    if (s.kind === 0) {
      const steps = routes(s, s.cells, s.goal);
      if (!steps)
        return {
          text: "This corner is a trap. Undo a tilt and try a different path.",
        };
      const d = steps[0];
      return {
        index: d,
        text:
          "Try tilting " +
          directions[d] +
          ". " +
          steps.length +
          (steps.length === 1
            ? " tilt to get both home."
            : " tilts to get both home."),
      };
    }
    if (s.kind === 3) {
      if (!s.guesses.length)
        return {
          text: "Start with different fruits to sample as many as you can.",
        };
      // Use just the two public totals from submitted guesses, never the secret.
      // At most 6^6 combinations, evaluated only on an explicit request.
      const possible = Array(s.n).fill(0),
        code = [];
      let count = 0;
      function tryNext() {
        if (code.length < s.n) {
          for (let v = 0; v < 6; v++) {
            if (!s.level && code.includes(v)) continue;
            code.push(v);
            tryNext();
            code.pop();
          }
        } else if (
          s.guesses.every((g) => same(score(code, g.cells), g.score))
        ) {
          count++;
          code.forEach((v, i) => (possible[i] |= 1 << v));
        }
      }
      tryNext();
      const text =
        count === 1
          ? "One code fits both sets of clues."
          : count + " codes fit both sets of clues.";
      const slot = possible.findIndex(
        (mask, i) => allowed(role, i % 2) && !(mask & (1 << s.cells[i])),
      );
      if (slot >= 0) return { index: slot, text: text + " Change this slot." };
      return { text: text + " Try swapping two fruits." };
    }
    const i = s.cells.findIndex((v, i) =>
      s.kind === 1
        ? allowed(role, s.owners[i]) && v !== s.solution[i]
        : (v === 1 && s.solution[i] !== 1) || (v === 2 && s.solution[i] === 1),
    );
    if (i >= 0) {
      if (s.kind === 2)
        return {
          index: i,
          text: "Check this square. Its mark conflicts with the picture.",
        };
      let turns = 1;
      for (let v = rotate(s.cells[i]); v !== s.solution[i]; v = rotate(v))
        turns++;
      return {
        index: i,
        text:
          "Give this tile " +
          turns +
          (turns === 1 ? " clockwise turn." : " clockwise turns."),
      };
    }
    if (s.kind === 1)
      return {
        text: "Your tiles line up. Help your partner trace the dry branches.",
      };
    for (const [k, line] of s.lines.entries()) {
      if (!allowed(role, k < s.n ? 0 : 1)) continue;
      const options = matches(line, s.clues[k], s.cells);
      const j = line.findIndex(
        (v, j) =>
          !s.cells[v] &&
          options.length &&
          options.every((p) => p[j] === options[0][j]),
      );
      if (j !== -1)
        return {
          index: line[j],
          text:
            "Every possible " +
            (k < s.n ? "row" : "column") +
            " here needs " +
            (options[0][j] === 1 ? "a stitch." : "a blank."),
        };
    }
    return { text: "Compare your clues and cross out the empty squares." };
  }
  return {
    titles,
    create,
    apply,
    solved,
    watered,
    owner,
    allowed,
    runs,
    matches,
    hint,
    rotate,
    score,
    routes,
    slide,
    directions,
    deduce,
  };
})();
if (typeof module !== "undefined") module.exports = puzzleRules;
