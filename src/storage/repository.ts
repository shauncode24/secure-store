// The only way the app reads and changes vault data. It decrypts the blob into memory on unlock,
// reads from memory, and re-encrypts and saves the whole blob on every write.
import { createVault, unlockVault } from '../crypto/keys.ts';
import type { KdfCost } from '../crypto/kdf.ts';
import type {
  DeletionMarker,
  Entry,
  EntryField,
  FieldDef,
  ID,
  Profile,
  ProfileColor,
  Section,
  VaultData,
} from '../model/types.ts';
import { emptyVaultData, openVaultBlob, sealVault } from './blob.ts';
import { insertVault, readVault, replaceBlob, type VaultDb } from './db.ts';
import { InvalidInputError, NotFoundError, VaultChangedError, VaultLockedError } from './errors.ts';
import { requestPersistentStorage } from './persist.ts';

/** Leave out `id` to create a record. Give it to replace the editable parts of an existing one. */
export interface ProfileInput {
  id?: ID;
  name: string;
  colorToken: ProfileColor;
  icon?: string;
}

export interface SectionInput {
  id?: ID;
  /** A section cannot move to another profile. */
  profileId: ID;
  name: string;
  icon?: string;
  template: FieldDef[];
}

export interface EntryInput {
  id?: ID;
  /** Also decides the profile. */
  sectionId: ID;
  title: string;
  fields: EntryField[];
  tags?: string[];
  favorite?: boolean;
}

/** What exists only while the vault is unlocked. Dropping it is what locks the vault. */
interface Session {
  key: CryptoKey;
  data: VaultData;
  /** IV of the blob that `data` came from. */
  iv: string;
  /** Writes run one at a time, each on the result of the last. */
  queue: Promise<unknown>;
}

interface Ordered {
  id: ID;
  order: number;
  createdAt: number;
}

const byOrder = (a: Ordered, b: Ordered) =>
  a.order - b.order || a.createdAt - b.createdAt || a.id.localeCompare(b.id);

const byTitle = (a: Entry, b: Entry) =>
  a.title.localeCompare(b.title) || a.createdAt - b.createdAt || a.id.localeCompare(b.id);

const nextOrder = (records: Ordered[]) => Math.max(-1, ...records.map((r) => r.order)) + 1;

/** Now, but always after `previous`, so an edit wins even if this device's clock is behind. */
const after = (previous = 0) => Math.max(Date.now(), previous + 1);

function requireText(value: string, what: string): string {
  const text = value.trim();
  if (text === '') throw new InvalidInputError(`Enter a ${what}.`);
  return text;
}

function find<T extends { id: ID }>(
  records: T[],
  id: ID,
  kind: 'profile' | 'section' | 'entry',
): T {
  const record = records.find((r) => r.id === id);
  if (!record) throw new NotFoundError(kind);
  return record;
}

/** Replaces the record with the same ID, or adds it. */
function upsert<T extends { id: ID }>(records: T[], record: T): void {
  const at = records.findIndex((r) => r.id === record.id);
  if (at === -1) records.push(record);
  else records[at] = record;
}

export class VaultRepository {
  readonly deviceId: string;
  readonly #db: VaultDb;
  #session: Session | null;

  private constructor(db: VaultDb, deviceId: string, session: Omit<Session, 'queue'>) {
    this.#db = db;
    this.deviceId = deviceId;
    this.#session = { ...session, queue: Promise.resolve() };
  }

  /** First run: creates an empty vault and returns it unlocked. */
  static async create(db: VaultDb, password: string, cost?: KdfCost): Promise<VaultRepository> {
    const { header, vaultKey } = await createVault(password, cost);
    const deviceId = crypto.randomUUID();
    const data = emptyVaultData();
    const blob = await sealVault(vaultKey, data);
    await insertVault(db, { header, device: { id: 'device', deviceId }, blob });
    void requestPersistentStorage();
    return new VaultRepository(db, deviceId, { key: vaultKey, data, iv: blob.iv });
  }

