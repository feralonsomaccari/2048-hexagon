import { parseArgs } from "node:util";
import {
  BOOST_TILE_VALUE,
  DOUBLE_MAX_VALUE,
  FOUR_PROBABILITY_BY_RADIUS,
  MILESTONES_BY_RADIUS,
} from "../src/config/gameConfig.ts";
import type { ChargeId } from "../src/config/gameConfig.ts";
import { NONE, SIZE, WIN, buildStates } from "./solveSmall.ts";

const milestone = (id: ChargeId) =>
  String(MILESTONES_BY_RADIUS[1].find((item) => item.reward === id)?.tile ?? "off");

const { values } = parseArgs({
  options: {
    target: { type: "string", default: "2048" },
    cap: { type: "string", default: String(DOUBLE_MAX_VALUE) },
    four: { type: "string", default: String(FOUR_PROBABILITY_BY_RADIUS[1]) },
    hold: { type: "string", default: milestone("hold") },
    boost: { type: "string", default: milestone("boost") },
    boostTile: { type: "string", default: String(BOOST_TILE_VALUE) },
  },
});

const base = Math.log2(Number(values.target));
const p4 = Number(values.four);
const holdAt = values.hold === "off" ? Infinity : Math.log2(Number(values.hold));
const boostAt = values.boost === "off" ? Infinity : Math.log2(Number(values.boost));
const boostLevel = Math.log2(Number(values.boostTile));
const secondDoubleAt = 7;
const maxDoubles = 2;
const HELD_USED = 0;
const HELD_UNUSED = base;

const { count, moves, twos, fours, doubles, idOf, ids, powers, codes } = buildStates(
  base,
  Math.log2(Number(values.cap))
);

const started = performance.now();
const layers = new Map<string, Float32Array>();
const key = (used: number, boosted: number, held: number) => `${used}/${boosted}/${held}`;
const board = new Uint8Array(SIZE);

const heldOrder = [HELD_USED, ...Array.from({ length: base - 1 }, (_, i) => i + 1), HELD_UNUSED];

for (let used = maxDoubles; used >= 0; used--) {
  for (let boosted = 1; boosted >= 0; boosted--) {
    for (const held of heldOrder) {
      const layer = new Float32Array(count);
      const heldLevel = held === HELD_UNUSED ? 0 : held;
      const afterDouble = layers.get(key(used + 1, boosted, held));
      const afterBoost = boosted ? undefined : layers.get(key(used, 1, held));
      const released = heldLevel ? layers.get(key(used, boosted, HELD_USED)) : undefined;

      for (let id = 0; id < count; id++) {
        let code = codes[id];
        let top = heldLevel;
        let tiles = 0;
        for (let i = 0; i < SIZE; i++) {
          const level = code % base;
          board[i] = level;
          code = (code - level) / base;
          if (level) tiles++;
          if (level > top) top = level;
        }
        const canBoost = afterBoost !== undefined && top >= boostAt;
        let best = 0;
        let alive = false;
        for (let m = id * 6, end = m + 6; m < end; m++) {
          const after = moves[m];
          if (after === NONE) continue;
          alive = true;
          if (after === WIN) { best = 1; break; }
          let sum = 0;
          let empties = 0;
          for (; empties < SIZE; empties++) {
            const two = twos[after * SIZE + empties];
            if (two < 0) break;
            sum += (1 - p4) * layer[two] + p4 * layer[fours[after * SIZE + empties]];
          }
          best = Math.max(best, sum / empties);
          if (canBoost) {
            let rest = codes[after];
            let boostSum = 0;
            for (let i = 0; i < SIZE; i++) {
              const level = rest % base;
              rest = (rest - level) / base;
              if (!level) boostSum += afterBoost![ids[codes[after] + boostLevel * powers[i]]];
            }
            best = Math.max(best, boostSum / empties);
          }
        }
        if (!alive) continue;
        const grantedDoubles = top >= secondDoubleAt ? 2 : 1;
        if (best < 1 && afterDouble && used < grantedDoubles) {
          for (let t = id * SIZE, end = t + SIZE; t < end; t++) {
            const next = doubles[t];
            if (next === NONE) continue;
            best = Math.max(best, next === WIN ? 1 : afterDouble[next]);
          }
        }
        if (best < 1 && held === HELD_UNUSED && top >= holdAt && tiles > 1) {
          for (let i = 0; i < SIZE; i++) {
            if (!board[i]) continue;
            best = Math.max(best, layers.get(key(used, boosted, board[i]))![ids[codes[id] - board[i] * powers[i]]]);
          }
        }
        if (best < 1 && released) {
          for (let i = 0; i < SIZE; i++) {
            if (!board[i]) best = Math.max(best, released[ids[codes[id] + heldLevel * powers[i]]]);
          }
        }
        layer[id] = best;
      }
      layers.set(key(used, boosted, held), layer);
    }
  }
}

const first = layers.get(key(0, 0, HELD_UNUSED))!;
let total = 0;
let pairs = 0;
for (let i = 0; i < SIZE; i++) {
  for (let j = i + 1; j < SIZE; j++) {
    board.fill(0);
    board[i] = board[j] = 1;
    total += first[idOf(board)];
    pairs++;
  }
}
const chance = total / pairs;
console.log(
  `target ${values.target}, cap ${values.cap}, hold at ${values.hold}, boost at ${values.boost}: ` +
    `${chance === 0 ? "impossible" : `${(chance * 100).toPrecision(3)}%`} (${((performance.now() - started) / 1000).toFixed(0)}s)`
);
