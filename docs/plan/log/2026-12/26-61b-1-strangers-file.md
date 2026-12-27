# 61b-1: a stranger's file cannot move the room or break the plate

Ships: 61b-1

The plan asked first whether putting on somebody's look moves the room. It does not: of 92 settings
that belong to the room, a look file moved none, by a press or on a new song. The other doors were
open. A sequence file's stages moved 90 of the 92, a set list's own controls 72, and a song show's
steps 76, the house dimmer among them. None of the 443 settings was held to its range in a sequence's
stages, nor in the looks and sequences a set list carries, and three of the ink title's dials had no
range at all.

`npm run strangerfile` gives every import (look, sequence, set list, liquid, song show) hostile files:
huge numbers, huge text, wrong types, unknown keys, markup in names, room settings. It was written
first, and 74 of its 128 rows failed. All five imports now open a file through one module,
`src/lib/strangerFile.ts`, so the next kind of file has one door to use.

A second reader then found ten ways the check could have stayed green on a fault: it never measured a
range against numbers written apart from the code, it counted a refusal as a pass, and it did not open
a set list's other shapes. It has 183 rows now, all passing in 25 s, with its limits written by hand in
`scripts/strangerlimits.mjs`. The protection was then broken on purpose 18 ways, and each one turns at
least one row red. The new rows found two more faults, both fixed here:

- A saved copy of The Light Show Night lost its opening move. A stage's pacing moments came back in the
  app's order, and the first one is the stage's opening. They keep the file's order now.
- The looks a song show carries were put on without being read at the door, and a song pointed at the old
  id when a carried look was given a new one.

What a person notices: a file over 8 MB or of the wrong kind is refused with the reason, a sequence or
set list from somebody else leaves the house dimmer, how sound is heard, the Mixer and the logo alone,
and the Songs panel says what a song show's file left out. A sequence may still set its own pacing and
following the song, since those are what a sequence is. The phone uses the same readers and panels.

## Found
- **61b-6** (S, open): three more files are still read whole and unguarded: the MIDI map (`useMidi.ts`), the lens file (`LensDesigner.tsx`) and the whole-show backup (`showKit.ts`). The backup is meant to move the room, so it needs only the size, the ranges and the names.
- **61b-7** (S, open): a sequence file drops room settings from its stages without saying so, because `SequenceFile` has nowhere to put the words. The set list and the song show say it.
- **61b-8** (S, open): a look or sequence whose id matches one of yours replaces it without asking. That is right for the same file opened twice and wrong for a stranger's; `made` (61b-3) can tell the two apart.

## Notes
- **61b-3**: the set list and the song show pass a small plain-text `made` block through as written (`madeAsWritten` in `strangerFile.ts`); replace it with the real reader. Read `made` and refuse `lock` after `openFile`, in each of the five readers.
- **61b-2**: the lengths and counts to write down are the constants at the top of `strangerFile.ts`. The Fillmore East look's Sunburst stage asks a dye budget of 1.3 where the dial stops at 1.2: a file's range goes to 1.3, so the shipped look is kept, and the dial was not moved.
