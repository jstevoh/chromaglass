# 45a-15: owner-judged bar for lamp visibility under moiré ink
Need: owner
Item: 45a-15
Run: none
Waits: a visual judgement of rendered moiré looks across ink levels to set the bar for "the lamp can be seen under the ink" (as `npm run lampjudge`'s 6% bar was set)
Added: 2026-12-22

`docs/plan/45-moire-pack.md` (`45a-15`) explicitly asks for a separate line holding a moiré sheet's ink to lamp visibility "with a bar someone looked at (a picture judged, as lampjudge's 6% was), not one read off a look that happened to pass."

On `origin/main` (`9d19e4d03`), `scripts/lampzero.mjs` divides each sheeted look's difference from `lampGround: 0` by what its sheets pass, so at full ink Zoom Tunnel passes `lampzero` with the lamp at `2.26%` of the picture. Judging frames of the seven moiré looks (including Quasicrystal Garden and Zoom Tunnel at `0.6` vs `1.0` ink) sets the bar that the new check line should enforce.
