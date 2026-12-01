# TeutonicTrack

A progressive web app for learning the Germanic languages **side by side**, following the
comparative method Frederick Bodmer sets out in *The Loom of Language* (1944): learn related
languages together, leaning on shared vocabulary, regular sound shifts and common grammar
rather than treating each language in isolation.

Live site: https://xferguson.github.io/TeutonicTrack/

## Stack

- **Vite + TypeScript** (no UI framework yet)
- **vite-plugin-pwa** — web manifest + Workbox service worker; the whole app is precached and
  works offline. New versions show a "Reload" prompt instead of updating silently.
- **IndexedDB** (via [`idb`](https://github.com/jakearchibald/idb)) for all user data, stored
  locally on the device. See `src/storage/`:
  - `db.ts` — schema + append-only migrations
  - `settings.ts` — key/value settings
  - `backup.ts` — JSON export/import and persistent-storage request
- **Vitest** + `fake-indexeddb` for tests

## Development

```sh
npm install
npm run dev        # dev server at http://localhost:5173/TeutonicTrack/
npm test           # unit tests
npm run typecheck
npm run build      # production build into dist/
npm run preview    # serve the production build (service worker active)
```

Node version is pinned in `.nvmrc`.

## Deployment

`.github/workflows/deploy.yml` builds, tests and deploys to GitHub Pages on every push to
`main` (Settings → Pages → Source: **GitHub Actions**). `.github/workflows/ci.yml` runs
typecheck, tests and build on pull requests and other branches.

The site is served from `/TeutonicTrack/`; set `BASE_PATH=/` when building for a custom domain.

Pull requests auto-merge when CI passes, unless labelled `needs-approval` or still a draft.
Docs- and comment-only changes run a minimal CI.
See [`AGENTS.md`](AGENTS.md) for contribution rules (TDD, engineering standards, process, merging).
Product, design and technical plans live in [`docs/plans/`](docs/plans/); decisions in [`docs/adr/`](docs/adr/).
