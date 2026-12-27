# Secure Store — UI Design

**The mockups in [`designs/`](../designs/) are a template, not a complete spec.** For the screens they show, follow their layout, wording, spacing, colours and component styles. Anything else the app needs (new screens, states, pickers, errors) is added freely, using the same visual language and the shared components in section 2. Every addition is listed in section 6.

## 1. Screens → design files

### Onboarding and lock
| Screen | Design | Key elements |
|--------|--------|--------------|
| Install prompt (Safari tab, not installed) | [Install first.png](../designs/Install%20first.png) | Heading, one-line reason, 3 numbered step cards at the bottom, footer "Vault setup unlocks after that." |
| Create master password | [Create master password.png](../designs/Create%20master%20password.png) | Password field with Show, 3-bar strength meter + message, "Type it again" field, pink "Lose it and it is gone." box, "I have kept it somewhere safe" checkbox, near-black "Create vault" (disabled until valid + checked) |
| Unlock | [Unlock.png](../designs/Unlock.png) | Dial illustration, "Vault locked", "Stays on this iPhone. Nowhere else.", "Master password" label + field, white Unlock button at the bottom |
| Unlock: wrong password | [Wrong password.png](../designs/Wrong%20password.png) | Same screen. The subtitle is replaced by red bold "Wrong password. Try again." |

### Profiles and sections
| Screen | Design | Key elements |
|--------|--------|--------------|
| Profile home | [Sections.png](../designs/Sections.png), [Mum's sections.png](../designs/Mum%E2%80%99s%20sections.png), [Dad's sections.png](../designs/Dad%E2%80%99s%20sections.png) | "Profile" label + "<Name>'s vault", Lock button. A row of profile tiles (initial letter on the profile colour; selected tile = dark ring) + a white "+" tile. Full-width "Edit profile" button. A sections card: each row has the name, entry count and an Edit button; tapping the row opens the section. Bottom bar: Search / **New section** (green) / Backup. |
| Profile home: empty | [Kids, empty.png](../designs/Kids,%20empty.png) | Card: "No sections yet" / "Add one, such as School or Games." |
| New profile (sheet) | [New profile.png](../designs/New%20profile.png) | "New profile" / "Name it and pick a colour.", Name field, colour swatches (selected = white tick), green "Create profile", white Cancel |
| Edit profile (sheet) | [Edit profile.png](../designs/Edit%20profile.png) | "Edit profile" / "Rename or recolour.", Name, swatches, pink "Delete profile", green "Save profile", Cancel |
| Delete profile (sheet) | [Delete profile.png](../designs/Delete%20profile.png) | "Delete Mum's profile?" / "This removes 2 sections and 6 entries." (live counts), solid red "Delete profile", Cancel |
| New section (sheet) | [New section.png](../designs/New%20section.png) | "New section" / "Such as Emails or Banking.", Name, green "Create section", Cancel. The Template row in the mockup is not used. |
| Edit section (sheet) | [Edit section.png](../designs/Edit%20section.png) | "Edit section" / "Rename, reorder or remove.", Name, Position "1 of 4" with Up / Down, pink "Delete section", green "Save section", Cancel |
| Delete section (sheet) | [Delete section.png](../designs/Delete%20section.png) | "Delete Emails?" / "Its 4 entries will be deleted too.", solid red "Delete section and entries", Cancel |

### Entries
| Screen | Design | Key elements |
|--------|--------|--------------|
| Entry list (section) | [Emails.png](../designs/Emails.png), [Banking.png](../designs/Banking.png), [Social.png](../designs/Social.png), [Wi-Fi.png](../designs/Wi-Fi.png) | Breadcrumb (profile name), section title, Back. Search field "Title or username" + "Edit section" button. Entry cards: title, username in muted text, white Open; masked password dots with white Show + green Copy. Green "Add entry" at the bottom. |
| Login entry detail | [Login entry.png](../designs/Login%20entry.png) | Breadcrumb "Profile, Section", title, Back. Username card with Copy. Password card: masked cells + Show / green Copy. Website and Notes cards. Dark toast "Copied. Clear it once pasted." with "Clear clipboard". "Edit entry" button. |
| Wi-Fi entry detail | [Wi-Fi entry.png](../designs/Wi-Fi%20entry.png) | SSID with Copy. Password row with Show + Copy. Security type. Near-black "Edit entry" + pink "Delete entry" at the bottom. |
| Delete entry (sheet) | [Delete entry.png](../designs/Delete%20entry.png) | "Delete Home router?" / "There is no undo yet.", solid red "Delete entry", Cancel |
| New entry | [Editor manual.png](../designs/Editor%20manual.png) | Cancel. Title, Username, Password with Show/Hide, Website (optional), Notes, "Add field", green "Save entry". The mockup's Manual / Random toggle, second password box and strength box are not used, and neither is [Editor random.png](../designs/Editor%20random.png). |

