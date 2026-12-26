// The Manual / Random choice for an entry's password.
import { useState } from 'react';
import {
  ALL_SETS,
  CHARACTER_SETS,
  DEFAULT_LENGTH,
  generatePassword,
  MAX_LENGTH,
  MIN_LENGTH,
  type CharacterSet,
} from '../../passwords/generate.ts';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { FieldCard, SecretField } from '../components/FieldCard.tsx';
import { PasswordPreview } from '../components/Password.tsx';
import { ErrorText } from '../components/Screen.tsx';
import { StrengthNote } from '../components/StrengthMeter.tsx';
import { CharactersSheet } from '../sheets/EntrySheets.tsx';
import styles from './Editor.module.css';

interface Props {
  label: string;
  initial: string;
  startRandom: boolean;
  /** `matches` is false while the two typed copies differ, and the entry must not be saved. */
  onChange: (value: string, matches: boolean) => void;
}

export function PasswordEditor({ label, initial, startRandom, onChange }: Props) {
  const [mode, setMode] = useState<'manual' | 'random'>(startRandom ? 'random' : 'manual');
  const [length, setLength] = useState(DEFAULT_LENGTH);
  const [sets, setSets] = useState<CharacterSet[]>(ALL_SETS);
  const [choosing, setChoosing] = useState(false);
  const [typed, setTyped] = useState(initial);
  const [again, setAgain] = useState(initial);
  const [random, setRandom] = useState(() => {
    if (!startRandom) return '';
    const password = generatePassword(DEFAULT_LENGTH, ALL_SETS);
    // The parent is told after this render.
    queueMicrotask(() => {
      onChange(password, true);
    });
    return password;
  });

  function generate(nextLength = length, nextSets = sets) {
    const password = generatePassword(nextLength, nextSets);
    setRandom(password);
    onChange(password, true);
  }

  function select(next: 'manual' | 'random') {
    if (next === mode) return;
    setMode(next);
    if (next === 'manual') onChange(typed, typed === again);
    else if (random) onChange(random, true);
    else generate();
  }

  return (
    <div className={styles.group}>
      <div className={styles.toggle} role="group" aria-label={`${label}: how to set it`}>
        {(['manual', 'random'] as const).map((choice) => (
          <Button
            key={choice}
            variant={mode === choice ? 'primary' : 'secondary'}
            aria-pressed={mode === choice}
            onClick={() => {
              select(choice);
            }}
          >
            {choice === 'manual' ? 'Manual' : 'Random'}
          </Button>
        ))}
      </div>

      {mode === 'random' ? (
        <>
          <Card className={styles.preview}>
            <PasswordPreview password={random} />
          </Card>
          <FieldCard
            label="Length"
            actions={[-1, 1].map((step) => (
              <Button
                key={step}
                variant="muted"
                aria-label={step < 0 ? 'Shorter' : 'Longer'}
                disabled={step < 0 ? length <= MIN_LENGTH : length >= MAX_LENGTH}
                onClick={() => {
                  setLength(length + step);
                  generate(length + step);
                }}
              >
                {step < 0 ? '−' : '+'}
              </Button>
            ))}
          >
            {length}
          </FieldCard>
          <FieldCard
            label="Characters"
            actions={
              <Button
                variant="muted"
                onClick={() => {
                  setChoosing(true);
                }}
              >
                Change
              </Button>
            }
          >
            {sets.map((set) => CHARACTER_SETS[set].label).join(', ')}
          </FieldCard>
          <Button
            block
            onClick={() => {
              generate();
            }}
          >
            Shuffle
          </Button>
        </>
      ) : (
        <>
          <SecretField
            label="Type your password"
            value={typed}
            onChange={(value) => {
              setTyped(value);
              onChange(value, value === again);
            }}
          />
          <SecretField
            label="Type it again"
            value={again}
            toggle={false}
            onChange={(value) => {
              setAgain(value);
              onChange(typed, typed === value);
            }}
          />
          {again !== '' && again !== typed && <ErrorText>The two don’t match yet.</ErrorText>}
          {typed !== '' && <StrengthNote password={typed} />}
        </>
      )}

      {choosing && (
        <CharactersSheet
          selected={sets}
          onClose={() => {
            setChoosing(false);
          }}
          onChange={(next) => {
            setSets(next);
            generate(length, next);
          }}
        />
      )}
    </div>
  );
}
