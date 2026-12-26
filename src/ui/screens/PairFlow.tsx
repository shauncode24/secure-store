// Pairing two devices: one shows a code, the other scans or types it, and both confirm the same
// four words. A device with a vault also sends it to one that has none.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { PairedDevice } from '../../model/types.ts';
import { deviceName, isIOS } from '../../state/platform.ts';
import { openLink, type Link } from '../../sync/connect.ts';
import {
  deriveSyncKeys,
  newPairingKey,
  qrText,
  readPairingCode,
  typedCode,
} from '../../sync/pairing.ts';
import {
  confirmWords,
  exchangeHello,
  receiveVault,
  sendVault,
  type Identity,
} from '../../sync/session.ts';
import type { Role } from '../../sync/signal.ts';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { TextField } from '../components/FieldCard.tsx';
import { QrCode } from '../components/QrCode.tsx';
import { QrScanner } from '../components/QrScanner.tsx';
import { ErrorText, Intro, Screen } from '../components/Screen.tsx';
import { useWakeLock } from '../useWakeLock.ts';
import styles from './Sync.module.css';

interface Props {
  deviceId: string;
  /** The vault as backup text, for a new device. Leave out if this device has no vault. */
  getBackup?: () => Promise<string>;
  /** This device has a vault, and the pairing is complete. */
  onPaired?: (device: PairedDevice) => Promise<void>;
  /** This device has no vault, and has received one. */
  onReceived?: (backup: string, device: PairedDevice) => void;
  onClose: () => void;
}

interface Peer {
  link: Link;
  other: Identity;
  pairingKey: string;
}

type Step =
  | { step: 'code' }
  | { step: 'busy'; message: string }
  | { step: 'confirm'; words: string[] }
  | { step: 'done'; message: string }
  | { step: 'failed'; message: string };

/** How the code gets across. A phone has the better camera, so it scans by default. */
type Method = 'show' | 'scan' | 'type';