### Search and backup
| Screen | Design | Key elements |
|--------|--------|--------------|
| Search | [Search results.png](../designs/Search%20results.png) | Breadcrumb (profile), "Search", Back, search field. Results card: entry title, section name (muted), Open. Searches the current profile. |
| Backup and settings | [Backup and settings.png](../designs/Backup%20and%20settings.png) | "All four profiles" (live count), big days-since-export number, near-black "Export encrypted file", hint "Save to On My iPhone, send with LocalSend. Not iCloud Drive.", Merge card (Choose), pink Replace card (Choose), Auto-lock row (Change), near-black "Lock now", Done |
| Merge backup (sheet) | [Merge backup.png](../designs/Merge%20backup.png) | "Merge this backup?" / "For matching entries, the newest copy wins.", "Master password for this file", green Merge, Cancel |
| Replace vault (sheet) | [Replace vault.png](../designs/Replace%20vault.png) | "Replace this vault?" / "Everything on this iPhone is erased first.", "Master password for this file", solid red "Replace vault", Cancel |

## 2. Shared components

Build these once and reuse them everywhere:

- **ScreenHeader:** a small breadcrumb label (e.g. "Shaun, Emails"), a large bold title, and one secondary button on the right (Back / Cancel / Lock / Done).
- **FieldCard:** white card with a small label above a larger bold value, and optional trailing buttons (Copy, Show/Hide, Change, Choose, Up/Down, − / +). Used for both read-only fields and inputs.
- **Button:** these variants:
  - `primary`: green fill, white text. The main action (New section, Add entry, Copy password, Create/Save, Merge).
  - `strong`: near-black fill, white text (Create vault, Export encrypted file, Lock now, Edit entry on Wi-Fi).
  - `secondary`: white fill, thin border, dark text (Back, Cancel, Open, Show, Edit, Lock).
  - `secondary-muted`: pale grey fill, thin border (inner Show / Copy / Choose / Change on cards).
  - `danger-soft`: pink fill, red text. Starts a destructive action (Delete profile / section / entry).
  - `danger`: solid red fill, white text. Confirms a destructive action inside a sheet.
- **Segmented toggle:** equal buttons; the selected one is green (Appearance).
- **BottomSheet:** dark scrim over the screen, a pale sheet with large top corners, title + one-line subtitle, content, then the action button(s) stacked and Cancel last. Used for every create, edit, confirm and import dialog.
- **ProfileTile:** a rounded square in the profile colour with a white initial. The selected tile has a dark ring. The "+" tile is white.
- **ColourSwatch:** a rounded square; the selected swatch shows a white tick.
- **ListCard:** a white card of rows separated by thin dividers (sections, search results).
- **EntryCard:** title, username, Open, masked dots, Show, Copy.
- **MaskedPassword:** dots in lists; rounded cells on Login entry detail.
- **StrengthMeter:** 3 bars + message (master password). Cream message box (manual entry password).
- **Toast:** dark bar with bold first line, normal second line, and a white action button (Clear clipboard).
- **PasswordPreview:** monospace text; digits in `--color-primary`, symbols in `--color-danger`, letters in `--color-text`.

## 3. Visual language

