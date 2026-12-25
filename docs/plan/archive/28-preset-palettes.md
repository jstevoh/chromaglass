# Archive: 28. Preset palettes: the looks refreshed for what the plate does now (2026-10-10)

The closed items of [`docs/plan/28-preset-palettes.md`](../28-preset-palettes.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **28a. Keep, improve, new, retire** (**shipped**, #330): named "Preset palettes", three looks retired through `RETIRED_PRESETS`, several improved, Lava Lamp new. Story in `docs/plan-shipped.md` §28a (moved 2026-10-29, 19m-2).
- **28b. Colour palettes for the lamp** (**shipped**, #330). Story in `docs/plan-shipped.md`
  §28b (moved 2026-10-29, 19m).
- **28e. A breakdown is quieter on the plate, and Classic is blobs again** (**shipped**,
  #368; the showreel's first two findings). Story in `docs/plan-shipped.md` §28e (moved
  2026-10-29, 19m).
- ~~**28f-3.** Ten looks still sway the dish's turn with the music through the old
  `audioMappings.rotation` slot (27a-8).~~ **Shipped** (with 28i-3, #473). Story in `docs/plan-shipped.md` §28f-3 (moved 2026-10-29, 19m-2).
- **28g-1. The follower and its check** (**shipped**, #378; the story in
  `docs/plan-shipped.md` §28). `chroma.ts`, `songFollow.ts`, `npm run songfollow`.
- **28g-2. Use it live, with the fallback** (**shipped**; `followedPlace.ts`, `npm run songfollow`, `npm run followview`). Story in `docs/plan-shipped.md` §28g-2 (moved 2026-10-29, 19m-2).
- **28g-8. The score's nudge** (**shipped**, #375; story in `docs/plan-shipped.md` §28h).
  A nudge (`useMusicIntelligence`'s `seekBy`) moves the followed place itself:
  `FollowedPlace.resync(mapSec, now)` starts the clock there and anchors the follower,
  called directly, not through the identification effect (which leaves a sure place
  alone). The clock keeps the nudge too, so an identification while the follower is
  unsure resyncs to `offsetSec + nudge`. Open from it: the steering closes a nudged
  place back toward what the follower hears, so a nudge of a section's edge on a sure
  follower is corrected within a second (right when the follower is right, and a nudge
  that will not stay when the follower is wrong); decide whether a nudge holds the
  follower off for a few bars.
- **28h-1.** (**shipped** with 28g-8.) The nudge re-anchors the follower rather than
  adding an offset to it; position stays in the map's own seconds.
- **28h-8. Listen in the Songs panel** (**shipped**, this PR; the story is in
  `docs/plan-shipped.md` §28h-8). One press names the song, adds it, and designs its
  show from its map once heard through (`lib/songDesign.ts`, `npm run listen`).
- **28h-9. A first listen's map in the song's seconds** (**shipped**, this PR; the
  story is in `docs/plan-shipped.md` §28h-9). The map and its fingerprint are moved
  by where the clock put the recording's first sample (`lib/songMapLead.ts`,
  `npm run listen`).
- ~~**28h-10.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). Judge Listen on the owner's Mac (docs/judging.md): press it over a
  record, watch the song fill in, play it through, and judge the designed stages and
  cues on the second play. Then decide whether a heard song should be designed from
  its live song shape (28h-3) before the map exists, so its first play has a show.
- **28h-5.** — **Shipped** 2026-12-18, #1731 (`docs/plan/log/2026-12/18-8e-1-28h-5-remote.md`). The remote phone (`RemoteControl.tsx`, over the show server) does not
  get the score yet; the phone layout's Play sheet does.
  - 2026-12-18, #1731: `RemoteScoreMap` omits `chroma`, `pitchCurve`, and `lyricLines` and resamples   `energyCurve` to 160 points, and `scorePosition` rides as its own top-level `RemoteState` field   so 2 Hz playhead ticks send one number rather than re-sending the map.
- **28h-11.** — **Shipped** 2026-12-18, #1755 (`docs/plan/log/2026-12/18-28h-11-hearagain.md`). Maps made before 28h-9 are still early by their song's ID offset, and
  nothing kept says by how much. Offer "hear it again" on a song in the Songs panel
  (forget its map and fingerprint so the next play maps it afresh), or re-anchor an
  old map from its fingerprint the next time the song is matched locally (the match's
  offset against the API's says the lead).
  - 2026-12-18, #1755: check line owed for `SongsPanel` and `RemoteSongs` `"Hear it again"` clearing a song's stored map and fingerprint while leaving other songs untouched (`docs/plan/needs/28h-11-hearagain-check.md`).
- **28g-7. Found along the way: a song's show while the place is unsure.** — **Shipped** 2026-12-18, #1772 (`docs/plan/log/2026-12/18-28g-7-showsure.md`). A song show's
  actions (`useSongShows`) fire by the place, and while the follower is unsure the place
  is the clock run on from the last sure one: a guess. The map's section is withheld then
  (the sequencer runs a section stage on its own clock), but a show's "at the second
  chorus" still fires on the guess. Decide whether a show's section actions wait for the
  place to be sure, and say so on the Songs panel.
  - 2026-12-18, #1772: `src/app/useSongScore.ts` and `src/components/RemoteSongs.tsx` were left untouched because PR #1755 holds them; the phone layout's own Songs sheet (`PhoneStage.tsx`) already renders `SongsPanel` and shows the line.
- **28h-7.** — **Shipped** 2026-12-18, #1770 (`docs/plan/log/2026-12/18-28h-7-takenudge.md`). A listen's replay and a recorded take count from the recognised
  start (`songStartMs`), not the nudged position: a take made after a nudge stores
  the unnudged start. Decide whether a take should carry the nudge.
  - 2026-12-18, #1770: `docs/plan/needs/28h-7-takenudge.md` records the owed check line (`check line owed: a take carries the listen's nudge`) for Claude to add under `scripts/`.
- **28h-4.** — **Shipped** 2026-12-18, #1824 (`docs/plan/log/2026-12/18-28h-4-stagelane.md`). The sequencer's own stages on the lane: a sequence started for a song
  (`startAt`) lays its stages end to end by seconds and does not follow the nudge or
  a section's time; show the stages against the sections, and let a stage advance
  on a named section ("the second chorus"), not only on any section change.
  A show started by hand from the Songs sheet keeps its own clock and reads no
  sections, so the nudge leaves it alone.
  - 2026-12-18, #1824: check lines owed in `scripts/score.mjs` / `scripts/songs.mjs` (`docs/plan/needs/28h-4-stagelane-check.md`). `RemoteSongs.tsx` (`RemoteScore` over the show server) does not receive sequence stages yet (`remoteProtocol.ts` left untouched outside territory).
- **28g-7a** — **Shipped** 2026-12-23, #2003 (`docs/plan/log/2026-12/23-28g-7a-showsure-wiring.md`). (S, open): add the `scripts/songs.mjs` check line for `28g-7` (`docs/plan/needs/28g-7-showsure.md`), wire `sure` from `musicIntel.state.follow` in `src/app/useSongScore.ts` (`docs/plan/needs/28g-7-wiring.md`), and add the same line to `src/components/RemoteSongs.tsx` (`docs/plan/needs/28g-7-phone-line.md`) after PR #1755 lands.
  - 2026-12-23, #2003: the songs wiring line is anchored and also reads useSongShows' SongClock spread: commenting out   either link turns it red (52/53 each); before the anchors both stayed green.
