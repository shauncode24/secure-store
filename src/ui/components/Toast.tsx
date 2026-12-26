// The dark bar shown while something copied is still on the clipboard.
import { clipboard, useClipboardStatus } from '../clipboard.ts';
import { Button } from './Button.tsx';
import styles from './Toast.module.css';

const TEXT = {
  copied: {
    title: 'Copied.',
    detail: clipboard.autoClear ? 'Clears in 30 seconds.' : 'Clear it once pasted.',
  },
  waiting: { title: 'Not cleared yet.', detail: 'Tap to clear it now.' },
  failed: { title: 'Couldn’t copy.', detail: 'The browser refused.' },
};

export function Toast() {
  const status = useClipboardStatus();
  if (status === 'idle') return null;
  const { title, detail } = TEXT[status];
  return (
    <div className={styles.toast} role="status">
      <p>
        <strong>{title}</strong>
        <br />
        {detail}
      </p>
      <Button onClick={() => void clipboard.clear()}>Clear clipboard</Button>
    </div>
  );
}
