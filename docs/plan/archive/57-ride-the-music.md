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
- ~~**57-12** The press back on the bass's level, the squeeze kept for the silent looks~~
  **shipped (this PR)**: 57-1's press on a kick gate cost the looks that already rode the beat
  (beat lock Night Sea .33 to .20, Galaxy .33 to .18, Splodascope .23 to .18). Ablation films on
  the MacBook Pro (seed 1, repeat takes within 0.01), one change put back at a time: the press on
  the level took Galaxy to .37 and Night Sea to .24; the pulse, the pours and the old shake did
  nothing or worse. The gate held the glass down 0.35 s and let it up over 0.25 s, longer than a
  beat at 122 bpm; a gate let go at once won back only part (Galaxy .24) and cost Classic, and
  on the silent looks the level's press lost what 57-2 gained (Classic .18 to .15, Foam Light
  .19 to .05). So every look's press follows the level again and the seven once-silent looks keep
  the squeeze (lib/musicCords.ts `kickSqueeze`). Saved looks keep what they were saved with.
  `npm run musiccords` 3 and 5.
- ~~**57-13** maclock's timeout on the wall clock~~ **shipped (this PR)**: `maclock run
  --timeout` timed the run with one setTimeout, which stops while a Mac sleeps, while the lock
  goes stale on the wall clock; a lid-shut film ran on past its lock and overlapped another
  thread's framecost for eight minutes. It now checks the wall clock every few seconds. The
  copies in `~/cg-scratch/bin` on both Macs need the new file after merge.
- ~~**57-14** Splodascope's press back to 0.5~~ **shipped (this PR)**: 57-3 laid it at 0.6 for
  the kick's squeeze; on the level's press (57-12) 0.6 measured beat lock 0.08 on the MacBook
  Pro, 0.5 measured 0.23 (its lock before 57-1). Taken out of `BEAT_LOOKS`.
