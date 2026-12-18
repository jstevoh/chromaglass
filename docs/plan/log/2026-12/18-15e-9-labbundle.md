# 15e-9: per-run and per-call bundle paths in scripts/lab.mjs

Ships: 15e-9

`openLab` in `scripts/lab.mjs` previously wrote every plain-lab bundle to `node_modules/.cache/lab-page.js` (and `node_modules/.cache/${base}-${tag}.js` when `tag` was set), along with `${out}.meta.json`. Two lab checks started side by side (in `npm run quick`, from one shell, or across `samelook` worktrees sharing `node_modules`) wrote and read the same bundle path before `launchChromium`, allowing one check to load a bundle mid-write or altered by another's plugins.

`openLab` now stamps every bundle filename with `-${process.pid}-${++labSeq}` (returning `out` alongside `{ page, js, metafile, close }`, logging `[lab] bundle ${out}` only when `LAB_ALL` is set, and deleting `${out}` and `${out}.meta.json` in `close()` and on launch failure so pid-stamped bundles do not accumulate in `node_modules/.cache`).

Measured concurrently on branch (`LAB_ALL=1 npm run glarelight & LAB_ALL=1 npm run sensornoise & wait`):
- `glarelight` (pid 26085) wrote `node_modules/.cache/lab-page-26085-1.js` (2,710,466 B) and `.meta.json` (95,693 B).
- `sensornoise` (pid 26082) wrote `node_modules/.cache/lab-page-26082-1.js` (2,710,466 B) and `.meta.json` (95,693 B).
- Both processes waited past 15 min behind `owner-mac` deploy `50282679655` and two queued `maclock` jobs (`parity head looks-3`, `18a-13e-tiltframe`), so live GPU readings after `launchChromium` remain recorded in `docs/plan/needs/15e-9-two-labs-reading.md`.

## Found

## Notes
