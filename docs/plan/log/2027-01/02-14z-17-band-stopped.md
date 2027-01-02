# 14z-17, 14z-16: talk between a live band's songs is not the song

Ships: 14z-17, 14z-16

Between a bar band's songs somebody talks, a bass is tuned, a foot taps the pedal. The show took that for music: on four concert recordings it called 92 breakdowns and 38 drops in 95 gaps, each a big move on the wall with nobody playing. It also missed most of the next songs' starts.

**Why.** `SongShape` holds what it hears against the loudest of the last while, and lets that go at half a decibel a second so that a quieter song is soon heard on its own terms. Half a minute of talk is 15 dB of letting go: the band is forgotten, the talk becomes the song, and a low string plucked in it is the bass coming back. `SongBoundary` waits for silence, and a stage is never silent.

**What changed.** `src/lib/bandStopped.ts` remembers the band's level. With a beat going it lets go as before; without one, a decibel in fifty seconds. A minute under the band with no break, and what is heard is the level now, so an input turned down costs a show its drops for a minute and not for the night; a squeal of feedback is not taken for the band at all. More than 13 dB under that for two seconds is a band that has stopped: no breakdown is called, and a drop needs a low end as loud as the band's own. The next song starts when the band is back at its own level after four seconds or more away (`LiveSongStart`, read by `useSongChange`). Only for a microphone or an audio interface (`AudioReading.live`, set where the stream is held). A file, a tab or the computer's own sound is heard exactly as before: 62 recorded songs gave the same events and the same starts, one for one. No new control, so the phone has nothing to gain or lose.

| heard as the app hears it | before | after |
|---|---|---|
| four shows the rule was set on (95 gaps, 42 min): breakdowns in the gaps | 92 | 10 |
| drops in the gaps | 38 | 11 |
| drops, breakdowns and builds inside the songs (491 min) | 41, 9, 80 | 40, 8, 80 |
| next songs heard to start | 8 of 64 | 44 of 64 |
| six shows nothing was set on (164 gaps, 62 min): breakdowns in the gaps | 100 | 17 |
| drops in the gaps | 54 | 13 |
| drops, breakdowns and builds inside the songs (559 min) | 59, 7, 81 | 57, 7, 81 |
| next songs heard to start | 11 of 96 | 57 of 96 |
| starts called too early, on the talk | 43 | 22 |
| starts called inside a song, all ten shows (1,050 min) | 4 | 4 |

The six were scored twice: with the first version of the rule (15 breakdowns, 11 drops), and again after the review found that one squeal or an input turned down could hold the drops back for minutes. That was mended on the other four; nothing was set on the six. What counts as a gap was tagged from the recordings' own track marks and levels, so it is a good guess. Build-ups called in gaps hardly changed (19 to 17 on the six).

`npm run livegaps` (new, 32 lines, about twenty seconds) holds it on a made night of four songs and three gaps, from the mixer and in a hall with a crowd. The app as it was fails 13 of the 32. The same night read as a record is the control and must still be full of the false ones. Fifteen faults put in by hand, one at a time, each turn a line red.

**What it costs.** A record played to a microphone or an interface is heard as a stage. On 62 songs about a fifth of its drops, breakdowns and builds change, most in a song's first or last 20 seconds, and new songs heard go from 44 to 36 of 58 with 12 false in place of 8.

**And the pull request's own run.** A change to the ear runs every sound check, and GitHub's job was cut off at its 35 minutes with nine of them to go and none red. Eleven of the minutes were `npm run desk`, which fades every look into every other on one core, and grows with the square of the looks. The two loops are now `scripts/deskPairs.mjs`, spread over the cores: 4 min 22 s here for 15 min 12 s (other checks ran beside both), all 67 lines and every printed figure the same. The job may take 50 minutes. The row for this check also took `docs/checks-map.md` over the 102,400 bytes a file may have (102,846), so the nine rows for what the app hears are now `docs/checks-map-sound.md`, moved word for word: 99,159 bytes left and 4,327 in the new file, found by the same grep.

## Found

- **19ak-20f** (S, open): a pull request that touches the ear still waits about half an hour for one job that runs the sound checks one after another. Two jobs side by side, or two checks at a time, would halve it.

- **14z-18** (S, open): a song far quieter than the night so far is learned slowly. Up to about 8 dB down it starts on time and keeps its drop, but its breakdown can be missed; 16 dB down in a loud hall that can take a minute, the ear finding few kicks there. Learning on three kicks, on six seconds or on any beat was tried on the four shows and let the talk back in (12 to 48 breakdowns for 10). A breakdown more than 13 dB under the band is also taken for a stop, and the return from it for a new song.
- **14z-19** (S, open): a drum or a bass string struck between songs as hard as in them still reads as the band, and is most of the false drops left. The first gap of a night may still start one song on talk.

## Notes

- **14z-6**: applause and talk between a live band's songs are now told from the song by level, for a live source.
- **14z-15**: how often the plate is pressed while somebody talks (about 60 a minute) is unchanged; only drops, breakdowns and starts are held.
