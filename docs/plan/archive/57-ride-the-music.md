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
- **57-16** *(shipped 2026-12-11)* The press comes down with the kick. Asked 2026-12-11 (the owner:
  respond to the beat better, visually, and lock on the beat, the hits and the kicks). The 57-12
  films folded on the song's kicks at 30 fps (`fold.mjs`, in the PR body) put every look's answer
  one film frame after the kick, the soonest a film can show, but weak: the frame after a kick
  moved 1.4x the plate's median motion on Classic and Splodascope, 2.0 on Night Sea, 3.4 on
  Galaxy. The press follows the bass level, and that level rose through the one-pole smoothing it
  fell through, so a kick brought the glass down over about five frames and the squeeze film's
  push (r/2h times dh/dt) with it. The level now takes a rise whole and falls at the old pace
  (lib/soundLevels.ts smoothLevels): `npm run beatstroke`, 0.51 -> 0.99 of the down-stroke in
  the readings that first hold the kick at 60 fps, its fastest frame 2.9x. MacBook Pro films
  (Raving Energy, 45 s, 768², seed 1; main bdb6069 against the branch), the frame after a kick
  over the median motion and the reel's beat lock: Galaxy 3.40x -> 4.04x, lock 0.37 -> 0.42;
  Night Sea 2.03x -> 2.34x, 0.24 -> 0.24; Splodascope 1.44x -> 1.54x, 0.19 -> 0.20; Classic and
  Foam Light, whose hand is the kick squeeze and not the level, as they were (1.50x/1.41x and
  3.31x/3.19x, within a take's spread).
- **57-7** — **Shipped** 2026-12-24, #2142 (`docs/plan/log/2026-12/24-57-7-rockbeat.md`). Rock is too gentle (beat lock 0.06 at Plate Rock 3): the thin gap's Darcy flow under
  a tilt, u = (h²/12μ)ρg sinθ, is slow at 2 mm under oil's viscosity, so a tilt on the half bar
  moves the liquid a few percent of the plate. A real dish is rocked further and faster on a
  show; let the dial reach the tilt a hand gives (tens of degrees) and pace it by the bar.
  - 2026-12-24, #2142: Existing `scripts/rides.mjs` was left untouched; two Node assertions pinning 27f-2's   old slow crossover fail on the new bar-paced rock (`scripts/rides.mjs:215`, `bar.kickShare <= 1`   reading `20.77×`; `scripts/rides.mjs:226`, peak lean within 15% of half the spring's reading   `1.334` vs `1.028`). The GPU lab half of `npm run rides` and a real WebGPU 2D dye-field beat-lock   check at Plate Rock 3 remain unrun because the run waited on deploy `51648363519` until the time   limit.
- **57-10** — **Shipped** 2026-12-24, #2126 (`docs/plan/log/2026-12/24-57-10-kickpump.md`). The magnet pumps only a little on the kick: find whether it is the field (magnetPulse
  caps at the dial), the spikes' growth time in the solver against a real ferrofluid's tens of
  milliseconds, or the drift that walked the magnet off the frame in the reel's round 2.
  - 2026-12-24, #2126: Neither fix alone cleared 2× on `magnet-garden` (measured via scratch probes before editing: demagnetised lift with the old gate gave `meanTopSwing = 0.1061`, and resetting the gate with the old lift gave `0.1297`); both together gave `0.2994` (3.87×).
  - 2026-12-24, #2126: Mac GPU verification of `npm run standing`, `npm run spikes`, `npm run domes`, `npm run fingers`, and `npm run wgsl` was left pending because `maclock` stayed held by another session's `soapplate.mjs` past 15 min (`standing` timed out waiting at #2 of 2).
- **57-20** — **Shipped** 2026-12-26, #2497 (`docs/plan/log/2026-12/26-puff-of-air-on-the-snare.md`). (M): no hand of the music's could blow across the liquid. Shipped here.
  - 2026-12-27, #2547: the owner's verdict on the new film is still to come (`docs/plan/needs/57-20b-puff-film.md`).

- **57-20b** — **Shipped** 2026-12-27, #2547 (`docs/plan/log/2026-12/27-57-20b-air-at-a-slant.md`). (M): the snare's puff draws a dark ringed spot where the air lands, and its push is hard to find on
  Comet River and Solar Flare.

- **57-25** — **Shipped** 2026-12-26, #2518 (`docs/plan/log/2026-12/26-bubbles-on-the-hats.md`). (S, open): **bubbles on the hats**, a stream of small ones from an air stone, once the bubble hand
  (38x-1, in review) is in. For Foam Cells, Splodascope and Clock Glass.
