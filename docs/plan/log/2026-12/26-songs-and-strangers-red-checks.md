# Red checks for songs lost in silence, and for the last three files a stranger can hand over
Ships: none

Three checks that fail today, each with its red lines named, so the fixes can be built without a Mac. No
app code changes. Each check was turned green once by a trial fix, which was then taken back.

- `npm run backupsongs`: Back Up Everything with the song memory refused whole, or one of its four stores
  refused, makes a file short of songs or of what was learnt about them and says nothing, on the phone
  and on the desk. The readable stores must stay in the file.
- `npm run handovertold` (after `npm run build`): the new Mac app's first start with two songs of five
  refused says so only to the console.
- `npm run strangerrest`: a MIDI map, a lens file and a whole-show backup. A map of 31,001 controls opens,
  a name of 200,000 letters comes through, a voice count of a billion is kept, a lens file says 5,000
  lines, and a backup asks a question
  200,149 letters or 203 lines long. Only a bad control may go: the good one beside it has to stay, since a
  saved rig is read by the same reader.

The first `strangerrest` asked a backup to be refused past eight million letters, as the shared files are.
Five minutes of song map is about 100,000 letters, so a hundred songs would have been turned away. It now
holds a backup of two hundred songs (20.2 million letters) open, and the first trial fix, which used the
shared files' door as it is, failed that line.

## Found
- **54n-2j** (S, new): a hand-over that is refused whole (a kit from a newer version, or one that cannot be
  read) is also only said to the console: the new app starts empty with no word why. Read in
  `src/lib/handoverKit.ts`, not measured.

## Notes
- **54n-2h**: check written, `npm run backupsongs -- --owed=phone,desk`. `getAll…` in `musicDb.ts` must go
  on answering an empty list to its other callers.
- **54n-2i**: check written, `npm run handovertold -- --owed=told,prints`. A box, or words that stay five
  seconds after the page starts again, both pass.
- **61b-6**: check written, `npm run strangerrest -- --owed=doors,counts,text,targets,lens,backup`. A
  backup needs a size limit of its own, well past the shared files' eight million letters.
- **54n-2g**: already fixed and held by `npm run restoresongs` ("the phone holds the page on a short
  restore until it is read"). It can be marked done.
