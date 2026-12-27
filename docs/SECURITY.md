# Secure Store — Security Design

## 1. Principles
1. **Zero knowledge:** plaintext exists only in memory on your device while the vault is unlocked.
2. **No backend storage, minimal network:** after the app loads, the only network traffic is during a sync: encrypted setup messages through the relay, and vault data **directly between your devices on the LAN**. The CSP allows only the app's own origin.
3. **Use standard crypto:** WebCrypto and Argon2id only. No custom ciphers.
4. **Minimal code surface:** few dependencies, no analytics, no third-party scripts, no CDNs.
5. **Fail closed:** any decryption or integrity failure stops the operation. The app never falls back to plaintext.

## 2. Threat model

| Threat | Covered? | How |
|--------|----------|-----|
| Someone intercepts network traffic | ✅ | HTTPS + HSTS. No secrets are ever sent anyway. |
| Cloudflare, or a breach of Cloudflare, reads your data | ✅ | Cloudflare never has the data, only static code. |
| Relay (or Cloudflare) reads or tampers with sync | ✅ | Signalling is encrypted and authenticated with the pairing key. Vault data never touches the relay. The DTLS fingerprint inside the encrypted offer blocks man-in-the-middle attacks. A compromised relay can only stop sync from working. |
| Someone on the same Wi-Fi intercepts sync | ✅ | WebRTC DTLS, plus a second layer of AES-GCM with `dataKey`. They would need the pairing key. |
| Sync data routed over the internet | ✅ | No STUN or TURN servers are configured, so only local-network connections are possible. |
| Pairing QR code photographed by someone else | ⚠️ | **The pairing key is enough to receive your vault.** Someone who has it, is on your Wi-Fi and connects while you tap Sync could read every entry, or change them, **without your master password**. Pair privately, and if the code may have been seen, remove the device and pair again. |
| Laptop or phone stolen while **locked** | ✅ | Vault encrypted with AES-256-GCM. The key is derived with Argon2id from the master password. |
| Backup file leaked | ✅ | Same encryption as the vault. It is only as strong as the master password. |
| Stranger finds the URL | ✅ | They get an empty app with no data. Cloudflare Access is not used (section 5), so they can load it. |
| Stranger uses the relay | ⚠️ | They cannot find your room without the pairing key. Heavy use could exhaust the free plan’s daily limits, which stops sync until they reset. |
| Brute-forcing a weak master password | ⚠️ | Argon2id slows guessing down. **Any password is accepted, so choosing a strong passphrase (5 or more random words) is up to you.** |
| **Malicious code served from hosting**, because your Cloudflare or Git account is compromised | ⚠️ | This is the biggest real risk of any hosted web app. See section 6. |
| Device unlocked and left unattended | ⚠️ | Auto-lock on inactivity, unless set to "Only when closed". Switching away does not lock. Lock manually. |
| Malware or keylogger on the device | ❌ | No app can defend against a compromised OS. Keep devices updated. |
| Malicious browser extension | ❌ / ⚠️ | Extensions can read pages. Use a browser profile with no extensions for this app, or the installed PWA. |
| Forgot master password | ❌ (by design) | No recovery exists, because a recovery path would be a backdoor. Keep a written copy of the master password somewhere physically safe. |

## 3. Cryptography

**Key hierarchy**
```
master password ──Argon2id(salt, 64 MiB, t=3, p=1)──► KEK (256-bit)
                                                       │ AES-256-GCM wrap
random vaultKey (256-bit, generated once) ◄────────────┘
        │
        └─ AES-256-GCM encrypt vault blob (fresh 96-bit random IV every save)
```

- **Why wrap a vault key** instead of encrypting directly with the KEK: changing the master password only re-wraps 32 bytes, and it makes Face ID / passkey unlock possible later.
- **IVs:** always 12 random bytes from `crypto.getRandomValues`, never reused. A single vault key is fine for far more than 2³² writes.
- **AAD:** the vault format version and blob ID are bound as AAD, so the ciphertext cannot be relabelled as another format or kind of data.
- **KDF parameters** are stored in the header, so they can be raised later (re-wrap on next unlock).
- **Key objects:** imported as `extractable: false` wherever WebCrypto allows it.
- **Master password strength:** a rough estimate at setup, shown as advice. Nothing is refused except an empty password (changed 2026-12-27).

