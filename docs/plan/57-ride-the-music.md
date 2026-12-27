# 57. The liquid rides the music (asked 2026-12-10)

*Asked 2026-12-10: "Make product improvements based on these evaluations", the evaluations
being the reel "Ways the music moves the liquid" (34a-9, ten real light-show hands wired to the
beat, filmed to electronic tracks and read for beat lock; tools and settings on the NAS,
`site-2026-12/music-moves/`). Its findings: over a whole song the looks barely track the beat;
seven looks ship with Sound Drive at 0; the hands that read are a short, hard hit on the kick or
snare with the always-on pours out (the squeeze, drops, the shaken dish, the lamp flick, a
paddle); rocking, spinning, boiling and the magnet are weak. The goal: the liquid visibly rides
the music, as on a real show, with the physics real and no whole-frame motion from sound.*

- **57-4** A beat-lock check in the repository: the reel's measure (motion against the song's
  onsets, beat lock r and beat SNR, 0.1 s bins) as `npm run beatlock`, run on the Mac over the
  looks as shipped, with a bar per look once a few runs show the spread. Until then the numbers
  are the reel's scratch `measure.mjs` (in this PR's body). The measure is general (anyone's
  footage: does the picture ride its sound), so it belongs in reelreader as a read; send it to
  the reelreader project as a gap.
  - 2026-12-22, #1887: a duel says which of two takes people prefer, not whether either rides its sound; the   beat-lock measure is still wanted.
  - 2026-12-22, #2006: a duel says which of two takes people prefer, not whether either rides its sound; the   beat-lock measure is still wanted.
  - 2026-12-22, #2097: a duel says which of two takes people prefer, not whether either rides its sound; the   beat-lock measure is still wanted.
  - 2026-12-24, #2100: `npm run beatlock` is in the repository, with its known answers. Still owed: a run on   the MacBook Pro over the looks as shipped and a bar a look from its spread, and the measure as   a read in reelreader (sent there as a gap).
  - 2026-12-22, #2332: a duel says which of two takes people prefer, not whether either rides its sound; the   beat-lock measure is still wanted.
  - 2026-12-24, #2332: `npm run beatlock` is in the repository, with its known answers. Still owed: a run on   the MacBook Pro over the looks as shipped and a bar a look from its spread, and the measure as   a read in reelreader (sent there as a gap).
  - 2026-12-22, #2467: a duel says which of two takes people prefer, not whether either rides its sound; the   beat-lock measure is still wanted.
  - 2026-12-24, #2467: `npm run beatlock` is in the repository, with its known answers. Still owed: a run on   the MacBook Pro over the looks as shipped and a bar a look from its spread, and the measure as   a read in reelreader (sent there as a gap).

- **57-4a** (S, open): `beatlock` cannot follow a slide past 2 pixels a frame at 160 wide (it says
  how much of a film is past that); a coarse pass first would.

- **57-4b** (S, open): the bar grid reads the syncopated test song at about 143 beats a minute
  where it is 107, and in its first 3.5 s the ear calls beats that are not there and misses some
  kicks under a snare. `beatlock` reads the hits themselves, so it is not misled; anything that
  counts bars is.
- **57-5** Acid Trip's paddle on the kick (the reel's stir move, beat lock 0.03 to 0.17): needs a
  music role for a paddle, since a whole-plate hand that is not one of the music's hands is one
  no one finds on the desk (`npm run musiccords` 2); adding a role changes `MUSIC_ROLES`, read by
  sanitizeSettings and the desk.
  - 2026-12-26, #2497: still open; Blow took the way a role is added (`MUSIC_ROLES` in `typesCord.ts`, its name in the   desk's and the phone's lists).
