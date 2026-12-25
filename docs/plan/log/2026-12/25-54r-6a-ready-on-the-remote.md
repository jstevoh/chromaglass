# 54r-6a: the phone remote gets the Ready list, and a controller pad gets Stand By

Ships: 54r-6a, 54r-6b, 54r-6d, 54r-0c-2a

The owner drives the 12-30 rehearsal from a phone and a controller, and four things from the last
two days had not reached them.

**The Ready list on the remote controller page (54r-6a).** The list is worked out from what the
show's own machine reads (the wall window's fill, the wake lock, the offline copy), so the remote
cannot work it out: the show does, and sends the finished report as `RemoteState.ready`. It is
worked out only while a remote is reading the whole state (`src/app/readyReport.ts`,
`src/components/ReadyForRemote.tsx`), so a show with no remote samples nothing extra. The remote
draws it at the top of Controls with the same component the desk uses (`src/components/ReadyList.tsx`),
so the two cannot word a line differently. An older show that sends no report draws no card. The card goes when the show's page
closes or the remote's own link drops, and comes back with the next thing the show says: the first
version left its green lines standing over a closed laptop, because the remote's link is to the relay
and stays up. The relay now tells the remotes how many show pages are left (`displays`).

**Ready on a shipped tab (54r-6b).** First on Setup's deck, before Simulation and the phone's code.
A saved tab layout is not changed; putting the tabs back as they shipped brings it in.

**A controller that is unplugged (54r-6d).** `MidiNow.input` said `all` for it, which is also what
it says when no controller was chosen. `MidiNow.inputGone` tells them apart, for the remote, the
assistant and the Ready list alike (and only once MIDI is open: before that the browser lists no ports,
so every chosen controller would read as pulled out); the list's private `midiChosenGone()` is gone.

**Stand By on a pad (54r-0c-2a).** A MIDI action beside Blackout: one press puts the card up, the
next takes it down, the pad is lit while it is up, and it cannot be put on a beat.

**The ambient TV line on the Air (54r-0c-2c), read but not closed.** 22 drawn and 30 turned away of
120 offers left 68 that the line did not count. The draw gate has a third answer in the native app:
it holds an offer while the GPU has two frames to finish (13-native-1c), and counts those apart.
Through the real gate, frames of 40 ms on the GPU give 25 drawn, 25 turned away and 70 held, and
45 ms gives 22, 23 and 75; the same frames with that hold off give 60 and 60. The Air's plate has
been read at 38 ms before (`npm run ahead`). So the cap itself was not at fault, and the line asks
for 45 turned away from a Mac too slow to be turned away that often. The line now prints the count
held. Its bar is unchanged.

Before and after, the new lines run on the old code first: `remotedelta` 37 of 43, then 43;
`desklayout` 78 of 79, then 79; `assistant` one failed, then none; `remotesongs` 29 of 31,
then 31, with the list, the wall line turning with the test pattern, the list going with the show, and
a pad's Stand By read on the show's own page; `apcdecks` 18 with a learned Stand By button's lamp.

## Found

- **54r-0c-2c** (open, S): cause above, by the arithmetic; the reading that confirms it is
  `docs/plan/needs/54r-0c-2c-ambient-on-the-air.md`, and then the bar is the owner's question.
- **54r-0c-2d** (new, S): at 1280×800 the plate drops 36 px on Setup and is 36 px shorter than on
  Perform (356,222 550×234 against 356,186 550×270), so it jumps when the tab is changed. By
  reading, not by bisecting: the Stand by button (54r-0c-2) made Setup's plate bar one button too
  wide for one row there, and it wraps. `npm run layout` is red on it, 107/108, on main as well as here, with the same numbers;
  layout runs only in the nightly sweep, so that change's own checks could not say so.
- **54r-6h** (new, S): with the show's page closed the remote's header still says it is linked, and the
  rest of the page keeps its last values. The relay's `displays` count is there to read; only the Ready
  card reads it so far.
- **54r-0c-2e** (new, S): a second press of Stand By inside the moment the card takes to start asks for
  it up again rather than down, because "up" is read once the card is playing. By reading, not
  reproduced; a third press puts it right.

## Notes

- **54r-6f**: `remotesongs` now drives the list on a live page (seven lines, and the wall's line
  turning with the test pattern), through the remote. The silent ear is still not planted.
- **54r-6** on the rig: the same reading covers the remote's card, which is the desk's report.
