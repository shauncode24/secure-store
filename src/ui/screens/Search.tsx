import { matchesQuery } from '../../model/entries.ts';
import type { Profile } from '../../model/types.ts';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { SearchField } from '../components/FieldCard.tsx';
import { Screen, ScreenHeader } from '../components/Screen.tsx';
import { useVault } from '../context.ts';
import { useDesktop } from '../useDesktop.ts';
import styles from './Lists.module.css';

interface Props {
  profile: Profile;
  /** Kept by the parent, so that Back from a result shows the same results. */
  query: string;
  onQuery: (query: string) => void;
}

export function Search({ profile, query, onQuery }: Props) {
  const { repo, open, back } = useVault();
  const desktop = useDesktop();
  const names = new Map(repo.listSections(profile.id).map((s) => [s.id, s.name]));
  const results =
    query.trim() === ''
      ? []
      : repo.listProfileEntries(profile.id).filter((e) => matchesQuery(e, query));
  const field = <SearchField value={query} onChange={onQuery} autoFocus />;

  return (
    <Screen
      layout="split"
      side={
        desktop ? (
          <ScreenHeader
            title={query.trim() === '' ? 'Search' : `Results for “${query.trim()}”`}
            action={
              <>
                <div className={styles.headerSearch}>{field}</div>
                <Button onClick={back}>Back</Button>
              </>
            }
          />
        ) : (
          <>
            <ScreenHeader
              label={profile.name}
              title="Search"
              action={<Button onClick={back}>Back</Button>}
            />
            {field}
          </>
        )
      }
    >
      {results.length > 0 && (
        <Card className={styles.list}>
          {results.map((entry) => (
            <div key={entry.id} className={styles.row}>
              <span className={styles.resultName}>{entry.title}</span>
              <span className={styles.muted}>{names.get(entry.sectionId)}</span>
              <Button
                aria-label={`Open ${entry.title}`}
                onClick={() => {
                  open({ screen: 'entry', entryId: entry.id });
                }}
              >
                Open
              </Button>
            </div>
          ))}
        </Card>
      )}
      {query.trim() !== '' && results.length === 0 && (
        <Card className={styles.none}>Nothing matches “{query.trim()}”.</Card>
      )}
    </Screen>
  );
}
