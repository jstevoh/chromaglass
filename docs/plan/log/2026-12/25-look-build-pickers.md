# 59-54: a look can be built from a blank plate

Ships: 59-54

The owner, 2026-12-24: "Users should be able to access everything for building their looks".
A built-in look is its settings plus five things written under its id that no control reached:
its dyes, its pour styles, its liquids, the dish's areas and the picture it opens on. A saved look
carried the first three as it found them and the last two only by being a copy (59-53). "New"
cleared the plate and kept the last look's dyes, pours and liquids.

They are five settings now (`lookDyes`, `lookPours`, `lookLiquids`, `lookAreas`, `lookOpening`,
`src/lib/lookBuild.ts`), short strings, empty by default, so every look made before plays as it
did. Settings, not more of a saved look's extras, because a setting already reaches a saved look's
file, a sequence's stage, the wall, the projector window, the plate's worker, Undo and the phone.
The plate takes them up at the lay, at a handover, at an adopt and once a frame for a picker turned
on a live plate (`src/engine/build.ts`), and never writes a built-in's tables. The opening picture
is named apart from the origin: only the lay, its dice, its angle and its dye level follow it.

Build a Look, on the settings sheet (Look), the phone's Looks sheet and the remote: dyes from the
palette, pour styles, the dish's liquids with counts, the areas put and dragged on a drawing of the
dish (liquid, part of the music, size, up to three dyes each), the opening picture, and the paper
colours, which had a picker already but only under Camera with Photograph on. "Lay the plate now"
lays the look again, since the picture and the pools are only seen at a lay. New now adopts a
blank look, so it starts on a fresh palette, drops, no liquids and no areas.

Measured by `npm run lookbuild`, on the CPU's lay: every built-in rebuilt from a blank look (an id
of its own, no origin, its dyes and its opening picture picked) lays its own plate cell for cell at
its dye level, 68 of 68; before, 0 of 68 could be (the same blank look with nothing picked lays
another plate on 68 of 68). Hand-made areas hold mean dye 1.96 to 2.04 where they were put against
0.025 outside them. No built-in table is written by any of it. `savedcopy` stays 68 of 68.

A review of the diff before the push found five faults, fixed here: the pickers read the look the
settings still match, which is none once a dial is turned, so the next tap wrote a one-item list
over the look's parts (they read the look on the plate now, and the remote is sent it as
`plateLookId`); Send to wall handed a built-in's dyes to the wall's adopt, which wrote them into
the built-in's tables; New after a look with hand-picked dyes kept that palette; a deck Go to the
back plate laid the next look's parts over the front's settings; and two quick taps on the remote
kept one, the settings coming back a round trip later. `lookbuild` holds the second, third and
fourth by number or by reading the site, 48 lines in all.

Not measured: what a device draws from these lays, the pickers under a real thumb, and the
remote's held taps over a real link. `npm run checks` is red on main for a lab part past its 18
minutes (lab49 20.9 min), not from this change.

## Found

- **59-54a** (S, Claude, open) the native Mac engine was not checked to take the five settings at
  its lay; a look built by hand may open there as its origin does.
- **59-54b** (S, Claude, open) a back plate with a look of its own reads its areas by id at the
  handover, so two plates showing the same built-in with different hand-made areas share the
  last one recorded.
- **59-54c** (S, Claude, open) the pickers show a saved look's own parts from the page's tables;
  with the plate in a worker a saved look applied there shows "none" for its own dyes until one is
  picked.
- **59-54d** (S, Claude, open) "Lay the plate now" is on the settings sheet only; the phone's
  Looks sheet and the remote say to save the look and Go to it.
- **59-54e** (S, Claude, open) on a sequencer stage change with a slow fade and no handover, the
  old look's hand-picked parts stay under the new look until the fade switches its strings.
