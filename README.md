# Secure Store

A personal, offline-first, zero-knowledge password manager with a profile for each family member. Only one person uses it. It runs as an installable web app on an iPhone and a Windows laptop, and is served as static files from Cloudflare Pages. There is no backend and no cloud database.

- [docs/PLAN.md](docs/PLAN.md): goals, features, decisions, phases
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack, data model, storage, sync
- [docs/SECURITY.md](docs/SECURITY.md): threat model, crypto, hosting hardening
- [docs/DESIGN.md](docs/DESIGN.md): UI design guide for the mockups in `designs/`
- [docs/DEPLOY.md](docs/DEPLOY.md): Cloudflare setup, install and updates
- [CLAUDE.md](CLAUDE.md): project rules (colours in one file, no commits by Claude, no branches, follow the designs)

Status: Phases 0 to 6 are built: the app, encrypted backup files, pairing, Wi-Fi sync, offline use and the hosting setup. **It is not deployed or tested on the iPhone yet**, and Phase 7 (review and drills) is still to do, so don't keep your only copy of anything here.

## Development

```sh
npm ci            # install exactly what the lockfile pins
npm run dev       # local dev server
npm run check     # format, ESLint, Stylelint, typecheck, tests
npm run build     # Stylelint + typecheck + production build into dist/
```