  /** Throws `NoVaultError`, `WrongPasswordError` or `DecryptionError`. */
  static async unlock(db: VaultDb, password: string): Promise<VaultRepository> {
    const { header, device, blob } = await readVault(db);
    const key = await unlockVault(header, password);
    const data = await openVaultBlob(key, blob);
    void requestPersistentStorage();
    return new VaultRepository(db, device.deviceId, { key, data, iv: blob.iv });
  }

  get isLocked(): boolean {
    return this.#session === null;
  }

  /**
   * Drops the key and the decrypted data at once. Saves that were already started still finish,
   * so locking (for example when the tab is hidden) does not lose an edit.
   */
  lock(): void {
    this.#session = null;
  }

  // Reads return copies, so that only the methods below can change the vault.

  listProfiles(): Profile[] {
    return structuredClone(this.#data().profiles.toSorted(byOrder));
  }

  getProfile(id: ID): Profile | undefined {
    return structuredClone(this.#data().profiles.find((p) => p.id === id));
  }

  listSections(profileId: ID): Section[] {
    const sections = this.#data().sections.filter((s) => s.profileId === profileId);
    return structuredClone(sections.sort(byOrder));
  }

  getSection(id: ID): Section | undefined {
    return structuredClone(this.#data().sections.find((s) => s.id === id));
  }

  listEntries(sectionId: ID): Entry[] {
    const entries = this.#data().entries.filter((e) => e.sectionId === sectionId);
    return structuredClone(entries.sort(byTitle));
  }

  /** Every entry in a profile, for search and counts. */
  listProfileEntries(profileId: ID): Entry[] {
    const entries = this.#data().entries.filter((e) => e.profileId === profileId);
    return structuredClone(entries.sort(byTitle));
  }

  getEntry(id: ID): Entry | undefined {
    return structuredClone(this.#data().entries.find((e) => e.id === id));
  }

  async putProfile(input: ProfileInput): Promise<Profile> {
    const { id, name, colorToken, icon } = structuredClone(input);
    return this.#write((data) => {
      const old = id === undefined ? undefined : find(data.profiles, id, 'profile');
      const now = after(old?.updatedAt);
      const profile: Profile = {
        id: old?.id ?? crypto.randomUUID(),
        name: requireText(name, 'name'),
        colorToken,
        ...(icon !== undefined && { icon }),
        order: old?.order ?? nextOrder(data.profiles),
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
        updatedBy: this.deviceId,
      };
      upsert(data.profiles, profile);
      return profile;
    });
  }

  async putSection(input: SectionInput): Promise<Section> {
    const { id, profileId, name, icon, template } = structuredClone(input);
    return this.#write((data) => {
      find(data.profiles, profileId, 'profile');
      const old = id === undefined ? undefined : find(data.sections, id, 'section');
      if (old && old.profileId !== profileId) {
        throw new InvalidInputError('A section cannot move to another profile.');
      }
      const now = after(old?.updatedAt);
      const section: Section = {
        id: old?.id ?? crypto.randomUUID(),
        profileId,
        name: requireText(name, 'name'),
        ...(icon !== undefined && { icon }),
        template,
        order: old?.order ?? nextOrder(data.sections.filter((s) => s.profileId === profileId)),
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
        updatedBy: this.deviceId,
      };
      upsert(data.sections, section);
      return section;
    });
  }

