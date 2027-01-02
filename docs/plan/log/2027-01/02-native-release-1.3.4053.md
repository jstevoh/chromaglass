# 13-train-1: native Mac app 1.3.4053, and the website's Stable channel with it

Ships: none

**13-train-1.** Native only. 1.3.4053, built from `15f15661` (`desktop.yml`, `native_release` with
`hold_feed`), waited as a draft while it was checked, then went live by `promote=1.3.4053` on
2027-01-02 at 11:23 AM Pacific. Stable went to the same commit by `deploy.yml` at 11:26 AM. Both come
from `58ea5c29` (1.3.4038), 109 commits back. The owner asked for it that morning: finish the work in
hand, then release.

What was read before the promote:

- **Packing**: 38 lines ok, 0 FAIL, the packed helper's picture lit. Its `dawn.node` is the repaired one
  (`6C068DD2…`), so the long launches of 13-native-9e were not run again. The feed is the public one.
- **The packed app on the MacBook Pro**: signature, notarization, staple and version; it opened to a look
  at 60 frames a second and quit clean. That Mac was signed in already, so the sign-in screen was not seen.
- **The soak's own question** (#2803), on the debug app with the Metal plate and `?debug`: 6,731 frames in
  118 seconds, 86.8 and 93.1 frames a second (bar 54), and the helper's debug report is 0.26 MB where
  it was 100.9. The run's verdict was FAIL, because the window was minimised by hand at 1:55; the frames and the
  sound line before that passed. It was not repeated.
- **Clear**, web build of the same commit: Cyberpunk Neon 0.328 to 0.000, Acid Trip 0.293 to 0.019, with
  its oil beads gone this time.
- **The full sweep** (run 53332804660, no Mac shards): 51 red, 42 of them standing, 9 new, 8 cleared. None
  held the release. Three of the nine passed when run again in the cloud at the same commit: `intro` 16 of
  16, `handovertold` 8 of 8, `live` 51 of 51. `bubbleair` reads 1.020 against 1.02 (38h-16cn-3). The
  other five are under Found.

Thirty-second films, one take each, from the web build on the MacBook Pro:

| | mean brightness | near black |
|---|---|---|
| Ferro Paint | 0.304 | 37.9% |
| Magnet Garden | 0.428 | 20.4% |
| Glow Ink | 0.088 | 74.5% |
| Embers | 0.077 | 68.5% |
| Living Silk | 0.151 | 46.4% |
| Polymer Whip | 0.614 | 0.0% |
| Star in a Jar | 0.181 | 5.7% |
| Oobleck Drop | 0.262 | 0.0% |
| Night Rings | 0.061 | 81.1% |
| Edge Light | 0.0037 | 98.7% |

The last four film badly and the release says so (see Found).

What was not read: the sign-in screen, an installed copy taking the update, and a three-hour run on the
Metal plate (54r-1n-u, held for a 90 W charger). The way back is `promote=1.3.4038` for the app and
`promote=58ea5c29fda299621389d7db2db899eddf5e1420` for Stable.

Read after the promote, from outside with no sign-in: both feeds name 1.3.4053, the zip and the dmg have
the checksums the draft had, and chromaglass.art's `version.json` says `15f15661`, channel stable.

## Found
- **13-train-13** (S, open, looks): four looks do not film as they should, one take each, cause not looked
  for. Edge Light is black but for a trace, with no oil rims (62-4). Night Rings' ring middles fill with blocky blue patches
  (62-5). Oobleck Drop is a haze in which no hole is seen to open. Star in a Jar works, but its bubbles
  read as white scratches (34a-22).
- **13-train-14** (S, open): `npm run logoreveal`'s line "a MIDI pad can be taught Reveal Logo, and a
  fader Logo Hold" is red because it looks for the fader in `src/lib/midi.ts`, and the list moved to
  `src/lib/midiLearnable.ts:323`. The fader is there. Both Logo parts of the sweep are red for it.
- **13-train-15** (S, open): `npm run opening` is red for Night Rings, which lays no dye of its own by design and
  is missing from the check's list of such looks.
- **13-train-16** (S, open): three reds of the sweep that are likely the check's own timing, read from their
  logs and not proven: the effects' passes in the GPU total came in 10 frames of the 12 asked for, the
  phone's GPU readout is compared with a panel that reads at another second, and `closeupdepth` line 4 finds
  two pixels darker on a Mac.

## Notes
- **50c-7d-4d**: `npm run eargc` reads 820 bytes a frame for the frame clocks against its 800, twice, at
  `15f15661`. Small and repeatable, so something was added to the frame.
- **62-4**, **62-5**: both looks have now been filmed on the MacBook Pro at `15f15661` (figures above); the
  films their needs files ask for should wait for the repairs.
