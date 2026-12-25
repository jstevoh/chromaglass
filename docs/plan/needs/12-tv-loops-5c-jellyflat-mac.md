# 12-tv-loops-5c: Jellyfish Bloom's flat stretch, the baseline on a real GPU
Need: mac
Mac: any
Item: 12-tv-loops-5c
Run: npm run jellyflat
Waits: the fix for 12-tv-loops-5c, which is built against this baseline
Added: 2026-12-25

`scripts/jellyflat.mjs` is on main with no fix yet. It films the look in the app and needs the show loop on a GPU;
in a cloud session it stops at "the show loop never ran steadily" (the same on the builder's own branch). Wanted: the
lines it prints on main, so the item's builder knows what red to turn green.
