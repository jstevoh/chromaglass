# 59-57k: Lava Pop's kick, filmed before and after (2026-12-26)

Ships: none

The change is in `26-lava-pop-kick-jump.md`: the kick's press now lands over 0.05 s, three frames,
where it landed almost whole in one. This is the film it waited on. Native app, `npm run appfilm`,
seed 7, 1920x1080, 60 a second, 20 s, 31 kicks, Closest Viewers at Far, the same build twice with
only the press changed. The figure is the middle kick's share of the picture that changed in each
frame, from the frame before the kick's own to three after it; the ratio is the frame after the kick
over the mean of the two beside it.

| | -1 | kick | +1 | +2 | +3 | ratio |
|---|---|---|---|---|---|---|
| Lava Pop, before | 2.48 | 3.35 | 6.15 | 3.79 | 3.18 | 1.72 |
| Lava Pop, after | 1.82 | 2.77 | 4.34 | 4.08 | 2.55 | 1.27 |
| Foam Light, before | 0.24 | 0.41 | 2.51 | 1.00 | 0.82 | 3.56 |
| Foam Light, after | 0.25 | 0.48 | 1.93 | 1.46 | 0.83 | 1.99 |

The two Lava Pop films drift apart from about 8 s, so the later kicks fall on different pictures. On
the 13 kicks from 1 to 7 s, where the pictures still match, the ratio goes 1.86 to 1.18. The before
film was shot twice: 1,100 of its 1,200 frames came out identical, so the difference is the press.

The beat lock held (`npm run beatlock`). Lava Pop: beat 1.31 to 1.46 times, clap 1.01 both, all 1.06
to 1.08. Foam Light: beat 1.99 to 1.88, clap 1.35 to 1.37, all 1.46 to 1.47. No depth needs raising.
No film has a black or a repeated frame. Lava Lamp was not filmed: the owner has set the look aside,
and 59-37 took its squeeze off.

Two things the slower press did not change, both read from the same Lava Pop films:

- **The throw.** `npx reelreader bubbles` 0.11.0 finds the bodies thrown together 1.70 times a second
  in both, at 34.2% of the picture's width a second before and 34.5% after. In real dishes it is 0
  to 0.3 times.
- **The white dots.** 62 dots on 26 of 31 kicks before, 56 on 25 after.

## Found

- **59-57u** (S, open): Foam Light still steps on a kick. The frame after the kick changes about twice
  what the frames beside it do (1.93 against 0.48 and 1.46), down from 3.6 times. Not looked into: the
  frame before it is nearly still in this look, so part of the ratio may be only that the press starts
  from rest.
- **59-57v** (M, open): Lava Pop's bodies are still thrown outward together at each kick, 1.7 times a
  second at about 34% of the picture's width a second, whichever press is used. So it is not how fast
  the press lands. Its depth, or that every kick presses the whole plate, is the next thing to try,
  and neither has been tested. Read with `npx reelreader bubbles <film>`.

## Notes

- **59-57k**: filmed, and closed by this reading. The kick's frame went from 1.72 times its neighbours
  to 1.27, better than the 1.35 estimated.
- **38h-16bv**: the dots are still there with the slower press, and on a build with the clock glass fix
  (59-57m) too: 66 dots on 28 kicks before that fix, 66 on 27 after. Each is about 25 pixels across at
  1920x1080, white for exactly one frame, the first after the kick, on dye that was red the frame
  before, and fades through pink. Not yet read on a build with 59-57s, which moves a kick's clear dose
  into its own drops, so that is the reading to take first. The cause is untested.
- **59-57l**: no torn colour in the film with the slower press. At 7.75 s, where the tear stands, near
  white covers 25.7% of the picture with the old press and 3.1% with the new. That is one take of one
  seed, so it does not prove the press was the cause: two or three more seeds with each press would.
