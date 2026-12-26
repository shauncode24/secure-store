// The combination-lock dial on the unlock screen.
import styles from './Onboarding.module.css';

const TICKS = Array.from({ length: 44 }, (_, i) => (i * 360) / 44);

export function Dial() {
  return (
    <svg className={styles.dial} viewBox="-80 -80 160 160" aria-hidden="true">
      {TICKS.map((angle) => (
        <line
          key={angle}
          className={styles.tick}
          y1={-68}
          y2={-78}
          transform={`rotate(${String(angle)})`}
        />
      ))}
      <circle className={styles.face} r={58} />
      <circle className={styles.knob} r={24} />
      <line className={styles.pointer} y1={-29} y2={-50} />
    </svg>
  );
}
