# Archive: 57. The liquid rides the music (asked 2026-12-10)

The closed items of [`docs/plan/57-ride-the-music.md`](../57-ride-the-music.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**57-1** The music's hands land on the beat~~ **shipped (this PR)**: the press and the pulse
  are gates on their route's onset (lib/musicCords.ts: the squeeze-film flow goes with dh/dt, so
  a press that follows the bass's level moves nothing on the beat); the stream and swell feed at
  `STREAM_SHARE` 0.4 and the pulse, a drop beside the kick's bloom, at `PULSE_SHARE` 0.25 (so a
  one-second change of look stays under `npm run desk`'s 0.03 a tick); saved looks moved once
  (PRESET_VERSION 5). `npm run musiccords` 3.
- ~~**57-2** The seven silent looks press on the kick~~ **shipped (this PR)**: Classic, Lava Lamp,
  Foam Cells, Foam Light, Moiré Star, Moiré Waves and Moiré Tunnel get Sound Drive and the press
  on the kick; the roaming stream and swell are taken out (presetsBeat.ts `PRESS_ONLY`, `POURS`),
  the kick's droppers kept (on the foams under Kick Bloom 0).
- ~~**57-3** The reel's best hands on their looks~~ **shipped (this PR)**: Splodascope's harder
  squeeze (0.6), Night Sea's dish shaken on the kick (Faraday, 0.6 g), Cyberpunk Neon's lamp
  flicked on the snare (0.55) (presetsBeat.ts `BEAT_LOOKS`). The reel read Splodascope best at
  0.8 and the shake at 1 g; a cord no other look has is held to 0.6 by the fade bar (57-11).
