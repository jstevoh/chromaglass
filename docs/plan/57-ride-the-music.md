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

