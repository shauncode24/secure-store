// Everything behind the lock. Unmounting it drops every screen's copy of the decrypted data.
import { useEffect, useMemo, useState } from 'react';
import type { ID } from '../model/types.ts';
import type { AutoLockMinutes } from '../storage/settings.ts';
import type { VaultRepository } from '../storage/repository.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { VaultContext, type Route, type VaultContextValue } from './context.ts';
import { DesktopSection } from './screens/DesktopSection.tsx';
import { EntryDetail } from './screens/EntryDetail.tsx';
import { EntryEditor } from './screens/EntryEditor.tsx';
import { Home } from './screens/Home.tsx';
import { PairDevice } from './screens/PairDevice.tsx';
import { Search } from './screens/Search.tsx';
import { SectionEntries } from './screens/SectionEntries.tsx';
import { Settings } from './screens/Settings.tsx';
import styles from './Shell.module.css';
import { useDesktop } from './useDesktop.ts';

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
  const desktop = useDesktop();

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
      jump: (...routes) => {
        setStack([{ screen: 'home' }, ...routes]);
      },
    }),
    [repo, version, lock, autoLock, setAutoLock, holdIdle, lastExportAt, markExported],
  );

  const profiles = repo.listProfiles();
  const profile = profiles.find((p) => p.id === profileId) ?? profiles[0];

  const selectProfile = (id: ID) => {
    setProfileId(id);
    setStack([{ screen: 'home' }]);
  };
  const search = (text: string) => {
    value.open({ screen: 'search' });
    setQuery(text);
  };

  function screen() {
    switch (route.screen) {
      case 'home':
        return (
          <Home profiles={profiles} profile={profile} onSelect={selectProfile} onSearch={search} />
        );
      case 'section':
        return desktop ? (
          <DesktopSection
            key={route.sectionId}
            sectionId={route.sectionId}
            topBar={{ profiles, profile, onSelect: selectProfile, onSearch: search }}
          />
        ) : (
          <SectionEntries key={route.sectionId} sectionId={route.sectionId} />
        );
      case 'entry':
        return <EntryDetail key={route.entryId} entryId={route.entryId} />;
      case 'editor':
        return (
          <EntryEditor
            key={route.entryId ?? route.sectionId}
            sectionId={route.sectionId}
            entryId={route.entryId}
          />
        );
      case 'search':
        return profile && <Search profile={profile} query={query} onQuery={setQuery} />;
      case 'settings':
        return <Settings profileCount={profiles.length} part={route.part} />;
      case 'pair':
        return <PairDevice />;
    }
  }

  const sectionId =
    route.screen === 'section' || route.screen === 'editor'
      ? route.sectionId
      : route.screen === 'entry'
        ? repo.getEntry(route.entryId)?.sectionId
        : undefined;
  // An open entry or editor sits beside its section's list, on a wide enough window.
  const beside = desktop && (route.screen === 'entry' || route.screen === 'editor');

  return (
    <VaultContext value={value}>
      <div className={styles.shell}>
        {desktop && (
          <Sidebar profiles={profiles} profile={profile} route={route} onProfile={selectProfile} />
        )}
        <div
          className={`${styles.main ?? ''} ${route.screen === 'home' || route.screen === 'section' ? (styles.flush ?? '') : ''}`}
        >
          {beside && sectionId !== undefined && (
            <div className={styles.list}>
              <SectionEntries key={sectionId} sectionId={sectionId} compact />
            </div>
          )}
          <div className={styles.detail}>{screen()}</div>
        </div>
      </div>
    </VaultContext>
  );
}
