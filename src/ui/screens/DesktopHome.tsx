// The homepage on a desktop: a summary of the profile, then its sections.
import type { Section } from '../../model/types.ts';
import { LAYOUTS, SORTS, sortSections, type SectionSort } from '../../state/listView.ts';
import { ago } from '../../state/reminder.ts';
import { Button } from '../components/Button.tsx';
import { EmptyCard } from '../components/Card.tsx';
import { ListTools } from '../components/ListTools.tsx';
import '../components/profileColor.css';
import { Toast } from '../components/Toast.tsx';
import { TopBar, type TopBarProps } from '../components/TopBar.tsx';
import { useVault } from '../context.ts';
import { count, initial, possessive } from '../format.ts';
import { useSavedChoice } from '../useSavedChoice.ts';
import styles from './DesktopHome.module.css';

const SORT_NAMES: Record<SectionSort, string> = {
  custom: 'My order',
  nameAsc: 'Name (A–Z)',
  nameDesc: 'Name (Z–A)',
  entries: 'Most entries',
};
const JUST_NOW_MS = 5 * 60_000;

function syncedText(at: number | undefined): string {
  if (at === undefined) return 'Not yet';
  if (Date.now() - at < JUST_NOW_MS) return 'Just now';
  const text = ago(at);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

interface Props {
  topBar: TopBarProps;
  sections: Section[];
  entryCount: (section: Section) => number;
  totalEntries: number;
  lastSyncAt: number | undefined;
  onNewProfile: () => void;
  onEditProfile: () => void;
  onNewSection: () => void;
}

export function DesktopHome({ topBar, sections, entryCount, ...props }: Props) {
  const { open } = useVault();
  const { profile } = topBar;
  const [sort, setSort] = useSavedChoice('sectionSort', SORTS);
  const [layout, setLayout] = useSavedChoice('sectionLayout', LAYOUTS);

  return (
    <main className={styles.page}>
      <TopBar {...topBar} />

      <section className={styles.summary}>
        <div className={styles.who}>
          {profile && (
            <span className={styles.tile} data-profile={profile.colorToken} aria-hidden="true">
              {initial(profile)}
            </span>
          )}
          <div className={styles.whoText}>
            <h1 className={styles.title}>
              {profile ? `${possessive(profile.name)} vault` : 'Your vault'}
            </h1>
            {profile && (
              <p className={styles.counts}>
                {count(sections.length, 'section')} •{' '}
                {count(props.totalEntries, 'entry', 'entries')}
              </p>
            )}
          </div>
          {profile ? (
            <>
              <Button className={styles.edit} onClick={props.onEditProfile}>
                Edit profile
              </Button>
              <Button variant="primary" onClick={props.onNewSection}>
                + New section
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={props.onNewProfile}>
              + New profile
            </Button>
          )}
        </div>
        {profile && (
          <dl className={styles.stats}>
            <div>
              <dt>Total entries</dt>
              <dd>{props.totalEntries}</dd>
            </div>
            <div>
              <dt>Sections</dt>
              <dd>{sections.length}</dd>
            </div>
            <div>
              <dt>Last sync</dt>
              <dd>{syncedText(props.lastSyncAt)}</dd>
            </div>
          </dl>
        )}
      </section>

      {!profile ? (
        <EmptyCard title="No profiles yet" text="Add one for each person, starting with you." />
      ) : (
        <>
          <div className={styles.bar}>
            <h2 className={styles.heading}>Sections</h2>
            <ListTools
              layout={layout}
              onLayout={setLayout}
              sort={sort}
              sorts={SORTS}
              sortNames={SORT_NAMES}
              onSort={setSort}
            />
          </div>
          {sections.length === 0 ? (
            <EmptyCard title="No sections yet" text="Add one, such as School or Games." />
          ) : (
            <div className={styles.sections} data-layout={layout}>
              {sortSections(sections, sort, entryCount).map((section) => (
                <button
                  key={section.id}
                  type="button"
                  className={styles.section}
                  onClick={() => {
                    open({ screen: 'section', sectionId: section.id });
                  }}
                >
                  <span className={styles.sectionText}>
                    <span className={styles.sectionName}>{section.name}</span>
                    <span className={styles.counts}>
                      {count(entryCount(section), 'entry', 'entries')}
                    </span>
                  </span>
                  <span className={styles.next} aria-hidden="true">
                    ›
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <Toast />
    </main>
  );
}
