import { useState } from 'react';
import type { ID, Profile, ProfileColor } from '../../model/types.ts';
import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { TextField } from '../components/FieldCard.tsx';
import { ColourSwatches } from '../components/ProfileTile.tsx';
import { ErrorText } from '../components/Screen.tsx';
import { useVault, useWrite } from '../context.ts';
import { count, possessive } from '../format.ts';
import { ConfirmDelete } from './ConfirmDelete.tsx';

interface ProfileSheetProps {
  /** Left out to create one. */
  profile?: Profile;
  onClose: () => void;
  onSaved?: (id: ID) => void;
  onDelete?: () => void;
}

export function ProfileSheet({ profile, onClose, onSaved, onDelete }: ProfileSheetProps) {
  const { repo } = useVault();
  const { busy, error, write } = useWrite();
  const [name, setName] = useState(profile?.name ?? '');
  const [colour, setColour] = useState<ProfileColor>(profile?.colorToken ?? 'profile-1');
  const ready = name.trim() !== '' && !busy;

  function save() {
    if (!ready) return;
    let saved: ID | undefined;
    void write(
      async () => {
        const result = await repo.putProfile({
          ...(profile && { id: profile.id }),
          ...(profile?.icon !== undefined && { icon: profile.icon }),
          name,
          colorToken: colour,
        });
        saved = result.id;
      },
      () => {
        if (saved) onSaved?.(saved);
        onClose();
      },
    );
  }

  return (
    <BottomSheet
      title={profile ? 'Edit profile' : 'New profile'}
      subtitle={profile ? 'Rename or recolour.' : 'Name it and pick a colour.'}
      onClose={onClose}
      onSubmit={save}
    >
      <TextField label="Name" value={name} onChange={setName} autoCapitalize="words" />
      <ColourSwatches value={colour} onChange={setColour} />
      {error && <ErrorText>{error}</ErrorText>}
      {onDelete && (
        <Button variant="dangerSoft" block onClick={onDelete}>
          Delete profile
        </Button>
      )}
      <Button type="submit" variant="primary" block disabled={!ready}>
        {profile ? 'Save profile' : 'Create profile'}
      </Button>
      <Button block onClick={onClose}>
        Cancel
      </Button>
    </BottomSheet>
  );
}

export function DeleteProfileSheet({
  profile,
  onClose,
}: {
  profile: Profile;
  onClose: () => void;
}) {
  const { repo } = useVault();
  // Counted once, so the wording does not change while the profile is being removed.
  const [subtitle] = useState(() => {
    const sections = count(repo.listSections(profile.id).length, 'section');
    const entries = count(repo.listProfileEntries(profile.id).length, 'entry', 'entries');
    return `This removes ${sections} and ${entries}.`;
  });
  return (
    <ConfirmDelete
      title={`Delete ${possessive(profile.name)} profile?`}
      subtitle={subtitle}
      confirm="Delete profile"
      remove={() => repo.deleteProfile(profile.id)}
      onClose={onClose}
    />
  );
}
