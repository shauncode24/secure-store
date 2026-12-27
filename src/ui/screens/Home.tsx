import { useState } from 'react';
import type { ID, Profile, Section } from '../../model/types.ts';
import { lastSync, overdueReminder } from '../../state/reminder.ts';
import { Button } from '../components/Button.tsx';
import { Card, EmptyCard } from '../components/Card.tsx';
import { AddTile, ProfileTile } from '../components/ProfileTile.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { possessive } from '../format.ts';
import { DeleteProfileSheet, ProfileSheet } from '../sheets/ProfileSheets.tsx';
import { SectionSheets, type SectionDialog } from '../sheets/SectionSheets.tsx';
import styles from './Lists.module.css';

interface Props {
  profiles: Profile[];
  profile: Profile | undefined;
  onSelect: (id: ID) => void;
}

type ProfileDialog = 'new' | 'edit' | 'delete';

export function Home({ profiles, profile, onSelect }: Props) {
  const { repo, open, lock, lastExportAt } = useVault();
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

  return (
    <Screen
      layout="split"
      side={
        <>
          <ScreenHeader
            label="Profile"
            title={profile ? `${possessive(profile.name)} vault` : 'Your vault'}
            action={
              <Button
                onClick={() => {
                  lock();
                }}
              >
                Lock
              </Button>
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
          {profile && (
            <Button
              block
              onClick={() => {
                setProfileDialog('edit');
              }}
            >
              Edit profile
            </Button>
          )}
        </>
      }
      footer={
        <nav className={styles.bar}>
          <Button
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
            onClick={() => {
              open({ screen: 'settings' });
            }}
          >
            Sync
          </Button>
        </nav>
      }
    >
      {!profile ? (
        <EmptyCard title="No profiles yet" text="Add one for each person, starting with you." />
      ) : sections.length === 0 ? (
        <EmptyCard title="No sections yet" text="Add one, such as School or Games." />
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
