export class VaultExistsError extends Error {
  override name = 'VaultExistsError';
  constructor() {
    super('This device already has a vault.');
  }
}

export class NoVaultError extends Error {
  override name = 'NoVaultError';
  constructor() {
    super('This device has no vault yet.');
  }
}

export class VaultLockedError extends Error {
  override name = 'VaultLockedError';
  constructor() {
    super('The vault is locked.');
  }
}

/** Another tab or window saved the vault, so this copy is out of date and must not be saved. */
export class VaultChangedError extends Error {
  override name = 'VaultChangedError';
  constructor() {
    super('The vault was changed somewhere else. Unlock it again to continue.');
  }
}

export class NotFoundError extends Error {
  override name = 'NotFoundError';
  constructor(kind: 'profile' | 'section' | 'entry') {
    super(`That ${kind} no longer exists.`);
  }
}

export class InvalidInputError extends Error {
  override name = 'InvalidInputError';
}

export class SyncMismatchError extends Error {
  override name = 'SyncMismatchError';
  constructor() {
    super('Something didn’t match, so nothing was changed.');
  }
}