- **57-6** The music's stir (Sound · Mid on Turbulence, lib/stir.ts) is the old block's eddies:
  a continuous curl-noise stir that follows the mids, off the beat, and not a real phenomenon.
  Replace it with real hands (a paddle on the hit, 57-5) once the films say what dropping it
  does (this PR's `nostir-` takes), and re-derive `npm run musicstir`'s rule with the owner.
- **57-8** Spin saturates into a steady whirl: a kick on Rotation Speed adds a turn the liquid
  keeps (spin-up over h²/ν, seconds), so it whirls. A hand twisting the dish on the beat turns it
  and back: an alternating twist (net zero), whose Stokes layer the liquid answers on each beat.
- **57-9** Boil cannot ride a beat: heat diffuses across a blob in seconds (κ ≈ 1e-7 m²/s), so
  heat on the kick shows bars later and more heat sweeps the wax off. Heat belongs to the song's
  sections (the loudness over 8 bars), not its beat; Lava Lamp's beat hand is the press (57-2).
- **57-10b** (S, open): `magnetWalk` at `0.7` sweeps `y` across `0.304..0.696`, leaving a 16:9 `uvToFluid` frame (`0.313..0.688`), and `sin(t * 1.3 + 1.1)` starts at `0.675` instead of `0.500` on `t = 0`. Kept untouched here because `scripts/ferropour.mjs:161` copies the exact formula; keep the walk inside the visible aspect bounds and start at phase 0.
- **57-11** The look-change fade holds a gated cord to its depth step: `npm run desk` holds every
  patch to 0.03 of a depth a tick in a one-second change, which caps any hit cord that no other
  look carries at 0.6 (Splodascope's squeeze, Night Sea's shake, Cyberpunk Neon's lamp) and sets
  the pulse at a quarter. A gated cord only acts on its hit, so its depth between hits draws
  nothing; whether the bar should read a gate's depth at its hits rather than per tick is the
  owner's call (a check's bar), with the reel's 0.8 squeeze and 1 g shake waiting on it.
  - 2026-12-26, #2497: the fade bar turned Solar Flare's puff round. Its straw blew outward (depth -0.6) and from Comet   River's (0.5) that read 0.055 of a depth a tick against 0.03; it blows in now.
- **57-15** Night Sea is still under its lock before 57-1 (0.24 against 0.33; Faraday Gain 1
  measured 0.22, so the brighter waves are not it). Left untested of #1399's changes on it: the
  kick shake (0.6 g gate) together with the level press, and the pulse moved to the snare.
  Film those two, one at a time, on the MacBook Pro.

- **57-17** The kick squeeze is longer than a beat: the gate holds while Kick hit decays over
  its 0.3 line (0.35 s on a full kick) and lets up over 0.25 s, so at 122 bpm (0.49 s) the glass
  is still about half down when the next kick comes, and each stroke is half a stroke. Filmed
  on the MacBook Pro (2026-12-11, cord patched on 57-16's build): a 0.08 s let-up took Foam
  Light's kick frame from 3.19x to 3.79x and its lock 0.16 -> 0.18, and the let-up on the
  off-beat (threshold 0.45, release 0.08) to 4.40x and 0.24; on Classic both lost (lock 0.15 ->
  0.10 and 0.14, the off-beat take peaking at 267 ms), because Classic's own motion drowns the
  squeeze (57-19). A threshold sets the hold by the kick's strength, so it is not the fix: a
  stroke paced by the beat clock's period (down on the kick, up on the off-beat) is the real
  hand, and needs the period in the cord gate.
- **57-18** Live, the plate answers later than a film shows: the ear and the frame's patch read
  (17 to 33 ms) are all a film sees, and the show adds the step, the compositor, the display and
  the projector's own lag (tens of ms on the Nebula X1) against the speakers' own delay. Audio
  ahead of picture is noticed from about 45 ms (ITU-R BT.1359), picture ahead of audio only past
  about 100 ms, and the point that reads as together has the picture slightly ahead. The beat
  clock already fires its kick `beatLead` early for the old plate kick; the cords' hits (press,
  bloom, squeeze, pulse) read the heard onset only. Put the hits on the clock's predicted beat
  when it is locked, with the rig's own lead measured (a phone film of the wall with its sound,
  folded as `fold.mjs` folds a take), not guessed.
