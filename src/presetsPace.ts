import type { Preset } from './presets';
import type { VisualizerSettings } from './types';

/*
  The lively looks worked as hard as a real show works its dish (PLAN 48q).

  What was found (2026-11-12): the study that filmed every look against the
  owner's references and two real shows read each look's turnover, the time
  the flow takes to carry a form across its own size (`npm run watch`'s
  physics read, reelreader/scripts/watchphysics.mjs), and 25 of 33 liquid looks turned
  over several times slower than a real show: Galaxy in 12 s, Home Movie in
  10, Aurora and Jellyfish in 9, against the Joshua Light Show's 1.5 s and a
  modern oil-and-water show's 2.4. A closer camera did not close the gap, so
  it is the forcing, not the picture: the liquid is not being worked.

  What works a real dish, and what this file turns up on each look that is
  meant to be lively. Nothing here speeds up the clock (PLAN 38u-6 is the
  clock's own item), adds a stir that no dish has, or moves the frame; every
  key below is a thing an operator does to the plate, already simulated and
  already checked on its own:

    - plateRock, the hand tipping the dish on the one and three
      (lib/plateRock.ts, `npm run rides`). On a thin gap a uniform liquid
      tipped does not move at all (Hele-Shaw: the tilt is balanced by the
      pressure piled at the rim); only a difference in density does, the
      heavy dye sliding downhill and the light oil rising, at a speed that
      goes as the gap squared and the tilt. So a harder lean drives exactly
      the motion a real dish has and nothing else. The dial is a real hand's
      lean up to its 0.45 default and past real above it; these stay under
      one, a firm hand rather than a thrown one.

    - beatSqueeze, the rhythm sheet: a clock glass pressed into the liquid on
      each kick (lib/squish.ts kickPress), the Joshua Light Show's own
      technique and the reason their turnover is the fastest in the library.
      The press is a squeeze flow, the liquid driven out radially from under
      the glass and drawn back as it lifts (Saffman–Taylor fingering on the
      lift where the look has it), so each kick shears the forms it touches.

    - automateRate, how often the hands pour: a real operator keeps the dish
      fed, and a pour landing carries its own momentum into the plate.

    - gapThickness, the liquid in the gap. This is the one that mattered.
      Every look runs on the thin gap (a Hele-Shaw cell), and no look set its
      Thickness, so every look ran at the 0.45 default: light mineral oil,
      22 cSt (lib/turntable.ts thicknessViscosity, 1 cSt × 10^(3t)). But these
      looks are water-borne dye, by their own descriptions and settings
      (Galaxy even asks for viscosity 'thin', which the thin gap does not
      read; PLAN 48q-1), and a real show's dish is water: 1 cSt. In the gap
      every push goes at Darcy's speed, h²Δρg sinθ / 12μ, and a pour or a
      press keeps going for h²/12ν before the walls take it, so a liquid at
      a quarter of the viscosity moves four times as fast under the same
      rock and coasts four times as long after the same pour.

      Why not water itself: filmed at 1 cSt the looks turned over fast and
      stirred their colours into one (Red Cabbage's colourfulness 83 to 51,
      Home Movie's dark share 27% to 6%, a flat yellow plate). So each look
      sits at 4–8 cSt (Thickness 0.2–0.3), a thin water-and-glycerine,
      the thinnest that kept its colours and its dark on the film. Whether
      water's mud is the real stirring or the plate's grid is PLAN 48q-2.

      The first try (rock, press and pours alone, at light oil) was filmed
      and missed the bar: the median look turned over only 1.07 times as
      fast as before, and three turned over slower, because in a 22 cSt gap
      a harder hand mostly piles pressure at the rim.

  Each look gets only the forcings that suit what it is, toward the Joshua
  Light Show's pace. The calm-by-name looks, Galaxy and Milk Marble, are not
  here: filmed three ways (a harder hand at light oil, at water, at 4–8 cSt)
  neither turned over any faster (Galaxy 7.7 s before, 8.0, 9.3 and 8.0
  after; Milk Marble 6.4 before, 7.2, 6.4 and 7.6), because what thins and
  stirs them grows their forms as fast as it speeds them; PLAN 48q-3. Comet
  is not here either: it is a torrent that carries its ink off the plate, so
  a thinner liquid only empties the plate sooner. Filmed thinner, its
  streamers faded to black (colourfulness 33 before, 3 at 5.6 cSt, 16 at 11,
  24 at 16 cSt) while it turned over little faster (4.55 s, then 4.0 at
  16 cSt). Its pace is the stream's own, PLAN 48q-4. Aurora, Jellyfish and Solar Flare are not here: filmed for
  48q, they already turn over inside the real shows' range (1.1, 2.5 and
  2.4 s on the main this went out from). Classic is not here either: it is
  being rebuilt on its own (PR #923). Splodascope is not here: on the film
  before the plate's slope fix (#949) it turned over 1.30 times as fast at
  0.65 rock, 0.4 squeeze, 0.16 pours and Thickness 0.3, but filmed again
  after that fix, two takes a setting on the same code, its old settings
  turned over in 3.74 s at colourfulness 134 and the paced ones in 4.36 s at
  83 (4.50 s and 89 at Thickness 0.4): slower and muddier both ways, its
  crowd of oil drops broken up by the harder hand. Its pace is PLAN 48q-5.
  Home Movie sits at 0.3, not the 0.275 it was first set to, because at
  0.275 it kept only 12% near black against 26% before. The numbers each look was filmed at,
  before and after, are in the PR that set them and in PLAN 48q, and
  `npm run pace` holds the table to them.

  Every key is written whole on each look rather than left to the default,
  so the look reads its pace from this table alone: a later change to a
  default (the record's 0.45 rock, light oil's 0.45 Thickness) cannot move a
  paced look, and `npm run pace` holds the defaults the table was measured
  against.

  A pass of its own beside presets.ts, because that file is at the 100 KB line
  (`npm run sizes`). It runs in layLooks (presetsLay.ts) after the moiré pack
  is made from the house looks (the pack keeps its own pace) and before the
  music's stir and hands, so those read each look's final settings.
*/
export type PaceKey = 'plateRock' | 'beatSqueeze' | 'automateRate' | 'gapThickness';
export type Pace = Pick<VisualizerSettings, PaceKey>;

