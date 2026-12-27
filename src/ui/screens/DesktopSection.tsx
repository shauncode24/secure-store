// A section on a desktop: its entries as a table or as cards, with everything done from the row.
import { useId, useState } from 'react';
import { matchesQuery, secretField, subtitleField } from '../../model/entries.ts';
import type { Entry, ID } from '../../model/types.ts';
import { ENTRY_SORTS, LAYOUTS, sortEntries, type EntrySort } from '../../state/listView.ts';
import { clipboard } from '../clipboard.ts';
import { Button } from '../components/Button.tsx';
import { Card, EmptyCard } from '../components/Card.tsx';
import { SearchField } from '../components/FieldCard.tsx';
import { ListTools } from '../components/ListTools.tsx';
import { MaskedPassword } from '../components/Password.tsx';
import menu from '../components/Popover.module.css';
import { Toast } from '../components/Toast.tsx';
import { TopBar, type TopBarProps } from '../components/TopBar.tsx';
import { useVault } from '../context.ts';
import { count } from '../format.ts';
import { DeleteEntrySheet } from '../sheets/EntrySheets.tsx';
import { SectionSheets, type SectionDialog } from '../sheets/SectionSheets.tsx';
import { useSavedChoice } from '../useSavedChoice.ts';
import styles from './DesktopSection.module.css';

const SORT_NAMES: Record<EntrySort, string> = {
  nameAsc: 'Name (A–Z)',
  nameDesc: 'Name (Z–A)',
  recent: 'Last changed',
};
/** A table suits entries best, so it comes first here. */
const ENTRY_LAYOUTS = [LAYOUTS[1], LAYOUTS[0]] as const;

function EntryRow({ entry, onDelete }: { entry: Entry; onDelete: () => void }) {
  const { open } = useVault();
  const [shown, setShown] = useState(false);
  const menuId = useId();
  const user = subtitleField(entry);
  const secret = secretField(entry);
  const site = entry.fields.find((f) => f.type === 'url' && f.value !== '' && f.key !== user?.key);
  const openEntry = () => {
    open({ screen: 'entry', entryId: entry.id });
  };

  return (
    <div className={styles.entry} role="group" aria-label={entry.title}>
      <button type="button" className={styles.name} onClick={openEntry}>
        <span className={styles.title}>{entry.title}</span>
        {site && <span className={styles.site}>{site.value}</span>}
      </button>
      <p className={styles.user}>{user?.value}</p>
      <div className={styles.secret}>
        {secret && <MaskedPassword value={secret.value} shown={shown} />}
      </div>
      <div className={styles.actions}>
        {secret && (
          <>
            <Button
              aria-label={`${shown ? 'Hide' : 'Show'} ${secret.label}`}
              onClick={() => {
                setShown(!shown);
              }}
            >
              {shown ? 'Hide' : 'Show'}
            </Button>
            <Button
              aria-label={`Copy ${secret.label}`}
              onClick={() => void clipboard.copy(secret.value)}
            >
              Copy
            </Button>
          </>
        )}
        <Button
          className={styles.edit}
          aria-label={`Edit ${entry.title}`}
          onClick={() => {
            open({ screen: 'editor', sectionId: entry.sectionId, entryId: entry.id });
          }}
        >
          Edit
        </Button>
        <Button
          variant="text"
          className={styles.more}
          aria-label={`More for ${entry.title}`}
          popoverTarget={menuId}
        >
          ⋮
        </Button>
        <div id={menuId} popover="auto" className={`${menu.popover ?? ''} ${menu.beside ?? ''}`}>
          <button type="button" className={menu.item} onClick={openEntry}>
            Open
          </button>
          {[user, site].map(
            (field) =>
              field && (
                <button
                  key={field.key}
                  type="button"
                  className={menu.item}
                  popoverTarget={menuId}
                  popoverTargetAction="hide"
                  onClick={() => void clipboard.copy(field.value)}
                >
                  Copy {field.label}
                </button>
              ),
          )}
          <hr className={menu.line} />
          <button
            type="button"
            className={`${menu.item ?? ''} ${menu.danger ?? ''}`}
            popoverTarget={menuId}
            popoverTargetAction="hide"
            onClick={onDelete}
          >
            Delete entry
          </button>
        </div>
      </div>
    </div>
  );
}

export function DesktopSection({ sectionId, topBar }: { sectionId: ID; topBar: TopBarProps }) {
  const { repo, open, back, jump } = useVault();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useSavedChoice('entrySort', ENTRY_SORTS);
  const [layout, setLayout] = useSavedChoice('entryLayout', ENTRY_LAYOUTS);
  const [dialog, setDialog] = useState<SectionDialog>();
  const [deleting, setDeleting] = useState<Entry>();

  const section = repo.getSection(sectionId);
  if (!section) return null;
  const all = repo.listEntries(sectionId);
  const entries = sortEntries(
    all.filter((e) => matchesQuery(e, query)),
    sort,
  );

  return (
    <main className={styles.page}>
      <TopBar {...topBar} />

      <nav className={styles.crumbs} aria-label="Breadcrumb">
        <button type="button" aria-label="Back" onClick={back}>
          ←
        </button>
        <button
          type="button"
          onClick={() => {
            jump();
          }}
        >
          Vault
        </button>
        <span aria-hidden="true">›</span>
        <span className={styles.here} aria-current="page">
          {section.name}
        </span>
      </nav>

      <header className={styles.header}>
        <div className={styles.heading}>
          <h1>{section.name}</h1>
          <p>{count(all.length, 'entry', 'entries')}</p>
        </div>
        <Button
          onClick={() => {
            setDialog({ kind: 'edit', sectionId });
          }}
        >
          Edit section
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            open({ screen: 'editor', sectionId });
          }}
        >
          + New entry
        </Button>
      </header>

      {all.length === 0 ? (
        <EmptyCard title="No entries yet" text="Add your first one with New entry." />
      ) : (
        <>
          <div className={styles.bar}>
            <div className={styles.search}>
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="Search in this section…"
                aria-label="Search in this section"
              />
            </div>
            <ListTools
              layout={layout}
              onLayout={setLayout}
              sort={sort}
              sorts={ENTRY_SORTS}
              sortNames={SORT_NAMES}
              onSort={setSort}
            />
          </div>
          {entries.length === 0 ? (
            <Card className={styles.none}>Nothing matches “{query.trim()}”.</Card>
          ) : (
            <div className={styles.entries} data-layout={layout}>
              {layout === 'list' && (
                <div className={styles.columns} aria-hidden="true">
                  <span>Title</span>
                  <span>Username / Email</span>
                  <span>Password</span>
                </div>
              )}
              {entries.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  onDelete={() => {
                    setDeleting(entry);
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}
      <Toast />

      {dialog && (
        <SectionSheets
          dialog={dialog}
          onClose={() => {
            setDialog(undefined);
          }}
          onDeleted={back}
        />
      )}
      {deleting && (
        <DeleteEntrySheet
          entry={deleting}
          onClose={() => {
            setDeleting(undefined);
          }}
          onDeleted={() => {
            setDeleting(undefined);
          }}
        />
      )}
    </main>
  );
}