**Profiles:** there are no per-profile secrets, because you are the only user. All profiles live in the same encrypted vault.

**Sync keys**
```
pairingKey (32 random bytes, from the QR code; stored inside both encrypted vaults)
   ├─ HKDF(info="room")   ─► roomId     (relay room name; reveals nothing about the key)
   ├─ HKDF(info="signal") ─► signalKey  (AES-256-GCM for offer/answer/ICE messages)
   ├─ HKDF(info="data")   ─► dataKey    (AES-256-GCM for vault snapshots on the data channel)
   └─ HKDF(info="check")  ─► 4-word check phrase shown on both screens at pairing time
```
- Every signalling message includes a timestamp and a random nonce. Messages more than 2 minutes from this device's clock, or seen before, are rejected.
- Data channel messages are bound to their sender and position, so none can be replayed, reordered or sent back.
- The vault snapshot is encrypted with `dataKey` on top of DTLS (defence in depth), and both sides compare a hash of the merged result before saving.
- Sync only runs while both vaults are unlocked. Pairing keys are never stored outside the encrypted vault.

## 4. App-level protections
- Auto-lock: after 5 minutes of inactivity by default (1 to 60 minutes, or no time limit), and always when the page is closed (`pagehide`). Switching tabs or apps does not lock (the owner’s choice, 2026-12-27), but the time keeps counting. iOS pauses timers in the background, so the time is checked again on return, and the keys stay in memory until then. The page is blank while out of view, so app switcher pictures show nothing.
- With no time limit, an unlocked vault stays open even after the computer sleeps. The device’s own screen lock is then the only protection.
- The auto-lock choice is stored unencrypted, so someone who can edit this browser’s storage could lengthen it.
- Clipboard: cleared 30 seconds after a copy on Windows. On iOS, a timer can't clear it, so the app shows a "Clear clipboard" button and a reminder after each copy.
- Passwords masked by default, with press-and-hold or tap to reveal.
- No `console.log` of secrets, enforced with a lint rule in the crypto and state folders.
- No secrets in the URL, `localStorage`, `sessionStorage` or cookies.
- Unlock attempt throttling in the UI: exponential delay after failed attempts. This is cosmetic against offline attacks, but it slows casual guessing on the device.
- Optional "panic wipe": delete the local vault after N failed attempts. **Off by default**, because it risks data loss.

## 5. Hosting hardening (Cloudflare Pages)

`public/_headers`:
```
/*
  Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob: mediastream:; font-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
  X-Frame-Options: DENY
```
- `connect-src` allows only the app's own origin: the service worker fetching app files, and the relay WebSocket during a sync. `'self'` covers the relay's `wss://` address in current Safari, Edge and Chrome (very old Safari did not; this app needs iOS 17 or later). WebRTC itself isn't controlled by CSP. It is locked down by using no ICE servers.
- `camera=(self)` lets the pairing screen scan a QR code. The camera is only started on that screen, and stopped as soon as a code is read.
- `'wasm-unsafe-eval'` is needed for Argon2 WASM. No `unsafe-inline` and no `unsafe-eval`.
- **Cloudflare Access is not used** (decided 2026-12-27): setting up Zero Trust asks for billing details, even on the free plan. The app and relay are therefore public. Nothing of yours is served from them. To add it later, see [DEPLOY.md](DEPLOY.md), “Optional: require sign-in”.
- No custom domain is used. `.pages.dev` is on the HSTS preload list, so the HSTS header is extra protection only.
- Turn off Cloudflare features that inject scripts: Web Analytics auto-inject, Rocket Loader, email obfuscation, Zaraz.

