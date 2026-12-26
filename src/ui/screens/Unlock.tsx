import { useEffect, useId, useState } from 'react';
import { WrongPasswordError } from '../../crypto/errors.ts';
import { deviceName } from '../../state/platform.ts';
import { unlockDelayMs } from '../../state/throttle.ts';
import { Button } from '../components/Button.tsx';
import { ErrorText, Intro, Screen } from '../components/Screen.tsx';
import { Dial } from './Dial.tsx';
import styles from './Onboarding.module.css';

interface Props {
  /** Why the vault locked, if it was not the user's doing. */
  reason: string;
  onUnlock: (password: string) => Promise<void>;
}

export function Unlock({ reason, onUnlock }: Props) {
  const id = useId();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failures, setFailures] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(() => {
      setHeld(false);
    }, unlockDelayMs(failures));
    return () => {
      clearTimeout(timer);
    };
  }, [held, failures]);

  async function unlock() {
    if (busy || held || password === '') return;
    setBusy(true);
    setError('');
    try {
      await onUnlock(password);
    } catch (problem) {
      if (problem instanceof WrongPasswordError) {
        setError('Wrong password. Try again.');
        setFailures(failures + 1);
        setHeld(unlockDelayMs(failures + 1) > 0);
      } else {
        setError(problem instanceof Error ? problem.message : 'The vault could not be opened.');
      }
      setBusy(false);
    }
  }

  const message = error || reason;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void unlock();
      }}
    >
      <Screen
        footer={
          <>
            <label className={styles.passwordLabel} htmlFor={id}>
              Master password
            </label>
            <input
              id={id}
              className={styles.password}
              type="password"
              autoComplete="off"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
            <Button type="submit" block disabled={busy || held || password === ''}>
              {busy ? 'Unlocking…' : held ? 'Wait a moment…' : 'Unlock'}
            </Button>
          </>
        }
      >
        <Dial />
        <Intro title="Vault locked">
          {message ? (
            <ErrorText>{message}</ErrorText>
          ) : (
            <p>Stays on this {deviceName}. Nowhere else.</p>
          )}
        </Intro>
      </Screen>
    </form>
  );
}
