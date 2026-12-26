/**
 * Asks the browser not to evict the vault when storage runs low. Returns whether it agreed.
 * Refusal is not an error: the vault still works, and sync and backups remain the safety net.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  // Missing in older browsers and outside secure contexts, despite what the DOM types say.
  const storage = (globalThis.navigator as Partial<Navigator> | undefined)?.storage as
    Partial<StorageManager> | undefined;
  if (!storage?.persist || !storage.persisted) return false;
  try {
    return (await storage.persisted()) || (await storage.persist());
  } catch {
    return false;
  }
}
