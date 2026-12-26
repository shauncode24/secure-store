import { measureStrength, STRENGTH_TEXT, type StrengthLevel } from '../../passwords/strength.ts';
import { Card } from './Card.tsx';
import styles from './StrengthMeter.module.css';

const FILLED: Record<StrengthLevel, number> = { weak: 1, fair: 2, strong: 3, veryStrong: 3 };

function Message({ level }: { level: StrengthLevel }) {
  const { word, advice } = STRENGTH_TEXT[level];
  return (
    <p aria-live="polite">
      <strong>{word}</strong> {advice}
    </p>
  );
}

/** Three rising bars, for the master password. */
export function StrengthMeter({ password }: { password: string }) {
  const { level } = measureStrength(password);
  const filled = password === '' ? 0 : FILLED[level];
  return (
    <Card className={styles.meter}>
      <div className={styles.bars} data-level={level} aria-hidden="true">
        {[1, 2, 3].map((bar) => (
          <span key={bar} className={styles.bar} data-filled={bar <= filled} />
        ))}
      </div>
      {password === '' ? <p>Several random words work well.</p> : <Message level={level} />}
    </Card>
  );
}

/** The cream box under a typed entry password. */
export function StrengthNote({ password }: { password: string }) {
  return (
    <Card tone="warning" className={styles.note}>
      <Message level={measureStrength(password).level} />
    </Card>
  );
}
