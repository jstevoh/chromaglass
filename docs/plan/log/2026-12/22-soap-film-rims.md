# 59-2: bead rims hold still under a beat, on Soap Film and five more looks

Ships: none

Judging round two of the duels, the owner asked why the bubble rims "go light and dark constantly"
and twice more called the blinking distracting. A bead's rim is drawn at twice Oil Beads
(`wgsl/plate/bubblesDrops.ts`), and Soap Film had a sound cord from the music's level to Oil Beads,
so every rim on the plate went dark on each beat and pale between, together. On film with the
120 bpm test band, the tracked rims of one take pulsed at 2.0 Hz with a mean correlation of 0.96;
with the cord off, no 2 Hz pulse and 0.09.

Five more built-in looks had the same kind of cord (Galaxy on the level; Fractal Dream, Neon Coral
Reef, Stardust Collapse and Crowd Plate on the hats). All six cords are gone, and each look's Oil
Beads rests where its cord held the rims on average. `npm run musiccords` line 9, a synthetic
120 bpm beat through the real ear and patch bay, the rims' swing a beat (their mean darkness):

| Look | Before | After |
|---|---|---|
| Soap Film | 0.400 (0.545) | 0 (0.560) |
| Galaxy | 0.500 (0.591) | 0 (0.590) |
| Crowd Plate | 0.500 (0.582) | 0 (0.580) |
| Fractal Dream | 0.400 (0.776) | 0 (0.780) |
| Neon Coral Reef | 0.400 (0.764) | 0 (0.760) |
| Stardust Collapse | 0.400 (0.764) | 0 (0.760) |

Two of them would have been left with one quick answer to the music where `npm run soundpatch`
asks for two, so Soap Film's level now pulls its soap a little (Soap Bursts +0.05 of its travel) and
Crowd Plate's high notes curl its wash (Vorticity, 0.1).

Only Soap Film was filmed before and after; the other five are measured by the cord, not by eye.

## Notes

- **59-2** Round two is judged: the version with Plate Rock and Slosh won every pair it was in.
  Round three starts from it.
