// Two-phase Rubik's Cube solver: Herbert Kociemba's algorithm as the kit's baseline (two-phase 1.0.0, cubejs 1.3.2,
// MIT, see NOTICE) implements it, driven harder — instead of stopping at its first solution of at most 22 moves,
// it keeps searching for shorter ones until a fixed node budget is spent, and stops a cube early once it reaches
// 18 moves. Deterministic: every budget counts search nodes, never the clock, so two runs write the same bytes.
// The whole set shares one wall budget of 60 seconds; the search below spends at most 400M nodes (about 18 seconds
// on the machine it was tuned on), plus about 1.4 seconds to build the tables once.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Nodes per cube; a cube that spends less (already at 18 moves or fewer) carries the rest to the next cube. */
const NODES_PER_CUBE = 40000000;
/** Stop improving a cube once its solution is this short; the saved nodes go to the harder cubes. */
const STOP_AT = 18;

initTables();
let carry = 0;
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const budget = NODES_PER_CUBE + carry;
  let { moves, nodes } = solve(cube, { maxLength: 22, nodes: budget, stopAt: STOP_AT });
  if (moves === null) {
    // No solution inside the budget (not seen on the practice set): fall back to the first solution, as the
    // baseline finds it, rather than leaving the cube unanswered.
    const fb = solve(cube, { maxLength: 28, first: true });
    moves = fb.moves;
    carry = 0;
  } else {
    carry = Math.max(0, budget - nodes);
  }
  if (moves === null) throw new Error(`${id}: no solution found`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
