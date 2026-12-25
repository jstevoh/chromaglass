# 9h: what the fingers check counts, seen on stills, and the far control read on Metal

Ships: none

The two things 9h left owed on `npm run fingers`. The far control passes on its moved bar, so its need file is gone. Line 1's bar is the owner's call and has now been put to them with stills; no bar moves here.

**`FINGERS_OUT=<folder>`** makes `npm run fingers` save each magnet case's own picture (1080 px) and a `rings.json` with, for each of the four circles, every dark place it crosses: its angle, its width, the ferrofluid in it, and how many of its samples passed the count's test. It was needed because a count alone could not say what the five "fingers" under the spike onset were.

Read on the MacBook Pro's real GPU (Chromium, Metal), `FINGERS_ONLY=rings`, counts on the +0.06/+0.09/+0.12/+0.15 circles, dark against lit:

| tree | no magnet | the hand's magnet | under the onset | dark, lit (hand) |
|---|---|---|---|---|
| `cf39f42`, before the walls | 0/0/0/0 | 3/18/13/3 | 0/0/0/0 | 15%, 42% |
| `0d4dae2`, the walls alone | 0/0/0/0 | 0/9/16/6 | 5/0/0/0 | 14%, 45% |
| `d7b6618`, the parent of PR 2274 | 0/0/0/0 | 3/18/13/3 | 0/0/0/0 | 15%, 42% |
| `448ea2d`, PR 2274 | 0/0/0/0 | 3/20/14/3 | 10/0/0/0 | 0%, 9% |
| `c08dea4`, main with both | 9/0/0/0 | 0/15/18/10 | 12/0/0/0 | 0%, 12% |

One run of three on the walls alone read the hand's magnet as 0/9/19/5.

**What the five are.** With the walls alone and a magnet under the onset, every counted sample on the +0.06 circle sits at 28° or 114° (from the right, turning up): the edges of two of the pool's own rounded lobes, holding 0.23 and 0.28 of ferrofluid where a finger needs 0.2, split into five by dips under 0.2. The lobe at 28° is in the same place with no magnet at 0.18 to 0.19 and was there before the walls at up to 0.20, just under. So they are the pool's shape at the threshold, not spikes and not a fault.

**Why the hand's magnet reads 0 on the first circle.** With the walls that circle holds 0.13 at most: it runs through the empty band between the spikes over the magnet and the drops thrown out to +0.09 and beyond, where nine places hold 0.26 to 0.35.

**The far control** (`FINGERS_ONLY=far`, main at `c08dea4`): 2 of 2. Free width 0.0180, 0.43 of the wavelength's 0.0417, over 21.0% of the dish; held 0.0153, a ratio of 0.85, over 13.7%.

## Notes
- **9h**: the far control is read on Metal and passes on its moved bar. Line 1 waits on the owner's answer in `docs/plan/needs/9h-fingers-bars.md`; the stills are on the 9h film page.
- **9h-2**: with the walls alone the black is drawn 14%, under the 15% bar, so line 3 went green with 9h and line 1 is the one line left of the two. On main line 3 is red again for the other half of it, the dish lit 12% where the bar is over a third.
- **9aa**: PR 2274 draws a thin film of ferrofluid at its true darkness, so the haze the maze leaves over the dish now darkens it. The glass between the fingers fell from 42% to 9% at that commit alone, and the film counts as fingers on the first circle with no magnet at all (9 on main). The haze is the thing to remove; the check is right to be red.
- **38j**: this is the darkening `docs/plan/needs/38j-ferro-checks.md` expected of the fingers, measured.