- **Theme:** light, as in the mockups: pale grey-green page background, white cards. A dark theme follows the device setting, or can be chosen in the app (see section 6).
- **Cards:** white, thin light border, radius about 14 px, generous padding.
- **Layout:** mobile-first, single column. Full-width actions pinned at the bottom of the screen, in thumb reach. Larger and landscape screens rearrange the same parts (section 6, Screen sizes).
- **Tints for meaning:** pink = destructive or danger. Cream = caution (weak/fair password strength). Red text = errors.
- **Typography:** a geometric sans (the mockups look like Google Sans). Large bold page titles (~28 px), a small breadcrumb label above them, bold card titles. **Monospace** for generated passwords.
  - Fonts must be **self-hosted**, because the CSP blocks Google Fonts and other CDNs. Use an open-licence lookalike (for example *Figtree* or *Plus Jakarta Sans*) bundled in `public/fonts/`, falling back to the system font stack.
- **Copy:** short, plain sentences. Reuse the mockups' wording exactly. Counts in sheets and headers are live ("This removes 2 sections and 6 entries.", "All four profiles").
  - Possessive for names that end in "s": "Kids' vault", not "Kids's vault" as the mockup shows.

## 4. Colour tokens

All colours live in `src/styles/colors.css` (see [CLAUDE.md](../CLAUDE.md), rule 1). The starting values below are estimated from the mockups. Fine-tune them in that file only.

| Token | Approx. value | Used for |
|-------|---------------|----------|
| `--color-bg` | `#f2f5f4` | Page and sheet background |
| `--color-surface` | `#ffffff` | Cards, fields, secondary buttons |
| `--color-surface-muted` | `#f2f5f4` | Inner secondary buttons, masked password cells |
| `--color-border` | `#e1e6e4` | Card and button borders, list dividers |
| `--color-text` | `#14201c` | Main text |
| `--color-text-muted` | `#5c6662` | Usernames, entry counts, section names in search |
| `--color-primary` | `#136c57` | Green buttons, selected toggle, strength bars, dial ticks |
| `--color-primary-soft` | `#d6eadf` | Unlock dial background |
| `--color-primary-text` | `#136c57` | Green text buttons (lighter in dark mode) |
| `--color-on-primary` | `#ffffff` | Text on green |
| `--color-strong` | `#14201c` | Near-black buttons, toast, selected profile ring |
| `--color-on-strong` | `#ffffff` | Text on near-black |
| `--color-accent` | `#1f1446` | Checkbox (Create master password) |
| `--color-danger` | `#8f1e1e` | Solid red confirm buttons, red text, symbols in the preview |
| `--color-on-danger` | `#ffffff` | Text on solid red |
| `--color-danger-soft` | `#fdecec` | Pink cards and danger-soft buttons |
| `--color-warning-soft` | `#fff6e6` | Cream strength box |
| `--color-scrim` | `#5f6b66` (as a translucent dark) | Overlay behind bottom sheets |
| `--color-profile-1` | `#136c57` | Profile: green |
| `--color-profile-2` | `#7b3d5e` | Profile: plum |
| `--color-profile-3` | `#34578c` | Profile: blue |
| `--color-profile-4` | `#7a5530` | Profile: brown |

The mockups offer only these 4 profile colours. Add more to the palette only if you want them.

## 5. Gaps and inconsistencies

**Not covered by the mockups.** These are built in the existing visual language, with no need to ask:
- **Auto-lock picker** (the "Change" button in Backup).
- **Edit entry** screen: assumed to be the New entry editor, pre-filled, with title "Edit entry".
- **Empty section** (no entries yet) and **no search results**.
- **Laptop layout:** now drawn in `designs/Desktop` (section 6, Screen sizes).

**Inconsistencies to resolve.** The proposed fix is applied unless you say otherwise:
- **Login entry** has no Delete button, but **Wi-Fi entry** has one. → Every entry detail screen gets near-black "Edit entry" + pink "Delete entry". On Login entry, the Copied toast sits above them.
- **Edit profile** for Mum shows the green swatch ticked. → Tick the profile's current colour.
- **Masked passwords** show 10 dots in lists and 8 cells on the detail screen. → Always show a fixed count, whatever the real length, so the screen never reveals how long a password is.
- **Backup-overdue banner:** the earlier profile screen had one, but the new one doesn't. → It comes back as a sync/backup reminder, and only appears when the last sync or export is more than 14 days old (see section 6).

## 6. Added screens and changes (beyond the mockups)

Built in the same visual language, from the shared components in section 2.

