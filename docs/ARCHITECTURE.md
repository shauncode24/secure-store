# Secure Store — Architecture

## 1. High-level picture

```
 ┌──────────────────────────── Your device (phone / laptop) ─────────────────────────────┐
 │                                                                                         │
 │   Browser / installed PWA                                                               │
 │   ┌───────────────┐   plaintext only    ┌──────────────┐   ciphertext only  ┌────────┐ │
 │   │  UI (React)   │ ◄────in memory────► │ Crypto core  │ ◄────────────────► │IndexedDB│ │
 │   └───────────────┘                     │ (WebCrypto + │                    └────────┘ │
 │                                         │  Argon2 WASM)│                               │
 │                                         └──────────────┘                               │
 └─────────────────────────────────────────────────────────────────────────────────────────┘
                 ▲                                              ▲
                 │ HTTPS: app files                             │ WebRTC over your Wi-Fi (LAN only):
                 │ WSS: encrypted connection-setup messages     │ the ONLY path vault data takes
                 │      (during a sync only)                    ▼
       ┌─────────┴──────────┐                          ┌──────────────────┐
       │ Cloudflare Access  │  ← only you get through   │  Your other      │
       ├────────────────────┤                          │  device          │
       │ Cloudflare Pages   │  ← serves the built app   └──────────────────┘
       │ + relay (Durable   │  ← forwards setup messages,
       │   Object)          │    stores nothing
       └────────────────────┘
```

- **Cloudflare does two things:** it delivers the app code, and during a sync it relays a few small encrypted messages so the two devices can find each other. It never receives vault data.
- Outside a sync, the app makes no network calls. The CSP allows only the app's own origin (see SECURITY.md, section 5).
- After the first visit, the service worker serves the app from the local cache, so it works offline. Sync needs the relay to be reachable.

## 2. Tech stack

| Layer | Choice | Why |
|-------|--------|-----|
| Language | TypeScript (strict) | Type safety around crypto and data shapes |
| UI | React 19 + Vite | Familiar, well-supported, works well with TypeScript |
| Styling | Plain CSS (CSS Modules) + one `colors.css` token file | No CSS-in-JS runtime. All colours come from a single file (see section 8) |
| Crypto | **WebCrypto** (AES-GCM, HKDF, random values) + **hash-wasm** (Argon2id) | WebCrypto is native and audited. Argon2id resists GPU cracking of the master password. |
| Storage | IndexedDB via `idb` | Stores binary blobs, has a large quota, and works on mobile |
| Offline | Service worker (custom, or `vite-plugin-pwa`) | Installable app that runs offline |
| Tests | Vitest + Playwright | Unit tests for crypto and storage, E2E tests for flows |
| Hosting | Cloudflare Pages + Cloudflare Access | Static hosting with zero-trust gating |
| Sync relay | Pages Function + Durable Object (Workers free plan) | Holds a WebSocket "room" for two devices and forwards messages. Keeps nothing in storage. |
| Device-to-device | WebRTC data channel, no STUN/TURN | Direct, encrypted (DTLS) link over the local network |
| QR codes | `qrcode-generator` (draw) + `jsqr` (read) | Small, no dependencies. iOS Safari has no `BarcodeDetector`. |

## 3. Data model (decrypted, in-memory shapes)

```ts
type ID = string; // crypto.randomUUID()

interface Profile {
  id: ID;
  name: string;            // "Mum"
  colorToken: string;      // "profile-3" → var(--color-profile-3) from colors.css, never a hex value
  icon?: string;
  order: number;
  createdAt: number;
  updatedAt: number;
  updatedBy: string;       // deviceId that made the last change (tie-breaker in merges)
}

interface Section {
  id: ID;
  profileId: ID;
  name: string;            // "Emails"
  icon?: string;
  template: FieldDef[];    // default fields for new entries
  order: number;
  createdAt: number;
  updatedAt: number;
  updatedBy: string;
}

interface FieldDef {
  key: string;             // "username"
  label: string;           // "Email address"
  type: 'text' | 'password' | 'url' | 'note' | 'totp';
  hidden: boolean;         // masked by default
}

interface Entry {
  id: ID;
  profileId: ID;
  sectionId: ID;
  title: string;           // "Gmail – personal"
  fields: { key: string; label: string; type: FieldDef['type']; value: string; hidden: boolean }[];
  tags?: string[];
  favorite?: boolean;
  passwordHistory?: { value: string; changedAt: number }[];
  createdAt: number;
  updatedAt: number;
  updatedBy: string;
}

interface DeletionMarker { // all that is left of a deleted profile, section or entry
  id: ID;
  deletedAt: number;
  updatedBy: string;
}

interface PairedDevice {    // stored inside the encrypted vault
  id: string;              // the other device's deviceId
  name: string;            // "Shaun's laptop"
  pairingKey: string;      // 32 random bytes, base64. Shared secret from the QR code.
  pairedAt: number;
  lastSyncAt?: number;
}
```

