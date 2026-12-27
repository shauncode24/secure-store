// Light or dark. It follows the device unless one is chosen. The choice is not secret, and it sits
// in localStorage so that it applies before the vault is opened, including on the lock screen.

export const THEME_CHOICES = ['system', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

const KEY = 'theme';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function readTheme(store: () => Store = () => localStorage): ThemeChoice {
  try {
    const saved = store().getItem(KEY);
    return THEME_CHOICES.find((choice) => choice === saved) ?? 'system';
  } catch {
    // Storage is blocked.
    return 'system';
  }
}

export function writeTheme(choice: ThemeChoice, store: () => Store = () => localStorage): void {
  try {
    store().setItem(KEY, choice);
  } catch {
    // The choice still applies until the app is closed.
  }
}

export function resolveTheme(choice: ThemeChoice, deviceIsDark: boolean): 'light' | 'dark' {
  if (choice !== 'system') return choice;
  return deviceIsDark ? 'dark' : 'light';
}

let current: ThemeChoice = 'system';
const deviceDark = () => window.matchMedia('(prefers-color-scheme: dark)');

/** colors.css picks its set by this attribute. The browser's own bars are matched to it. */
function apply(): void {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(current, deviceDark().matches);
  const background = getComputedStyle(root).getPropertyValue('--color-bg').trim();
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute('content', background);
  }
}

/** Call once, at start-up, after the stylesheets. */
export function startTheme(): void {
  current = readTheme();
  deviceDark().addEventListener('change', apply);
  apply();
}

export const currentTheme = (): ThemeChoice => current;

export function setTheme(choice: ThemeChoice): void {
  current = choice;
  writeTheme(choice);
  apply();
}
