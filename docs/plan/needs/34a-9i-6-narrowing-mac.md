# 34a-9i-6: the hue narrowing after the bounded cover-glass slide, read on a real GPU
Need: mac
Mac: any
Item: 34a-9i-6
Run: npm run narrowing
Waits: flipping 34a-9i-6 to shipped (its log entry says `Ships: none` until these numbers are in)
Added: 2026-12-25

The change is on main (the cover-glass slide bounded to `GLASS_STROKE = 0.025` in `src/lib/glassSlide.ts`, and
`FIXED_KICK_STIR` gated in `src/presetsBeat.ts`), but its builder's session ended before the after-run. Before it,
on main at `204fa5fd3`: `node scripts/narrowing.mjs --only acid-trip,cyberpunk --secs 180 --sim 256 --silent` read
FAIL 3/5 (Acid Trip 83.4% to 55.3% of the plate lit, Cyberpunk Neon 98.3% to 74.8%), and ok 9/9 with the club song.

Wanted: the same two runs after the change (`--silent`, then with the song), the lines they print, and whether Acid
Trip holds 85% silent over 180 s. If it does, write `Ships: 34a-9i-6` in a new log entry; if not, the entry's note
says to look at the look's `evaporationRate` decay next.

A cloud session cannot make this reading: the harness waits for the show loop on a GPU, and on the cloud's software
WebGPU every look reads "the loop never ran steadily" (0/9), the same on the builder's own branch.