### First run
- **Welcome** (new; shown after the install prompt, before "Create master password"). Title "Set up your vault". Three stacked options:
  - green **Create a new vault**, which leads to Create master password;
  - white **Set up from my phone**, which leads to Pair (scan or show code), then "Receiving vault…", then Unlock with the same master password;
  - white **Restore from a backup file**, which picks a file, asks for its master password, then unlocks.

### Sync and backup
- **Sync and backup** (an extended version of [Backup and settings.png](../designs/Backup%20and%20settings.png), now titled "Sync and backup"):
  - A new top card: **"Last synced: 2 days ago · with Shaun's laptop"** and a green **Sync now** button. With no device paired, it shows "No device paired" and a **Pair a device** button.
  - A **Paired devices** card: one row per device with its name, last sync time and a **Remove** button (danger-soft, confirmed in a sheet).
  - The existing export card is kept, relabelled "Last export: 16 days ago", with the Merge / Replace cards, Auto-lock and Lock now below it as before.
- **Profile home bottom bar:** "Backup" is relabelled **"Sync"**, and opens Sync and backup.
- **Reminder banner** on Profile home, styled like the earlier mockup's cream banner: "Last sync: 16 days ago" with a **Sync** button. It only appears after 14 days without a sync or export.

### Pairing
- **Pair a device (sheet, on the laptop):** "Pair a device" / "Scan this with your phone.", a large QR code on a white card, the 4-word check phrase, a "Can't scan? Show code" link, and Cancel.
- **Scan to pair (full screen, on the phone):** a camera view with a rounded frame, "Point at the code on your laptop", and "Type code instead" + Cancel buttons. iOS asks for camera permission the first time.
- **Confirm pairing (sheet, both devices):** "Do these words match?", the 4-word phrase in large type, green **They match**, then danger-soft **They don't match** (which cancels the pairing).
- **Type code (sheet):** a field for the grouped code, plus Pair and Cancel.

### Syncing
- **Sync (sheet):** "Syncing with Shaun's laptop", then states shown one after another in a single card:
  - "Waiting for your laptop… Open Secure Store there and tap Sync."
  - "Connecting over Wi-Fi…"
  - "Syncing…"
  - **Done:** "Synced. 3 updated, 1 added, 1 deleted.", with a green Done button.
  - **Failed** (pink card + reason + Try again / Cancel), for example: "Couldn't connect. Are both devices on the same Wi-Fi? Guest networks block this." / "Your laptop didn't respond in 2 minutes." / "Sign-in expired. Reload the app to sign in again." / "Something didn't match, so nothing was changed."
  - A "Keep this screen open" hint while it runs.

### Others
- **Dark mode:** follows the device’s light/dark setting unless one is chosen under Appearance. It uses the same tokens, with dark values in the `:root[data-theme='dark']` block of `colors.css`. Dark grey-green page, slightly lighter cards. Near-black buttons and the toast invert to near-white with dark text, and solid red buttons use a lighter red with dark text. No mockups exist for it, so the values were checked for WCAG AA contrast.
- **Appearance:** a card on Sync and backup, above App version, with three buttons: **Auto** (the default) / **Light** / **Dark**, as a segmented toggle. The choice applies to every screen, including the lock screen, and belongs to this device.
- **Auto-lock picker (sheet):** 1 / 5 / 15 / 30 / 60 minutes of inactivity, or "Only when closed". Leaving the app does not lock it, but the time keeps counting, and the screen is blank while it is out of view.
- **Edit entry:** the New entry editor, pre-filled, titled "Edit entry".
- **Empty section:** a card saying "No entries yet" / "Add your first one below."
- **No search results:** a card saying "Nothing matches "<query>"."
- **No profiles yet** (after first run): a card saying "No profiles yet" / "Add one for each person, starting with you." The green bottom button reads "New profile".
- **Add field:** a white button under the entry editor's fields. Its sheet has a Name field and a "Hide its value" checkbox. Added fields get a danger-soft **Remove** button in the editor.
- **Toast:** also used on the laptop, where it says "Clears in 30 seconds." If the browser refuses the clear because the app is not focused, it says "Not cleared yet." and clears when you return.
- **Can't open storage:** a title and red text, for when the browser blocks IndexedDB.