export const PACE: Readonly<Record<string, Pace>> = {
  'crowd-plate':   { plateRock: 0.6,  beatSqueeze: 0.5,  automateRate: 0.18, gapThickness: 0.2 },
  'red-cabbage':   { plateRock: 0.7,  beatSqueeze: 0.4,  automateRate: 0.24, gapThickness: 0.25 },
  'oil-and-water': { plateRock: 0.7,  beatSqueeze: 0.45, automateRate: 0.14, gapThickness: 0.3 },
  'home-movie':    { plateRock: 0.8,  beatSqueeze: 0.5,  automateRate: 0.3,  gapThickness: 0.3 },
};

/*
  How each look's dish is rocked (PLAN 57-30, lib/rockStyles.ts). Every look
  was rocked the same way, a tip on the one and the three with the direction
  turning by the golden angle, so forty looks danced one dance. The hand that
  is right depends on what is in the dish:

    - sway, one slow lean a bar: thick or layered liquid, which a quick tip
      cannot move before the next one takes it back (Oil & Water), and the
      looks whose picture is a hanging or drifting thing (the aurora's curtain,
      the jellyfish, Velvet Underground's syrup, the swell of Night Sea, and
      Soap Film, whose bands slide down the way the film leans).
    - swirl, the lean's direction running round once a bar: a glass turned in
      the hand. Red Cabbage because that is how a chemist mixes an indicator,
      Galaxy because its arms already wind that way.
    - rock, as it was, for everything else, and for every look about a kick.

  And the one of them where the liquid itself may run with the song, by name
  (`FRAME_MOVING_LOOKS`, lib/plateRock.ts, which says why, how small, and which
  two were filmed and left out).

  And how far the pool leans under each (Rock Depth, PLAN 57-30f,
  lib/coverLean.ts). The rock above could be seen on few of these: a tip moves
  a heavy colour past a light one, and in a dish of one weight nothing. The
  pool deepening on the low side shows in any colour. The numbers are not one
  number because the liquids are not: each is set so that the loud part of a
  made song (`npm run rockbeat`, 95 frames in 100) leans the pool by a third
  to a half at the rim, a tenth to a fifth of the light at the picture's sides,
  and the quiet part by almost nothing. Oil at Thickness 0.45 is slow to run
  to the low side and wants two thirds of the dial, a film of about 2.5 mm; the
  thin dishes run at once and want a tenth of it, a glass held close.

  Without it, and why:
    - Bass Drop and Red Cabbage slide with the rock already (Frame Sway).
    - The mandalas and the camera loops, which are named 0 where they are made
      (presetsKinds.ts, presetsVideo.ts): a mirror shows one side of the dish
      everywhere, so its deepening is the whole picture dimming on the beat,
      and a loop feeds the brighter side back to itself.
    - Light on bare glass, gels and cut card, and Soap Film's bare film: there is
      no colour in the pool to deepen. Glow Ink and Spark Field make their own.
    - Milk Marbling and Turing Print, which are named and rocked as calm.
    - The closeups (Macro Bead, Lace Run, Ferro Drop): a frame that is a tenth
      of the dish sees the whole of its picture deepen together.
    - The owner's own saved looks (presetsOwner.ts), kept as they were saved.
*/
export type Rocking = Pick<VisualizerSettings, 'rockStyle' | 'frameSway' | 'rockDepth' | 'dropMove' | 'dropAmount'>;

