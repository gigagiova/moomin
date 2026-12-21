import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";

const R = createRequire(import.meta.url)(
  existsSync("dist/index.html") ? "../dist/puzzles.js" : "../puzzles.js",
);
const move = (s, role, i, v) => R.apply(s, role, "move", i, v);

for (const [kind, title] of R.titles.entries()) {
  test(
    title + " makes solvable boards from the same seed on both devices",
    () => {
      for (let level = 0; level < 3; level++) {
        const pictures = new Set();
        for (let trial = 0; trial < 100; trial++) {
          const seed = Math.imul(trial, 2654435761) >>> 0;
          const s = R.create(kind, seed, level);
          assert.deepEqual(s, R.create(kind, seed, level));
          assert.equal(R.solved(s), false);
          assert.equal(move(s, 2, 900), false);
          if (kind === 0) {
            const steps = R.routes(s, s.cells, s.goal);
            assert.equal(steps.length, s.par);
            assert.equal(R.hint(s, 2).index, steps[0]);
            assert.ok(s.par >= 8 + 3 * level);
            assert.equal(new Set(steps.map((d) => d % 2)).size, 2);
            for (const d of steps) {
              assert.equal(move(s, 1 - (d % 2), d), false);
              assert.ok(move(s, d % 2, d));
              assert.notEqual(s.cells[0], s.cells[1]);
            }
          }
          if (kind === 1) {
            const players = new Set();
            for (const [i, target] of s.solution.entries()) {
              const role = s.owners[i];
              assert.equal(move(s, 1 - role, i), false);
              for (let k = 0; k < 3 && s.cells[i] !== target; k++) {
                assert.ok(move(s, role, i));
                players.add(role);
              }
            }
            assert.equal(players.size, 2);
            assert.equal(R.watered(s).size, s.n * s.n);
          }
          if (kind === 2) {
            const picture = R.deduce(s, s.cells);
            assert.deepEqual(picture, s.solution);
            pictures.add(picture.join());
            for (const [i, mark] of picture.entries())
              if (mark === 1) assert.ok(move(s, i % 2, i));
          }
          if (kind === 3) {
            assert.equal(R.apply(s, 1, "try"), false);
            if (!level) assert.equal(new Set(s.solution).size, 4);
            for (const [i, v] of s.solution.entries()) {
              assert.equal(move(s, 1 - (i % 2), i, v), false);
              assert.equal(move(s, i % 2, i, 6), false);
              assert.ok(move(s, i % 2, i, v));
            }
            assert.ok(R.apply(s, 0, "try"));
          }
          assert.ok(s.done);
          assert.equal(R.apply(s, 1, "reset"), false);
        }
        if (kind === 2) assert.ok(pictures.size >= 10);
      }
    },
  );
}
test("shared undo, restart and invalid actions", () => {
  assert.equal(R.create(5, 1), null);
  assert.equal(R.create(0, -1), null);
  assert.equal(R.create(2, 1, 3), null);
  const s = R.create(2, 4, 2);
  assert.equal(move(s, 3, 0), false);
  assert.ok(move(s, 0, 0));
  assert.ok(move(s, 0, 0));
  assert.equal(s.cells[0], 2);
  assert.ok(R.apply(s, 1, "undo"));
  assert.equal(s.cells[0], 1);
  assert.ok(R.apply(s, 0, "reset"));
  assert.deepEqual(s, R.create(2, 4, 2));
});
test("vault counts duplicates once, prevents repeat guesses and bases hints on public clues", () => {
  assert.deepEqual(R.score([1, 1, 2, 3], [2, 1, 1, 1]), [1, 2]);
  const s = R.create(3, 789, 2);
  for (let i = 0; i < s.n; i++) move(s, i % 2, i, i);
  assert.ok(R.apply(s, 1, "try"));
  assert.equal(R.apply(s, 0, "try"), false);
  assert.equal(R.apply(s, 0, "undo"), false);
  const clue = R.hint(s, 1);
  assert.deepEqual(R.hint({ ...s, solution: null }, 1), clue);
  assert.ok(R.apply(s, 1, "reset"));
  assert.deepEqual(s, R.create(3, 789, 2));
  const distinct = R.create(3, 1, 0);
  for (let i = 0; i < 4; i++) move(distinct, 2, i, 1);
  assert.equal(R.apply(distinct, 2, "try"), false);
});
