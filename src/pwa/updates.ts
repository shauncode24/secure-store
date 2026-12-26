// The app's side of the service worker: registering it, and updating only when asked.

export interface Versions {
  /** The build in use. */
  current: string;
  /** A newer build that has been downloaded, waiting to be installed. */
  available?: string;
}

const URL_OF_WORKER = '/sw.js';

interface TrustedTypes {
  createPolicy(
    name: string,
    rules: { createScriptURL: (url: string) => string },
  ): { createScriptURL(url: string): string };
}

/** The CSP requires a trusted type for a script address. This one allows only the worker. */
function workerUrl(): string {
  const trusted = (globalThis as { trustedTypes?: TrustedTypes }).trustedTypes;
  if (!trusted) return URL_OF_WORKER;
  const policy = trusted.createPolicy('secure-store', {
    createScriptURL: (url) => {
      if (url !== URL_OF_WORKER) throw new TypeError('Unexpected script address');
      return url;
    },
  });
  return policy.createScriptURL(URL_OF_WORKER);
}

let registration: Promise<ServiceWorkerRegistration | null> = Promise.resolve(null);

/** Call once, at start-up. The service worker is only used in production builds. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  registration = navigator.serviceWorker
    .register(workerUrl(), { updateViaCache: 'none' })
    .catch(() => null);
}

interface Status {
  version: string;
  pinned: string;
}

function ask(worker: ServiceWorker, message: 'status' | 'install'): Promise<Status> {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timer = setTimeout(() => {
      reject(new Error('The app did not answer. Reload and try again.'));
    }, 10_000);
    port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      resolve(data as Status);
    };
    worker.postMessage(message, [port2]);
  });
}

const newest = (r: ServiceWorkerRegistration) => r.waiting ?? r.active;

async function versions(r: ServiceWorkerRegistration): Promise<Versions | null> {
  const worker = newest(r);
  if (!worker) return null;
  const { version, pinned } = await ask(worker, 'status');
  return { current: pinned, ...(version !== pinned && { available: version }) };
}

/** Null when there is no service worker, as in development. */
export async function readVersions(): Promise<Versions | null> {
  const current = await registration;
  return current && versions(current);
}

function settled(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (worker.state !== 'installing') resolve();
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

export async function checkForUpdate(): Promise<Versions | null> {
  const current = await registration;
  if (!current) return null;
  try {
    await current.update();
  } catch {
    throw new Error('Couldn’t check. Are you online, and still signed in?');
  }
  if (current.installing) await settled(current.installing);
  return versions(current);
}

/** Switches to the downloaded build and reloads, which also locks the vault. */
export async function installUpdate(): Promise<void> {
  const current = await registration;
  const worker = current && newest(current);
  if (!worker) return;
  await ask(worker, 'install');
  location.reload();
}
