# 19ak-97: the plate before the lamp builds again, and a pull request says when it stops
Ships: 19ak-97

`npm run lampzero` compares every look at Lamp Ground 0 with a second lab, today's shader with the lamp's
lines taken out by matching their text (`scripts/lampcontrol.mjs`). That second lab had not built since
2026-12-25. Found by building it from each commit's sources:

| commit | the control |
|---|---|
| before #2347 | builds |
| #2347, Bubble Glow (12-25) | throws: a new lamp line, the light a rim throws beside its bubble, had no edit |
| #2408, milk and ring light (12-26) | throws on three: that one, the front plate's `onGround` now `onMilkyGround`, the decode's guard with a bubble's half added |
| #2435 (12-26) | the same three; it added none |

#2408 also brought a second lamp line with no edit, the dye's veil, which the first miss hid.

- **The control takes every lamp line out again**, and from every shader file. It only ever read
  `src/gpu/wgsl/plate/`; six files beside it had grown lamp lines since (a bubble's window, its wall in the closeup,
  Dark Field's wall, a glint's filter, the interface's decode, a ferrofluid drop's ground), and those stood in
  both labs, where a fault in one could not show. The three composites' own lines go too: no read is left anywhere.
- **It fails at once.** lampzero builds the control before it draws, in a quarter of a second instead of after
  seven minutes, and one error names every miss in a file.
- **`npm run lampcontrol`**, new, in the logic part, so every pull request runs it in under a second: each edit finds its line in
  all 150 shader files, the bundle builds, what is left has its brackets in pairs and calls nothing that was taken out, a lamp line planted in each of 149 files is refused, and each of
  the 31 reads there are today, respelled, is refused (28) or goes with the block it is in (3).

lampzero then ran whole in a cloud session, its limits as they were: 4 of 4 in 14 min 24 s, 68 looks at Lamp
Ground 0 byte for byte the plate before the lamp, none different; the control's bundle names the lamp once
(a name in `displayLean.ts`, not a shader read) against the plain lab's 32. Nothing was wrong with the app in the day it could not ask.

## Found
- **19ak-97** (S, done): this change.
- **19ak-98** (M): lampzero draws no bubble, no closeup, no oil and no ferrofluid (`scripts/lampzero.mjs`, `draw`
  hands over a back plate and its turn, nothing else), so "every look at Lamp Ground 0 is the plate before the lamp" is asked of
  dye alone. The lamp lines of the bubble's window and wall, the closeup, Dark Field's wall, a body liquid and a
  ferrofluid drop are taken out of the control and never compared. Give it a plate with bubbles and a closeup for
  a few looks, and see its time: it is already twelve minutes.

## Notes
- **38h-16ap**, **38h-16s**: their lamp lines now have their edits in the control.