- **57-19** Classic's own motion drowns its beat: its median frame-to-frame motion is 17 against
  2 to 4 on Galaxy, Night Sea, Splodascope and Foam Light, so its kick squeeze moves the frame
  after a kick only 1.4 to 1.5x and its lock sits at 0.15 whatever the squeeze does (57-17's
  takes). Find what churns Classic between the kicks (its pours, Turbulence, the stir, the
  convection) and which of it is not a real projectionist's dish; the beat cannot read over it.
  - 2026-12-24, #2136: Once `docs/plan/needs/57-19-classicbeat-mac.md` runs on a free GPU, choose the real-physics fix from `--ablate` (likely crisp `GlassPress` down/up timing on Classic without breaking `glassfilm`/`classichand`, resolving the duplicate `areaPress` gate overlap, and removing the unintended `0.38` `mid -> turbulenceScale` stir cord laid when `prepBeatLooks` raised `audioImpact` before `layStirCords`), add real red-on-main / green-after bars to `scripts/classicbeat.mjs`, verify `--check-silent` shows 0 differing pixels, and run `classicdish` and `classichand`.
  - 2026-12-24, #2332: Once `docs/plan/needs/57-19-classicbeat-mac.md` runs on a free GPU, choose the real-physics fix from `--ablate` (likely crisp `GlassPress` down/up timing on Classic without breaking `glassfilm`/`classichand`, resolving the duplicate `areaPress` gate overlap, and removing the unintended `0.38` `mid -> turbulenceScale` stir cord laid when `prepBeatLooks` raised `audioImpact` before `layStirCords`), add real red-on-main / green-after bars to `scripts/classicbeat.mjs`, verify `--check-silent` shows 0 differing pixels, and run `classicdish` and `classichand`.
  - 2026-12-25, #2332: Classic on a kick, difference median 3.84, between beats 3.16, on the kick 4.92; without   beatSqueeze 0.40, without areaPress 2.97, without plateCurve 6.58. Club 3.43, without beatSqueeze 0.21.
  - 2026-12-24, #2467: Once `docs/plan/needs/57-19-classicbeat-mac.md` runs on a free GPU, choose the real-physics fix from `--ablate` (likely crisp `GlassPress` down/up timing on Classic without breaking `glassfilm`/`classichand`, resolving the duplicate `areaPress` gate overlap, and removing the unintended `0.38` `mid -> turbulenceScale` stir cord laid when `prepBeatLooks` raised `audioImpact` before `layStirCords`), add real red-on-main / green-after bars to `scripts/classicbeat.mjs`, verify `--check-silent` shows 0 differing pixels, and run `classicdish` and `classichand`.
  - 2026-12-25, #2467: Classic on a kick, difference median 3.84, between beats 3.16, on the kick 4.92; without   beatSqueeze 0.40, without areaPress 2.97, without plateCurve 6.58. Club 3.43, without beatSqueeze 0.21.
  - 2026-12-26, #2467: Classic's churn between beats comes partly through the same cord as 59-57k, so read both before   changing either.
  - 2026-12-26, #2467: Lava Pop's (id `classic`) press cord is one of the things that moves it between beats. Its GPU baseline   should be read on a build with this in it.

- **57-25a** (S, open): **the gas an air stone gives back is not in the liquid.** Its bubbles dissolve and the carbon
  dioxide is dropped. Fizz's liquid holds a gas of its own (`bubbleGas.ts`), and should be given it.

- **57-25b** (S, open): **other hands on the hats may be one stroke for a whole run of fast ones.** The gate that
  kept a stone to one bubble is the same for every cord: `areaPour` on `hatsHit` in `src/presets.ts` says "a drop
  a hat". Seen in the code, not measured; measure it on eighths at 120 first.

