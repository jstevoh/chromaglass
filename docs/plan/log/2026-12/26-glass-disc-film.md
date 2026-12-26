# 59-57m: the film of Lava Pop with the glass fix, before and after (2026-12-26)

Ships: none

The white disc is gone on the machine that showed it. This answers the need 59-57m left open
(`docs/plan/needs/59-57m-glass-load-film.md`, removed here).

Two takes on the native app: Lava Pop, seed 7, Closest Viewers at Far, 1920x1080, 60 fps, grid 512,
the kick track, 1200 frames each. Before is 4b00a6c3; after is the fix's branch at 9d8463dc, whose
engine code differs from what merged by two comment lines. "Near-white" is a pixel with red, green
and blue all at 230 or more.

| near-white share | before | after |
|---|---|---|
| the box where the disc opened, at 1.5 s | 100% | 0% |
| the same box, its highest in the take | 100% | 3.17% |
| the whole frame at 7.75 s | 3.03% | 0.02% |
| the whole frame, its highest in the take | 4.54% (7.00 s) | 0.36% (19.02 s) |

By eye, on one frame a second and close-ups (not every frame), the before take keeps the disc to its
end with ragged edges round it, and the after take has neither a disc nor a tear.

## Found

- **59-57t** (S, open). Small pure-white spots come and go inside Lava Pop's drops with the fix in:
  about six at 19.02 s, some of them rings and one jagged. Not known: whether they are new, whether
  the disc hid them before, or whether they are air bubbles' bright middles (a guess, since that is
  how a bubble's middle is drawn). Start by counting them in the takes that exist, before and after
  and with Bubbles at 0, before filming anything.

## Notes

- **59-57m**: confirmed on the film, as above.
- **59-57l**: the big tear (26 to 34% near-white at 7.75 s in the takes at b894d80) is absent from
  both takes, so it was already gone at 4b00a6c3 and the glass fix cannot be credited with it. The
  likely cure is 59-57k, which spread the kick's press over 0.05 s at that commit; that is untested.
  Nothing left to fix unless it is seen again; no check holds it.
