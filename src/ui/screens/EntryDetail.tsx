import { useState } from 'react';
import { isCustomField } from '../../model/fields.ts';
import type { EntryField, ID } from '../../model/types.ts';
import { clipboard } from '../clipboard.ts';
import { Button } from '../components/Button.tsx';
import { FieldCard } from '../components/FieldCard.tsx';
import { MaskedPassword, PasswordCard } from '../components/Password.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { DeleteEntrySheet } from '../sheets/EntrySheets.tsx';

function FieldRow({ field, copyable }: { field: EntryField; copyable: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <FieldCard
      label={field.label}
      actions={
        (field.hidden || copyable) && (
          <>
            {field.hidden && (
              <Button
                variant="muted"
                onClick={() => {
                  setShown(!shown);
                }}
              >
                {shown ? 'Hide' : 'Show'}
              </Button>
            )}
            <Button variant="muted" onClick={() => void clipboard.copy(field.value)}>
              Copy
            </Button>
          </>
        )
      }
    >
      {field.hidden ? <MaskedPassword value={field.value} shown={shown} /> : field.value}
    </FieldCard>
  );
}

export function EntryDetail({ entryId }: { entryId: ID }) {
  const { repo, open, back } = useVault();
  const [deleting, setDeleting] = useState(false);

  const entry = repo.getEntry(entryId);
  if (!entry) return null;
  const profile = repo.getProfile(entry.profileId)?.name ?? '';
  const section = repo.getSection(entry.sectionId)?.name ?? '';
  // Logins get the large password card; other kinds keep it as a row.
  const isLogin = entry.fields.some((f) => f.key === 'username');

  return (
    <Screen
      layout="split"
      panel
      side={
        <ScreenHeader
          label={`${profile}, ${section}`}
          title={entry.title}
          action={<Button onClick={back}>Back</Button>}
        />
      }
      footer={
        <>
          <Button
            variant="strong"
            block
            onClick={() => {
              open({ screen: 'editor', sectionId: entry.sectionId, entryId });
            }}
          >
            Edit entry
          </Button>
          <Button
            variant="dangerSoft"
            block
            onClick={() => {
              setDeleting(true);
            }}
          >
            Delete entry
          </Button>
        </>
      }
    >
      {entry.fields.map((field, i) => {
        if (field.value === '') return null;
        if (isLogin && field.type === 'password') {
          return (
            <PasswordCard
              key={field.key}
              label={field.label}
              value={field.value}
              onCopy={() => void clipboard.copy(field.value)}
            />
          );
        }
        const copyable = i === 0 ? field.type !== 'note' : isCustomField(field);
        return <FieldRow key={field.key} field={field} copyable={copyable} />;
      })}
      {deleting && (
        <DeleteEntrySheet
          entry={entry}
          onClose={() => {
            setDeleting(false);
          }}
          onDeleted={back}
        />
      )}
    </Screen>
  );
}
