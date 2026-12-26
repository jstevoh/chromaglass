# 59-57k: Lava Pop's kick, filmed before and after, and the beat lock of the squeezed looks
Need: mac
Mac: any
Item: 59-57k
Run: npm run appfilm for Lava Pop at Far to the same song and seed as the 2026-12-25 films (1920x1080, 60 a second), on a build before and after the change; then Lava Pop, Foam Light and Lava Lamp to the song their squeeze was chosen on, both read with npm run beatlock
Waits: whether the frame after a kick falls from about 1.8 times its neighbours toward 1.35, and whether each look's beat lock holds at the slower press
Added: 2026-12-26

The numbers to beat are in `docs/plan/log/2026-12/26-closest-viewers-verdict.md`: at Far, the change
per frame around a kick was 2.48, 3.35, 6.15, 3.79, 3.18.

`src/presetsBeat.ts` chose a squeeze for some looks by how well the picture's pulse locked to the
beat, with the press at 0.02 s. At 0.05 s the press does the same work over three frames, so the
pulse should be a little lower and wider. If a look's lock falls, its depth is the number to raise,
not the stroke to shorten: the short stroke is what made the jump.

Read the Lava Pop films with `npx reelreader bubbles <film>` as well. Before the change its bodies
were thrown together 1.8 to 2.0 times a second, at 33 to 37% of the picture's width a second; in
real dishes it is 0 to 0.3 times (`docs/plan/log/2026-12/26-bubbles-move-beside-real-shows.md`). The
same films show whether the small white dots on a kick (38h-16bv) are still there: step through the
six frames from each kick.
