import { useState } from 'react';
import { editorFields, isCustomField } from '../../model/fields.ts';
import type { EntryField, ID } from '../../model/types.ts';
import { Button } from '../components/Button.tsx';
import { NoteField, SecretField, TextField } from '../components/FieldCard.tsx';
import { ErrorText, Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault, useWrite } from '../context.ts';
import { AddFieldSheet } from '../sheets/EntrySheets.tsx';
import styles from './Editor.module.css';

export function EntryEditor({ sectionId, entryId }: { sectionId: ID; entryId?: ID | undefined }) {
  const { repo, back } = useVault();
  const { busy, error, write } = useWrite();

  const [entry] = useState(() => (entryId ? repo.getEntry(entryId) : undefined));
  const section = repo.getSection(sectionId);
  const [title, setTitle] = useState(entry?.title ?? '');
  const [fields, setFields] = useState<EntryField[]>(() => editorFields(entry?.fields));
  const [adding, setAdding] = useState(false);

  if (!section) return null;
  const ready = title.trim() !== '' && !busy;

  const setValue = (key: string, value: string) => {
    setFields((all) => all.map((f) => (f.key === key ? { ...f, value } : f)));
  };

  function save() {
    if (!ready) return;
    void write(
      () =>
        repo.putEntry({
          ...(entryId !== undefined && { id: entryId }),
          sectionId,
          title,
          fields,
          ...(entry?.tags && { tags: entry.tags }),
          ...(entry?.favorite !== undefined && { favorite: entry.favorite }),
        }),
      back,
    );
  }

  function input(field: EntryField) {
    const props = {
      label: field.key === 'website' ? `${field.label} (optional)` : field.label,
      value: field.value,
      onChange: (value: string) => {
        setValue(field.key, value);
      },
    };
    if (field.hidden) return <SecretField {...props} />;
    if (field.type === 'note') return <NoteField {...props} />;
    return <TextField {...props} inputMode={field.type === 'url' ? 'url' : 'text'} />;
  }

  return (
    <Screen
      layout="split"
      panel
      side={
        <ScreenHeader
          label={`${repo.getProfile(section.profileId)?.name ?? ''}, ${section.name}`}
          title={entry ? 'Edit entry' : 'New entry'}
          action={<Button onClick={back}>Cancel</Button>}
        />
      }
      footer={
        <Button variant="primary" block disabled={!ready} onClick={save}>
          Save entry
        </Button>
      }
    >
      <TextField label="Title" value={title} onChange={setTitle} />
      {fields.map((field) => (
        <div key={field.key} className={styles.group}>
          {input(field)}
          {isCustomField(field) && (
            <Button
              variant="dangerSoft"
              onClick={() => {
                setFields((all) => all.filter((f) => f.key !== field.key));
              }}
            >
              Remove {field.label}
            </Button>
          )}
        </div>
      ))}
      <Button
        block
        onClick={() => {
          setAdding(true);
        }}
      >
        Add field
      </Button>
      {error && <ErrorText>{error}</ErrorText>}
      {adding && (
        <AddFieldSheet
          onClose={() => {
            setAdding(false);
          }}
          onAdd={(field) => {
            setFields((all) => [...all, field]);
            setAdding(false);
          }}
        />
      )}
    </Screen>
  );
}
