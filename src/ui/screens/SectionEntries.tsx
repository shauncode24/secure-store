import { useState } from 'react';
import { matchesQuery, secretField, subtitleField } from '../../model/entries.ts';
import type { Entry, ID } from '../../model/types.ts';
import { clipboard } from '../clipboard.ts';
import { Button } from '../components/Button.tsx';
import { Card, EmptyCard } from '../components/Card.tsx';
import { TextField } from '../components/FieldCard.tsx';
import { MaskedPassword } from '../components/Password.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { SectionSheets, type SectionDialog } from '../sheets/SectionSheets.tsx';
import styles from './Lists.module.css';

function EntryCard({ entry }: { entry: Entry }) {
  const { open } = useVault();
  const [shown, setShown] = useState(false);
  const subtitle = subtitleField(entry);
  const secret = secretField(entry);
  return (
    <Card className={styles.entry}>
      <div className={styles.entryTop}>
        <div className={styles.entryText}>
          <h2 className={styles.entryTitle}>{entry.title}</h2>
          {subtitle && <p className={styles.subtitle}>{subtitle.value}</p>}
        </div>
        <Button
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
          <div className={styles.entryText}>
            <MaskedPassword value={secret.value} shown={shown} />
          </div>
          <Button
            onClick={() => {
              setShown(!shown);
            }}
          >
            {shown ? 'Hide' : 'Show'}
          </Button>
          <Button variant="primary" onClick={() => void clipboard.copy(secret.value)}>
            Copy
          </Button>
        </div>
      )}
    </Card>
  );
}

export function SectionEntries({ sectionId }: { sectionId: ID }) {
  const { repo, open, back } = useVault();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<SectionDialog>();

  const section = repo.getSection(sectionId);
  if (!section) return null;
  const all = repo.listEntries(sectionId);
  const entries = all.filter((e) => matchesQuery(e, query));

  return (
    <Screen
      layout="grid"
      side={
        <>
          <ScreenHeader
            label={repo.getProfile(section.profileId)?.name ?? ''}
            title={section.name}
            action={<Button onClick={back}>Back</Button>}
          />
          <div className={styles.searchRow}>
            <TextField
              label="Search"
              placeholder="Title or username"
              value={query}
              onChange={setQuery}
            />
            <Button
              onClick={() => {
                setDialog({ kind: 'edit', sectionId });
              }}
            >
              Edit section
            </Button>
          </div>
        </>
      }
      footer={
        <Button
          variant="primary"
          block
          onClick={() => {
            open({ screen: 'editor', sectionId });
          }}
        >
          Add entry
        </Button>
      }
    >
      {all.length === 0 && <EmptyCard title="No entries yet" text="Add your first one below." />}
      {all.length > 0 && entries.length === 0 && (
        <Card className={styles.none}>Nothing matches “{query.trim()}”.</Card>
      )}
      {entries.map((entry) => (
        <EntryCard key={entry.id} entry={entry} />
      ))}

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
