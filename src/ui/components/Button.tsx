import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

/** `text` has no box, for the actions at the end of desktop rows. */
export type ButtonVariant =
  'text' | 'primary' | 'strong' | 'secondary' | 'muted' | 'dangerSoft' | 'danger';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Fills the width of its container. */
  block?: boolean;
}

export function Button({ variant = 'secondary', block, className, type, ...rest }: Props) {
  const classes = [styles.button, styles[variant], block && styles.block, className];
  return <button {...rest} type={type ?? 'button'} className={classes.filter(Boolean).join(' ')} />;
}
