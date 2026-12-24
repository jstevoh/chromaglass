# 37x-12d: Logo keep, the logo held until the next look sweeps it away

Ships: 37x-12d

The owner, 2026-12-23, for the January show: the logo should come up between songs only when
pressed, stay over the look that is playing, and be swept away by the transition when the next
song's look starts. Until now Reveal logo held its beats (8 by default, 32 at most) and then
rods stirred it off on a kick, so a long gap between songs lost it, and a quick one kept it
over the next song.

Logo keep (`logoRevealKeep`, off by default, so today's beat hold is unchanged) makes a press
hold with no count. The reveal takes the look playing at the pour (`livePresetRef`'s id and the
handoff's start) and lets go on the first frame the look changes: a Go's handoff, or the
sequencer's adopt. The rods then draw through it as they do after a beat hold, so the logo is
carried off by the transition rather than cut. A cut (`applyPreset`'s lay) ends the reveal
quietly with the plate it clears. A song show's own reveal action, which names its beats,
keeps them. Desk: a switch under Logo hold in Settings, Logo & Titles. Phone: a switch on the
Title card. MIDI: none, a switch set before the show (as Logo melt).

Measured (`npm run logoreveal -- --keep`, its own shard lab47): the test logo, poured for 4 beats
with keep on (a beat hold would let go at 2 s) under the title check's lively flow, read 0.95
at 2 s and 0.936 the frame before the look changed at 6.25 s, never let go on the eight kicks
between; let go on the change's own frame (6.250 s, not a kick); 0.617 half a second on and
0.377 three seconds on (under the logo turned upside down, 0.485); 98.4% of its dye kept.
19 minutes in a cloud session (4 cores, beside other checks), so the arm is its own entry,
shard lab47, out of lab31 where the reveal's two arms already read up to 14 minutes on main.

## Found
- **37x-12d** (S, shipped): Logo keep: a press of Reveal logo holds until the next look starts,
  whose transition sweeps it off with the rods; off by default.
- **37x-12e** (S, open): the worker engine (`?engine=worker`) and the Mac's Dawn helper never see
  a press of Reveal logo: the ask is module state on the page (`askLogoReveal`), not a Command.
  A Command op in `src/engine/messages.ts` would carry it; that changes an export between
  domains, so the owner is asked first.
- **37x-12f** (S, idea): the dropped first ask, the logo left to drift apart very slowly on its
  own (no rods), for a closing image; the owner chose the keep instead for the show.
