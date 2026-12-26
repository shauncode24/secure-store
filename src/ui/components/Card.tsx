import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

interface Props extends HTMLAttributes<HTMLDivElement> {
  tone?: 'plain' | 'danger' | 'warning';
}

export function Card({ tone = 'plain', className, ...rest }: Props) {
  const classes = [styles.card, styles[tone], className];
  return <div {...rest} className={classes.filter(Boolean).join(' ')} />;
}

/** A card with a heading and one line, for empty states. */
export function EmptyCard({ title, text }: { title: string; text: string }) {
  return (
    <Card className={styles.empty}>
      <h2 className={styles.emptyTitle}>{title}</h2>
      <p>{text}</p>
    </Card>
  );
}
