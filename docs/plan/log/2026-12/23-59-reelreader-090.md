# 59: reelreader 0.9.0, with the reads the owner's notes asked for

Ships: none

reelreader goes 0.7.0 to 0.9.0. `npm run watch -- CLIP --liquid` now says whether rims blink in step
and how fast, how many kinds of movement run at once, how fine the texture is and whether the liquid
moves in waves; `npm run duel -- <round> --reads` measures a whole round. Rounds are answered on five
points and `--views` keeps macro, wide and room shots apart. `docs/amazing.md` says how to use both.
0.9.0 also names a dish's turns with their times and takes them out of the flow numbers. 0.8.0 on its
own was red on `npm run watchconfig` (it named Homebrew's folder), which is why it was skipped: 16 of 16 on
0.9.0. `npm run watchmode` 22 of 22 and `npm run watchcard` 14 of 14.

## Notes
- **59-7**: on round two's 28 clips the winner had finer detail in 10 of 13 pairs against real shows
  and in 7 of 10 between our versions with the live look left out (9 of 20 with it in). Our wide
  versions read 0.27 to 0.41 on fineness, the real shows 0.38 to 0.63. Found after the picks, so
  round three tested it with one grainier version, all else the same: level in all 4 pairs, no lead.

`npm run jittermarks` (e) planted its gap at the take's first frame, which 0.9.0 no longer lists (reelreader R-196), so the line read 0 where it needs 1. It now plants the gap at 0.1 s, inside the first quarter second this repository leaves out (read 1, kept 0), and checks the first frame's own gap beside it.
