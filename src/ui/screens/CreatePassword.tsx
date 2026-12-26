import { useState } from 'react';
import { measureStrength, MIN_MASTER_BITS } from '../../passwords/strength.ts';
import { deviceName } from '../../state/platform.ts';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { SecretField } from '../components/FieldCard.tsx';
import { ErrorText, Intro, Screen } from '../components/Screen.tsx';
import { StrengthMeter } from '../components/StrengthMeter.tsx';
import styles from './Onboarding.module.css';

interface Props {
  onCreate: (password: string) => Promise<void>;
  onBack: () => void;
}

export function CreatePassword({ onCreate, onBack }: Props) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [shown, setShown] = useState(false);
  const [kept, setKept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const strongEnough = measureStrength(password).bits >= MIN_MASTER_BITS;
  const mismatch = again !== '' && again !== password;
  const ready = strongEnough && again === password && kept && !busy;

  async function create() {
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      await onCreate(password);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The vault could not be created.');
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void create();
      }}
    >
      <Screen
        footer={
          <>
            <Card tone="danger" className={styles.warning}>
              <p>
                <strong>Lose it and it is gone.</strong> No reset, no recovery, for the vault or its
                backups.
              </p>
            </Card>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={kept}
                onChange={(event) => {
                  setKept(event.target.checked);
                }}
              />
              I have kept it somewhere safe
            </label>
            <Button type="submit" variant="strong" block disabled={!ready}>
              {busy ? 'Creating…' : 'Create vault'}
            </Button>
            <Button block disabled={busy} onClick={onBack}>
              Back
            </Button>
          </>
        }
      >
        <Intro title="Create master password">
          <p>It opens every profile on this {deviceName === 'laptop' ? 'laptop' : 'phone'}.</p>
        </Intro>
        <SecretField
          label="Master password"
          value={password}
          onChange={setPassword}
          shown={shown}
          onToggle={() => {
            setShown(!shown);
          }}
        />
        <StrengthMeter password={password} />
        <SecretField
          label="Type it again"
          value={again}
          onChange={setAgain}
          shown={shown}
          toggle={false}
        />
        {mismatch && <ErrorText>The two don’t match yet.</ErrorText>}
        {error && <ErrorText>{error}</ErrorText>}
      </Screen>
    </form>
  );
}