export function PairFlow({ deviceId, getBackup, onPaired, onReceived, onClose }: Props) {
  const [method, setMethod] = useState<Method>(isIOS ? 'scan' : 'show');
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState<Step>({ step: 'code' });
  const [shownKey, setShownKey] = useState('');
  const [showText, setShowText] = useState(false);
  const [typed, setTyped] = useState('');
  const controller = useRef<AbortController>(null);
  const peer = useRef<Peer>(null);
  const started = useRef(false);
  const hasVault = getBackup !== undefined;
  useWakeLock();

  const problem = (error: unknown) =>
    error instanceof Error ? error.message : 'Pairing did not work.';

  async function connect(pairingKey: string, role: Role, abort: AbortController) {
    const current = () => !abort.signal.aborted;
    try {
      const link = await openLink({
        pairingKey,
        role,
        signal: abort.signal,
        noPeerMessage: 'The other device didn’t respond in 2 minutes.',
        onPeer: () => {
          setStep({ step: 'busy', message: 'Connecting over Wi-Fi…' });
        },
      });
      const me = { deviceId, name: deviceName, hasVault };
      const other = await exchangeHello(link.channel, me);
      const { checkWords } = await deriveSyncKeys(pairingKey);
      if (!current()) return;
      peer.current = { link, other, pairingKey };
      setStep({ step: 'confirm', words: checkWords });
    } catch (error) {
      if (current()) setStep({ step: 'failed', message: problem(error) });
    }
  }

  const show = useEffectEvent(async (abort: AbortController) => {
    const pairingKey = newPairingKey();
    setShownKey(pairingKey);
    await connect(pairingKey, 'answer', abort);
  });

  // Each method, and each retry, is a fresh attempt. Leaving it drops the connection.
  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;
    started.current = false;
    // Deferred, so that an attempt abandoned at once never starts.
    const start = setTimeout(() => {
      if (method === 'show') void show(abort);
    });
    return () => {
      clearTimeout(start);
      abort.abort();
      peer.current?.link.close();
      peer.current = null;
    };
  }, [method, attempt]);

  function restart(next: Method) {
    setStep({ step: 'code' });
    setShownKey('');
    setShowText(false);
    setTyped('');
    setMethod(next);
    setAttempt((n) => n + 1);
  }

  /** A code from the camera or the keyboard. Only the first good one counts. */
  function join(input: string): boolean {
    const pairingKey = readPairingCode(input);
    if (!pairingKey || !controller.current || started.current) return false;
    started.current = true;
    setStep({ step: 'busy', message: 'Looking for the other device…' });
    void connect(pairingKey, 'offer', controller.current);
    return true;
  }

  async function answer(matched: boolean) {
    const current = peer.current;
    const abort = controller.current;
    if (!current || !abort) return;
    const { link, other, pairingKey } = current;
    setStep({ step: 'busy', message: 'Waiting for the other device…' });
    try {
      await confirmWords(link.channel, matched);
      if (!matched) {
        restart(method);
        return;
      }
      const now = Date.now();
      const device: PairedDevice = {
        id: other.deviceId,
        name: other.name,
        pairingKey,
        pairedAt: now,
        // A device that is given the whole vault starts in step with it.
        ...((!hasVault || !other.hasVault) && { lastSyncAt: now }),
      };
      if (!hasVault) {
        setStep({ step: 'busy', message: 'Receiving vault…' });
        const backup = await receiveVault(link.channel);
        link.close();
        onReceived?.(backup, device);
        return;
      }
      if (!other.hasVault) {
        setStep({ step: 'busy', message: 'Sending vault…' });
        await sendVault(link.channel, await getBackup());
      }
      await onPaired?.(device);
      link.close();
      setStep({
        step: 'done',
        message: other.hasVault
          ? `Paired with your ${other.name}. Tap Sync on both to sync.`
          : `Vault sent. Finish on your ${other.name} with the same master password.`,
      });
    } catch (error) {
      if (!abort.signal.aborted) setStep({ step: 'failed', message: problem(error) });
    }
  }

  const cancel = (
    <Button block onClick={onClose}>
      Cancel
    </Button>
  );

  if (step.step === 'confirm') {
    return (
      <Screen
        footer={
          <>
            <Button variant="primary" block onClick={() => void answer(true)}>
              They match
            </Button>
            <Button variant="dangerSoft" block onClick={() => void answer(false)}>
              They don’t match
            </Button>
          </>
        }
      >
        <Intro title="Do these words match?">
          <p>The other device shows four words too.</p>
        </Intro>
        <Card className={styles.words}>
          {step.words.map((word, i) => (
            <span key={i}>{word}</span>
          ))}
        </Card>
      </Screen>
    );
  }

  if (step.step === 'busy') {
    return (
      <Screen footer={cancel}>
        <Intro title="Pairing">
          <p>Keep this screen open.</p>
        </Intro>
        <Card className={styles.status} role="status">
          {step.message}
        </Card>
      </Screen>
    );
  }

  if (step.step === 'done') {
    return (
      <Screen
        footer={
          <Button variant="primary" block onClick={onClose}>
            Done
          </Button>
        }
      >
        <Intro title="Done">
          <p role="status">{step.message}</p>
        </Intro>
      </Screen>
    );
  }

  if (step.step === 'failed') {
    return (
      <Screen
        footer={
          <>
            <Button
              variant="primary"
              block
              onClick={() => {
                restart(method);
              }}
            >
              Try again
            </Button>
            {cancel}
          </>
        }
      >
        <Intro title="Not paired" />
        <Card tone="danger" className={styles.status}>
          <ErrorText>{step.message}</ErrorText>
        </Card>
      </Screen>
    );
  }

  if (method === 'show') {
    return (
      <Screen
        footer={
          <>
            <Button
              block
              onClick={() => {
                restart('scan');
              }}
            >
              Scan the other device instead
            </Button>
            {cancel}
          </>
        }
      >
        <Intro title="Pair a device">
          <p>Scan this with your other device.</p>
        </Intro>
        {shownKey && (
          <>
            <Card className={styles.qr}>
              <QrCode text={qrText(shownKey)} label="Pairing code" />
            </Card>
            {showText ? (
              <Card className={styles.code}>{typedCode(shownKey)}</Card>
            ) : (
              <Button
                block
                onClick={() => {
                  setShowText(true);
                }}
              >
                Can’t scan? Show code
              </Button>
            )}
          </>
        )}
      </Screen>
    );
  }

  if (method === 'scan') {
    return (
      <Screen
        footer={
          <>
            <Button
              block
              onClick={() => {
                restart('type');
              }}
            >
              Type code instead
            </Button>
            <Button
              block
              onClick={() => {
                restart('show');
              }}
            >
              Show a code instead
            </Button>
            {cancel}
          </>
        }
      >
        <Intro title="Scan to pair">
          <p>Point at the code on your other device.</p>
        </Intro>
        <QrScanner key={attempt} onText={join} />
      </Screen>
    );
  }

  const ready = readPairingCode(typed) !== null;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        join(typed);
      }}
    >
      <Screen
        footer={
          <>
            <Button type="submit" variant="primary" block disabled={!ready}>
              Pair
            </Button>
            <Button
              block
              onClick={() => {
                restart('scan');
              }}
            >
              Scan instead
            </Button>
            {cancel}
          </>
        }
      >
        <Intro title="Type code">
          <p>Choose “Show code” on your other device.</p>
        </Intro>
        <TextField label="Pairing code" value={typed} onChange={setTyped} />
      </Screen>
    </form>
  );
}
