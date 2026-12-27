// The frame of every screen: header, content, and actions pinned at the bottom in thumb reach.
// Larger and landscape screens rearrange the same three parts, in Screen.module.css.
import type { ReactNode } from 'react';
import { Toast } from './Toast.tsx';
import styles from './Screen.module.css';

interface Props {
  children?: ReactNode;
  footer?: ReactNode;
  /** The header and its controls. With the actions, it forms the left column on wide screens. */
  side?: ReactNode;
  /**
   * `center` (the default) is for a single task, such as unlocking. `split` puts the content beside
   * `side` on wide screens, and `grid` also lays the content out as columns of cards.
   */
  layout?: 'center' | 'split' | 'grid';
}

export function Screen({ children, footer, side, layout = 'center' }: Props) {
  return (
    <main className={`${styles.screen ?? ''} ${styles[layout] ?? ''}`}>
      {side && <div className={styles.group}>{side}</div>}
      <div className={`${styles.group ?? ''} ${styles.content ?? ''}`}>{children}</div>
      <div className={styles.footer}>
        <Toast />
        {footer}
      </div>
    </main>
  );
}

/** A small breadcrumb, a large title, and one button on the right. */
export function ScreenHeader({
  label,
  title,
  action,
}: {
  label: string;
  title: string;
  action: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.heading}>
        <p className={styles.crumb}>{label}</p>
        <h1 className={styles.title}>{title}</h1>
      </div>
      {action}
    </header>
  );
}

/** A title and one line, for the screens before the vault is open. */
export function Intro({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className={styles.intro}>
      <h1 className={styles.title}>{title}</h1>
      {children}
    </header>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p className={styles.error} role="alert">
      {children}
    </p>
  );
}
