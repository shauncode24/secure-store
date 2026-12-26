// The frame of every screen: header, content, and actions pinned at the bottom in thumb reach.
import type { ReactNode } from 'react';
import { Toast } from './Toast.tsx';
import styles from './Screen.module.css';

interface Props {
  children?: ReactNode;
  footer?: ReactNode;
}

export function Screen({ children, footer }: Props) {
  return (
    <main className={styles.screen}>
      {children}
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
