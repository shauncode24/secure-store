// The Backup screen. Export and import arrive in Phase 4, and sync in Phase 5.
import { useState } from 'react';
import { AUTO_LOCK_MINUTES } from '../../storage/settings.ts';
import { Button } from '../components/Button.tsx';
import { FieldCard } from '../components/FieldCard.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { count } from '../format.ts';
import { OptionsSheet } from '../sheets/OptionsSheet.tsx';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

function allProfiles(n: number): string {
  if (n === 0) return 'No profiles yet';
  if (n === 1) return 'One profile';
  return `All ${WORDS[n]?.toLowerCase() ?? String(n)} profiles`;
}

export function Settings({ profileCount }: { profileCount: number }) {
  const { back, lock, autoLock, setAutoLock } = useVault();
  const [choosing, setChoosing] = useState(false);

  return (
    <Screen
      footer={
        <>
          <FieldCard
            label="Auto-lock after"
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
            {count(autoLock, 'minute')}
          </FieldCard>
          <Button
            variant="strong"
            block
            onClick={() => {
              lock();
            }}
          >
            Lock now
          </Button>
        </>
      }
    >
      <ScreenHeader
        label={allProfiles(profileCount)}
        title="Backup"
        action={<Button onClick={back}>Done</Button>}
      />
      {choosing && (
        <OptionsSheet
          title="Auto-lock after"
          subtitle="It also locks as soon as you leave the app."
          options={AUTO_LOCK_MINUTES.map((minutes) => ({
            value: minutes,
            label: count(minutes, 'minute'),
          }))}
          selected={autoLock}
          onSelect={setAutoLock}
          onClose={() => {
            setChoosing(false);
          }}
        />
      )}
    </Screen>
  );
}
