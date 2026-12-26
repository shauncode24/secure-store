# Secure Store

A personal, offline-first, zero-knowledge password manager with a profile for each family member. Only one person uses it. It runs as an installable web app on an iPhone and a Windows laptop, and is served as static files from Cloudflare Pages. There is no backend and no cloud database.

- [docs/PLAN.md](docs/PLAN.md): goals, features, decisions, phases
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack, data model, storage, sync
- [docs/SECURITY.md](docs/SECURITY.md): threat model, crypto, hosting hardening
- [docs/DESIGN.md](docs/DESIGN.md): UI design guide for the mockups in `designs/`
- [CLAUDE.md](CLAUDE.md): project rules (colours in one file, no commits by Claude, no branches, follow the designs)

Status: Phase 3 (the UI) done: setup, unlock, profiles, sections, entries, password generator, clipboard, search and auto-lock. Next: Phase 4, the merge engine and backup file. There is no backup or sync yet, so don't keep your only copy of anything here.

## Development

```sh
npm ci            # install exactly what the lockfile pins
npm run dev       # local dev server
npm run check     # format, ESLint, Stylelint, typecheck, tests
npm run build     # Stylelint + typecheck + production build into dist/
```
