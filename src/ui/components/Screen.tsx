// The frame of every screen: header, content, and actions pinned at the bottom in thumb reach.
// Larger and landscape screens rearrange the same three parts, in Screen.module.css.
import { useContext, type ReactNode } from 'react';
import { deviceName } from '../../state/platform.ts';
import { VaultContext } from '../context.ts';
import { Dial } from '../screens/Dial.tsx';
import { useDesktop } from '../useDesktop.ts';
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
  /** Off for the entry list beside an open entry, which shows the toast itself. */
  toast?: boolean;
  /** An entry or the editor: on a desktop, a side panel that keeps its actions in view. */
  panel?: boolean;
}

export function Screen({ children, footer, side, layout = 'center', toast = true, panel }: Props) {
  const desktop = useDesktop();
  // Before the vault is open, a desktop shows the app's name beside the task.
  const locked = useContext(VaultContext) === null;
  const branded = desktop && locked && layout === 'center';
  const classes = [styles.screen, styles[layout], branded && styles.branded, panel && styles.panel];
  return (
    <main className={classes.filter(Boolean).join(' ')}>
      {branded && (
        <div className={styles.brand}>
          <div className={styles.brandInner}>
            <Dial large />
            <p className={styles.brandName}>Secure Store</p>
            <p>Encrypted and stored only on this {deviceName}.</p>
          </div>
        </div>
      )}
      {side && <div className={styles.group}>{side}</div>}
      <div className={`${styles.group ?? ''} ${styles.content ?? ''}`}>{children}</div>
      <div className={styles.footer}>
        {toast && <Toast />}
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
  label?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.heading}>
        {label !== undefined && <p className={styles.crumb}>{label}</p>}
        <h1 className={styles.title}>{title}</h1>
      </div>
      {action && <div className={styles.actions}>{action}</div>}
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
