// Desktop navigation: the main pages, whose vault is open, and Lock. Sections are on the homepage.
import { useEffect, useState } from 'react';
import type { ID, Profile } from '../../model/types.ts';
import { useVault, type Route } from '../context.ts';
import { initial } from '../format.ts';
import { ProfileSheet } from '../sheets/ProfileSheets.tsx';
import './profileColor.css';
import styles from './Sidebar.module.css';

interface Props {
  profiles: Profile[];
  profile: Profile | undefined;
  route: Route;
  onProfile: (id: ID) => void;
}

export function Sidebar({ profiles, profile, route, onProfile }: Props) {
  const { jump, lock } = useVault();
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== 'l') return;
      event.preventDefault();
      lock();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [lock]);

  const page =
    route.screen === 'settings'
      ? (route.part ?? 'sync')
      : route.screen === 'pair'
        ? 'sync'
        : 'vault';

  const item = (label: string, onClick: () => void, current = false) => (
    <button
      type="button"
      className={styles.item}
      aria-current={current ? 'page' : undefined}
      onClick={onClick}
    >
      {label}
    </button>
  );

  return (
    <aside className={styles.sidebar}>
      <p className={styles.brand}>Secure Store</p>
      <nav className={styles.group} aria-label="Pages">
        {item(
          'Vault',
          () => {
            jump();
          },
          page === 'vault',
        )}
        {item(
          'Sync & Backup',
          () => {
            jump({ screen: 'settings', part: 'sync' });
          },
          page === 'sync',
        )}
        {item(
          'Settings',
          () => {
            jump({ screen: 'settings', part: 'device' });
          },
          page === 'device',
        )}
      </nav>
      <p className={styles.heading}>Profiles</p>
      <nav className={styles.group} aria-label="Profiles">
        {profiles.map((p) => (
          <button
            key={p.id}
            type="button"
            className={styles.item}
            aria-current={p.id === profile?.id ? 'true' : undefined}
            onClick={() => {
              onProfile(p.id);
            }}
          >
            <span className={styles.initial} data-profile={p.colorToken} aria-hidden="true">
              {initial(p)}
            </span>
            <span className={styles.name}>{p.name}</span>
          </button>
        ))}
        {item('+ New profile', () => {
          setAdding(true);
        })}
      </nav>
      <nav className={`${styles.group ?? ''} ${styles.end ?? ''}`} aria-label="Vault">
        <button
          type="button"
          className={styles.item}
          aria-keyshortcuts="Control+L"
          onClick={() => {
            lock();
          }}
        >
          Lock vault
          <kbd className={styles.keys} aria-hidden="true">
            Ctrl + L
          </kbd>
        </button>
      </nav>

      {adding && (
        <ProfileSheet
          onClose={() => {
            setAdding(false);
          }}
          onSaved={onProfile}
        />
      )}
    </aside>
  );
}
