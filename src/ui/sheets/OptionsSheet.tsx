// Pick one of a few, such as a template or the auto-lock time. The chosen row is ticked.
import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import styles from './Sheets.module.css';

export interface Option<T> {
  value: T;
  label: string;
  detail?: string;
}

interface Props<T> {
  title: string;
  subtitle: string;
  options: Option<T>[];
  selected: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}

export function OptionsSheet<T extends string | number>(props: Props<T>) {
  const { title, subtitle, options, selected, onSelect, onClose } = props;
  return (
    <BottomSheet title={title} subtitle={subtitle} onClose={onClose}>
      <Card className={styles.options}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.option}
            aria-pressed={option.value === selected}
            onClick={() => {
              onSelect(option.value);
              onClose();
            }}
          >
            <span className={styles.optionText}>
              <strong>{option.label}</strong>
              {option.detail && <span className={styles.detail}>{option.detail}</span>}
            </span>
            {option.value === selected && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </Card>
      <Button block onClick={onClose}>
        Cancel
      </Button>
    </BottomSheet>
  );
}
