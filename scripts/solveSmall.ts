import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  DOUBLE_MAX_VALUE,
  FOUR_PROBABILITY_BY_RADIUS,
  MILESTONES_BY_RADIUS,
  START_CHARGES_BY_RADIUS,
  WIN_TILE_BY_RADIUS,
} from "../src/config/gameConfig.ts";
import type { ChargeId } from "../src/config/gameConfig.ts";

export type SolveOptions = {
  target: number;
  doubleCap: number;
  fourProbability: number;
  doubles: number;
  swaps: number;
  freezes: number;
  undos: number;
};

const CELLS = [[0, 0], [0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]];
export const SIZE = CELLS.length;
export const NONE = -1;
export const WIN = -2;

const cellIndex = (x: number, y: number) => CELLS.findIndex((c) => c[0] === x && c[1] === y);

const LINES = CELLS.slice(1).map(([dx, dy]) =>
  CELLS.map((_, i) => i)
    .filter((i) => cellIndex(CELLS[i][0] + dx, CELLS[i][1] + dy) < 0)
    .map((edge) => {
      const line = [edge];
      for (;;) {
        const [x, y] = CELLS[line[line.length - 1]];
        const behind = cellIndex(x - dx, y - dy);
        if (behind < 0) return line;
        line.push(behind);
      }
    })
);

const SYMMETRIES = Array.from({ length: 12 }, (_, s) =>
  CELLS.map((_, i) => {
    if (i === 0) return 0;
    const turned = s < 6 ? i - 1 + s : s - (i - 1);
    return ((turned % 6) + 6) % 6 + 1;
  })
);

export const slide = (board: ArrayLike<number>, direction: number, out: Uint8Array): boolean => {
  out.fill(0);
  for (const line of LINES[direction]) {
    let write = 0;
    let last = 0;
    for (const i of line) {
      const level = board[i];
      if (!level) continue;
      if (level === last) {
        out[line[write - 1]] = level + 1;
        last = 0;
      } else {
        out[line[write++]] = level;
        last = level;
      }
    }
  }
  for (let i = 0; i < SIZE; i++) if (out[i] !== board[i]) return true;
  return false;
};

export const buildStates = (base: number, capLevel: number) => {
  const powers = CELLS.map((_, i) => base ** i);
  const total = base ** SIZE;
  const ids = new Int32Array(total).fill(NONE);
  const codes: number[] = [];
  const sums: number[] = [];
  const board = new Uint8Array(SIZE);

  const decode = (code: number) => {
    for (let i = 0; i < SIZE; i++) {
      board[i] = code % base;
      code = Math.floor(code / base);
    }
  };
  const encode = (b: Uint8Array) => {
    let code = 0;
    for (let i = 0; i < SIZE; i++) code += b[i] * powers[i];
    return code;
  };

  for (let code = 0; code < total; code++) {
    if (ids[code] !== NONE) continue;
    decode(code);
    let sum = 0;
    for (let i = 0; i < SIZE; i++) if (board[i]) sum += 2 ** board[i];
    for (const symmetry of SYMMETRIES) {
      let image = 0;
      for (let i = 0; i < SIZE; i++) image += board[i] * powers[symmetry[i]];
      ids[image] = codes.length;
    }
    codes.push(code);
    sums.push(sum);
  }

  const count = codes.length;
  const order = Uint32Array.from(codes, (_, i) => i).sort((a, b) => sums[b] - sums[a]);
  const rank = new Int32Array(count);
  order.forEach((old, next) => { rank[old] = next; });
  for (let code = 0; code < total; code++) ids[code] = rank[ids[code]];

  const moves = new Int32Array(count * 6).fill(NONE);
  const twos = new Int32Array(count * SIZE).fill(NONE);
  const fours = new Int32Array(count * SIZE).fill(NONE);
  const doubles = new Int32Array(count * SIZE).fill(NONE);
  const swaps = new Int32Array(count * 21).fill(NONE);
  const moved = new Uint8Array(SIZE);

  for (let id = 0; id < count; id++) {
    const code = codes[order[id]];
    decode(code);
    for (let m = 0; m < 6; m++) {
      if (!slide(board, m, moved)) continue;
      moves[id * 6 + m] = moved.some((level) => level >= base) ? WIN : ids[encode(moved)];
    }
    let empties = 0;
    let swapCount = 0;
    for (let i = 0; i < SIZE; i++) {
      const level = board[i];
      if (!level) {
        twos[id * SIZE + empties] = ids[code + powers[i]];
        fours[id * SIZE + empties] = ids[code + 2 * powers[i]];
        empties++;
        continue;
      }
      if (level <= capLevel) doubles[id * SIZE + i] = level + 1 >= base ? WIN : ids[code + powers[i]];
      for (let j = i + 1; j < SIZE; j++) {
        if (!board[j] || board[j] === level) continue;
        swaps[id * 21 + swapCount++] = ids[code + (board[j] - level) * (powers[i] - powers[j])];
      }
    }
  }

  const idOf = (b: Uint8Array) => ids[encode(b)];
  const sortedCodes = Uint32Array.from(order, (old) => codes[old]);
  return { count, moves, twos, fours, doubles, swaps, idOf, ids, powers, codes: sortedCodes };
};

