# 14z-15: the plate keeps a live band's beat

Ships: 14z-15

The show on January 19 hears a bar band, from the venue's mixer or a microphone in the room, and the ear had only been tried on records. Ten public concert recordings of bar bands playing rock covers (about 19 hours, five from the mixer, five from a microphone in the room) were played through the app's ear. No recording is kept here; these are numbers only. "The beat" is a beat tracker's that hears the whole song at once, kept only where two of its readings agree, so it is a good guess and not the truth.

**What was wrong.** The beat clock (`beatClock.ts`) times a beat from the last few kicks. With a band it pressed about half of the beats, and about half of its presses fell between them. The bar grid (`barGrid.ts`) scores every tempo against eight seconds of the whole band and had most of those beats, and the clock never asked it.

**What changed.** Where the grid is sure (its confidence times Beat Prediction over 0.2, let go under 0.1) and the passage is loud (over 0.55 of the song's loud ones), the clock keeps to the grid's beat (`BeatClock.follow`, `beatFollow.ts`). A bass drum on the "and" still presses the plate. A guitar, an echo or the crowd off the beat does not. An outside tempo still wins, and with Beat Prediction at 0 every press is the one it was. When the sound drops 12 dB under the song for half a second the clock lets go, so a band that stops dead leaves one or two presses behind it. No new control, so the phone has nothing to gain or lose.

Share of presses on the beat, and share of beats pressed, before and after:

| | on the beat | beats pressed |
|---|---|---|
| four shows the constants were set on | 55 → 64 % | 52 → 78 % |
| six shows nothing was set on | 54 → 66 % | 45 → 73 % |
| 232 studio clips (every fourth of a public set) | 57 → 70 % | 51 → 72 % |

Of the studio clips 156 are clearly better and 17 worse. Of the ten shows none presses fewer beats and none has fewer of its presses on one; the worst, a mixer feed, stays at 43 % on the beat (beats pressed 51 → 62 %). The six were scored twice: once with the first version, and again after the review's faults were mended (54 → 66 % and 45 → 73 % both times); nothing was set on either. One of them had also been looked at with the very first try.

`npm run livebeat` (new, half a minute, 34 lines) holds it on made songs, whose beats are known. The clock alone is its control and must fail most of them. Faults put in by hand, one at a time, each turn a line red: the beat timed by when the frame ran and not by the song's clock (66 % on the beat where a busy page hands readings two frames late, 96 % without the fault), the level not listened to, the clock too sure of itself after it lets go, the "and" before the grid is taken up counted as the beat, a beat already gone pressed late, the last beat not kept, and Beat Prediction at nothing not obeyed.

## Found

- **14z-15** (M, shipped here): with a live band the plate pressed about half the beats and put about half its presses between them, because the beat clock hears only the last few kicks; it now keeps to the bar grid's beat where that is sure.
- **14z-16** (M, open): the ear does not hear a live band's songs start and end. On the ten shows it found about 20 of 73 song starts. `songBoundary.ts` waits for quiet, and between a band's songs there is talking, tuning and a crowd, 17 to 29 dB under the music and never quiet. A rule by level alone (13 dB down for 3 s, then back up) found 55 of the 73 with 11 false in a trial. A new module beside it, read by the boundary, the song's shape and the beat.
- **14z-17** (S, open): talk and tuning between songs set off the show's big moments. Drops land 0.9 to 2.2 times a minute there against 0.04 to 0.18 inside songs, breakdowns 1.5 to 2.3 against 0 to 0.02, and the plate is pressed 26 to 99 times a minute while somebody talks (a mean of 61 before this PR and 63 after, from two fewer to six more a show). 14z-16's reading is what would hold them.

## Notes

- **14z-6**: its "a live band: applause and talk between songs are neither quiet nor a new song's sound" is measured now, and is 14z-16.
- **57-96b**: the kick the off-beat hand hears is unchanged, but the beat clock's `nextBeat` and `isLocked` now follow the grid's beat where it is sure. So do Tempo Sync (`tick.ts`) and Auto Spin's tempo lock (`house.ts`), which read the clock once it is half sure.
