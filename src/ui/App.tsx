// Which state the app is in: first run, locked, unlocked, or unable to start.
import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PairedDevice } from '../model/types.ts';
import { startAutoLock } from '../state/autoLock.ts';
import { needsInstall } from '../state/platform.ts';
import { hasVault, openVaultDb, type VaultDb } from '../storage/db.ts';
import { VaultExistsError } from '../storage/errors.ts';
import { VaultRepository } from '../storage/repository.ts';
import {
  DEFAULT_AUTO_LOCK,
  readAutoLock,
  readLastExport,
  writeAutoLock,
  writeLastExport,
  type AutoLockMinutes,
} from '../storage/settings.ts';
import { openBackup } from '../sync/backup.ts';
import { ErrorText, Intro, Screen } from './components/Screen.tsx';
import { CreatePassword } from './screens/CreatePassword.tsx';
import { Install } from './screens/Install.tsx';
import { PairFlow } from './screens/PairFlow.tsx';
import { Restore } from './screens/Restore.tsx';
import { Unlock } from './screens/Unlock.tsx';
import { Welcome } from './screens/Welcome.tsx';
import { Vault } from './Vault.tsx';

/** A vault sent by another device, waiting for its master password. */
interface Received {
  backup: string;
  device: PairedDevice;
  deviceId: string;
}

/** Idle auto-lock while a sync or pairing waits for the other device. */
const HELD_MS = 10 * 60_000;

type State =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'install' }
  | { status: 'welcome'; db: VaultDb }
  | { status: 'setup'; db: VaultDb }
  | { status: 'join'; db: VaultDb; deviceId: string }
  | { status: 'restore'; db: VaultDb; received?: Received }
  | { status: 'locked'; db: VaultDb; reason: string }
  | { status: 'unlocked'; db: VaultDb; repo: VaultRepository };

async function start(): Promise<State> {
  const db = await openVaultDb();
  if (await hasVault(db)) return { status: 'locked', db, reason: '' };
  return needsInstall ? { status: 'install' } : { status: 'welcome', db };
}

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [autoLock, setAutoLock] = useState<AutoLockMinutes>(DEFAULT_AUTO_LOCK);

  const [lastExportAt, setLastExportAt] = useState<number>();
  const [holds, setHolds] = useState(0);

  const holdIdle = useCallback(() => {
    setHolds((n) => n + 1);
    return () => {
      setHolds((n) => n - 1);
    };
  }, []);

  useEffect(() => {
    start().then(setState, () => {
      setState({ status: 'failed' });
    });
  }, []);

  const lock = useCallback((reason = '') => {
    // Rendered at once, so that nothing secret is left on screen, even for a frame.
    flushSync(() => {
      setState((current) => {
        if (current.status !== 'unlocked') return current;
        current.repo.lock();
        return { status: 'locked', db: current.db, reason };
      });
    });
  }, []);

  const unlocked = state.status === 'unlocked';
  const chosenMs = autoLock * 60_000;
  const idleMs = holds > 0 ? Math.max(HELD_MS, chosenMs) : chosenMs;
  useEffect(() => {
    if (!unlocked || autoLock === 0) return;
    return startAutoLock({
      idleMs,
      onLock: () => {
        lock();
      },
    });
  }, [unlocked, autoLock, idleMs, lock]);

  useEffect(() => {
    if (!unlocked) return;
    // Blank while out of view, so that the app switcher's picture shows nothing secret.
    const root = document.documentElement;
    const cover = () => {
      root.toggleAttribute('data-covered', document.hidden);
    };
    // A closed page can be kept in memory by the browser and brought back.
    const onLeave = () => {
      lock();
    };
    cover();
    document.addEventListener('visibilitychange', cover);
    window.addEventListener('pagehide', onLeave);
    return () => {
      root.removeAttribute('data-covered');
      document.removeEventListener('visibilitychange', cover);
      window.removeEventListener('pagehide', onLeave);
    };
  }, [unlocked, lock]);

  async function enter(db: VaultDb, repo: VaultRepository) {
    setAutoLock(await readAutoLock(db));
    setLastExportAt(await readLastExport(db));
    setState({ status: 'unlocked', db, repo });
  }

  // Stable, so that the vault's context does not change on every render.
  const database = state.status === 'unlocked' ? state.db : null;
  const changeAutoLock = useCallback(
    (minutes: AutoLockMinutes) => {
      setAutoLock(minutes);
      if (database) void writeAutoLock(database, minutes);
    },
    [database],
  );
  const markExported = useCallback(() => {
    const now = Date.now();
    setLastExportAt(now);
    if (database) void writeLastExport(database, now);
  }, [database]);

  switch (state.status) {
    case 'loading':
      return null;
    case 'failed':
      return (
        <Screen>
          <Intro title="Can’t open storage">
            <ErrorText>
              This browser is blocking storage, or a newer version of the app is open elsewhere.
              Close other copies and reload.
            </ErrorText>
          </Intro>
        </Screen>
      );
    case 'install':
      return <Install />;
    case 'welcome':
      return (
        <Welcome
          onCreate={() => {
            setState({ status: 'setup', db: state.db });
          }}
          onJoin={() => {
            setState({ status: 'join', db: state.db, deviceId: crypto.randomUUID() });
          }}
          onRestore={() => {
            setState({ status: 'restore', db: state.db });
          }}
        />
      );
    case 'join':
      return (
        <PairFlow
          deviceId={state.deviceId}
          onReceived={(backup, device) => {
            const received = { backup, device, deviceId: state.deviceId };
            setState({ status: 'restore', db: state.db, received });
          }}
          onClose={() => {
            setState({ status: 'welcome', db: state.db });
          }}
        />
      );
    case 'restore': {
      const { db, received } = state;
      return (
        <Restore
          received={received?.backup}
          onBack={() => {
            setState({ status: 'welcome', db });
          }}
          onRestore={async (backup, password) => {
            const opened = await openBackup(backup, password);
            const pairing = received && {
              deviceId: received.deviceId,
              pairedDevices: [received.device],
            };
            try {
              await enter(db, await VaultRepository.restore(db, opened, pairing));
            } catch (error) {
              if (!(error instanceof VaultExistsError)) throw error;
              setState({ status: 'locked', db, reason: error.message });
            }
          }}
        />
      );
    }
    case 'setup':
      return (
        <CreatePassword
          onBack={() => {
            setState({ status: 'welcome', db: state.db });
          }}
          onCreate={async (password) => {
            try {
              await enter(state.db, await VaultRepository.create(state.db, password));
            } catch (error) {
              if (!(error instanceof VaultExistsError)) throw error;
              setState({ status: 'locked', db: state.db, reason: error.message });
            }
          }}
        />
      );
    case 'locked':
      return (
        <Unlock
          reason={state.reason}
          onUnlock={async (password) => {
            await enter(state.db, await VaultRepository.unlock(state.db, password));
          }}
        />
      );
    case 'unlocked':
      return (
        <Vault
          repo={state.repo}
          lock={lock}
          autoLock={autoLock}
          setAutoLock={changeAutoLock}
          holdIdle={holdIdle}
          lastExportAt={lastExportAt}
          markExported={markExported}
        />
      );
  }
}
