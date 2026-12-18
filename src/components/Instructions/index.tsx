import styles from "./Instructions.module.css";
import { WIN_TILE_BY_RADIUS } from "../../config/gameConfig";
import { getMilestones } from "../../utils/powerUpCharges";

type props = {
  radius?: number;

  collapsed?: boolean;
};

const Instructions = ({ radius = 2, collapsed = false }: props) => {
  const target = WIN_TILE_BY_RADIUS[radius] ?? 2048;
  const milestones = [...new Set(getMilestones(radius).map(({ tile }) => tile))];
  return (
    <div className={`${styles.collapsible} ${collapsed ? styles.collapsed : ""}`} aria-hidden={collapsed}>
    <section data-testid="instructions" className={styles.instructionsWrapper}>
      <p className={styles.text}>
        <strong> HOW TO PLAY:</strong> <strong>Swipe</strong> the board in any of the
        <strong> 6 directions</strong> — or use the <strong>arrow keys</strong> or <strong>Q, W, E, A, S, D</strong> on a keyboard — to move the tiles. Tiles with the same number
        <strong> merge into one</strong> when they touch. Add them up to reach
        <strong> {target}!</strong>
        {milestones.length > 0 && (
          <> Reach <strong>{milestones.join(", ")}</strong> to earn power-ups.</>
        )}
      </p>
    </section>
    </div>
  );
};

export default Instructions;
