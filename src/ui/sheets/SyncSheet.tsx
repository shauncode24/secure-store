// One sync with one paired device. Both devices have this open at the same time.
import { useEffect, useEffectEvent, useState } from 'react';
import type { PairedDevice } from '../../model/types.ts';
import { openLink, type Link } from '../../sync/connect.ts';
import { MESSAGES } from '../../sync/errors.ts';
import { summaryText } from '../../sync/merge.ts';
import { syncVaults } from '../../sync/session.ts';
import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { ErrorText } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { useWakeLock } from '../useWakeLock.ts';
import styles from '../screens/Sync.module.css';

type State =
  | { step: 'waiting' | 'connecting' | 'syncing' }
  | { step: 'done'; message: string }
  | { step: 'failed'; message: string };

export function SyncSheet({ device, onClose }: { device: PairedDevice; onClose: () => void }) {
  const { repo, refresh, lock, holdIdle } = useVault();
  const [state, setState] = useState<State>({ step: 'waiting' });
  const [attempt, setAttempt] = useState(0);
  useWakeLock();
  useEffect(() => holdIdle(), [holdIdle]);

  const run = useEffectEvent(async (signal: AbortSignal) => {
    let link: Link | undefined;
    try {
      link = await openLink({
        pairingKey: device.pairingKey,
        // The two devices must take different roles, and their IDs settle which.
        role: repo.deviceId < device.id ? 'offer' : 'answer',
        signal,
        noPeerMessage: MESSAGES.noPeer(device.name),
        onPeer: () => {
          setState({ step: 'connecting' });
        },
      });
      setState({ step: 'syncing' });
      const summary = await syncVaults(link.channel, repo, device);
      refresh();
      setState({ step: 'done', message: `Synced. ${summaryText(summary)}` });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The sync did not work.';
      // The repository locks itself if another tab changed the vault.
      if (repo.isLocked) lock(message);
      else if (!signal.aborted) setState({ step: 'failed', message });
    } finally {
      link?.close();
    }
  });

  useEffect(() => {
    const abort = new AbortController();
    // Deferred, so that an attempt abandoned at once never joins the room.
    const start = setTimeout(() => void run(abort.signal));
    return () => {
      clearTimeout(start);
      abort.abort();
    };
  }, [attempt]);

  const text = {
    waiting: `Waiting for your ${device.name}… Open Secure Store there and tap Sync.`,
    connecting: 'Connecting over Wi-Fi…',
    syncing: 'Syncing…',
  };

  return (
    <BottomSheet
      title={`Syncing with your ${device.name}`}
      subtitle="Keep this screen open on both devices."
      onClose={onClose}
    >
      <Card
        tone={state.step === 'failed' ? 'danger' : 'plain'}
        className={styles.status}
        role="status"
      >
        {state.step === 'failed' ? (
          <ErrorText>{state.message}</ErrorText>
        ) : state.step === 'done' ? (
          state.message
        ) : (
          text[state.step]
        )}
      </Card>
      {state.step === 'failed' && (
        <Button
          variant="primary"
          block
          onClick={() => {
            setState({ step: 'waiting' });
            setAttempt(attempt + 1);
          }}
        >
          Try again
        </Button>
      )}
      <Button
        variant={state.step === 'done' ? 'primary' : 'secondary'}
        block
        onClick={onClose}
        data-autofocus
      >
        {state.step === 'done' ? 'Done' : 'Cancel'}
      </Button>
    </BottomSheet>
  );
}
