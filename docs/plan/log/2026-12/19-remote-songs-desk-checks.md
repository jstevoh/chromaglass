# The check lines 8e-1, 28h-5, 28h-11 and 28j-5 owed

Ships: none

**28j-5 checked.** `npm run desk` now drives one-second fades (30 ticks) over every ordered pair of different routes (56 pairs, on `classic`) and holds that the `rotationFade` weights move at most 1.5/N a tick (biggest 0.0499, none → volume), that the rotation they give moves under 0.006 a tick (0.00349), that both routes are carried part-way through, that the ends are exact with no `rotationFade` left, and that `house.ts` still reads the blend. A control fade that switches at the middle measures 1.000 and 0.07000. desk 54 of 54; shown red (51 of 54) with `lookFade.ts` switching at 0.5.

**8e-1, 28h-5 and 28h-11 checked.** A new `npm run remotesongs` (scripts/remotesongs.mjs) opens the display with three songs stored (map and fingerprint in IndexedDB) and a show each, and two phones on the remote link. It holds that the wall test is not a beat's to fire; that the phone's Wall test puts the test pattern up and takes it down, read back from the wall the display publishes; that the same action from MIDI's list toggles it too; that the phone draws the played song's score (4 of 4 sections); that its nudge moves the display's clock and its reset takes it out; that a cue pinned on the chorus lands in that song's show and no other, and its × takes it out; and that "Hear it again", on the desk and on the phone, forgets only that song's map and fingerprint. 16 of 16. Each line shown red on a broken build: the wall-test case gone from `runAction` (MIDI line) and from the remote's handler (phone line), `wall-test` beat-triggerable, the `song-score` handler a no-op (nudge, reset, pin, cue lines), the score unmounted (draw line), `forgetSongMemory` a no-op (both forget lines) and clearing every song (both keep lines).

## Found
- **8e-1**: the phone's Wall test and MIDI's `wall-test` reach the display by two separate paths (`useRemote` → `toggleWallTest`, and `runAction`); a break in one leaves the other working, so each has its own line.
- **28j-5**: every preset sets `audioMappings.rotation` to `none`, so a rotation change in a show comes only from a saved look or Lucky's `randomFeature`; the desk line therefore fades between routes on one look rather than between presets.
- **28j-5**: `sanitizePatch` drops `rotationFade`, so the fade's ticks reach the plate only through `setSettings`; a fade sent as a patch would lose its blend. The desk line reads the weights, not the plate: `docs/plan/needs/28j-5-rotation-fade-plate.md` owes a GPU check of the plate turn across a bass → none Go.

## Notes
- **8e-1, 28h-5, 28h-11**: the checks they were owed are written; `docs/plan/needs/8e-1-28h-5-remote-check.md` and `28h-11-hearagain-check.md` removed. `npm run remotesongs` is not in `scripts/checks.json` yet (#1651 holds it): `docs/plan/needs/8e-1-28h-11-remotesongs-register.md`.
- **28j-5**: the check it was owed is written (desk); `docs/plan/needs/28j-5-audio-mappings-desk-check.md` removed; the plate reading it cannot take is the new `28j-5-rotation-fade-plate.md`.
