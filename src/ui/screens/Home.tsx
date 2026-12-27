import { useState } from 'react';
import type { ID, Profile, Section } from '../../model/types.ts';
import { lastSync } from '../../state/reminder.ts';
import { Button } from '../components/Button.tsx';
import { Card, EmptyCard } from '../components/Card.tsx';
import { AddTile, ProfileTile } from '../components/ProfileTile.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { possessive } from '../format.ts';
import { DeleteProfileSheet, ProfileSheet } from '../sheets/ProfileSheets.tsx';
import { SectionSheets, type SectionDialog } from '../sheets/SectionSheets.tsx';
import { useDesktop } from '../useDesktop.ts';
import { useReminder } from '../useReminder.ts';
import { DesktopHome } from './DesktopHome.tsx';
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
  const { repo, open, lock } = useVault();
  const reminder = useReminder();
  const desktop = useDesktop();
  const [profileDialog, setProfileDialog] = useState<ProfileDialog>();
  const [sectionDialog, setSectionDialog] = useState<SectionDialog>();

  const sections: Section[] = profile ? repo.listSections(profile.id) : [];
  const entries = profile ? repo.listProfileEntries(profile.id) : [];
  const close = () => {
    setProfileDialog(undefined);
  };

  const entryCount = (section: Section) => entries.filter((e) => e.sectionId === section.id).length;

  const editProfile = profile && (
    <Button
      block
      onClick={() => {
        setProfileDialog('edit');
      }}
    >
      Edit profile
    </Button>
  );

  const phone = (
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
          {editProfile}
        </>
      }
      footer={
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
                <span className={styles.muted}>{entryCount(section)}</span>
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
    </Screen>
  );

  return (
    <>
      {desktop ? (
        <DesktopHome
          topBar={{ profiles, profile, onSelect, onSearch }}
          sections={sections}
          entryCount={entryCount}
          totalEntries={entries.length}
          lastSyncAt={lastSync(repo.listPairedDevices())}
          onNewProfile={() => {
            setProfileDialog('new');
          }}
          onEditProfile={() => {
            setProfileDialog('edit');
          }}
          onNewSection={() => {
            if (profile) setSectionDialog({ kind: 'new', profileId: profile.id });
          }}
        />
      ) : (
        phone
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
    </>
  );
}
