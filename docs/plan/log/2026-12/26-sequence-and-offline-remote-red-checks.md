# Red checks for a sequence that drops settings in silence, and a phone remote that takes presses with no show up
Ships: none

Two checks that fail today, each with its red lines named, so the fixes can be built without a Mac. No
app code changes. Each was turned green once by a trial fix, which was then taken back.

- `npm run build && npm run sequencetold`: a shared sequence whose stage asks for the dimmer or the front
  row loads without them and says nothing, at a desk's size, at a phone's, and when a set list carries it.
- `npm run offlineremote`: with the last show page closed the remote says Offline, yet 59 controls in Build
  a look, the cut gels, the slit-scan, the video loop and the video signal can still be used, and so can 32
  in the mixer, 14 on the song score and Logo hold. With a `fieldset` around them all four read 0, and
  all of them come back when the show does.

The first `offlineremote` closed one of two displays before the last one, and in about one run of three the
phone's song score had gone with it, which failed the score's own line. The two-display line now runs last
and reads Controls only.

## Found
- **54r-6j** (S, new): with two show pages up, closing one can take the song score off the phone's Songs
  page though the song still plays on the other. Seen in 2 runs of 5 in software, not traced.
- **61b-7a** (S, new): the assistant's import of a sequence (`src/app/editNow.ts`) drops the same settings
  and answers with only the name and the stages. No check covers it.

## Notes
- **61b-7**: check written, `npm run sequencetold -- --owed=desk,phone,carried`. The reader has to hand its
  complaints up, so `src/lib/README.md` changes with it.
- **54r-6i**: check written, `npm run offlineremote -- --owed=looks,mixer,hold,score`. Logo hold
  (`src/components/phone/PhoneInkTitle.tsx`) has the same fault and is in it.
- **54r-6h**: the check it owed is the same script: Offline said, Draw unlinked with no picture, and one of
  two displays closing leaves the phone linked.
