// How passwords are shown: masked dots, revealed text, and the generator's preview.
import { useState } from 'react';
import { Button } from './Button.tsx';
import { Card } from './Card.tsx';
import styles from './Password.module.css';

// Fixed counts, so the screen never reveals how long a password is (DESIGN.md, section 5).
const DOTS = '•'.repeat(10);
const CELLS = Array.from({ length: 8 }, (_, i) => i);

export function MaskedPassword({ value, shown }: { value: string; shown: boolean }) {
  return shown ? (
    <span className={styles.revealed}>{value}</span>
  ) : (
    <span className={styles.dots} aria-label="Hidden">
      {DOTS}
    </span>
  );
}

/** The large password card on a login entry. */
export function PasswordCard({
  label,
  value,
  onCopy,
}: {
  label: string;
  value: string;
  onCopy: () => void;
}) {
  const [shown, setShown] = useState(false);
  return (
    <Card className={styles.big}>
      <h2 className={styles.bigLabel}>{label}</h2>
      {shown ? (
        <p className={styles.bigValue}>
          <PasswordPreview password={value} />
        </p>
      ) : (
        <div className={styles.cells} role="img" aria-label="Hidden">
          {CELLS.map((i) => (
            <span key={i} className={styles.cell}>
              •
            </span>
          ))}
        </div>
      )}
      <div className={styles.buttons}>
        <Button
          variant="muted"
          onClick={() => {
            setShown(!shown);
          }}
        >
          {shown ? 'Hide' : 'Show'}
        </Button>
        <Button variant="primary" onClick={onCopy}>
          Copy
        </Button>
      </div>
    </Card>
  );
}

const kind = (char: string) =>
  /\p{Nd}/u.test(char) ? styles.digit : /\p{L}/u.test(char) ? undefined : styles.symbol;

/** Monospace, with digits green and symbols red. */
export function PasswordPreview({ password }: { password: string }) {
  return (
    <span className={styles.preview}>
      {Array.from(password).map((char, i) => (
        <span key={i} className={kind(char)}>
          {char}
        </span>
      ))}
    </span>
  );
}
