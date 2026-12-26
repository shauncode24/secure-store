// The decrypted, in-memory shapes. See ARCHITECTURE.md, section 3.

export type ID = string;

/** The name of a profile colour token in colors.css. Never a colour value. */
export type ProfileColor = `profile-${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

/** Set on every synced record. A merge keeps the newest, with `updatedBy` breaking ties. */
interface Stamp {
  updatedAt: number;
  /** ID of the device that made the last change. */
  updatedBy: string;
}

export interface Profile extends Stamp {
  id: ID;
  name: string;
  colorToken: ProfileColor;
  icon?: string;
  order: number;
  createdAt: number;
}

export type FieldType = 'text' | 'password' | 'url' | 'note' | 'totp';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  /** Masked by default. */
  hidden: boolean;
}

export interface Section extends Stamp {
  id: ID;
  profileId: ID;
  name: string;
  icon?: string;
  /** Default fields for new entries. */
  template: FieldDef[];
  order: number;
  createdAt: number;
}

export interface EntryField extends FieldDef {
  value: string;
}

export interface Entry extends Stamp {
  id: ID;
  profileId: ID;
  sectionId: ID;
  title: string;
  fields: EntryField[];
  tags?: string[];
  favorite?: boolean;
  passwordHistory?: { value: string; changedAt: number }[];
  createdAt: number;
}

/** All that is left of a deleted record, so that the delete carries over in a sync. */
export interface DeletionMarker {
  id: ID;
  deletedAt: number;
  updatedBy: string;
}

export interface PairedDevice {
  /** The other device's ID. */
  id: string;
  name: string;
  /** 32 random bytes, base64. */
  pairingKey: string;
  pairedAt: number;
  lastSyncAt?: number;
}

/** The plaintext of the vault blob. */
export interface VaultData {
  profiles: Profile[];
  sections: Section[];
  entries: Entry[];
  pairedDevices: PairedDevice[];
  deletions: DeletionMarker[];
}
