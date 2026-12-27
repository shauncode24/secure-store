import { useState } from 'react';
import type { ID, Profile, Section } from '../../model/types.ts';
import { lastSync, overdueReminder } from '../../state/reminder.ts';
import { Button } from '../components/Button.tsx';
import { Card, EmptyCard } from '../components/Card.tsx';
import { SearchField } from '../components/FieldCard.tsx';
import { AddTile, ProfileTile } from '../components/ProfileTile.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { count, possessive } from '../format.ts';
import { DeleteProfileSheet, ProfileSheet } from '../sheets/ProfileSheets.tsx';
import { SectionSheets, type SectionDialog } from '../sheets/SectionSheets.tsx';
import { useDesktop } from '../useDesktop.ts';
import styles from './Lists.module.css';

interface Props {
  profiles: Profile[];
  profile: Profile | undefined;
  onSelect: (id: ID) => void;
  /** Typing in the desktop header's search field. */
  onSearch: (query: string) => void;
}

type ProfileDialog = 'new' | 'edit' | 'delete';

export function Home({ profiles, profile, onSelect, onSearch }: Props) {
  const { repo, open, lock, lastExportAt } = useVault();
  const desktop = useDesktop();
  const [profileDialog, setProfileDialog] = useState<ProfileDialog>();
  const [sectionDialog, setSectionDialog] = useState<SectionDialog>();

  const sections: Section[] = profile ? repo.listSections(profile.id) : [];
  const entries = profile ? repo.listProfileEntries(profile.id) : [];
  const paired = repo.listPairedDevices();
  const reminder =
    profiles.some((p) => repo.listProfileEntries(p.id).length > 0) &&
    overdueReminder({
      createdAt: repo.createdAt,
      lastExportAt,
      paired: paired.length > 0,
      lastSyncAt: lastSync(paired),
    });
  const close = () => {
    setProfileDialog(undefined);
  };

  const editProfile = profile && (
    <Button
      block={!desktop}
      onClick={() => {
        setProfileDialog('edit');
      }}
    >
      Edit profile
    </Button>
  );

  return (
    <Screen
      layout="split"
      side={
        <>
          <ScreenHeader
            {...(!desktop && { label: 'Profile' })}
            title={profile ? `${possessive(profile.name)} vault` : 'Your vault'}
            action={
              !desktop ? (
                <Button
                  onClick={() => {
                    lock();
                  }}
                >
                  Lock
                </Button>
              ) : (
                profile && (
                  <>
                    <div className={styles.headerSearch}>
                      <SearchField value="" onChange={onSearch} />
                    </div>
                    {editProfile}
                    <Button
                      variant="primary"
                      onClick={() => {
                        setSectionDialog({ kind: 'new', profileId: profile.id });
                      }}
                    >
                      New section
                    </Button>
                  </>
                )
              )
            }
          />
          {reminder && (
            <Card tone="warning" className={styles.reminder}>
              <p>{reminder}</p>
              <Button
                onClick={() => {
                  open({ screen: 'settings' });
                }}
              >
                Sync
              </Button>
            </Card>
          )}
          {!desktop && (
            <>
              <div className={styles.tiles}>
                {profiles.map((p) => (
                  <ProfileTile
                    key={p.id}
                    profile={p}
                    selected={p.id === profile?.id}
                    onClick={() => {
                      onSelect(p.id);
                    }}
                  />
                ))}
                <AddTile
                  onClick={() => {
                    setProfileDialog('new');
                  }}
                />
              </div>
              {editProfile}
            </>
          )}
        </>
      }
      footer={
        !desktop && (
          <nav className={styles.bar}>
            <Button
              variant="muted"
              disabled={!profile}
              onClick={() => {
                open({ screen: 'search' });
              }}
            >
              Search
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (profile) setSectionDialog({ kind: 'new', profileId: profile.id });
                else setProfileDialog('new');
              }}
            >
              {profile ? 'New section' : 'New profile'}
            </Button>
            <Button
              variant="muted"
              onClick={() => {
                open({ screen: 'settings' });
              }}
            >
              Sync
            </Button>
          </nav>
        )
      }
    >
      {!profile ? (
        <EmptyCard title="No profiles yet" text="Add one for each person, starting with you." />
      ) : sections.length === 0 ? (
        <EmptyCard title="No sections yet" text="Add one, such as School or Games." />
      ) : desktop ? (
        <div className={styles.sectionRows}>
          {sections.map((section) => (
            <Card key={section.id} className={styles.sectionCard}>
              <div className={styles.sectionText}>
                <h2 className={styles.sectionName}>{section.name}</h2>
                <p className={styles.muted}>
                  {count(
                    entries.filter((e) => e.sectionId === section.id).length,
                    'entry',
                    'entries',
                  )}
                </p>
              </div>
              <div className={styles.sectionActions}>
                <Button
                  variant="muted"
                  aria-label={`Open ${section.name}`}
                  onClick={() => {
                    open({ screen: 'section', sectionId: section.id });
                  }}
                >
                  Open
                </Button>
                <Button
                  aria-label={`Edit ${section.name}`}
                  onClick={() => {
                    setSectionDialog({ kind: 'edit', sectionId: section.id });
                  }}
                >
                  Edit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className={styles.list}>
          {sections.map((section) => (
            <div key={section.id} className={styles.row}>
              <button
                type="button"
                className={styles.rowOpen}
                onClick={() => {
                  open({ screen: 'section', sectionId: section.id });
                }}
              >
                <span className={styles.rowName}>{section.name}</span>
                <span className={styles.muted}>
                  {entries.filter((e) => e.sectionId === section.id).length}
                </span>
              </button>
              <Button
                aria-label={`Edit ${section.name}`}
                onClick={() => {
                  setSectionDialog({ kind: 'edit', sectionId: section.id });
                }}
              >
                Edit
              </Button>
            </div>
          ))}
        </Card>
      )}

      {profileDialog === 'new' && <ProfileSheet onClose={close} onSaved={onSelect} />}
      {profileDialog === 'edit' && profile && (
        <ProfileSheet
          profile={profile}
          onClose={close}
          onDelete={() => {
            setProfileDialog('delete');
          }}
        />
      )}
      {profileDialog === 'delete' && profile && (
        <DeleteProfileSheet profile={profile} onClose={close} />
      )}
      {sectionDialog && (
        <SectionSheets
          dialog={sectionDialog}
          onClose={() => {
            setSectionDialog(undefined);
          }}
        />
      )}
    </Screen>
  );
}
