import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { ErrorText } from '../components/Screen.tsx';
import { useWrite } from '../context.ts';

interface Props {
  title: string;
  subtitle: string;
  confirm: string;
  remove: () => Promise<void>;
  onClose: () => void;
  onDeleted?: (() => void) | undefined;
}

export function ConfirmDelete({ title, subtitle, confirm, remove, onClose, onDeleted }: Props) {
  const { busy, error, write } = useWrite();
  return (
    <BottomSheet title={title} subtitle={subtitle} onClose={onClose}>
      {error && <ErrorText>{error}</ErrorText>}
      <Button
        variant="danger"
        block
        disabled={busy}
        onClick={() =>
          void write(remove, () => {
            onClose();
            onDeleted?.();
          })
        }
      >
        {confirm}
      </Button>
      <Button block onClick={onClose} data-autofocus>
        Cancel
      </Button>
    </BottomSheet>
  );
}
