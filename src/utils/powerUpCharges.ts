import {
  ChargeId,
  MILESTONES_BY_RADIUS,
  Milestone,
  START_CHARGES_BY_RADIUS,
} from "../config/gameConfig";

export const getMilestones = (radius: number): Milestone[] => MILESTONES_BY_RADIUS[radius] ?? [];

export const getGrantedCharges = (radius: number, bestTile: number): Record<ChargeId, number> => {
  const charges: Record<ChargeId, number> = {
    undo: 0,
    removeTile: 0,
    swap: 0,
    freeze: 0,
    double: 0,
    hold: 0,
    boost: 0,
    ...START_CHARGES_BY_RADIUS[radius],
  };
  getMilestones(radius).forEach(({ tile, reward }) => {
    if (bestTile >= tile) charges[reward] += 1;
  });
  return charges;
};

export const getTotalCharges = (radius: number): Record<ChargeId, number> =>
  getGrantedCharges(radius, Infinity);

export const hasPowerUps = (radius: number): boolean =>
  Object.values(getTotalCharges(radius)).some((charges) => charges > 0);

export const getNextMilestoneTile = (
  radius: number,
  bestTile: number,
  id: ChargeId
): number | undefined =>
  getMilestones(radius).find(({ tile, reward }) => reward === id && tile > bestTile)?.tile;

export const getReachedMilestones = (radius: number, from: number, to: number): Milestone[] =>
  getMilestones(radius).filter(({ tile }) => tile > from && tile <= to);
