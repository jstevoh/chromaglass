# One input alone is heard at full level

Ships: 14g-1a

**What was wrong.** Both of the app's ears, the page's analyser and the worklet that finds the hits, took
the mean of a feed's two sides. A cable in one input of an audio interface was heard at half its level, 6
dB down, and two sides of opposite polarity (a balanced lead split across the pair, a cable wired
backwards) cancelled to nothing.

**What changed.** `src/lib/earSides.ts` settles the two sides into one before either ear hears them, so
the two agree. It measures each side's energy and how alike the two are, over about a second:

- Ordinary stereo and mono keep the exact mean, as before. A phone's own microphone is mono, so nothing
  changes there; the phone runs the same code, so a stereo input plugged into one gets the same fix.
- A side 15 to 30 dB under the other is an empty input, its hiss or its DC: the louder side comes up to
  its full level. The empty side keeps its half, so a microphone on it is heard from its first word.
- Two sides that cancel (correlation from -0.5 to -0.9): the louder is heard alone.
- It decides on one second of sound, holds what it found through a rest, and moves its gains with a half-second
  time constant so that the move is never itself a hit.

Always following the louder side, which the item suggested, was not done: in ordinary stereo the louder
side changes with every note panned across it, and each change would be a step in level.

| `npm run inputpick`, a tone played at 0.354 RMS | before | after |
|---|---|---|
| both inputs alike (control) | 0.357 RMS, -27.2 dB | 0.357, -27.2 |
| input 1 alone | 0.178, -33.2 | 0.356, -27.2 |
| input 2 alone | 0.178, -33.2 | 0.355, -27.2 |
| opposite polarity | 0.000, -140.0 | 0.355, -27.2 |

(RMS is the analyser's samples, dB the worklet's loudest source.)

`npm run earsides` is new: known answers for the rule on made windows and on the show's simulated band,
about 4 s, node only. With the band on one input, the gains that `connectSides` schedules are played into
the worklet's own reader: 49 kicks heard of 49 while they move, none extra. The same rise in one step under
a held chord gives 7 false hits, so the line can fail. Twelve deliberate faults in the rule each turn it red.

What the move does cost: for the two seconds or so that the level climbs, once, when a one-input feed
starts, a note the band plays can also be heard as a snare or a hat (3 extra of 734 hits in 24 s, all on
notes heard anyway, none where nothing was struck). Slower moves, up to 6 s, were tried and heard as many.

The lab part `lab48` had passed its 18 minutes on main (18.4), which made `npm run checks` red on every
pull request; `bubbleraft` (0.7 min) moved to `lab20`, which has room. `src/lib/README.md` was at its size
limit, so its Sound paragraph lost some words.

## Found

- `src/lib/README.md` sits at the 100 KB limit, so every new module there has to cut words first: split it by
  the paragraphs it already has (fluid, rendering, sound, show), a pure move.
- `npm run ears` is red in a cloud session, on main as here: "it hears on the wall's asks" reads 0 frames
  asked for. The other 25 lines pass. Not looked into.

## Notes

- 14g-1: reading 1 in `docs/plan/needs/14g-1-interface-mac.md` now also asks that each input alone read as
  strongly as both together. Not read on a real interface yet.
- 54i-15: more than two channels still means the first two; the native multichannel path is that item.
