# 19ak-66: the Mac-shard reds first seen at deploy 1772

Ships: 19ak-66, 19ak-66a, 19ak-66b, 19ak-66c

Deploy 1772 (708aed1) was the first in days whose Mac shards finished, so every red on it was
dated with `npm run culprit -- --check '<name>' --back <n>` (per Mac where the runner changed)
before anything was fixed. Three were new breaks and are fixed here; the rest were already red
on every read that finished before 1772 and are filed below with owners.

## Found

- **19ak-66** (M, Claude, shipped): the Mac-shard reds first seen at deploy 1772, each dated by
  `npm run culprit` on its own Mac; the three new breaks fixed (66a-c), the old ones filed (66d-h).
- **19ak-66a** (S, Claude, shipped) take.mjs (plate, red since 1784): #1696's No sound chip (55-4) takes the grey
  Sound dot's place, and at the check's 1440 px window the header now folds to level 2 the
  moment T adds the Rec dot (1600 px stays at level 1). Folded, the Rec dot lives only in the
  Status list, so the check's first read of it timed out. The check now reads the dot where
  the header put it (bar, or the Status list opened and closed again) and asks "stopped" of
  both places. The empty-take note, a 4 s toast, is now waited for from the moment of the
  stop rather than after the header reads. Cloud: 9/9 (was a timeout on its first read).
- **19ak-66b** (S, Claude, shipped by #1694) enginehelper.mjs (fifth, red on both Macs since #1684 added it): its clock
  control asked the 40-frame run's clock for 4x the 6-frame run's whole, start included, about
  3.8 at a steady step and never met (Macs: held 0.0059, bare 0.0118, run on 0.0453). This PR
  first fixed it by counting from the held clock; while it waited, #1694 (13-native-6b-8)
  rewrote the same line on main to read how far the clock gets from the steps (forty-frame
  clock at least 0.8 of the six-frame run's time a step, over at least twice its steps). When
  main was brought in (2026-12-20) main's line was kept whole and this PR no longer touches
  enginehelper.mjs.
- **19ak-66c** (S, Claude, shipped) lenstypes.mjs 38q-1 control (open, red on every Mac read since #1655 moved its
  Classic render to Light Classic; first red 1743 at #1641): under Light Classic the 8-tap
  bloom wraps the colour in pow 2.2 and back, and Metal's pow does not round-trip to the bit,
  so a dim slide with no glow at all came back a level off on the Macs (SwiftShader exact).
  camera.ts now leaves a pixel alone when no light past the knee reached it. No bar moved;
  the check's line now prints the moved fraction itself. Cloud: unchanged picture by
  construction (SwiftShader's round trip is exact).

Old reds, red on every finished Mac read back to the dates given (not new at 1772):

- **19ak-66d** (M, Claude, physics lane, open) plate shard: airblow (ferrofluid +27.49% against colour
  +12.79% under wind), airlens (close-up 1.07 through the small bubble's wall), forces (Hold
  Apart aspect 2.500 → 2.493), surface ((f) disc moved −0.264 against 0.288), all red on every
  read back to deploy 1650 (12-14) on both Macs. Each needs its own look at whether the bar or
  the Mac's arithmetic moved; none is a regression from the 12-17 merges.
- **19ak-66e** (S, Claude, open) fifth grating: worst channel 88.9% against < 75%, every read back to 1650.
- **19ak-66f** (S, Claude, with AG's #1612 lens/camera, open) fifth filmhold: "hold makes and loses no
  oil" 9377.2 → 9042.4, red since 1682 (12-15); culprit ranks #1611 (capFace) and #1612.
- **19ak-66g** (S, Claude, open) open grainedge: crashes "foam-light: too few edge and body pixels to
  measure" (grainedge.mjs:134) on every read back to 1620 (12-13): the foam-light picture
  changed under it, the check needs a frame with foam in it again.
- **19ak-66h** (S, AG lane, open) open classicdish: "water away from rims flat dyed water (38w-17)",
  seed 1 spread 28.25; flips (red 2 of 15 before 1718), first red run of reds at 1718
  (acb119b), suspects #1633 and #1632 (AG's lighting and oil files).
- **19ak-64h** (owner's call, open) Show shard's worker lines ("frame on its own thread" on the Air since 1708, "engine in its
  web worker" on the MBP since 1710): timing bars, already the owner's call in
  needs/19ak-64h-worker-lateness-bar.md.
- **19ak-65d** (owned, open) lavacycle on the MBP (last green 1776, red from 1800) flips; may be the same cause as
  19ak-65d (canvas loop and Lava Lamp, owned). tools.mjs flips on the MBP: note only.
- **55-4** (AG lane, open): at a 1440 px desk the Rec clock now hides behind Status while recording,
  since the No sound chip widened the header's right side. A recording light should stay in
  view; worth a look when 55-4 is next touched.
- **19ak-66i** (S, Claude, open) in a cloud session on main of 12-20 a plain reload of the app
  takes 50-59 s to reach commit (scratch probe, two reloads of a settled classic plate, no take
  made), so take.mjs now passes its first 4 lines in cloud and stops at its 30 s reload. The
  12-18 cloud run of the same check reloaded inside 30 s, so something merged since slows the
  old page's leaving in software WebGPU. Find what holds the page on unload before giving the
  reload more time; the Mac's plate shard is take's home and its read decides.

## Notes

- **19ak-64h** already holds the worker-lateness question; nothing here moved those bars.
- **19ak-66** Mac readings of the three fixes are in needs/19ak-66-fixes-air.md and -mbp.md, read from this
  PR's main deploy if its Mac shards finish first.
