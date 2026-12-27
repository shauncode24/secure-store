// A white card with a small label above a larger bold value, and optional buttons at the end.
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Button } from './Button.tsx';
import { Card } from './Card.tsx';
import styles from './FieldCard.module.css';

interface FieldCardProps {
  label: string;
  children: ReactNode;
  actions?: ReactNode;
  tone?: 'plain' | 'danger';
}

export function FieldCard({ label, children, actions, tone = 'plain' }: FieldCardProps) {
  return (
    <Card tone={tone} className={styles.field}>
      <div className={styles.main}>
        <span className={styles.label}>{label}</span>
        <div className={styles.value}>{children}</div>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </Card>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  actions?: ReactNode;
};

/** Vault text must not be corrected, capitalised or remembered by the browser. */
const PRIVATE_INPUT = {
  autoComplete: 'off',
  autoCapitalize: 'off',
  autoCorrect: 'off',
  spellCheck: false,
} as const;

export function TextField({ label, value, onChange, actions, ...rest }: InputProps) {
  const id = useId();
  return (
    <Card className={styles.field}>
      <label className={styles.main} htmlFor={id}>
        <span className={styles.label}>{label}</span>
        <input
          {...PRIVATE_INPUT}
          {...rest}
          id={id}
          className={styles.input}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
      </label>
      {actions && <div className={styles.actions}>{actions}</div>}
    </Card>
  );
}

/** One line, with “Search” as its placeholder. */
export function SearchField({
  value,
  onChange,
  hint,
  ...rest
}: Omit<InputProps, 'label' | 'actions'> & { hint?: ReactNode }) {
  return (
    <Card className={`${styles.field ?? ''} ${styles.search ?? ''}`}>
      <input
        placeholder="Search"
        aria-label="Search"
        {...PRIVATE_INPUT}
        {...rest}
        type="search"
        className={styles.input}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      {hint}
    </Card>
  );
}

export function NoteField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Card className={styles.field}>
      <label className={styles.main}>
        <span className={styles.label}>{label}</span>
        <textarea
          {...PRIVATE_INPUT}
          className={styles.input}
          rows={2}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
      </label>
    </Card>
  );
}

/** A masked input. With `toggle`, it has its own Show / Hide button. */
export function SecretField({
  toggle = true,
  shown,
  onToggle,
  ...rest
}: InputProps & { toggle?: boolean; shown?: boolean; onToggle?: () => void }) {
  const [own, setOwn] = useState(false);
  const visible = shown ?? own;
  return (
    <TextField
      {...rest}
      type={visible ? 'text' : 'password'}
      actions={
        toggle && (
          <Button
            variant="muted"
            onClick={
              onToggle ??
              (() => {
                setOwn(!own);
              })
            }
          >
            {visible ? 'Hide' : 'Show'}
          </Button>
        )
      }
    />
  );
}