### As built (Phases 4 to 6)
These add to, or replace, the descriptions above.
- **Welcome:** shows the unlock dial. On an iPhone the second button reads "Set up from my laptop".
- **Create master password:** has a white **Back** button, to return to Welcome.
- **Pairing** is one full screen on every device, not a sheet. A phone starts on the camera and a laptop on the code, and either can switch ("Scan the other device instead", "Show a code instead"). A failure shows a pink card with **Try again** and Cancel; success shows "Done" with one line.
- **Restore from a backup / Vault received:** a title and one line, a "Backup file" card with **Choose** (only when restoring from a file), a Master password field, then green **Restore** or **Unlock**, and **Back**.
- **Replace vault sheet:** adds "The file's master password becomes the one here."
- **Sync and backup:** below the paired devices there is a white **Pair another device** button. With more than one device, **Sync now** opens a sheet to pick one. The export hint on a laptop reads "Keep it on a USB drive, or send it with LocalSend. Not OneDrive." The result of an import shows as one line above the Merge card.
- **App version card:** the build ID with **Check for update**. A newer build appears in a second card with a green **Install** button. It is hidden in development.
- **Reminder banner:** cream card with one line ("Last sync: 16 days ago", "Not synced yet", "Last export: …" or "No backup exported yet") and a **Sync** button. It is hidden while the vault has no entries.
- **QR code:** always dark on white, in both themes, so that cameras can read it.

- **Search fields:** one line, with “Search” as the placeholder and no label above, on every screen size (changed from the mockups). On the phone section screen, “Edit section” is the same height as the field.
- **Bottom actions on phones:** on the vault screens they sit on a white bar across the full width, with rounded top corners, a border and a soft shadow (changed from the mockups). Search and Sync in it are pale grey.


### Screen sizes
The phone mockups (`designs/Mobile`) are drawn as they are on phones. The desktop mockups (`designs/Desktop`) apply from 900 px wide (and more than 600 px tall), with the same shared components. `useDesktop`, `Shell.module.css` and `Screen` do this.
- **Look:** plain and quiet, after Google’s web apps, in the original colours. White rounded panes on the page colour, a search field across the top, pill-shaped buttons, regular-weight titles, flat rows with thin dividers and a light hover, and green text buttons at the end of rows. No added graphics.
- **Sidebar:** a dark green column: Vault, Sync & Backup and Settings, then Profiles (each with its colour and initial, the current one highlighted) and New profile, with Lock vault at the bottom. Sync & Backup and Settings are the two halves of the phone’s Sync and backup screen: Settings has Appearance, App version, Auto-lock and Lock now.
- **Content always fills its pane**, including Sync and backup, pairing and setup, which the mockups draw as a narrow column.
- **Home** (`DesktopHome`): fills the window beside the sidebar. A search field across the top (Ctrl+K; typing opens the results), Alerts (the sync and backup reminder, instead of the phone’s banner) and a profile menu. Then a pale green summary: the profile’s tile and name, Edit profile, New section, total entries, sections and last sync. Then the sections as cards, in a grid or a list, sorted by the user’s own order, name or number of entries; both choices are remembered on the device. A section is edited from its own page. No icons, waves or round badges.
- **Section** (`DesktopSection`): the same top bar as Home (`TopBar`), a Back arrow and breadcrumb, the name and entry count with Edit section and New entry, then a search within the section. Entries are a table (title and website, username, password, Show, Copy, Edit and a ⋮ menu) or cards, sorted by name or last change; both choices are remembered on the device. The ⋮ menu has Open, Copy for the username and website, and Delete entry. There are no site logos, because fetching them would tell other servers which accounts are in the vault.
- **Shortcuts:** Ctrl+K searches the vault (Home and Section), Ctrl+L locks it.
- **Toast:** a small bar over the bottom of the page.
- **Entry and editor:** a panel on the right, from 1100 px wide beside the section’s list (title, dots, Show, Copy; the title opens that entry). Narrower, the panel takes the whole pane.
- **Lock and setup screens:** a green panel on the left with the dial and “Secure Store”; the task fills the rest.
- **Sheets:** centred dialogs.

Between phone and desktop sizes (tablets, short landscape screens), lock and setup screens are centred, and vault screens from 800 px wide put the header and actions in a left column.
