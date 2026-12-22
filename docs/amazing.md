# Amazing: the eval we climb

Asked by the owner, 2026-12-22: the launch checks make sure nothing is broken; now get better at
climbing toward visuals that people call the best they have ever seen. This page is how a round
is run, what the numbers have to reach, and what has been tried. The tool is reelreader's
`duel`; how it works and what its figures mean is `docs/duels.md` in jstevoh/reelreader.

## Why a new eval

- **The checks are a floor.** `checks.json` says a look is not black, frozen, torn or late. A
  look can pass all of them and be dull.
- **The report card is a floor too.** It grades how close a take sits to real shows. On public
  footage it followed viewers' marks at rho 0.02, and among our own twelve takes it followed the
  owner's at -0.05.
- **Marks out of five ran out of room.** In the owner's round of 2026-11-28 every mark was a 2, a
  3 or a 4. Our twelve takes averaged 2.5, the seven cuts of real shows 3.4, nothing got a 5. Two
  versions of one look tie on a scale like that, so it cannot say which to keep.

So we ask for a choice. Two clips, no names: which would you stop and watch?

## The number

**Bar win rate: how often a ChromaGlass clip is picked over a clip from the bar.** The bar is six
to ten films the owner finds amazing: real liquid shows, macro ink and paint films, and whatever
else stops them in their tracks. 50% means we are as good as the best things they know.

Beside it, the **wow rate**: how often a clip earned a Wow on its own. It keeps the first number
honest, since the better of two dull clips still wins.

Where we start: the November marks, read as pairs, give our takes about **14%** against real shows
(a tie counted as half). Round one replaces that estimate with real picks.

## The goals

| Level | What it means | Reached when |
|---|---|---|
| 1. Holds its own | Our best looks are as good to watch as a real show | the top five looks win 50% or more against the real shows in the bar |
| 2. Stops people | As good as the best films of any kind | the top five win 50% or more against the whole bar, and wow in one showing in three |
| 3. Best thing I've seen | The one people drag a friend over to see | one look wins 65% or more against the whole bar, and at least half of ten or more people who have never seen ChromaGlass press Wow on it |

A level is reached when the **low end** of the printed range clears the number, or the same
result comes twice, not when the middle figure touches it once. Level 1 for the looks that open
the launch show (2027-01-19) is the first target. The owner may move any of these.

## A round, once a week

1. **Aim.** Start from the first reason the bar won last time ("detail 7, light 4"). Write one
   line: what will change, in which look, and why it should win.
2. **Make four to eight versions** of the champion. Most change one thing, through the physics or
   the optics, never a filter that fakes them (`docs/plan/`, the principles). One is wild: another
   scale, another light, a move no look makes. Small steps only reach the top of the hill we are on.
3. **Gate.** `npm run quick` and the look's own checks. Red is out. A gate never ranks.
4. **Film** two takes of each, same song, same start, two seeds, on the Mac's GPU outside its hold
   days:
   ```sh
   FILM_ONLY=<look> FILM_TAKES=2 FILM_SECONDS=60 FILM_KEEP=1 npm run film
   ```
   Put them in one folder as `<version>--1.webm` and `<version>--2.webm`, so the tool knows two
   takes of one version.
5. **Duel.** Sixteen to twenty-four pairs, fifteen to twenty minutes on a phone:
   ```sh
   npm run duel -- versions/ --bar bar/ --champion <look> --picks last/picks.json --mute --out round-7
   npm run duel -- --score round-7/picks.json
   ```
   Different songs on the two sides make it a duel of songs, so rounds are silent unless every
   clip, the bar's too, has the same music on it.
6. **Keep or drop** by the printed verdict: a version replaces the champion at 90%. An even one
   slips through one time in ten, so every fourth round brings back a retired champion.
7. **Write it down** in the table below, the losses above all.

The bar changes by at most two films between rounds, or the number moves because the bar did.
When we win half against a film twice running, swap it for a harder one.

## Who judges

- **The owner** decides. One person's taste is the right guide for one person's instrument.
- **A model** may judge the same pairs from pictures. Its picks never count. It may sort versions
  before the owner sees them once it has matched the owner better than a coin over twenty pairs;
  the score says when. General models match experts on video aesthetics about 60% of the time.
- **Strangers**, ten or more, once a look passes level 2. Most taste in pictures people make is
  personal, so "the best I've ever seen" is not a claim one person can check. Their round uses
  only our films and ones we may show.

## What the numbers are not for

- No tuning toward a reelreader measure. After each round the score lists which measures followed
  the picks; with twenty or so tried, one will look good by luck. A measure is believed when a
  second round, filmed to move it, agrees (reelreader R-271).
- No round decides whether a look is broken, and no check decides whether it is amazing.
- Twenty seconds does not ask whether a look can hold a room for an hour. That is a longer sit
  (reelreader R-272) and the live shows.

## Rounds

| Round | What was tried | Bar win rate (90% range) | Wow | The bar won on | Kept |
|---|---|---|---|---|---|
| 0 | the November marks read as pairs, 12 takes against 7 cuts of real shows | about 14%, an estimate | not asked | not asked | |
| 1 | baseline: eight of our best looks and films, silent, against the first bar | waiting for the owner's picks | | | |