- Every device has a random `deviceId`, created once. It is stored beside the vault header, not in it, because the header is copied to other devices and into backup files.
- When something is deleted, its record is replaced by a **deletion marker** (no content) in a separate `deletions` list, so the delete carries over in the next sync. Markers are tiny and kept indefinitely. If they were purged, a device that hadn't synced for a long time could bring deleted items back.

### Built-in section templates (picked in the "New section" sheet)
- **Login** (default; used by Emails, Banking, Social in the mockups): Username, Password, Website, Notes. See `designs/Login entry.png`.
- **Wi-Fi**: Network name (SSID), Password, Security type. See `designs/Wi-Fi entry.png`.
- **Card**: Name on card, Number (hidden), Expiry, CVV (hidden). There is no mockup yet.
- **Blank**: Title + Notes only. The user adds the fields.

Every entry has a Title, and the list card shows the template's first field (username or SSID) under it.

## 4. Storage layout (what is actually on disk)

IndexedDB database `secure-store`:

**Store `meta`** (the vault header, `id = "vault"`, `{ "id": "device", "deviceId": "…" }`, and this device's preferences, `{ "id": "settings", "autoLockMinutes": 5 }`):
```json
{
  "id": "vault",
  "version": 1,
  "kdf": { "alg": "argon2id", "memKiB": 65536, "iterations": 3, "parallelism": 1, "salt": "<base64 16B>" },
  "wrappedVaultKey": { "iv": "<base64 12B>", "ct": "<base64>" },
  "createdAt": 1735200000000,
  "updatedAt": 1735200000000
}
```

There is no separate password verifier: unwrapping `wrappedVaultKey` is authenticated by AES-GCM, so it fails on a wrong password. `updatedAt` changes with the master password, so sync can tell which header is newer.

**Store `vault`** (one record: the whole vault as a single encrypted blob):
```json
{ "id": "vault", "iv": "<base64 12B>", "ct": "<base64>", "v": 1 }
```
- The plaintext inside `ct` is one JSON document holding every profile, section, entry, paired device and deletion marker.
- A save only goes ahead if the stored blob is still the one that was loaded, so two open tabs cannot overwrite each other's changes.
- Every save rewrites the whole blob with a fresh IV. This is fine for a household-sized dataset (a few thousand entries).
- Nothing about the contents, including how many entries there are, is readable on disk. Only the approximate total size shows.
- Each save is atomic, and a backup file is a direct copy of the header and blob.
- **AAD** (additional authenticated data) binds the blob to its ID, kind and format version `v`.

## 5. Session lifecycle

```
Locked ──(master password)──► derive KEK (Argon2id) ──► unwrap vaultKey ──► decrypt vault ──► Unlocked
   ▲                                                                                        │
   └────── auto-lock timer / tab hidden / manual lock: drop keys + decrypted state ◄────────┘
```
- The vault key is a **non-extractable** `CryptoKey`, so script code can never read its raw bytes.
- On lock, the app clears every reference to the decrypted data. JS cannot securely zero memory, so the defence is short unlock windows.

## 6. Moving data between devices (no cloud)

**Primary: Wi-Fi sync (option B)**

*Pairing (once per pair of devices)*
1. On one device (usually the laptop): **Pair a device**. It generates a random 32-byte `pairingKey` and shows it as a QR code. The typed fallback is the same key with a checksum, as 11 groups of 5 characters.
2. On the other (usually the iPhone): **Scan** or type it. The two connect exactly as for a sync, and tell each other their device ID and name.
3. Both show the same 4-word check phrase, derived from the key. After both tap **They match**, each stores a `PairedDevice` record inside its encrypted vault.

*Each sync*
1. Both devices are unlocked, on the same Wi-Fi, and you tap **Sync** on both.
2. Each device derives keys from `pairingKey` with HKDF:
   - `roomId`: which relay room to join. It reveals nothing about the key.
   - `signalKey`: AES-GCM key for signalling messages.
   - `dataKey`: AES-GCM key for vault data on the data channel.
3. Both open a WebSocket to `wss://<project>.pages.dev/api/relay/<roomId>`. This is the same origin as the app, so the Access cookie is sent. The relay forwards messages between the two sockets in the room.
4. The devices exchange a WebRTC offer, answer and ICE candidates through the relay, **each encrypted with `signalKey`** and carrying a timestamp and nonce so old messages can't be replayed. The relay sees only ciphertext.
5. WebRTC is created with `iceServers: []`, so only local-network candidates are used. **If the devices aren't on the same LAN, the connection fails. It never falls back to an internet route.**
6. The DTLS fingerprint is inside the encrypted offer and answer, so nobody, including the relay, can sit in the middle.
7. Over the data channel, each device sends its vault snapshot (all records and deletion markers, but not paired devices), encrypted with `dataKey` on top of DTLS. Public addresses are removed from the connection descriptions, so only local ones are ever dialled.
8. Each side runs the same merge (`sync/merge.ts`): for each record ID, the newer `updatedAt` wins, with `updatedBy` breaking ties. A deletion marker counts as an edit. If something was added on one device to a section or profile the other had deleted, the section or profile comes back, so nothing is silently lost. Each side then re-encrypts under its own vault key and saves.
9. Both sides exchange a hash of the merged result before saving. If the hashes match, each saves and shows "Synced" with a summary. If they don't, nothing is saved and you're asked to try again. If the connection drops after one side has saved, the next sync brings them level.
10. The WebSocket and WebRTC connection are closed.

*Other details*
- **Set up from another device:** a device with no vault pairs, then receives the vault in backup file form, *including its header* (KDF salt and wrapped vault key). Nothing is saved until you enter the same master password, and both devices share the same vault key from then on.
- **Headers are not synced.** Records travel decrypted (inside the two layers of transport encryption), and each device re-encrypts them under its own key. The app has no way to change the master password yet; when it gets one, sync will also need to carry the newer header (`updatedAt`).
- **Unpairing:** remove the device in Sync and backup. Its `pairingKey` is deleted. If a phone is lost, unpair it on the laptop. The lost phone's vault is still locked by the master password, and its old key no longer reaches any room.
- **Clock skew:** `updatedAt` uses each device's clock. A skew of a few seconds only matters if the same entry is edited on both devices in the same moment, which is acceptable for one user.

**Safety net: encrypted backup file**
- `Export` writes a `.sstore` file containing the header and ciphertext. Paired devices and their keys are left out. On iOS, this goes through the share sheet (Web Share API), with a download link as fallback. Save it to "On My iPhone", or send it directly with LocalSend.
- Transfer: **LocalSend**, a free open-source app for iOS and Windows that sends files over local Wi-Fi with no cloud involved. A USB drive through the Files app also works.
- `Import` on the other device offers **Merge** or **Replace**. Each asks for the **master password of that file** (see `designs/Merge backup.png` and `designs/Replace vault.png`). The key is derived from the file's own header, so a backup made under an older or different master password still opens.
  - **Merge:** entries are matched by ID, and the newest `updatedAt` wins. Imported data is re-encrypted under *this* vault's key, and this vault's master password is unchanged.
  - **Replace:** this vault is erased, and the file's vault becomes this device's vault. **Its master password becomes the master password here.** The device keeps its ID and paired devices. Anything deleted here since the backup was made comes back stamped as new, so the next sync doesn't delete it again. **This is the way to undo a delete**; Merge leaves deleted entries deleted.
- Keep exporting now and then (monthly is fine). Sync copies accidental deletes to the other device, but a backup file doesn't change.

## 7. Deployment

- `npm run build` → `dist/` → Cloudflare Pages. Deploy from a Git repo, or with `wrangler pages deploy dist` from the laptop.
- `public/_headers` sets the security headers (SECURITY.md, section 5). Steps: [DEPLOY.md](DEPLOY.md).
- The service worker (`src/pwa/sw.js`), manifest and icons are produced by `build/pwa.ts`, with colours read from `colors.css`.
- Hostname: `<project>.pages.dev` (no custom domain). `.dev` is HSTS-preloaded, so browsers always use HTTPS.
- A Cloudflare Access application (Zero Trust, free plan) covers `<project>.pages.dev` **and** `*.<project>.pages.dev`, so preview deploys are protected too. The policy allows only your email, with a one-time PIN, or better, a passkey-backed IdP.
- `index.html` uses `<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">`, so the manifest request carries the Access cookie and iOS can install the app.
- **Relay:** `relay/` is a separate Worker that defines the `RelayRoom` Durable Object. It is deployed with `wrangler deploy`. The Pages project binds to it (`script_name = "secure-store-relay"`), and `functions/api/relay/[room].ts` upgrades the request and hands it to the room. The relay Worker has **no public route of its own**, so it's reachable only through the Access-protected Pages origin.
- **Local-only alternative:** `npm run build && npx serve dist` on localhost, or open the PWA after it has been installed once. Everything except sync works without hosting.

## 8. Styling and colours

The UI uses the mockups in `designs/` as its template. [DESIGN.md](DESIGN.md) maps each screen to its mockup, and lists the screens added beyond them.


**Rule: `src/styles/colors.css` is the only file that contains colour values.** To change the whole colour scheme, edit that one file and nothing else.

```css
/* src/styles/colors.css — the ONLY place colours are defined.
   Starting values estimated from the mockups in designs/ (see docs/DESIGN.md, section 3). */
:root {
  /* Base */
  --color-bg:            #f2f5f4;
  --color-surface:       #ffffff;
  --color-surface-muted: #f2f5f4;
  --color-border:        #e1e6e4;
  --color-text:          #14201c;
  --color-text-muted:    #5c6662;

  /* Actions */
  --color-primary:       #136c57;   /* green buttons */
  --color-primary-soft:  #d6eadf;
  --color-on-primary:    #ffffff;
  --color-strong:        #14201c;   /* near-black buttons, toast */
  --color-on-strong:     #ffffff;
  --color-accent:        #1f1446;   /* selection, focus, checkbox, slider */

  /* Meaning */
  --color-danger:        #8f1e1e;   /* solid red confirm buttons, error text */
  --color-on-danger:     #ffffff;
  --color-danger-soft:   #fdecec;   /* pink cards, danger-soft buttons */
  --color-warning-soft:  #fff6e6;

  /* Password strength meter */
  --color-strength-weak:   var(--color-danger);
  --color-strength-strong: var(--color-primary);

  /* Profile palette (users pick one of these for each profile) */
  --color-profile-1: #136c57;
  --color-profile-2: #7b3d5e;
  --color-profile-3: #34578c;
  --color-profile-4: #7a5530;

  /* Shadows / overlays */
  --color-shadow:  rgb(20 32 28 / 0.08);
  --color-scrim:   rgb(20 32 28 / 0.66);   /* behind bottom sheets */
}
```

- **Other CSS files** (`global.css`, `*.module.css`) use only `var(--color-…)`. They never contain hex, `rgb()`, `hsl()` or named colours such as `white`. `transparent`, `currentColor` and `inherit` are allowed.
- **TSX files** never contain colour values in inline `style` props. Profile colours are stored as a token name (`"profile-3"`) and applied as `var(--color-profile-3)`.
- **`<meta name="theme-color">` and the PWA manifest** need literal colours. They are the one exception, and are kept in sync with `--color-bg` by a small build step that reads `colors.css`. They are never edited by hand.
- **Enforced by Stylelint:** `color-no-hex` and `color-named: never`, plus a disallow rule for `rgb`/`hsl` functions, on every CSS file **except** `src/styles/colors.css`. A lint failure blocks the build.
