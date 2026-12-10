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
- ~~**57-12** The press lets go as soon as it is down~~ **shipped (this PR)**: the press of 57-1
  was a gate held open while the kick read over its threshold (0.35 s) and let up over 0.25 s,
  a 0.6 s stroke against a 0.49 s beat at 122 bpm, so the glass never got back up and its let-up
  landed just before the next kick. Found by ablation films on the MacBook Pro (19 takes, seed
  1, repeat takes within 0.01): putting the press back on the bass's level restored Galaxy
  (beat lock .18 to .37; .33 before 57-1); the pulse, the pours and Night Sea's old shake cord
  did not. A gate's `hold` (lib/areaCords.ts CordGate): the press and Night Sea's kick shake
  hold 0; saved looks moved once (PRESET_VERSION 6). `npm run musiccords` 3, `soundpatch`.
- ~~**57-13** maclock's timeout on the wall clock~~ **shipped (this PR)**: `maclock run
  --timeout` timed the run with one setTimeout, which stops while a Mac sleeps, while the lock
  goes stale on the wall clock; a lid-shut film ran on past its lock and overlapped another
  thread's framecost for eight minutes. It now checks the wall clock every few seconds. The
  copies in `~/cg-scratch/bin` on both Macs need the new file after merge.
