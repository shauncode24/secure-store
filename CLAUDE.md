# Project rules: Secure Store

These rules apply to all work in this repo. See [docs/PLAN.md](docs/PLAN.md) for the plan.

## 1. Colours live in one file
- `src/styles/colors.css` is the **only** file that may contain colour values (hex, `rgb()`, `hsl()`, named colours).
- Every other CSS file and every component uses only `var(--color-…)` variables from that file.
- Changing the colour scheme must only ever require editing `colors.css`.
- Never put colours in inline `style` props. Profile colours are stored as token names (`profile-1` … `profile-8`), not hex.
- The only exception is the PWA manifest and `theme-color` meta tag, which a build step generates from `colors.css`.
- Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), section 8.

## 2. Never commit
- Claude never runs `git commit`, `git push`, `git reset`, `git rebase`, or anything else that changes git history.
- At the end of each stage of work, Claude gives the user the exact `git add` and `git commit` commands to run themselves. Each stage is a small, logical commit, with a Conventional Commits message (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
- Use explicit file paths in `git add`, never `git add .` or `git add -A`, so nothing unexpected (such as vault backups or `.env` files) gets staged.

## 3. No branches
- All work happens on `main`. Never create, switch or delete branches (`git branch`, `git checkout -b`, `git switch -c`), and never use worktrees.

## 4. Use the designs as a template
- The mockups in `designs/` (PNG files) are the **visual template**: follow their layout, wording, colours and component styles for the screens they show. Before building or changing a screen, open its mockup. [docs/DESIGN.md](docs/DESIGN.md) maps each screen to its file.
- They are **not a complete spec**. Claude is free to add any screen, state, control or detail the app needs (such as the sync, pairing and setup screens, pickers, errors and empty states), with no need to ask first.
- Anything added must use the same visual language and the shared components (DESIGN.md, section 2), and gets a line in DESIGN.md, section 6.
- Colours always go into `src/styles/colors.css` only (rule 1).

## Also
- Stack: React + Vite + TypeScript, plain CSS Modules. Runtime dependencies are limited to `react`, `react-dom`, `idb`, `hash-wasm`, `qrcode-generator` and `jsqr`. Ask before adding any other.
- Never write real secrets, vault data or `.sstore` backups into this folder, because it is synced to OneDrive.