**Relay hardening**
- Reachable only at `/api/relay/*` on the Pages address. The relay Worker has no public route of its own.
- A room accepts at most 2 connections. Messages are capped at 16 KB, with at most 50 per session, and the room closes 2 minutes after opening.
- The Pages Function also refuses requests from any other website’s origin. This stops other websites using your browser, not someone running their own program.
- **Nothing is written to Durable Object storage**, and message contents are never logged. Rooms live in memory only.
- The relay accepts only an exact path format (`/api/relay/<64 hex chars>`) and only WebSocket upgrades.

## 6. The "malicious update" risk and how to reduce it
If an attacker can change the JavaScript Cloudflare serves, the next time you unlock they could capture your master password. Mitigations, from most to least important:
1. **Lock down the accounts:** use passkeys or hardware keys with 2FA for both Cloudflare and GitHub. Don't use SMS. Use a unique password for each.
2. **Deploy only from your own laptop** (`wrangler pages deploy`, `wrangler deploy` for the relay), or from a private repo with protected branches.
3. **Pin the installed version:** the service worker serves the cached build and **does not auto-update**. Updates happen only when you press "Check for update". The app then shows the new build's ID, which you compare against the one printed by your local `npm run build`. **Limit:** this stops accidental and careless updates, not a targeted attack. The browser itself fetches and runs a changed service worker, and the ID is reported by that worker, so someone who controls the hosting can get around both. Mitigations 1 and 2 are what protect against them.
4. **Reproducible builds:** commit the lockfile and pin versions so the same source always produces the same hash.
5. **Local-only mode:** for maximum security, skip hosting entirely and serve `dist/` from localhost, or use the PWA you installed once.

## 7. Dependency policy
- Runtime dependencies: `react`, `react-dom`, `idb`, `hash-wasm`, `qrcode-generator`, `jsqr`. Anything else must be justified. No UI kits, CSS-in-JS libraries or icon fonts from CDNs.
- Commit `package-lock.json` and use `npm ci` in builds. Enable Dependabot alerts or run `npm audit` before each deploy.
- No CDNs: everything is bundled and served from your own origin.

## 8. Residual risks (accepted)
- A compromised OS, a malicious extension or physical coercion can defeat any password manager.
- JS cannot guarantee that memory is wiped. Short unlock windows reduce this exposure.
- Browsers can evict IndexedDB data, especially iOS Safari. The vault must live in the **Home Screen app**, not in a Safari tab, which Safari can wipe after 7 days without a visit. **Regular syncing plus an occasional encrypted backup are part of the security model**, because availability matters as much as confidentiality.
- Sync copies mistakes: a delete on one device is deleted on the other after the next sync. The backup file is the protection against that.
- If Cloudflare is down, sync stops working until it's back. Each device keeps working on its own copy meanwhile.
- The iOS clipboard can't be cleared automatically, and a copied password stays there until you replace it or tap "Clear clipboard".
- Forgetting the master password means losing all data permanently.

## 9. Pre-release checklist
- [ ] Crypto unit tests pass: round-trip, wrong password, tampered ciphertext, unique IVs
- [ ] DevTools Network tab shows zero requests after load, while unlocked and in use, except the relay WebSocket during a sync
- [ ] During a sync, the relay sees only ciphertext (log the frames in a test build), and vault data goes only over the WebRTC channel
- [ ] Sync fails cleanly when the devices are on different networks, with no internet fallback
- [ ] The relay rejects a third connection and oversized messages, and the devices reject replayed messages
- [ ] After a device is removed, it can no longer sync with the device that removed it
- [ ] IndexedDB contains no readable names, emails or passwords
- [ ] CSP has no violations in the console, and securityheaders.com shows grade A
- [ ] On the iPhone, the app installs from the Home Screen and works in airplane mode
- [ ] No backups saved to iCloud Drive
- [ ] Auto-lock works on timeout, including while in another tab or app (on the phone too), and on closing
- [ ] Backup export → wipe site data → import restores everything
- [ ] No injected Cloudflare scripts in the served HTML
- [ ] No backup files in the OneDrive-synced project folder
