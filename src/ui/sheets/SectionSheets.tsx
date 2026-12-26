import { useState } from 'react';
import { TEMPLATE_IDS, TEMPLATES, type TemplateId } from '../../model/templates.ts';
import type { ID, Section } from '../../model/types.ts';
import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { FieldCard, TextField } from '../components/FieldCard.tsx';
import { ErrorText } from '../components/Screen.tsx';
import { useVault, useWrite } from '../context.ts';
import { count } from '../format.ts';
import { ConfirmDelete } from './ConfirmDelete.tsx';
import { OptionsSheet } from './OptionsSheet.tsx';

export type SectionDialog = { kind: 'new'; profileId: ID } | { kind: 'edit'; sectionId: ID };

interface Props {
  dialog: SectionDialog;
  onClose: () => void;
  onDeleted?: () => void;
}

export function SectionSheets({ dialog, onClose, onDeleted }: Props) {
  const { repo } = useVault();
  if (dialog.kind === 'new') {
    return <NewSection profileId={dialog.profileId} onClose={onClose} />;
  }
  const section = repo.getSection(dialog.sectionId);
  return section && <EditSection section={section} onClose={onClose} onDeleted={onDeleted} />;
}

function NewSection({ profileId, onClose }: { profileId: ID; onClose: () => void }) {
  const { repo } = useVault();
  const { busy, error, write } = useWrite();
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<TemplateId>('login');
  const [choosing, setChoosing] = useState(false);
  const ready = name.trim() !== '' && !busy;

  if (choosing) {
    return (
      <OptionsSheet
        title="Template"
        subtitle="The starting fields for new entries."
        options={TEMPLATE_IDS.map((id) => ({
          value: id,
          label: TEMPLATES[id].name,
          detail: ['Title', ...TEMPLATES[id].fields.map((f) => f.label)].join(', '),
        }))}
        selected={template}
        onSelect={setTemplate}
        onClose={() => {
          setChoosing(false);
        }}
      />
    );
  }

  return (
    <BottomSheet
      title="New section"
      subtitle="A template sets the starting fields."
      onClose={onClose}
      onSubmit={() => {
        if (!ready) return;
        const { fields } = TEMPLATES[template];
        void write(() => repo.putSection({ profileId, name, template: fields }), onClose);
      }}
    >
      <TextField label="Name" value={name} onChange={setName} autoCapitalize="sentences" />
      <FieldCard
        label="Template"
        actions={
          <Button
            variant="muted"
            onClick={() => {
              setChoosing(true);
            }}
          >
            Change
          </Button>
        }
      >
        {TEMPLATES[template].name}
      </FieldCard>
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" variant="primary" block disabled={!ready}>
        Create section
      </Button>
      <Button block onClick={onClose}>
        Cancel
      </Button>
    </BottomSheet>
  );
}

function EditSection({
  section,
  onClose,
  onDeleted,
}: {
  section: Section;
  onClose: () => void;
  onDeleted?: (() => void) | undefined;
}) {
  const { repo } = useVault();
  const { busy, error, write } = useWrite();
  const [name, setName] = useState(section.name);
  const [deleting, setDeleting] = useState<number>();
  const ready = name.trim() !== '' && !busy;

  const siblings = repo.listSections(section.profileId);
  const position = siblings.findIndex((s) => s.id === section.id);

  if (deleting !== undefined) {
    return (
      <ConfirmDelete
        title={`Delete ${section.name}?`}
        subtitle={
          deleting === 0
            ? 'It has no entries.'
            : deleting === 1
              ? 'Its 1 entry will be deleted too.'
              : `Its ${count(deleting, 'entry', 'entries')} will be deleted too.`
        }
        confirm={deleting === 0 ? 'Delete section' : 'Delete section and entries'}
        remove={() => repo.deleteSection(section.id)}
        onClose={onClose}
        onDeleted={onDeleted}
      />
    );
  }

  return (
    <BottomSheet
      title="Edit section"
      subtitle="Rename, reorder or remove."
      onClose={onClose}
      onSubmit={() => {
        if (!ready) return;
        const { id, profileId, icon, template } = section;
        void write(
          () =>
            repo.putSection({ id, profileId, name, template, ...(icon !== undefined && { icon }) }),
          onClose,
        );
      }}
    >
      <TextField label="Name" value={name} onChange={setName} autoCapitalize="sentences" />
      <FieldCard
        label="Position"
        actions={(['up', 'down'] as const).map((direction) => (
          <Button
            key={direction}
            variant="muted"
            disabled={busy || position === (direction === 'up' ? 0 : siblings.length - 1)}
            onClick={() => void write(() => repo.moveSection(section.id, direction))}
          >
            {direction === 'up' ? 'Up' : 'Down'}
          </Button>
        ))}
      >
        {position + 1} of {siblings.length}
      </FieldCard>
      {error && <ErrorText>{error}</ErrorText>}
      <Button
        variant="dangerSoft"
        block
        onClick={() => {
          setDeleting(repo.listEntries(section.id).length);
        }}
      >
        Delete section
      </Button>
      <Button type="submit" variant="primary" block disabled={!ready}>
        Save section
      </Button>
      <Button block onClick={onClose}>
        Cancel
      </Button>
    </BottomSheet>
  );
}
