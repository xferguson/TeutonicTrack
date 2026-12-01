# TeutonicTrack — notes for Claude

PWA for learning Germanic languages together, after Bodmer's *The Loom of Language*.

- Commands: `npm test`, `npm run typecheck`, `npm run build`. Run all three before committing.
- Deploys to GitHub Pages from `main` via `.github/workflows/deploy.yml`; base path `/TeutonicTrack/`.
- All user data is local (IndexedDB, `src/storage/`). No backend.
- Schema changes: **append** a migration to `MIGRATIONS` in `src/storage/db.ts`, extend
  `TeutonicDB` and `StoreName`, and add the store to `STORES` in `src/storage/backup.ts`.
  Never edit an existing migration — users already have that version.
- Keep the app fully usable offline; anything needed at runtime must be precached.
