# 31f-5: the own-lens shelf in Pro cloud sync, the lensfile check in the manifest, the owner's eyes
Need: server, check, eyes
Item: 31f-5
Waits: server lane for cloud sync of `chromaglass-custom-lenses`; `scripts/checks.json` free of the open smear PR; the owner on a real GPU
Added: 2026-12-19

1. Cloud sync: Pro's sync carries settings (so a chosen `lensOwn` already travels) but not the
   shelf `chromaglass-custom-lenses` (`lib/lensFile.ts` `CUSTOM_LENSES_KEY`). Add it to the
   synced keys in the server lane (`server/`, its cloud-sync check), and have the app re-read
   the shelf after a pull (`useOwnLenses` already re-reads on the `storage` event and on
   `cg-own-lenses-changed`).
2. Manifest: register `npm run lensfile` in `scripts/checks.json` (node harness, cloud shard)
   once the open PR on that file merges.
3. Eyes: the designer's dials move the projected image as the numbers say (f-number the
   blur, Petzval radius the edge softness, a low Abbe number colour fringes, the prism's facets
   its copies) on the Mac at
   60 fps, film before/after.
