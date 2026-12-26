// First run from a backup file, or from the vault another device has just sent.
import { useState } from 'react';
import { WrongPasswordError } from '../../crypto/errors.ts';
import { parseBackup } from '../../sync/backup.ts';
import { Button } from '../components/Button.tsx';
import { FieldCard, SecretField } from '../components/FieldCard.tsx';
import { FileButton } from '../components/FileButton.tsx';
import { ErrorText, Intro, Screen } from '../components/Screen.tsx';

interface Props {
  /** Already here from another device, so there is no file to choose. */
  received: string | undefined;
  onRestore: (backup: string, password: string) => Promise<void>;
  onBack: () => void;
}

export function Restore({ received, onRestore, onBack }: Props) {
  const [file, setFile] = useState<{ name: string; text: string }>();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const backup = received ?? file?.text;
  const ready = backup !== undefined && password !== '' && !busy;

  async function restore() {
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      await onRestore(backup, password);
    } catch (problem) {
      setError(
        problem instanceof WrongPasswordError
          ? 'Wrong password. Try again.'
          : problem instanceof Error
            ? problem.message
            : 'The vault could not be restored.',
      );
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void restore();
      }}
    >
      <Screen
        footer={
          <>
            <Button type="submit" variant="primary" block disabled={!ready}>
              {busy ? 'Opening…' : received === undefined ? 'Restore' : 'Unlock'}
            </Button>
            <Button block disabled={busy} onClick={onBack}>
              Back
            </Button>
          </>
        }
      >
        <Intro title={received === undefined ? 'Restore from a backup' : 'Vault received'}>
          <p>
            {received === undefined
              ? 'The file’s master password becomes the one here.'
              : 'Unlock it with the same master password.'}
          </p>
        </Intro>
        {received === undefined && (
          <FieldCard
            label="Backup file"
            actions={
              <FileButton
                label="Choose"
                variant="muted"
                onText={(text, name) => {
                  try {
                    parseBackup(text);
                    setFile({ name, text });
                    setError('');
                  } catch (problem) {
                    setFile(undefined);
                    setError(problem instanceof Error ? problem.message : 'Unreadable file.');
                  }
                }}
                onError={setError}
              />
            }
          >
            {file?.name ?? 'None chosen'}
          </FieldCard>
        )}
        <SecretField label="Master password" value={password} onChange={setPassword} />
        {error && <ErrorText>{error}</ErrorText>}
      </Screen>
    </form>
  );
}
