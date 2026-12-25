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
64 known answers run in `npm run macshell -- --core`, each fault red on its own lines.

## Notes
- **13-native-1h-2l** The reading on the show Mac is owed; its need now names the one command.
- **13-native-1h-2m** Nothing left to build here: the laptop's ladder was fixed with PR 2166
  (`npm run rungsreturn`). The new check also writes down, with no bar, what the laptop's plate
  shows of its refreshes and the size it draws into for 45 seconds after the wall closes, which
  is step 3 of `13-native-1h-2n-mbp.md` except the engine's canvas.
