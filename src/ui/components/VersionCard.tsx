// The app only changes when asked to. Before installing, compare the build ID with the one your
// own `npm run build` printed (SECURITY.md, section 6).
import { useEffect, useState } from 'react';
import { checkForUpdate, installUpdate, readVersions, type Versions } from '../../pwa/updates.ts';
import { Button } from './Button.tsx';
import { FieldCard } from './FieldCard.tsx';
import { ErrorText } from './Screen.tsx';

export function VersionCard() {
  const [versions, setVersions] = useState<Versions | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    readVersions().then(setVersions, () => undefined);
  }, []);

  // There is no service worker in development.
  if (!versions) return null;

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNote('');
    try {
      await task();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  const check = () =>
    run(async () => {
      const found = await checkForUpdate();
      setVersions(found);
      if (found && !found.available) setNote('This is the latest version.');
    });

  return (
    <>
      <FieldCard
        label="App version"
        actions={
          <Button variant="muted" disabled={busy} onClick={() => void check()}>
            {busy ? 'Checking…' : 'Check for update'}
          </Button>
        }
      >
        {versions.current}
      </FieldCard>
      {versions.available && (
        <FieldCard
          label="New version. Compare it with your build first."
          actions={
            <Button variant="primary" disabled={busy} onClick={() => void run(installUpdate)}>
              Install
            </Button>
          }
        >
          {versions.available}
        </FieldCard>
      )}
      {note && <p role="status">{note}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </>
  );
}
