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
- **57-5** Acid Trip's paddle on the kick (the reel's stir move, beat lock 0.03 to 0.17): needs a
  music role for a paddle, since a whole-plate hand that is not one of the music's hands is one
  no one finds on the desk (`npm run musiccords` 2); adding a role changes `MUSIC_ROLES`, read by
  sanitizeSettings and the desk.
- **57-6** The music's stir (Sound · Mid on Turbulence, lib/stir.ts) is the old block's eddies:
  a continuous curl-noise stir that follows the mids, off the beat, and not a real phenomenon.
  Replace it with real hands (a paddle on the hit, 57-5) once the films say what dropping it
  does (this PR's `nostir-` takes), and re-derive `npm run musicstir`'s rule with the owner.
- **57-7** Rock is too gentle (beat lock 0.06 at Plate Rock 3): the thin gap's Darcy flow under
  a tilt, u = (h²/12μ)ρg sinθ, is slow at 2 mm under oil's viscosity, so a tilt on the half bar
  moves the liquid a few percent of the plate. A real dish is rocked further and faster on a
  show; let the dial reach the tilt a hand gives (tens of degrees) and pace it by the bar.
- **57-8** Spin saturates into a steady whirl: a kick on Rotation Speed adds a turn the liquid
  keeps (spin-up over h²/ν, seconds), so it whirls. A hand twisting the dish on the beat turns it
  and back: an alternating twist (net zero), whose Stokes layer the liquid answers on each beat.
- **57-9** Boil cannot ride a beat: heat diffuses across a blob in seconds (κ ≈ 1e-7 m²/s), so
  heat on the kick shows bars later and more heat sweeps the wax off. Heat belongs to the song's
  sections (the loudness over 8 bars), not its beat; Lava Lamp's beat hand is the press (57-2).
- **57-10** The magnet pumps only a little on the kick: find whether it is the field (magnetPulse
  caps at the dial), the spikes' growth time in the solver against a real ferrofluid's tens of
  milliseconds, or the drift that walked the magnet off the frame in the reel's round 2.
- **57-11** The look-change fade holds a gated cord to its depth step: `npm run desk` holds every
  patch to 0.03 of a depth a tick in a one-second change, which caps any hit cord that no other
  look carries at 0.6 (Splodascope's squeeze, Night Sea's shake, Cyberpunk Neon's lamp) and sets
  the pulse at a quarter. A gated cord only acts on its hit, so its depth between hits draws
  nothing; whether the bar should read a gate's depth at its hits rather than per tick is the
  owner's call (a check's bar), with the reel's 0.8 squeeze and 1 g shake waiting on it.
- **57-15** Night Sea is still under its lock before 57-1 (0.24 against 0.33; Faraday Gain 1
  measured 0.22, so the brighter waves are not it). Left untested of #1399's changes on it: the
  kick shake (0.6 g gate) together with the level press, and the pulse moved to the snare.
  Film those two, one at a time, on the MacBook Pro.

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