  async putEntry(input: EntryInput): Promise<Entry> {
    const { id, sectionId, title, fields, tags, favorite } = structuredClone(input);
    return this.#write((data) => {
      const { profileId } = find(data.sections, sectionId, 'section');
      const old = id === undefined ? undefined : find(data.entries, id, 'entry');
      const now = after(old?.updatedAt);
      const entry: Entry = {
        id: old?.id ?? crypto.randomUUID(),
        profileId,
        sectionId,
        title: requireText(title, 'title'),
        fields,
        ...(tags !== undefined && { tags }),
        ...(favorite !== undefined && { favorite }),
        ...(old?.passwordHistory && { passwordHistory: old.passwordHistory }),
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
        updatedBy: this.deviceId,
      };
      upsert(data.entries, entry);
      return entry;
    });
  }

  /** Moves a section one place within its profile. Does nothing at either end. */
  async moveSection(id: ID, direction: 'up' | 'down'): Promise<void> {
    await this.#write((data) => {
      const { profileId } = find(data.sections, id, 'section');
      const sections = data.sections.filter((s) => s.profileId === profileId).sort(byOrder);
      const from = sections.findIndex((s) => s.id === id);
      const to = direction === 'up' ? from - 1 : from + 1;
      const moving = sections[from];
      const other = sections[to];
      if (!moving || !other) return;
      sections[from] = other;
      sections[to] = moving;
      // Renumbering also repairs equal positions, which two devices can create between syncs.
      sections.forEach((section, order) => {
        if (section.order === order) return;
        section.order = order;
        section.updatedAt = after(section.updatedAt);
        section.updatedBy = this.deviceId;
      });
    });
  }

  /** Also deletes the profile's sections and entries. */
  async deleteProfile(id: ID): Promise<void> {
    await this.#write((data) => {
      find(data.profiles, id, 'profile');
      this.#remove(data, {
        profiles: (p) => p.id === id,
        sections: (s) => s.profileId === id,
        entries: (e) => e.profileId === id,
      });
    });
  }

  /** Also deletes the section's entries. */
  async deleteSection(id: ID): Promise<void> {
    await this.#write((data) => {
      find(data.sections, id, 'section');
      this.#remove(data, {
        sections: (s) => s.id === id,
        entries: (e) => e.sectionId === id,
      });
    });
  }

  async deleteEntry(id: ID): Promise<void> {
    await this.#write((data) => {
      find(data.entries, id, 'entry');
      this.#remove(data, { entries: (e) => e.id === id });
    });
  }

  /** Takes the matching records out, leaving a deletion marker for each. */
  #remove(
    data: VaultData,
    matches: {
      profiles?: (p: Profile) => boolean;
      sections?: (s: Section) => boolean;
      entries?: (e: Entry) => boolean;
    },
  ): void {
    const take = <T extends { id: ID; updatedAt: number }>(
      records: T[],
      match: ((record: T) => boolean) | undefined,
    ): T[] => {
      if (!match) return records;
      return records.filter((record) => {
        if (!match(record)) return true;
        const marker: DeletionMarker = {
          id: record.id,
          deletedAt: after(record.updatedAt),
          updatedBy: this.deviceId,
        };
        upsert(data.deletions, marker);
        return false;
      });
    };
    data.profiles = take(data.profiles, matches.profiles);
    data.sections = take(data.sections, matches.sections);
    data.entries = take(data.entries, matches.entries);
  }

  #requireSession(): Session {
    if (!this.#session) throw new VaultLockedError();
    return this.#session;
  }

  #data(): VaultData {
    return this.#requireSession().data;
  }

  /**
   * Applies `change` to a copy of the data, saves it, and only then makes it the current data. If
   * anything fails, both memory and disk are left as they were.
   */
  async #write<T>(change: (draft: VaultData) => T): Promise<T> {
    const session = this.#requireSession();
    const run = session.queue.then(async () => {
      const draft = structuredClone(session.data);
      const result = change(draft);
      const blob = await sealVault(session.key, draft);
      try {
        await replaceBlob(this.#db, session.iv, blob);
      } catch (error) {
        // This copy is out of date for good, so stop showing it.
        if (error instanceof VaultChangedError) this.lock();
        throw error;
      }
      session.data = draft;
      session.iv = blob.iv;
      return structuredClone(result);
    });
    session.queue = run.catch(() => undefined);
    return run;
  }
}
