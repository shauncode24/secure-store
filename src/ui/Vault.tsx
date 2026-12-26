// Everything behind the lock. Unmounting it drops every screen's copy of the decrypted data.
import { useEffect, useMemo, useState } from 'react';
import type { ID } from '../model/types.ts';
import type { AutoLockMinutes } from '../storage/settings.ts';
import type { VaultRepository } from '../storage/repository.ts';
import { VaultContext, type Route, type VaultContextValue } from './context.ts';
import { EntryDetail } from './screens/EntryDetail.tsx';
import { EntryEditor } from './screens/EntryEditor.tsx';
import { Home } from './screens/Home.tsx';
import { PairDevice } from './screens/PairDevice.tsx';
import { Search } from './screens/Search.tsx';
import { SectionEntries } from './screens/SectionEntries.tsx';
import { Settings } from './screens/Settings.tsx';

interface Props {
  repo: VaultRepository;
  lock: (reason?: string) => void;
  autoLock: AutoLockMinutes;
  setAutoLock: (minutes: AutoLockMinutes) => void;
  holdIdle: () => () => void;
  lastExportAt: number | undefined;
  markExported: () => void;
}

export function Vault(props: Props) {
  const { repo, lock, autoLock, setAutoLock, holdIdle, lastExportAt, markExported } = props;
  const [stack, setStack] = useState<Route[]>([{ screen: 'home' }]);
  const [version, setVersion] = useState(0);
  const [profileId, setProfileId] = useState<ID>();
  const [query, setQuery] = useState('');

  const route = stack.at(-1) ?? { screen: 'home' };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stack.length]);

  const value = useMemo<VaultContextValue>(
    () => ({
      repo,
      version,
      lock,
      autoLock,
      setAutoLock,
      holdIdle,
      lastExportAt,
      markExported,
      refresh: () => {
        setVersion((v) => v + 1);
      },
      open: (next) => {
        if (next.screen === 'search') setQuery('');
        setStack((s) => [...s, next]);
      },
      back: () => {
        setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
      },
    }),
    [repo, version, lock, autoLock, setAutoLock, holdIdle, lastExportAt, markExported],
  );

  const profiles = repo.listProfiles();
  const profile = profiles.find((p) => p.id === profileId) ?? profiles[0];

  function screen() {
    switch (route.screen) {
      case 'home':
        return <Home profiles={profiles} profile={profile} onSelect={setProfileId} />;
      case 'section':
        return <SectionEntries key={route.sectionId} sectionId={route.sectionId} />;
      case 'entry':
        return <EntryDetail key={route.entryId} entryId={route.entryId} />;
      case 'editor':
        return <EntryEditor sectionId={route.sectionId} entryId={route.entryId} />;
      case 'search':
        return profile && <Search profile={profile} query={query} onQuery={setQuery} />;
      case 'settings':
        return <Settings profileCount={profiles.length} />;
      case 'pair':
        return <PairDevice />;
    }
  }

  return <VaultContext value={value}>{screen()}</VaultContext>;
}
