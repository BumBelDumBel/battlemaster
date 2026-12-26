import styles from './TurnGlow.module.css';

/** Lights up the borders of the screen, so that nobody misses their turn. */
export function TurnGlow() {
    return <div className={`${styles.glow} bm-turn-glow`} aria-hidden="true" />;
}
