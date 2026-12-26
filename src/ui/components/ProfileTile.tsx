import type { Profile, ProfileColor } from '../../model/types.ts';
import './profileColor.css';
import styles from './ProfileTile.module.css';

/** The colours offered. colors.css defines these four. */
const PROFILE_COLOURS: { token: ProfileColor; name: string }[] = [
  { token: 'profile-1', name: 'Green' },
  { token: 'profile-2', name: 'Plum' },
  { token: 'profile-3', name: 'Blue' },
  { token: 'profile-4', name: 'Brown' },
];

export function ProfileTile({
  profile,
  selected,
  onClick,
}: {
  profile: Profile;
  selected: boolean;
  onClick: () => void;
}) {
  const [initial = '?'] = profile.name;
  return (
    <button
      type="button"
      className={styles.tile}
      data-profile={profile.colorToken}
      aria-pressed={selected}
      aria-label={profile.name}
      onClick={onClick}
    >
      {initial.toLocaleUpperCase()}
    </button>
  );
}

export function AddTile({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.add} aria-label="New profile" onClick={onClick}>
      +
    </button>
  );
}

export function ColourSwatches({
  value,
  onChange,
}: {
  value: ProfileColor;
  onChange: (token: ProfileColor) => void;
}) {
  return (
    <div className={styles.swatches} role="group" aria-label="Colour">
      {PROFILE_COLOURS.map(({ token, name }) => (
        <button
          key={token}
          type="button"
          className={styles.swatch}
          data-profile={token}
          aria-label={name}
          aria-pressed={token === value}
          onClick={() => {
            onChange(token);
          }}
        >
          {token === value ? '✓' : ''}
        </button>
      ))}
    </div>
  );
}
