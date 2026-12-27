# 54r-6j: the offline remote's check presses the dish and the tiller, and keeps its song

Ships: 54r-6j

The review of 54r-6i found no fault in the phone, and four in the check that proves it. With `disabled`
taken out of one place at a time, `npm run offlineremote` still said all 10 passed for each of: Build a
look's dish, the camera tiller, the cut gels' dials past the first, and the song's automation lanes. The
dish is a drawing and the tiller a pad, so a list of buttons and sliders holds neither. The other two were
never on the page: each camera and tape stood at 0, where only its first dial is drawn, and the song had no
lane.

What changed, all in the check (`scripts/offlineremote.mjs`):
- Every such panel is turned up and the song has a lane, so the lists hold 273 controls in the look panels
  where they held 174, and 20 in the score where they held 19.
- The dish is tapped and the tiller dragged, with the show up and with it gone, and the settings that leave
  the phone are counted: 1 and 4 with a show up, 0 and 0 with it gone.
- The show is touched once, so its band plays. A browser holds sound back until then, the show heard
  nothing, and five seconds of silence end a song (`src/hooks/useMusicIntelligence.ts`).

Measured, after: all 11 passed alone and in 8 runs of 8, four side by side. The four planted faults each fail
one line, their own (dish 1 sent, tiller 2 sent, 10 of 273 dials live, 1 of 20 in the score live). Before the
show was touched, 3 of 4 runs side by side lost the score.

**54r-6j** was that silence and not the page that closed. With the band playing, the score stayed on the phone
through the second display's closing in 8 runs of 8 (15 controls of 15), where it had gone in 2 of 5. The
two-display line reads the score now as well.

## Found
- **54r-6k** (S, new): a song named by hand while the room has been silent for five seconds is dropped within
  about half a second, because naming it does not start the silence count again (`manualTag` and
  `lastLoudMsRef` in `src/hooks/useMusicIntelligence.ts`). Somebody who names the first song before the band
  starts loses it, and its score and lanes with it. Read in the code, and seen here as a score that never came
  to the phone in 3 runs of 8 that named the song late, and left it at once in a fourth; not yet tried by hand on a show.

## Notes
- **54r-6i**: reviewed and merged as it stood. No code of the app's changes here.
