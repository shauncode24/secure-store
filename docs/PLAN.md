# Secure Store — Project Plan

A personal, offline-first password manager for one household. It runs in the browser on a phone and a laptop, can be installed as an app (PWA), and is served as static files from Cloudflare Pages. **There is no server-side database.** Every secret is encrypted on the device before it is stored, and it is stored only on that device. The phone and laptop **sync directly with each other over your home Wi-Fi**. A tiny Cloudflare relay only helps them find each other, and never sees vault data.

Related docs:
- [ARCHITECTURE.md](ARCHITECTURE.md): stack, data model, storage, sync
- [SECURITY.md](SECURITY.md): threat model, cryptography, hosting hardening
- [DESIGN.md](DESIGN.md): UI mockups in `designs/`, screen mapping, visual language, colour tokens

---

## 1. Goals and non-goals

**Goals**
- Store passwords and other secrets for several family members, each in their own **profile**.
- Inside each profile, keep entries in **sections** the user creates (Emails, Banking, Social, Wi-Fi, and so on).
- Keep all data on the device, encrypted at rest. Nothing readable ever leaves the device.
- Work offline after the first load, on both phone and laptop.
- Keep it simple enough that one person can audit and maintain it.

**Non-goals (for now)**
- Multi-user accounts, sharing with other households, or a backend.
- Browser autofill extensions.
- Cloud sync or cloud storage. Vault data moves only directly between your own devices on the same Wi-Fi (see ARCHITECTURE.md, section 6).
- Automatic background sync. iOS pauses web apps in the background, so a sync happens when both apps are open and you tap Sync.

> **About "100% secure":** no software can promise this. What we can promise is a design where:
> (a) Cloudflare, or anyone who intercepts traffic, only ever sees static code and encrypted connection-setup messages, never your data;
> (b) stolen device storage or a stolen backup file is useless without the master password;
> (c) the remaining risks are written down and reduced as far as practical (see SECURITY.md, "Residual risks").

---

## 2. Core concepts

```
Vault (one per device, unlocked by a master password)
└── Profile            e.g. "Shaun", "Mum", "Dad", "Kids"
    └── Section        user-created, e.g. "Emails", "Banking", "Wi-Fi"
        └── Entry      e.g. "Gmail – personal"
            ├── title, username/email, password, URL, notes
            └── custom fields (label + value, optionally hidden)
```

- **Vault**: the whole encrypted database on a device.
- **Profile**: one family member. It has a name and a colour or avatar. All profiles are unlocked by the same master password, because you are the only user (decision D2).
- **Section**: a user-defined group inside a profile. Sections can be created, renamed, reordered and deleted. A section can have a **template** (a default set of fields). For example, the "Wi-Fi" template has SSID, password and security type.
- **Entry**: one stored credential or secret.

---

## 3. Feature list

### MVP (v1)
| # | Feature | Notes |
|---|---------|-------|
| F1 | First-run setup | Create master password, with a strength meter. Show a recovery warning: there is no "forgot password". |
| F2 | Unlock / lock | Master password unlock. Auto-lock after inactivity (default 5 min), when the tab is hidden, and with a manual lock button. |
| F3 | Profiles | Create, rename, delete and pick a colour from the profile palette in `colors.css`. Switch between profiles from the top bar. |
| F4 | Sections | Add (name + template), rename, reorder (Up / Down) and delete. Deleting asks for confirmation and states how many entries go with it. |
| F5 | Entries | Create, edit, delete. Passwords are masked by default, with reveal and copy buttons. |
| F6 | Copy to clipboard | The clipboard is cleared automatically after 30 s on Windows. On iOS, a "Clear clipboard" button is shown instead (see section 4a). |
| F7 | Password entry | **Manual** (type twice + strength box) or **Random** (length − / +, character sets, Shuffle). Uses `crypto.getRandomValues`. Passphrase mode is moved to v2. |
| F8 | Search | Searches within the current profile, over decrypted data held in memory only. |
| F9 | Encrypted backup file | A safety net next to sync: export an encrypted `.sstore` file, and import it with merge or replace. It protects against accidental deletes, which sync would copy to the other device. |
| F10 | PWA install | Offline support with a service worker. On iPhone, the app prompts you to add it to the Home Screen and only allows creating a vault once installed. |
| F11 | Sync and backup reminder | The Sync and backup screen shows days since the last sync and the last export. A small banner on the profile screen appears when either is more than 14 days old. |
| F12 | Pair devices | On the laptop, "Pair a device" shows a QR code, and the phone scans it with its camera. This is done once per pair of devices. A typed code is the fallback if the camera can't be used. The pairing can be removed from either device. |
| F13 | Wi-Fi sync | Tap **Sync** on both devices while they're on the same Wi-Fi. They connect directly and merge both ways (newest edit wins, deletes carry over), and finish with identical vaults. A summary is shown, such as "3 updated, 1 added, 1 deleted". |
| F14 | Set up from another device | On a new device, the first screen offers **Create a new vault**, **Set up from my phone** (pair, then receive the whole vault; the same master password unlocks it) or **Restore from a backup file**. |

