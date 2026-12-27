import { useState } from 'react';
import { newCustomField } from '../../model/fields.ts';
import type { Entry, EntryField } from '../../model/types.ts';
import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { TextField } from '../components/FieldCard.tsx';
import { useVault } from '../context.ts';
import { ConfirmDelete } from './ConfirmDelete.tsx';
import styles from './Sheets.module.css';

export function DeleteEntrySheet({
  entry,
  onClose,
  onDeleted,
}: {
  entry: Entry;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { repo } = useVault();
  return (
    <ConfirmDelete
      title={`Delete ${entry.title}?`}
      subtitle="There is no undo yet."
      confirm="Delete entry"
      remove={() => repo.deleteEntry(entry.id)}
      onClose={onClose}
      onDeleted={onDeleted}
    />
  );
}

export function AddFieldSheet({
  onAdd,
  onClose,
}: {
  onAdd: (field: EntryField) => void;
  onClose: () => void;
}) {
  const [label, setLabel] = useState('');
  const [hidden, setHidden] = useState(false);
  const ready = label.trim() !== '';
  return (
    <BottomSheet
      title="Add field"
      subtitle="Name it, and hide it if it is secret."
      onClose={onClose}
      onSubmit={() => {
        if (ready) onAdd(newCustomField(label.trim(), hidden));
      }}
    >
      <TextField label="Name" value={label} onChange={setLabel} autoCapitalize="sentences" />
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={hidden}
          onChange={(event) => {
            setHidden(event.target.checked);
          }}
        />
        Hide its value
      </label>
      <Button type="submit" variant="primary" block disabled={!ready}>
        Add field
      </Button>
      <Button block onClick={onClose}>
        Cancel
      </Button>
    </BottomSheet>
  );
}
