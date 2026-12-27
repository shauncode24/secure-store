// Grid or list, and the order. Used above the sections and above a section's entries.
import { LAYOUTS, type ListLayout } from '../../state/listView.ts';
import styles from './ListTools.module.css';

const LAYOUT_NAMES: Record<ListLayout, string> = { grid: 'Grid', list: 'List' };

interface Props<T extends string> {
  layout: ListLayout;
  onLayout: (layout: ListLayout) => void;
  sort: T;
  sorts: readonly T[];
  sortNames: Record<T, string>;
  onSort: (sort: T) => void;
}

export function ListTools<T extends string>(props: Props<T>) {
  const { layout, onLayout, sort, sorts, sortNames, onSort } = props;
  return (
    <div className={styles.tools}>
      <div className={styles.toggle} role="group" aria-label="Layout">
        {LAYOUTS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={layout === option}
            onClick={() => {
              onLayout(option);
            }}
          >
            {LAYOUT_NAMES[option]}
          </button>
        ))}
      </div>
      <label className={styles.sort}>
        Sort:
        <select
          value={sort}
          onChange={(event) => {
            const next = sorts.find((option) => option === event.target.value);
            if (next) onSort(next);
          }}
        >
          {sorts.map((option) => (
            <option key={option} value={option}>
              {sortNames[option]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