### v2 (nice to have)
- Passphrase mode in the generator (e.g. 5 random words).
- Face ID / Windows Hello quick-unlock through WebAuthn passkeys with the PRF extension (iOS 18+).
- Password health: weak and reused passwords, and entries not changed in N months.
- Optional breach check through Have I Been Pwned's k-anonymity API. **Off by default**, because it is the only network call the app would make.
- TOTP (2FA code) fields.
- Attachments, such as small encrypted images of ID cards.
- Trash or undo for deleted entries.

---

## 4. Decisions (confirmed 2026-12-26)

Context: **you are the only user**, the phone is an **iPhone**, the laptop runs **Windows**, there is **no custom domain**, and **no TOTP/2FA codes yet**.

| ID | Decision | Choice |
|----|----------|--------|
| D1 | Hosting model | **Cloudflare Pages on `<project>.pages.dev`**, with **Cloudflare Access** in front, so only your email can load it. The `.dev` domain is already HSTS-preloaded, so HTTPS is always forced. Also keep a **local-only build** for running with no hosting at all. |
| D2 | One master password, or one per profile? | **One master password, and no per-profile PINs.** You are the only user, so profiles are purely for organisation. |
| D3 | Key derivation | **Argon2id** (WASM, `hash-wasm`) with 64 MiB memory and 3 iterations. This runs well on recent iPhones. If WASM is not available, fall back to PBKDF2-SHA256 with 600k iterations. |
| D4 | Frontend framework | **React + Vite + TypeScript**, styled with plain CSS Modules. No UI component library and no CSS-in-JS, to keep dependencies few and easy to audit. |
| D5 | Moving data between iPhone and Windows laptop | **Wi-Fi sync, with a Cloudflare relay for connection setup (option B, chosen 2026-12-26).** The devices pair once by QR code. After that, tapping Sync on both connects them **directly over the local network** (WebRTC, no STUN/TURN servers), so vault data never goes over the internet. The relay only forwards the encrypted "how to reach me" messages, and stores nothing. The encrypted backup file stays as a safety net, moved with [LocalSend](https://localsend.org) or a USB drive. |
| D6 | Where backups live | On the devices themselves and on a USB drive. **Not** in the OneDrive folder, and **not** in iCloud Drive. When saving from iOS, choose "On My iPhone" in the Files app. |
| D7 | TOTP (2FA codes) | **Not in v1.** It stays on the v2 list. The data model already supports a `totp` field type, so it can be added later without migration. |
| D8 | Designs | **The mockups in `designs/` are a template, not a complete spec.** Follow their look and wording, and freely add screens, states and controls they don't cover (such as the sync, pairing and setup screens). New UI uses the same visual language and components. Additions are listed in DESIGN.md, section 6. |

## 4a. iOS-specific requirements

iOS Safari is the most restrictive platform here, so it drives several requirements:

- **Install to the Home Screen.** In a normal Safari tab, Safari can delete a site's storage after 7 days without a visit. A Home Screen web app is exempt from that rule and gets its own storage. The app should detect when it is not installed (`navigator.standalone`) and show an install prompt. **Don't keep your real vault in a Safari tab.**
- **The installed app and Safari have separate storage.** A vault created in a Safari tab won't appear in the Home Screen app. Create the vault only inside the installed app.
- **Persistent storage:** call `navigator.storage.persist()` (supported since Safari 17) to lower the eviction risk further.
- **Clipboard auto-clear does not work reliably on iOS.** Safari only lets a page write to the clipboard during a user tap, so a timer can't clear it 30 s later. Instead, offer a **"Clear clipboard" button** and show a reminder after each copy.
- **Auto-lock:** use `visibilitychange` (fires when you switch apps or lock the phone) and lock immediately. Background timers are paused on iOS, so don't rely on them.
- **Sync and backup reminders:** iOS can still lose web app data, for example if the app is removed from the Home Screen or the phone is restored. Regular syncing keeps a full copy on the laptop. Show a reminder banner if the last sync or export is more than 14 days old.
- **Sync needs the app in the foreground:** iOS suspends web apps in the background, which drops the connection. The Sync screen keeps the phone awake (Screen Wake Lock API) while syncing, and asks you to stay on the screen.
- **Camera for pairing:** scanning the pairing QR code uses `getUserMedia` inside the Home Screen app, which iOS supports. iOS asks for camera permission the first time.
- **Cloudflare Access inside the installed app:** the manifest must be fetched with credentials (`<link rel="manifest" crossorigin="use-credentials">`), or Access blocks it and the install fails. Once installed, the service worker serves the app offline, so Access only matters when installing or updating.
- **Face ID unlock (v2):** WebAuthn passkeys with the PRF extension are supported on iOS 18+. They could derive a key to unlock with Face ID. This is deferred to v2, and the master password always remains the fallback.

---

## 5. Implementation phases

### Phase 0: Project setup (½ day)
- Scaffold Vite + React + TypeScript (`npm create vite@latest -- --template react-ts`). Add ESLint, Prettier, Vitest and Stylelint.
- Create `src/styles/colors.css` first. It is the only file allowed to contain colour values (see [CLAUDE.md](../CLAUDE.md), rule 1).
- Keep runtime dependencies strict and minimal: `hash-wasm` for Argon2, `idb` for IndexedDB, plus two small QR libraries for pairing: `qrcode-generator` to draw codes and `jsqr` to read them, because iOS Safari has no built-in barcode reader. Nothing else without a reason.
- Lock dependency versions with `npm ci` and a committed lockfile. Run `npm audit` in CI.

### Phase 1: Crypto core (1–2 days), done first and heavily tested
- `crypto/kdf.ts`: Argon2id key derivation with parameters stored in the vault header.
- `crypto/aead.ts`: AES-256-GCM encrypt and decrypt with a random 96-bit IV for each write.
- `crypto/keys.ts`: create the vault key, then wrap and unwrap it with the key derived from the master password.
- Unit tests: round-trips, a wrong password fails, tampered ciphertext fails, and every write gets a fresh IV.

### Phase 2: Storage layer (1 day)
- **The whole vault is stored as a single encrypted blob** (all profiles, sections, entries and deletion markers together), rewritten on every save. Nothing about its contents, not even the number of entries, is readable on disk, and each save is all-or-nothing.
- IndexedDB stores: `meta` (vault header) and `vault` (the encrypted blob).
- A repository API: `listProfiles()`, `getSection()`, `putEntry()`, and so on. It decrypts the blob into memory on unlock, reads from memory, and re-encrypts and saves the whole blob on every write.
- Request persistent storage with `navigator.storage.persist()` so the browser does not evict the data.

### Phase 3: UI, MVP features (3–5 days)
- **Use the mockups in `designs/` as the template** (mapping in [DESIGN.md](DESIGN.md)). Match the screens they show, and build anything extra in the same style.
- Setup, unlock, profile switcher, section list, entry list and entry editor.
- Password generator, copy with clipboard clearing, search.
- Auto-lock timer. When the vault locks, wipe in-memory keys and decrypted state.
- Mobile-first responsive layout.

### Phase 4: Merge engine and backup file (1 day)
- `sync/merge.ts`: a pure function that merges two vaults record by record (profiles, sections, entries, deletion markers). Newest `updatedAt` wins, with the device ID breaking ties. Heavily unit-tested, because both sync and file import use it.
- Export: a vault snapshot encrypted under the current key, plus a header containing the KDF parameters.
- Import: ask for the file's own master password, verify it, then merge or replace. Replace adopts the file's master password.

### Phase 5: Wi-Fi sync (3–4 days)
- **Relay:** a Cloudflare Durable Object (in `relay/`) holds a "room" for two WebSocket connections and forwards messages between them. It is reached through a Pages Function at `/api/relay/:room`, so it sits on the same origin, behind Cloudflare Access. It stores nothing. Limits: 2 peers per room, 16 KB per message, closed after 2 minutes.
- **Pairing:** QR display and camera scanning, a typed-code fallback, and the pairing key stored inside the encrypted vault.
- **Connection:** WebRTC data channel with `iceServers: []`, so it connects over the LAN only. Signalling messages are encrypted with the pairing key.
- **Sync session:** exchange vaults, merge on both sides, confirm both ends have the same result, and show a summary.
- **Set up from my phone:** pair a fresh device and copy the full vault, including its header, so the same master password unlocks it.
- UI for pairing, syncing, the paired devices list, and the first-run choice screen (see DESIGN.md, section 6).

### Phase 6: PWA and hosting hardening (1 day)
- Service worker that precaches all assets, so the app works offline.
- `_headers` file with a strict CSP and other security headers (see SECURITY.md, section 5).
- Cloudflare Pages project on `<project>.pages.dev`.
- Cloudflare Access (Zero Trust, free plan) self-hosted application. It covers **both** `<project>.pages.dev` **and** `*.<project>.pages.dev`, because every deploy also gets a public preview URL. The policy allows only your email.
- Install the app on the iPhone's Home Screen, then create the vault inside the installed app.

### Phase 7: Review and testing (1–2 days)
- Run through the security checklist in SECURITY.md.
- Manual tests in the installed iPhone Home Screen app and in a laptop browser (Edge or Chrome on Windows).
- Sync drill: pair the iPhone and laptop. Edit different entries on each, delete one on each, then sync. Both should end up identical, with the deletes carried over.
- Failure drills: a guest Wi-Fi network, the phone locked mid-sync, the relay unreachable, and the Access session expired. Each should fail cleanly with a clear message, and leave no partial changes.
- Set-up drill: wipe the laptop app, then use "Set up from my phone".
- Restore drill: export, wipe the browser data, then import and confirm everything is there.

### Phase 8+: v2 features
Pick from the v2 list above as needed.

---

## 6. Proposed folder layout

```
secure-store/
├── designs/              # UI mockups (PNG): the visual template for the UI
├── functions/
│   └── api/relay/[room].ts  # Pages Function: forwards the WebSocket to the relay
├── relay/                # Cloudflare Worker with the relay Durable Object (deployed separately)
├── docs/                 # these planning docs
├── public/
│   └── _headers          # Cloudflare security headers
├── build/                # build plugin: manifest, icons, theme colour, service worker
├── src/
│   ├── crypto/           # kdf, aead, keys: no UI code here
│   ├── storage/          # IndexedDB + repository
│   ├── model/            # TypeScript types: Profile, Section, Entry
│   ├── state/            # unlocked-session store, auto-lock
│   ├── sync/             # merge engine, pairing, signalling client, WebRTC session
│   ├── styles/
│   │   ├── colors.css    # THE ONLY file with colour values (CSS variables)
│   │   └── global.css    # resets, typography, layout; uses var(--color-*) only
│   ├── ui/               # React components and screens (*.tsx + *.module.css)
│   ├── pwa/              # service worker and update checks
│   └── main.tsx
├── tests/
└── package.json
```

---

## 7. Open questions

None right now. Section 4 records the answers given on 2026-12-26.
