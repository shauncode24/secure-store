import { useState } from 'react';
import { matchesQuery, secretField, subtitleField } from '../../model/entries.ts';
import type { Entry, ID } from '../../model/types.ts';
import { clipboard } from '../clipboard.ts';
import { Button } from '../components/Button.tsx';
import { Card, EmptyCard } from '../components/Card.tsx';
import { SearchField } from '../components/FieldCard.tsx';
import { MaskedPassword } from '../components/Password.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { SectionSheets, type SectionDialog } from '../sheets/SectionSheets.tsx';
import { useDesktop } from '../useDesktop.ts';
import styles from './Lists.module.css';

/** A card on a phone; on a desktop, one row of the list. `compact` is the list beside an entry. */
function EntryCard({ entry, compact }: { entry: Entry; compact: boolean }) {
  const { open, jump } = useVault();
  const desktop = useDesktop();
  const [shown, setShown] = useState(false);
  const subtitle = subtitleField(entry);
  const secret = secretField(entry);
  return (
    <Card className={`${styles.entry ?? ''} ${compact ? (styles.compact ?? '') : ''}`}>
      <div className={styles.entryTop}>
        <div className={styles.entryText}>
          <h2 className={styles.entryTitle}>
            {compact ? (
              <button
                type="button"
                className={styles.titleOpen}
                onClick={() => {
                  jump(
                    { screen: 'section', sectionId: entry.sectionId },
                    { screen: 'entry', entryId: entry.id },
                  );
                }}
              >
                {entry.title}
              </button>
            ) : (
              entry.title
            )}
          </h2>
          {subtitle && <p className={styles.subtitle}>{subtitle.value}</p>}
        </div>
        <Button
          variant={desktop ? 'muted' : 'secondary'}
          aria-label={`Open ${entry.title}`}
          onClick={() => {
            open({ screen: 'entry', entryId: entry.id });
          }}
        >
          Open
        </Button>
      </div>
      {secret && (
        <div className={styles.entrySecret}>
          <div className={styles.entryMask}>
            <MaskedPassword value={secret.value} shown={shown} />
          </div>
          <Button
            onClick={() => {
              setShown(!shown);
            }}
          >
            {shown ? 'Hide' : 'Show'}
          </Button>
          <Button
            variant={desktop ? 'secondary' : 'primary'}
            onClick={() => void clipboard.copy(secret.value)}
          >
            Copy
          </Button>
        </div>
      )}
    </Card>
  );
}

export function SectionEntries({
  sectionId,
  compact = false,
}: {
  sectionId: ID;
  compact?: boolean;
}) {
  const { repo, open, back } = useVault();
  const desktop = useDesktop();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<SectionDialog>();

  const section = repo.getSection(sectionId);
  if (!section) return null;
  const all = repo.listEntries(sectionId);
  const entries = all.filter((e) => matchesQuery(e, query));

  const search = <SearchField value={query} onChange={setQuery} />;
  const editSection = (
    <Button
      onClick={() => {
        setDialog({ kind: 'edit', sectionId });
      }}
    >
      Edit section
    </Button>
  );
  const addEntry = (
    <Button
      variant="primary"
      block={!desktop}
      onClick={() => {
        open({ screen: 'editor', sectionId });
      }}
    >
      Add entry
    </Button>
  );

  return (
    <Screen
      layout="grid"
      toast={!compact}
      side={
        desktop ? (
          <ScreenHeader
            label={repo.getProfile(section.profileId)?.name ?? ''}
            title={section.name}
            action={
              !compact && (
                <>
                  <div className={styles.headerSearch}>{search}</div>
                  {editSection}
                  {addEntry}
                  <Button onClick={back}>Back</Button>
                </>
              )
            }
          />
        ) : (
          <>
            <ScreenHeader
              label={repo.getProfile(section.profileId)?.name ?? ''}
              title={section.name}
              action={<Button onClick={back}>Back</Button>}
            />
            <div className={styles.searchRow}>
              {search}
              {editSection}
            </div>
          </>
        )
      }
      footer={!desktop && addEntry}
    >
      {all.length === 0 && <EmptyCard title="No entries yet" text="Add your first one below." />}
      {all.length > 0 && entries.length === 0 && (
        <Card className={styles.none}>Nothing matches “{query.trim()}”.</Card>
      )}
      {entries.length > 0 && (
        <div className={styles.entries}>
          {entries.map((entry) => (
            <EntryCard key={entry.id} entry={entry} compact={compact} />
          ))}
        </div>
      )}

      {dialog && (
        <SectionSheets
          dialog={dialog}
          onClose={() => {
            setDialog(undefined);
          }}
          onDeleted={back}
        />
      )}
    </Screen>
  );
}