- **57-25c** (S, open): **Fizz spreads its gas too slowly in oil.** `bubbleGas.ts` scales carbon dioxide's rate from
  water by the whole viscosity (Stokes–Einstein); a small molecule in oil is some ten times faster than that
  (Hayduk and Minhas, which `airStone.ts` uses). Changing it changes how Fizz looks, so it needs its film.

- **57-20c** (S, idea): the 9° is one named number (`BREATH_SLANT`) that `AirDents.blow` takes as an argument.
  A straw's height could be a control: steeper is a rounder, deeper mark and less drag along.

- **57-21** (M, open): a **soap drop on the snare**. A drop of surfactant lowers the surface tension where it
  lands and the liquid is pulled away from it (Marangoni), so a hole opens on each clap and closes slowly. The
  Pour hand can already hold the Soap liquid; no look has it on a hit. For Soapy Mess, Mushy Mushy, Louche and
  Foam Light. Check: the ring round the drop moves outward on the snare, and the far side does not. Data and a
  check: suits Antigravity once the check is written.
  - 2026-12-27, #2520: check written, `npm run soapdrop -- --owed=soap` and its half with no GPU,   `npm run soapdrop -- --node --owed=soap`; the build takes `soap` out of both lines. One cord a look, data only.   Give the cord a smaller `size` and no `wander`, or `npm run drumplaces` turns red.

- **57-21b** (S, new, gap): soap does not stir two colors of the same strength. What the solver moves under
  soap is how dense the color is (SOAP_EXCHANGE_METRES), so a red ring in an equally dense blue stays where
  it is (10.36 mm before and after 20 steps, against 12.27 on clear liquid), where in a dish the surface would
  carry the red out over the blue. A drop of soap shows most on a plate with clear places.

- **57-22** (M, open): a **stirring bar**: the magnet that spins under a dish on a lab stirrer. Its speed
  follows the bass, up in about a second and down by the liquid's own drag, and it drives a vortex at one
  place, not the dish. For Microscopic Chaos, Fractal Dream and Classical Vibe. Needs a hand with a role
  (57-5) and takes over from the turn that saturates (57-8).

- **57-23** (M, open): a **reagent drop starts a wave**. On Chemical Clock and Chemical Garden the kick
  touches the gel with activator at a place that moves on, so rings run out from each hit and meet. The drop
  exists (25i); what is missing is the snare and the kick at different places, so two sets of rings cross.

- **57-24** (S, open): **the drums in different places**. On a look with no areas kick, snare and hats all
  work the middle. Give the hands three places a third of a turn apart, so the eye can tell the drums apart by
  where, which it does faster than by what. Data only: suits Antigravity with a check that reads the three
  places.
  - 2026-12-27, #2520: check written, `npm run drumplaces -- --owed=places`; the build takes out `places`. It needs a new   field on a cord (with its clean-up, its control on the desk and the phone, and the shared file's formats),   so it is code and not only data. The hats' air stones (57-25) may stay where they lie if the kick's place is   turned a little away from them: (0.12, 0.34) leaves the nearest two drums 0.54 apart.

- **57-26** (S, open): a **tilt of the dish on the bar**: the plate leaned a few degrees on the downbeat, so
  the heavy dye runs a little and comes back (Plate Upright is there; no look has it on the music). The liquid
  moves in the picture and the picture stays. For Louche, Chemical Garden and Roy.

- **57-27** (S, open): **the lamp by the song's section**, not its beat: the bulb's lever over 8 bars, with
  the filament's own lag, so a chorus is warmer than a verse. Slow, so it is no flash. With 57-9's heat.

- **57-28** (S, idea): a following draught (Blow with no gate) on a quiet look such as Classical Vibe. Left out
  here because stirring that never stops mixes the dyes; needs a minute's film to see whether they hold.

- **57-29** (S, open): Glass Roll (a hand rolling the glass, being added for Lava Pop) on the bar for Moiré
  Waves and Scan Relief once it is in.