export const ROCKING: Readonly<Record<string, Rocking>> = {
  'soap-film':          { rockStyle: 'sway' },
  'red-cabbage':        { rockStyle: 'swirl', frameSway: 0.2 },
  'spiral-galaxy':      { rockStyle: 'swirl', rockDepth: 0.7 },
  'oil-and-water':      { rockStyle: 'sway', rockDepth: 0.18 },
  'aurora-borealis':    { rockStyle: 'sway', rockDepth: 0.7 },
  'jellyfish-bloom':    { rockStyle: 'sway', rockDepth: 0.75 },
  'velvet-underground': { rockStyle: 'sway', rockDepth: 0.75 },
  'night-sea':          { rockStyle: 'sway', rockDepth: 0.15 },
  // tide-pool sways too, from its own row (presetsTide.ts).
  'tide-pool':          { rockDepth: 0.7 },
  // Lava Pop gets Stir at amount 1 (`STIR_DIAL` = 0.14 in lib/dropMoves.ts): held at 0.5 it ran 6.8× faster at 6.4× the cost and 38w-1 filmed its cells tearing into smears within a second, and 0.25 ran at 2.97× the Courant cost; 0.14 runs 1.84× faster at 1.92× the cost (inside the twice-cost bar), with under 3% solid rotation. The film (57-70c) still judges cell crispness.
  'classic':            { rockDepth: 0.8, dropMove: 'stir', dropAmount: 1 },
  'comet':              { rockDepth: 0.7 },
  'cyberpunk':          { rockDepth: 0.7 },
  'acid-trip':          { rockDepth: 0.7 },
  'microscopic-chaos':  { rockDepth: 0.7 },
  'solar-flare':        { rockDepth: 0.7 },
  'neon-coral-reef':    { rockDepth: 0.7 },
  'stardust-collapse':  { rockDepth: 0.7 },
  'poster-1969':        { rockDepth: 0.65 },
  'cell-bloom':         { rockDepth: 0.7 },
  'crowd-plate':        { rockDepth: 0.12 },
  'chemical-clock':     { rockDepth: 0.7 },
  'magnet-garden':      { rockDepth: 0.7 },
  'home-movie':         { rockDepth: 0.12 },
  'clock-glass':        { rockDepth: 0.7 },
  'splodascope':        { rockDepth: 0.7 },
  'foam-cells':         { rockDepth: 0.7 },
  'foam-light':         { rockDepth: 0.7 },
  'louche':             { rockDepth: 0.7 },
  'chemical-garden':    { rockDepth: 0.6 },
  'ferro-paint':        { rockDepth: 0.7 },
  'saffron-lace':       { rockDepth: 0.7 },
};

export function layPaceLooks(looks: Preset[]): void {
  for (const look of looks) {
    const pace = PACE[look.id], rocking = ROCKING[look.id];
    if (pace || rocking) look.settings = { ...look.settings, ...pace, ...rocking };
  }
}
