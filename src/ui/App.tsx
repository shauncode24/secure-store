// Which of the four states the app is in: first run, locked, unlocked, or unable to start.
import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { startAutoLock } from '../state/autoLock.ts';
import { needsInstall } from '../state/platform.ts';
import { hasVault, openVaultDb, type VaultDb } from '../storage/db.ts';
import { VaultExistsError } from '../storage/errors.ts';
import { VaultRepository } from '../storage/repository.ts';
import {
  DEFAULT_AUTO_LOCK,
  readAutoLock,
  writeAutoLock,
  type AutoLockMinutes,
} from '../storage/settings.ts';
import { ErrorText, Intro, Screen } from './components/Screen.tsx';
import { CreatePassword } from './screens/CreatePassword.tsx';
import { Install } from './screens/Install.tsx';
import { Unlock } from './screens/Unlock.tsx';
import { Vault } from './Vault.tsx';

type State =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'install' }
  | { status: 'setup'; db: VaultDb }
  | { status: 'locked'; db: VaultDb; reason: string }
  | { status: 'unlocked'; db: VaultDb; repo: VaultRepository };

async function start(): Promise<State> {
  const db = await openVaultDb();
  if (await hasVault(db)) return { status: 'locked', db, reason: '' };
  return needsInstall ? { status: 'install' } : { status: 'setup', db };
}

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [autoLock, setAutoLock] = useState<AutoLockMinutes>(DEFAULT_AUTO_LOCK);

  useEffect(() => {
    start().then(setState, () => {
      setState({ status: 'failed' });
    });
  }, []);

  const lock = useCallback((reason = '') => {
    // Rendered at once, so that nothing secret is left on screen in the app switcher's snapshot.
    flushSync(() => {
      setState((current) => {
        if (current.status !== 'unlocked') return current;
        current.repo.lock();
        return { status: 'locked', db: current.db, reason };
      });
    });
  }, []);

  const unlocked = state.status === 'unlocked';
  useEffect(() => {
    if (!unlocked) return;
    return startAutoLock({
      idleMs: autoLock * 60_000,
      onLock: () => {
        lock();
      },
    });
  }, [unlocked, autoLock, lock]);

  async function enter(db: VaultDb, repo: VaultRepository) {
    setAutoLock(await readAutoLock(db));
    setState({ status: 'unlocked', db, repo });
  }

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
    case 'setup':
      return (
        <CreatePassword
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
          setAutoLock={(minutes) => {
            setAutoLock(minutes);
            void writeAutoLock(state.db, minutes);
          }}
        />
      );
  }
}
