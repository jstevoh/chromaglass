# 57-34: the looks land on the song's important beats, and three have a hand on the off-beat

Ships: 57-34

57-33 gave the plate an ear for where a song's weight falls (three in a one-drop, the one in rock, the first of three in a waltz), and no look used it: Accent the One was at 0 in all but Bass Drop, so a look still pressed on every kick alike.

What changed:

- **Fourteen looks open with Accent the One on** (`src/presetsAccent.ts`), and Pop Mandala and Fizz have their parents'. Not all, and not all the same: The Crowd Plate stamps at 0.8, Classic is at 0.5 so it is never asleep on a song the ear has wrong, Soap Film leans at 0.4. The foams, the owner's own looks and every look with no press are left even.
- **The press that is a cord follows it too.** Classic, Pop Mandala, Moire Star and Moire Waves press through a palm on the kick, which never read the setting. `accentOf` (`src/lib/areaCords.ts`) weighs that palm as Beat Squeeze's press is weighed; at 0 it is the press it was, to the last bit.
- **The off-beat is a source.** `src/lib/offbeat.ts` hears what answers the weight: a reggae chop on two and four, a waltz's two and three, a rock song's snare. It is `offbeatHit`, "Off-beat hit (the chop)", for any patch or area cord on the desk or the phone. It says nothing until the bar is known, and never lands on the weight. A half bar the low end strikes as hard as the weight is not an off-beat.
- **Three looks have a second hand on it**, each in a place the kick has no hand, never the whole picture: a needle through Milk Marbling's low spot, a paddle in Moire Garden's, a fingertip over Velvet Underground's syrup.

Measured on songs made in the repository:

| | before | after |
|---|---|---|
| the palm on Classic in a one-drop, its heavy three / the bass notes taken for kicks | even | full / half |
| the palm on Classic in rock: the one, three (thousandths of the gap's push) | 4.0, 4.2 | 4.5, 2.9 |
| off-beat hits on the style's own places, 9 styles on a click and drifting | none told | every one, the latest 84 ms behind |
| a hand on the snare instead (the control), one-drop | lands on the weight in every bar | |

`npm run accentlooks` (new, 54 lines, five seconds) plays the looks a one-drop, a waltz and a rock song through the app's own ear and hands. `npm run barweight` holds the off-beat, 169 lines. `npm run kickpalm` strikes the off-beat's palm too. `npm run downbeat` holds the order in the app: the hits hear the bar after the grid has.

Tried and left: Poster, 1969 and Red Cabbage had the off-beat hand first. Each answers the music in three ways already, and `npm run soundpatch` holds a look to three, so the hand went to looks with room.

## Found

- **57-42** (S, open): in the made one-drop the kick ear hears 3 of 15 main drums too softly to open a palm's gate (0.3), and takes many bass notes for kicks (85 in 22 bars). The weight halves the bass notes' presses, but the missed threes are missed. `src/lib/pulseEar.ts`, with `scripts/rhythmstyles.mjs`' one-drop as the case.
- **57-43** (S, open): Cut Gels opens with Sound Drive at 0, so of its hands only Beat Squeeze and the rock follow the weight. The gels are what is seen there: weigh the gel's kick (`cutKick`) as the palm is weighed.
- **57-44** (S, open): in a steppers song (a kick on all four) the ear mostly cannot tell the one, so an accent and the off-beat hands rest. A skank on every "and" or the bass line's turn may tell it.

## Notes

- **57-31**: `npm run eargc` crashed on main after it: the check's stand-in for a music step had no song shape and no bar for the straws to read. Both are in it now, and it is green, 33 of 33.
- **57-34**: the film of before and after is owed, `docs/plan/needs/57-34-important-beats-film.md`.
