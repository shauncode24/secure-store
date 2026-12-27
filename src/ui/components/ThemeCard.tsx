import { useState } from 'react';
import { currentTheme, setTheme, THEME_CHOICES, type ThemeChoice } from '../../state/theme.ts';
import { Button } from './Button.tsx';
import { Card } from './Card.tsx';
import styles from './ThemeCard.module.css';

const LABELS: Record<ThemeChoice, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

export function ThemeCard() {
  const [choice, setChoice] = useState(currentTheme);
  return (
    <Card className={styles.card}>
      <h2 className={styles.heading}>Appearance</h2>
      <div className={styles.toggle} role="group" aria-label="Appearance">
        {THEME_CHOICES.map((option) => (
          <Button
            key={option}
            variant={choice === option ? 'primary' : 'secondary'}
            aria-pressed={choice === option}
            onClick={() => {
              setTheme(option);
              setChoice(option);
            }}
          >
            {LABELS[option]}
          </Button>
        ))}
      </div>
      <p>Auto follows your device’s setting.</p>
    </Card>
  );
}
