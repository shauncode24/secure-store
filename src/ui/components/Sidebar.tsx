// Desktop navigation: whose vault is open, then Sync and Lock. Sections are on the screen itself.
import { useState } from 'react';
import type { ID, Profile } from '../../model/types.ts';
import { useVault, type Route } from '../context.ts';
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
  const settings = route.screen === 'settings' || route.screen === 'pair';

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
      <p className={styles.heading}>Profiles</p>
      <nav className={styles.group} aria-label="Profiles">
        {profiles.map((p) => (
          <button
            key={p.id}
            type="button"
            className={styles.item}
            aria-current={!settings && p.id === profile?.id ? 'page' : undefined}
            onClick={() => {
              onProfile(p.id);
            }}
          >
            <span className={styles.initial} data-profile={p.colorToken} aria-hidden="true">
              {Array.from(p.name)[0]?.toLocaleUpperCase()}
            </span>
            <span className={styles.name}>{p.name}</span>
          </button>
        ))}
        {item('+ New profile', () => {
          setAdding(true);
        })}
      </nav>
      <nav className={`${styles.group ?? ''} ${styles.end ?? ''}`} aria-label="Vault">
        {item(
          'Sync',
          () => {
            jump({ screen: 'settings' });
          },
          settings,
        )}
        {item('Lock vault', () => {
          lock();
        })}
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
