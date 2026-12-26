# The projector's mode changed under a fed wall: a check that does it (2026-12-25)
Ships: none

**13-native-1h-2l** had its rule (a fed wall whose screen changed size asks the plate for a
stage of the new size) and known answers for it, but nobody had read it on a screen that really
changed. The need waited on a script tool the Mac was thought not to have.
`check-projector-menu`, which the Projector menu's own check uses, already takes a mode, so no
Swift was needed. `CHROMAGLASS_WALL=1 npm run macshell -- --modechange`
(`scripts/macshell-modechange.mjs`) opens the wall fed by the helper's plate, changes the
outside screen to another size and back, and to half its clock and back where it lists that.
After each change it holds the wall's size and clock, the surfaces and the engine's canvas to the
new mode within five seconds, the picture to four fifths of the light it had, the rate to four
fifths of what it was (or of what the new clock allows; a picture bigger than the one it was
timed on only to being live) and the wall and the helper to no new error; at the end, the screen
to being put back exactly.
A review before any Mac ran it found seven holes, all closed: one ask for a picture read a lit
wall as dark or answered with one from before the change; a canvas stuck at 1080p passed for one
that followed to 1440p; a picture in one corner of the wall passed as lit; the wall's clock was
not read, so the 30 Hz step had nothing to follow; the helper's own errors were not seen; a page
that died mid-change did not say the projector may be left changed; a 1080p projector going up to
4K was held to the smaller picture's rate.
65 known answers run in `npm run macshell -- --core`, each fault red on its own lines.

**The first real screen** (2026-12-25, 2:02 PM Pacific, the owner's Air with a 3840 x 2160 60 Hz
screen, un-mirrored for the run): 639 of 648 lines of the whole macshell run green, nine red, all
in this reading. macOS took all four changes in 0.3 to 0.8 s; the wall, its surfaces and its
clock followed each in 0.4 to 0.8 s; the picture was fully lit at every step's end; no GPU
error; the screen was put back exactly. What was red: the engine's canvas was half the wall each
way in every state, before the first change too (1920 x 1080 under the 4K wall, 960 x 540 under
1080p), five lines; and four "lit" lines, all because the check timed the light only once the
canvas had fitted, one of them also on rate (36.1 new frames a second where 37.4 was the bar,
back at 60 Hz). The light is now timed without waiting for the canvas, which stays red on its
own line; no bar moved. The changed check has not been run on a Mac again.

## Found
- **13-native-1h-2o** (S, Claude, open) on the Air the engine draws half the wall each way, 960 x
  540 under a 1080p wall as well as 1920 x 1080 under a 4K one. Half is the lowest share the stage's
  ladder has (`stageLadder` in `src/lib/platform.ts`), and `src/engine/README.md` says a new
  ladder keeps the rung it was on, so a wall that shrinks from 4K to 1080p would start at a
  quarter of its pixels although it has four times less to draw. That is read from the code, not
  measured: nobody has read the governor's rung in this run. To do: print the rung beside the
  canvas in the reading, time how long the 1080p wall takes to climb, and if it does not, open a
  changed stage at the share its own size allows. The Air's 4K rate itself is 13-native-1u-f.

## Notes
- **13-native-1h-2l** The reading on the show Mac is owed; its need now names the one command.
  Read once on the Air (above): the wall follows a changed mode; the canvas follows it at half size.
- **13-native-1h-2m** Nothing left to build here: the laptop's ladder was fixed with PR 2166
  (`npm run rungsreturn`). The new check also writes down, with no bar, what the laptop's plate
  shows of its refreshes and the size it draws into for 45 seconds after the wall closes, which
  is step 3 of `13-native-1h-2n-mbp.md` except the engine's canvas. On the Air,
  after the 4K wall closed, the laptop's plate showed 25, 24, 15, 20 and 48 of 60 in the first
  five seconds and 56 to 61 for the other forty, so there it is about five seconds and not forty.
