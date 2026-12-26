// Merge or replace from a backup file, with that file's own master password.
import { useState } from 'react';
import { deviceName } from '../../state/platform.ts';
import { openBackup } from '../../sync/backup.ts';
import { summaryText } from '../../sync/merge.ts';
import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { SecretField } from '../components/FieldCard.tsx';
import { ErrorText } from '../components/Screen.tsx';
import { useVault, useWrite } from '../context.ts';

export type ImportMode = 'merge' | 'replace';

interface Props {
  mode: ImportMode;
  text: string;
  onDone: (message: string) => void;
  onClose: () => void;
}

export function ImportSheet({ mode, text, onDone, onClose }: Props) {
  const { repo } = useVault();
  const { busy, error, write } = useWrite();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const merging = mode === 'merge';
  const ready = password !== '' && !busy;

  function submit() {
    if (!ready) return;
    let done = '';
    void write(
      async () => {
        const opened = await openBackup(text, password);
        if (merging) {
          done = `Merged. ${summaryText(await repo.merge(opened.data))}`;
        } else {
          await repo.replaceWith(opened);
          done = 'Vault replaced. Its master password is now the one here.';
        }
        setMessage(done);
      },
      () => {
        onDone(done);
      },
    );
  }

  return (
    <BottomSheet
      title={merging ? 'Merge this backup?' : 'Replace this vault?'}
      subtitle={
        merging
          ? 'For matching entries, the newest copy wins.'
          : `Everything on this ${deviceName} is erased first. The file’s master password becomes the one here.`
      }
      onClose={onClose}
      onSubmit={submit}
    >
      <SecretField
        label="Master password for this file"
        value={password}
        onChange={setPassword}
        toggle={false}
        data-autofocus
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button
        type="submit"
        variant={merging ? 'primary' : 'danger'}
        block
        disabled={!ready || message !== ''}
      >
        {busy ? 'Opening…' : merging ? 'Merge' : 'Replace vault'}
      </Button>
      <Button block onClick={onClose}>
        Cancel
      </Button>
    </BottomSheet>
  );
}
