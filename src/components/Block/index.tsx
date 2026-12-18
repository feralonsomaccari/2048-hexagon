import React from "react";
import styles from "./Block.module.css";
import { getGridElementSizeFromRadius } from "../../utils/gameLogic";

type props = {
  x: number;
  y: number;
  z: number;
  value?: number;
  left?: number;
  top?: number;
  placeValue?: number;
  onPlace?: (cell: { x: number; y: number; z: number }) => void;
};

const Block = ({ x, y, z, value = 0, left, top, placeValue, onPlace }: props): JSX.Element => {
  const blocked = value === -1;
  const place = () => onPlace?.({ x, y, z });

  if (placeValue !== undefined && value === 0) {
    return (
      <div
        data-testid="block"
        style={{ left, top, ...getGridElementSizeFromRadius() }}
        className={`${styles.hexagon} ${styles.placeable}`}
        role="button"
        tabIndex={0}
        aria-label={`Place ${placeValue} here`}
        onClick={place}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            place();
          }
        }}
      />
    );
  }

  return (
    <div data-testid="block" style={{ left, top, ...getGridElementSizeFromRadius() }} className={`${styles.hexagon} ${blocked ? styles.blocked : ""}`} data-x={x} data-y={y} data-z={z} data-value={value} data-blocked={blocked || undefined} aria-hidden="true" />
  );
};

export default React.memo(Block);
