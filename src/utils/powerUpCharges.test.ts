import {
  getGrantedCharges,
  getNextMilestoneTile,
  getReachedMilestones,
  getTotalCharges,
  hasPowerUps,
} from "./powerUpCharges";

describe("powerUpCharges", () => {
  it("starts the Small board with only its starting charges", () => {
    expect(getGrantedCharges(1, 0)).toEqual({ undo: 1, removeTile: 0, swap: 0, freeze: 2, double: 1, hold: 0, boost: 0 });
  });

  it("adds one charge per milestone reached", () => {
    expect(getGrantedCharges(1, 64).undo).toBe(2);
    expect(getGrantedCharges(1, 64).double).toBe(1);
    expect(getGrantedCharges(1, 128).double).toBe(2);
    expect(getGrantedCharges(1, 32).swap).toBe(1);
    expect(getGrantedCharges(1, 256)).toMatchObject({ hold: 1, boost: 1 });
  });

  it("grants nothing on the Big board", () => {
    expect(hasPowerUps(1)).toBe(true);
    expect(hasPowerUps(2)).toBe(false);
    expect(Object.values(getTotalCharges(2)).every((n) => n === 0)).toBe(true);
  });

  it("reports the next tile that earns a charge", () => {
    expect(getNextMilestoneTile(1, 0, "hold")).toBe(256);
    expect(getNextMilestoneTile(1, 256, "hold")).toBeUndefined();
    expect(getNextMilestoneTile(1, 0, "freeze")).toBeUndefined();
  });

  it("returns every milestone crossed by one jump", () => {
    expect(getReachedMilestones(1, 32, 128).map((m) => m.tile)).toEqual([64, 128]);
    expect(getReachedMilestones(1, 128, 128)).toEqual([]);
  });
});
