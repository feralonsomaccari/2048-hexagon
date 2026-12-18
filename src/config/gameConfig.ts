
export const FIREBASE_LOGS_ENABLED = false;

export const DEFAULT_RADIUS = 1;

export const WIN_TILE_BY_RADIUS: Record<number, number> = {
  1: 512,
  2: 2048,
  3: 2048,
  4: 2048,
};

export const LEADERBOARD_SIZE = 5;
export const LEADERBOARD_SHOW_MOVES = true;
export const MAX_NAME_LENGTH = 16;
export type ChargeId = "undo" | "removeTile" | "swap" | "freeze" | "double" | "hold" | "boost";

export type Milestone = {
  tile: number;
  reward: ChargeId;
};

export const START_CHARGES_BY_RADIUS: Record<number, Partial<Record<ChargeId, number>>> = {
  1: { undo: 1, freeze: 2, double: 1 },
};

export const MILESTONES_BY_RADIUS: Record<number, Milestone[]> = {
  1: [
    { tile: 32, reward: "swap" },
    { tile: 64, reward: "undo" },
    { tile: 128, reward: "double" },
    { tile: 256, reward: "hold" },
    { tile: 256, reward: "boost" },
  ],
};

export const DOUBLE_MAX_VALUE = 1024;

export const BOOST_TILE_VALUE = 32;

export const UNUSED_POWER_UP_BONUS_RATE = 0.03;

export type PowerUpId = ChargeId | "newGame";

export type PowerUpDef = {
  id: PowerUpId;
  label: string;
  description: string;
};

// available power-ups, they rendered in order
// Add new power-ups here
export const POWER_UPS: PowerUpDef[] = [
  {
    id: "undo",
    label: "Undo",
    description: "Undo your last move",
  },
  {
    id: "removeTile",
    label: "Remove",
    description: "Remove a tile from the board",
  },
  {
    id: "swap",
    label: "Swap",
    description: "Swap two tiles on the board",
  },
  {
    id: "freeze",
    label: "Freeze",
    description: "Skip the next tile spawn",
  },
  {
    id: "double",
    label: "Double",
    description: "Double a tile's value (up to 1024)",
  },
  {
    id: "hold",
    label: "Hold",
    description: "Take a tile off the board and put it back later",
  },
  {
    id: "boost",
    label: "Boost",
    description: `Make the next new tile a ${BOOST_TILE_VALUE}`,
  },
  {
    id: "newGame",
    label: "New Game",
    description: "Start a new game",
  },
];

export const BLOCKED_RADIUS_BY_RADIUS: Record<number, number> = {
  1: -1,
  2: 0,
  3: 1,
  4: 2,
};

export const STARTER_SPAWN_COUNT_BY_RADIUS: Record<number, number> = {
  1: 2,
  2: 3,
  3: 3,
  4: 3,
};

export const FOUR_PROBABILITY_BY_RADIUS: Record<number, number> = {
  1: 0.2,
  2: 0.2,
  3: 0.2,
  4: 0.25,
};

export const DOUBLE_SPAWN_PROBABILITY_BY_RADIUS: Record<number, number> = {
  1: 0,
  2: 0.5,
  3: 0.6,
  4: 0.75,
};

export const TRIPLE_SPAWN_PROBABILITY_BY_RADIUS: Record<number, number> = {
  1: 0,
  2: 0,
  3: 0,
  4: 0.1,
};
