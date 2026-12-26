// Every create, edit and confirm dialog. A native modal dialog traps focus and handles Escape.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import styles from './BottomSheet.module.css';

interface Props {
  title: string;
  subtitle: string;
  onClose: () => void;
  onSubmit?: () => void;
  children: ReactNode;
}

export function BottomSheet({ title, subtitle, onClose, onSubmit, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // By default the first button gets focus, which on a delete sheet would be the red one.
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <form
        className={styles.body}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit?.();
        }}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <p>{subtitle}</p>
        {children}
      </form>
    </dialog>
  );
}
