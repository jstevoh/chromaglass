# Red checks for the back plate's dye lost in every bubble, and a bubble at the rim whose liquid weighs nothing
Ships: none

Two checks that fail today, each with its red lines named, so the fixes can be built without a Mac. No
app code changes. Each was turned green once by a trial fix, which was then taken back.

- `npm run bubbleback`: a clear bubble in the front plate over a dyed back plate comes out white. Its
  window lets by 0.96, 0.96, 0.96 of the lamp where the back's dye makes it 0.10, 0.47, 0.73, and the
  close-up camera reads 0.76, 0.91, 0.93 for 0.13, 0.59, 0.88. The dye's edge lies under the middle of the
  bubble and each half is read by itself, so painting the window one flat color would fail too. What is right is read from the front dish
  drawn alone in the same liquid, times the back's dye, so no law of the plate's is copied into the check.
  Two Projectors already does this right, and is held.
- `npm run rimvent`: a bubble that opens at the dish's edge empties at its steady speed from the first
  step. In the first 7, 15 and 30 ms it has to run at 0.39, 0.63 and 0.86 of it (T = 14.9 ms, from
  the liquid's own density, gap and viscosity); it runs at 1.00 throughout. In water the pocket is half gone in
  2.3 ms where the liquid's weight makes it 39. Bubble Wobble does nothing there. At
  the show's sixtieth of a second the climb is over within a frame in a thick oil, and there a plain Euler
  step rings and grows the pocket: a line holds that as well.

`bubblephysics` measures the steady speed at which a pocket at the rim empties, with a bubble field whose
Bubble Wobble stood at nature's weight. That line passed only because the weight was missing, and the trial fix
turned it red. It now sets the dial to 0, where the steady law is the whole law; its bars are the same.

## Notes
- **38h-16cg**: check written, `npm run bubbleback -- --owed=stack,close`. A trial fix multiplied the back's
  light into the bubble's window and into what is seen through its film (`src/gpu/wgsl/plate/layer1.ts`,
  `plate/bubblesDrops.ts`, `projectors.ts`) and gave 7 of 7.
- **38h-16bc**: check written, `npm run rimvent -- --owed=start,water,dial,frames`. A trial fix in
  `src/lib/bubbleStep.ts` gave 6 of 6: the pocket keeps its own venting speed, which climbs exactly
  exponentially in the step, and the liquid it hands on when it is gone carries that speed and not the steady one.
  Two traps: the climb runs from the opening and not from the bubble's `age`, and `half()` in
  `src/lib/bubbles.ts` copies a bubble's fields by name, so a split pocket would lose a new one (no line covers it).
