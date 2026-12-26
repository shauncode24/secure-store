// A button that opens the file picker and returns the chosen file's text.
import { useRef } from 'react';
import { Button, type ButtonVariant } from './Button.tsx';

/** Far larger than any household's backup. */
const MAX_BYTES = 30 * 1024 * 1024;

interface Props {
  label: string;
  variant?: ButtonVariant;
  block?: boolean;
  onText: (text: string, name: string) => void;
  onError: (message: string) => void;
}

export function FileButton({ label, onText, onError, ...rest }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button {...rest} onClick={() => input.current?.click()}>
        {label}
      </Button>
      {/* No `accept`: iOS greys out extensions it does not know, such as .sstore. */}
      <input
        ref={input}
        type="file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So that choosing the same file again is noticed.
          event.target.value = '';
          if (!file) return;
          if (file.size > MAX_BYTES) {
            onError('That file is too large to be a backup.');
            return;
          }
          file.text().then(
            (text) => {
              onText(text, file.name);
            },
            () => {
              onError('That file could not be read.');
            },
          );
        }}
      />
    </>
  );
}
