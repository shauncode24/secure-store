// Across the top of the desktop pages: search in the vault, alerts and the profile menu.
import { useEffect, useId, useRef, useState } from 'react';
import type { ID, Profile } from '../../model/types.ts';
import { useVault } from '../context.ts';
import { initial, possessive } from '../format.ts';
import { DeleteProfileSheet, ProfileSheet } from '../sheets/ProfileSheets.tsx';
import { useReminder } from '../useReminder.ts';
import { Button } from './Button.tsx';
import { SearchField } from './FieldCard.tsx';
import menu from './Popover.module.css';
import './profileColor.css';
import styles from './TopBar.module.css';

export interface TopBarProps {
  profiles: Profile[];
  profile: Profile | undefined;
  onSelect: (id: ID) => void;
  /** Typing here opens the search results. */
  onSearch: (query: string) => void;
}

export function TopBar({ profiles, profile, onSelect, onSearch }: TopBarProps) {
  const { open, lock } = useVault();
  const reminder = useReminder();
  const [dialog, setDialog] = useState<'edit' | 'delete'>();
  const searchBox = useRef<HTMLDivElement>(null);
  const alertsId = useId();
  const menuId = useId();
  const close = () => {
    setDialog(undefined);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      searchBox.current?.querySelector('input')?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <>
      <div className={styles.top}>
        <div ref={searchBox} className={styles.search}>
          {profile && (
            <SearchField
              value=""
              onChange={onSearch}
              placeholder={`Search ${possessive(profile.name)} vault…`}
              hint={
                <span className={styles.keys} aria-hidden="true">
                  <kbd>Ctrl</kbd>
                  <kbd>K</kbd>
                </span>
              }
            />
          )}
        </div>
        <button
          type="button"
          className={styles.topButton}
          data-alert={reminder !== null}
          popoverTarget={alertsId}
        >
          {reminder === null ? 'Alerts' : 'Alerts (1)'}
        </button>
        <div id={alertsId} popover="auto" className={`${menu.popover ?? ''} ${menu.corner ?? ''}`}>
          {reminder === null ? (
            <p className={menu.note}>Nothing needs your attention.</p>
          ) : (
            <>
              <p className={menu.note}>{reminder}</p>
              <Button
                variant="primary"
                onClick={() => {
                  open({ screen: 'settings', part: 'sync' });
                }}
              >
                Sync or back up
              </Button>
            </>
          )}
        </div>
        {profile && (
          <>
            <button
              type="button"
              className={styles.topButton}
              aria-label={`Profile menu, ${profile.name}`}
              popoverTarget={menuId}
            >
              <span className={styles.badge} data-profile={profile.colorToken}>
                {initial(profile)}
              </span>
              <span className={styles.down} aria-hidden="true">
                ›
              </span>
            </button>
            <div
              id={menuId}
              popover="auto"
              className={`${menu.popover ?? ''} ${menu.corner ?? ''}`}
            >
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={menu.item}
                  aria-current={p.id === profile.id}
                  popoverTarget={menuId}
                  popoverTargetAction="hide"
                  onClick={() => {
                    onSelect(p.id);
                  }}
                >
                  <span className={styles.badge} data-profile={p.colorToken} aria-hidden="true">
                    {initial(p)}
                  </span>
                  {p.name}
                </button>
              ))}
              <hr className={menu.line} />
              <button
                type="button"
                className={menu.item}
                popoverTarget={menuId}
                popoverTargetAction="hide"
                onClick={() => {
                  setDialog('edit');
                }}
              >
                Edit profile
              </button>
              <button
                type="button"
                className={menu.item}
                onClick={() => {
                  lock();
                }}
              >
                Lock vault
              </button>
            </div>
          </>
        )}
      </div>
      {dialog === 'edit' && profile && (
        <ProfileSheet
          profile={profile}
          onClose={close}
          onDelete={() => {
            setDialog('delete');
          }}
        />
      )}
      {dialog === 'delete' && profile && <DeleteProfileSheet profile={profile} onClose={close} />}
    </>
  );
}
