# 14ae-4: check that Sound's source shows on the header dot and Record's Sound switch
Need: check
Item: 14ae-4
Waits: automated regression coverage for `14ae-4`
Added: 2026-12-22

`npm run record` checks that `RecordPanel`, `DeskHeader`, and `PhoneStage` keep the
one Record button and `record-audio-toggle`, and `npm run switches` checks the
switch's state and lift ratio, but no check yet asserts that selecting a sound source
updates the words on:

1. `dot-sound` on the desk (`Sound: Band`, `Sound: Mic`, etc., and `title` naming
   the source/input/file).
2. `record-audio-toggle`'s heading, description, and `aria-label` in `RecordPanel`,
   plus the recording status line (`with sound: <source>`).
3. `phone-record-audio-toggle`'s heading, description, and `aria-label` in
   `PhoneRecordExtras`.
4. `soundSourceShort` / `soundSourceWords` in `src/app/soundNow.ts` for every
   `AudioSource` on web and desktop (`Tab` vs `System`, `Mic (<input>)`,
   `File (<name>)`).