export const solve = (options: SolveOptions) => {
  const { fourProbability: p4, swaps: S, freezes: F, undos: U } = options;
  const p2 = 1 - p4;
  const states = buildStates(Math.log2(options.target), Math.log2(options.doubleCap));
  const { count, moves, twos, fours, doubles, swaps, idOf } = states;
  const layerKey = (s: number, f: number, u: number) => (s * (F + 1) + f) * (U + 1) + u;

  const spawnValue = (layer: Float32Array, after: number, floor: number) => {
    let total = 0;
    let n = 0;
    const at = after * SIZE;
    for (; n < SIZE; n++) {
      const two = twos[at + n];
      if (two < 0) break;
      const a = layer[two];
      const b = layer[fours[at + n]];
      total += p2 * (a > floor ? a : floor) + p4 * (b > floor ? b : floor);
    }
    return total / n;
  };

  const startValue = (layer: Float32Array, undoLayer?: Float32Array) => {
    let total = 0;
    let pairs = 0;
    const board = new Uint8Array(SIZE);
    for (let i = 0; i < SIZE; i++) {
      for (let j = i + 1; j < SIZE; j++) {
        board.fill(0);
        board[i] = board[j] = 1;
        const id = idOf(board);
        let best = 0;
        for (let m = 0; m < 6; m++) {
          const after = moves[id * 6 + m];
          if (after >= 0) best = Math.max(best, spawnValue(layer, after, undoLayer ? undoLayer[id] : 0));
        }
        total += best;
        pairs++;
      }
    }
    return total / pairs;
  };

  const winChance: number[] = [];
  let previous: Float32Array[] = [];
  let current: Float32Array[] = [];

  for (let d = 0; d <= options.doubles; d++) {
    current = [];
    for (let s = 0; s <= S; s++) {
      for (let f = 0; f <= F; f++) {
        for (let u = 0; u <= U; u++) {
          const layer = new Float32Array(count);
          const fewerDoubles = d ? previous[layerKey(s, f, u)] : undefined;
          const fewerSwaps = s ? current[layerKey(s - 1, f, u)] : undefined;
          const fewerFreezes = f ? current[layerKey(s, f - 1, u)] : undefined;
          const fewerUndos = u ? current[layerKey(s, f, u - 1)] : undefined;
          const fewerBoth = f && u ? current[layerKey(s, f - 1, u - 1)] : undefined;

          for (let id = 0; id < count; id++) {
            const floor = fewerUndos ? fewerUndos[id] : 0;
            const frozenFloor = fewerBoth ? fewerBoth[id] : 0;
            let best = 0;
            let alive = false;
            for (let m = id * 6, end = m + 6; m < end; m++) {
              const after = moves[m];
              if (after === NONE) continue;
              alive = true;
              if (after === WIN) { best = 1; break; }
              const value = spawnValue(layer, after, floor);
              if (value > best) best = value;
              if (fewerFreezes) {
                const frozen = fewerFreezes[after];
                if (frozen > best) best = frozen;
                if (frozenFloor > best) best = frozenFloor;
              }
            }
            if (!alive) continue;
            if (fewerDoubles && best < 1) {
              for (let t = id * SIZE, end = t + SIZE; t < end; t++) {
                const next = doubles[t];
                if (next === NONE) continue;
                const value = next === WIN ? 1 : fewerDoubles[next];
                if (value > best) best = value;
              }
            }
            if (fewerSwaps && best < 1) {
              for (let t = id * 21, end = t + 21; t < end; t++) {
                const next = swaps[t];
                if (next === NONE) break;
                if (fewerSwaps[next] > best) best = fewerSwaps[next];
              }
            }
            layer[id] = best;
          }
          current.push(layer);
        }
      }
    }
    const top = layerKey(S, F, U);
    winChance.push(startValue(current[top], U ? current[top - 1] : undefined));
    previous = current;
  }

  return { winChance, count, idOf };
};

const totalCharges = (id: ChargeId) =>
  (START_CHARGES_BY_RADIUS[1]?.[id] ?? 0) +
  (MILESTONES_BY_RADIUS[1] ?? []).filter((milestone) => milestone.reward === id).length;

const main = () => {
  const { values } = parseArgs({
    options: {
      target: { type: "string", default: String(WIN_TILE_BY_RADIUS[1]) },
      cap: { type: "string", default: String(DOUBLE_MAX_VALUE) },
      doubles: { type: "string", default: String(totalCharges("double")) },
      swaps: { type: "string", default: String(totalCharges("swap")) },
      freezes: { type: "string", default: String(totalCharges("freeze")) },
      undos: { type: "string", default: String(totalCharges("undo")) },
      four: { type: "string", default: String(FOUR_PROBABILITY_BY_RADIUS[1]) },
    },
  });
  const options: SolveOptions = {
    target: Number(values.target),
    doubleCap: Number(values.cap),
    fourProbability: Number(values.four),
    doubles: Number(values.doubles),
    swaps: Number(values.swaps),
    freezes: Number(values.freezes),
    undos: Number(values.undos),
  };
  console.log(options);
  const started = performance.now();
  const { winChance, count } = solve(options);
  console.log(`${count} boards, ${((performance.now() - started) / 1000).toFixed(1)}s`);
  console.table(
    winChance.map((chance, d) => ({
      doubles: d,
      "best possible win %": chance === 0 ? "impossible" : chance < 0.0001 ? (chance * 100).toExponential(1) : (chance * 100).toFixed(2),
    }))
  );
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
