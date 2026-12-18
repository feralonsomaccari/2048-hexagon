import styles from "./PowerUpBar.module.css";
import UndoIcon from "../UndoIcon";
import RemoveIcon from "../RemoveIcon";
import SwapIcon from "../SwapIcon";
import FreezeIcon from "../FreezeIcon";
import DoubleIcon from "../DoubleIcon";
import HoldIcon from "../HoldIcon";
import BoostIcon from "../BoostIcon";
import NewGameIcon from "../NewGameIcon";
import { POWER_UPS, PowerUpId } from "../../config/gameConfig";

type PowerUpState = {
  onActivate?: () => void;
  disabled?: boolean;
  charges?: number;
  maxCharges?: number;
  nextChargeAt?: number;
  heldValue?: number;
  active?: boolean;
};

type props = {
  powerUps: Partial<Record<PowerUpId, PowerUpState>>;
};

export const POWER_UP_ICONS: Record<PowerUpId, React.FC<{ className?: string; size?: number | string }>> = {
  undo: UndoIcon,
  removeTile: RemoveIcon,
  swap: SwapIcon,
  freeze: FreezeIcon,
  double: DoubleIcon,
  hold: HoldIcon,
  boost: BoostIcon,
  newGame: NewGameIcon,
};

const PowerUpBar = ({ powerUps }: props) => {
  const active = POWER_UPS.filter((def) => powerUps[def.id]);
  if (active.length === 0) return null;

  return (
    <nav className={styles.powerUpBar} data-testid="power-up-bar" aria-label="Power-ups">
      <ul className={`${styles.list} ${active.length > 5 ? styles.compact : ""}`}>
        {active.map((def) => {
          const state = powerUps[def.id]!;
          const Icon = POWER_UP_ICONS[def.id];
          const granted = state.maxCharges ?? 0;
          const nextChargeAt = state.nextChargeAt;
          const hasCharges = granted > 0 || nextChargeAt !== undefined;
          const charges = state.charges ?? 0;
          const isDisabled = state.disabled || (hasCharges && charges === 0 && state.heldValue === undefined);
          const isActive = state.active ?? false;
          const ariaLabel = state.heldValue !== undefined
            ? `Put the held ${state.heldValue} back on the board`
            : hasCharges
            ? `${def.description}, ${charges} remaining${nextChargeAt ? `, reach ${nextChargeAt} to earn one` : ""}`
            : def.description;

          const tooltipId = `power-up-tip-${def.id}`;

          return (
            <li key={def.id} className={styles.item}>
              <button
                type="button"
                className={`${styles.tile} ${isActive ? styles.tileActive : ""}`}
                onClick={state.onActivate}
                disabled={isDisabled}
                data-testid={`power-up-${def.id}`}
                aria-label={ariaLabel}
                aria-describedby={tooltipId}
                aria-pressed={state.active !== undefined ? isActive : undefined}
              >
                <Icon className={`${styles.icon} ${styles[`icon-${def.id}`] ?? ""}`} />
                {hasCharges && (
                  <span className={styles.badge} data-testid={`power-up-${def.id}-charges`} aria-hidden="true">
                    {state.heldValue ?? charges}
                  </span>
                )}
              </button>
              <span className={styles.label}>{def.label}</span>
              <div
                id={tooltipId}
                role="tooltip"
                className={styles.tooltip}
                data-testid={`power-up-${def.id}-tooltip`}
              >
                <span className={styles.tooltipTitle}>{def.label}</span>
                <span className={styles.tooltipDesc}>{def.description}</span>
                {granted > 0 && (
                  <span className={styles.tooltipCharges}>
                    {charges} of {granted} remaining
                  </span>
                )}
                {nextChargeAt !== undefined && (
                  <span className={styles.tooltipCharges}>
                    Reach {nextChargeAt} to earn one
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default PowerUpBar;
