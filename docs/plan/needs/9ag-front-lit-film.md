# 9ag: film Ferro Paint and Magnet Garden on the Mac after brightening over #fff6e6
Need: mac
Mac: any
Item: 9ag
Run: npm run film -- --looks ferro-paint,magnet-garden
Run: npm run lookstills -- ferro-paint magnet-garden
Run: npm run landinglooks
Waits: owner visual confirmation and refreshed gallery / landing-card stills for Ferro Paint and Magnet Garden (9ag, 28i-7i)
Added: 2026-12-25

`npm run ferrofront` passes `12/12` with no `--owed` after switching Magnet Garden's `ledColor` to
`#fff6e6`, restoring blue alongside warm dyes in Ferro Paint's contract and horizontal-split seed
(`[0, 1, 21, 7, 9]`), and lowering both seeds' opening dye amounts (`0.20` and `0.45`). Wanted on a
Mac: a film of both looks in the real app (with live `dyeBudget`, `sparseDark` on Ferro Paint, and
`lamp-gallery` frames for `npm run lampjudge`, which needs a `GALLERY_GROUNDS=0,1` folder), plus
refreshed stills for `28i-7i` (`landinglooks` card luminance spread).
