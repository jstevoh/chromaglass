/**
 * The panel's sliders a hand rides, as MIDI learns them (PLAN 35c-9).
 *
 * ## What was wrong
 *
 * A desk could pin 370 controls and a knob could learn 274 of them. The other
 * 96 were sliders the Settings panel draws and a desk can carry, but nothing
 * that reads `LEARNABLE_SETTINGS` could be given one: not a knob or a fader,
 * not a DAW lane, not the phone's DAW bridge, not the music. Exposure, Lamp
 * Warmth, Film Stock, Plate Pressure, Gravity, Ferrofluid and Magnet Strength
 * were among them, which are dials a performer rides through a set.
 *
 * Nobody had decided that. The learnable list was written by hand, a row at a
 * time, as each control was first wanted on a fader. The pinnable list was
 * generated afterwards from the panel's source, every slider it draws at the
 * range it draws it. Which of those a hand would ride was never asked of the
 * second list as a whole.
 *
 * ## What is here
 *
 * The 87 of the 96 that are ridden, in the order the panel's list held them.
 * Each keeps the range, the step and the `wanderSpan` it had as a pinnable
 * control, and the same travel: the eight whose curve sat in `PANEL_CURVES`
 * (`midi.ts`) carry it in their own row now, which is where `curveOf` looks
 * first. So a desk that already pinned one draws it and moves it as before,
 * and `npm run panel` still holds every range to the one the sheet draws.
 * Each is also one the patch bay takes as a target, so the music may ride all
 * 87 (`soundMappable`): `npm run learn` counts 288 of the 361 learnable
 * settings, where it counted 201 of 274.
 *
 * ## What is not, and why
 *
 * Nine stay pinnable only, in `deskPins.ts`. Each is set for a room or a show
 * rather than ridden in one:
 *
 * - `sensitivity`, `bassBoost`, `beatPrediction`: the audio input's and the
 *   beat clock's calibration, set against a room's sound once.
 * - `sceneDeadzone`, `sceneSmooth`: the room camera's calibration.
 * - `markScale`, `markX`, `markY`: the logo's size and place. The plan item
 *   names the logo's place as its example of what should not be learned. Its
 *   opacity is another matter, and is below.
 * - `layerCount`: one plate or two is a switch in how the plate is built, not
 *   a travel. The patch bay does not take it as a target either
 *   (`NOT_A_TARGET`, `sceneMap.ts`).
 *
 * ## Why a file of its own
 *
 * `midi.ts` stood at 90.3 KB of the 100 KB `npm run sizes` allows a file, and
 * these rows written into it took it to 96.4 KB. New code for a big file goes
 * in a module beside it. The mixer's rows (`MIX_CONTROLS`, `mixer.ts`) and the
 * row fades (`FADE_CONTROLS`, `mixFade.ts`) already reach the list that way:
 * kept with what they describe, and spread into the one list every surface
 * reads.
 */

import { LAMP_WARMTH_MAX } from './lampKelvin.ts';
// Only the type. `midi.ts` imports this file for the list, so a value imported
// back from it would be read before `midi.ts` had set it. A type import is
// erased by tsc, by esbuild and by node's type stripping alike, so nothing of
// `midi.ts` runs from here; and the rows below are held to the one shape that
// list declares, where a copy of the shape written here could drift from it
// without an error.
import type { LEARNABLE_SETTINGS } from './midi.ts';

/**
 * The most dye diffusion any look is given (H2, docs/roadmap.md).
 *
 * The pass costs the same whatever rate it is handed, and it is skipped
 * outright at zero, so a rate is a full solver stage bought for whatever
 * softening it buys. Measured on the same plate with the rate toggled under
 * it, the looks that leaned hardest on it were *sharper* without it — more
 * hard edges, more structure at 1 and 4 px, the same coverage and the same
 * colours. A fifth of where this sat before.
 *
 * Named here rather than written into each place that needs it because it is
 * needed in three: this list's range, the presets, and the dice roll in
 * `lucky.ts` — and it was the roll that was missed, at ten times over.
 *
 * In this file, beside the control whose top it is, rather than in
 * `deskPins.ts` where it was first written: `deskPins.ts` imports the
 * learnable list, the list (through `midi.ts`) imports this file, and a value
 * read back up that chain would be read before it was set. `deskPins.ts`
 * passes it on, so `lucky.ts`, which reads it from there, did not change.
 */
export const DIFFUSION_CEILING = 0.0002;

/** The 87 rows, spread into `LEARNABLE_SETTINGS` (`midi.ts`) ahead of the mixer's. */
export const PANEL_LEARNABLE: typeof LEARNABLE_SETTINGS = [
  { key: 'turbulenceDetail', label: 'Turbulence Detail', min: 1, max: 4, step: 1 },
  { key: 'grainScale', label: 'Grain Fineness', min: 20, max: 1200, curve: 2, wanderSpan: 840 },
  { key: 'layerScaleVariety', label: 'Layer Scale Variety', min: 0, max: 2, wanderSpan: 1 },
  { key: 'boundaryContrast', label: 'Boundary Glow', min: 0, max: 1 },
  { key: 'glossiness', label: 'Glossiness', min: 0, max: 1 },
  { key: 'colourBody', label: 'Colour Body', min: 0, max: 1 },
  { key: 'postBlurRadius', label: 'Post Blur', min: 0, max: 1.5 },
  { key: 'chromaticAberration', label: 'Chromatic Aberration', min: 0, max: 1 },
  { key: 'refraction', label: 'Refraction', min: 0, max: 1 },
  { key: 'microDroplets', label: 'Micro-Droplets', min: 0, max: 1 },
  { key: 'thinFilm', label: 'Thin Film', min: 0, max: 1 },
  { key: 'gelSpeed', label: 'Gel Speed (rpm)', min: 0, max: 30, curve: 2, wanderSpan: 3 },
  // The moiré pack's sheets (PLAN 45a). Their amount, turn and spin were
  // learnable before these and stay among `midi.ts`' own rows.
  { key: 'moireSlide', label: 'Moiré Slide', min: -0.5, max: 0.5 },
  { key: 'moireRatio', label: 'Moiré Scale', min: 0.5, max: 2 },
  { key: 'moireDensity', label: 'Moiré Lines', min: 4, max: 400 },
  { key: 'moireGap', label: 'Moiré Gap (mm)', min: 0, max: 20 },
  { key: 'moireCurl', label: 'Moiré Curl', min: 0, max: 1 },
  { key: 'lampWarmth', label: 'Lamp Warmth', min: 0, max: LAMP_WARMTH_MAX },
  // Film stock (F1): what the whole show is photographed on, as against the
  // `film*` settings, which drive the projector that plays video through dye.
  { key: 'stock', label: 'Film Stock', min: 0, max: 1 },
  { key: 'stockGrain', label: 'Grain', min: 0, max: 3, curve: 2, wanderSpan: 1 },
  { key: 'stockGrainSize', label: 'Grain Size', min: 1, max: 16, curve: 2, wanderSpan: 5 },
  { key: 'stockWeave', label: 'Gate Weave', min: 0, max: 12, curve: 2, wanderSpan: 3 },
  { key: 'stockGate', label: 'Gate Edge', min: 0, max: 1 },
  // Liquid physics lenses (PLAN 34a-11): solver-driven WGSL material optics over fluidVel/fluidField.
  { key: 'physicsLens', label: 'Physics Lens', min: 0, max: 1 },
  { key: 'physicsLensDetail', label: 'Lens Detail', min: 0, max: 1 },
  // Real-physics 3D optics, chromatic photon caustics, dipole SSS & spatial falloffs (PLAN 34a-20).
  { key: 'ssfrDroplets', label: '3D Droplets', min: 0, max: 1 },
  { key: 'ssfrGloss', label: 'Droplet Gloss', min: 0, max: 1 },
  { key: 'photonCaustics', label: 'Photon Caustics', min: 0, max: 1 },
  { key: 'causticDispersion', label: 'Prism Spread', min: 0, max: 1 },
  { key: 'subsurfaceGlow', label: 'Subsurface Glow', min: 0, max: 1 },
  { key: 'falloffRadius', label: 'Zone Reach', min: 0.05, max: 1 },
  { key: 'falloffSoftness', label: 'Zone Feather', min: 0.05, max: 1 },
  // Real-physics GPU Living Matter solvers (PLAN 34a-21).
  { key: 'particleTracers', label: 'Lagrangian Tracers', min: 0, max: 1 },
  { key: 'tracerShimmer', label: 'Mica Shimmer', min: 0, max: 1 },
  { key: 'physarum', label: 'Slime Network', min: 0, max: 1 },
  { key: 'physarumSense', label: 'Forage Reach', min: 0, max: 1 },
  { key: 'dlaGrowth', label: 'Crystal Growth', min: 0, max: 1 },
  { key: 'dlaBranching', label: 'Dendrite Branching', min: 0, max: 1 },
  // Two-way thin-gap rheology coupling (PLAN 34a-15): Wyart–Cates DST jamming & Darcy–Hall odd viscosity.
  { key: 'shearThickening', label: 'Shear Thickening', min: 0, max: 1 },
  { key: 'oddViscosity', label: 'Odd Viscosity', min: -1, max: 1 },
  // Marbling partitioning & hand-on-glass stick-slip kinematics (PLAN 34a-17).
  { key: 'oilPartition', label: 'Oil Partition', min: 0, max: 1 },
  { key: 'stickSlip', label: 'Stick-Slip', min: 0, max: 1 },
  // Live 2D Beris–Edwards active nematic Q-tensor solver (PLAN 34a-18).
  { key: 'activeNematic', label: 'Active Nematic', min: 0, max: 1 },
  { key: 'transmission', label: 'Light Through Dye', min: 0, max: 1 },
  { key: 'exposure', label: 'Exposure', min: 0, max: 1 },
  { key: 'filmMix', label: 'Film Mix', min: 0, max: 1 },
  { key: 'filmKey', label: 'Film Key', min: 0, max: 0.9 },
  { key: 'macroHold', label: 'Shot Length', min: 1, max: 60, curve: 2, wanderSpan: 14 },
  { key: 'macroAimX', label: 'Macro Aim Across', min: 0, max: 1 },
  { key: 'macroAimY', label: 'Macro Aim Up', min: 0, max: 1 },
  { key: 'macroCells', label: 'Paint Cells', min: 0, max: 2, wanderSpan: 1 },
  { key: 'macroCellScale', label: 'Cell Size', min: 0.15, max: 3, wanderSpan: 1.35 },
  { key: 'macroLacing', label: 'Macro Lacing', min: 0, max: 1 },
  { key: 'macroDepth', label: 'Depth / Focus', min: 0, max: 1 },
  { key: 'macroRelief', label: 'Relief / 3D', min: 0, max: 1 },
  { key: 'dropLight', label: 'Drop Light', min: 0, max: 360 },
  { key: 'macroFine', label: 'Fine Detail', min: 0, max: 1 },
  { key: 'macroEdge', label: 'Fine Edges', min: 0, max: 1 },
  { key: 'platePressure', label: 'Plate Pressure', min: 0, max: 1 },
  { key: 'phaseAmount', label: 'Ferrofluid', min: 0, max: 1 },
  { key: 'phaseScale', label: 'Domain Size', min: 0, max: 1 },
  { key: 'phaseSharp', label: 'Phase Edge', min: 0, max: 1 },
  { key: 'magnetStrength', label: 'Magnet Strength', min: 0, max: 3, wanderSpan: 1 },
  { key: 'magnetHeight', label: 'Magnet Height', min: 0.02, max: 1 },
  { key: 'magnetX', label: 'Magnet Across', min: 0, max: 1 },
  { key: 'magnetY', label: 'Magnet Up', min: 0, max: 1 },
  { key: 'magnetWalk', label: 'Magnet Walk', min: 0, max: 1 },
  { key: 'plateCurve', label: 'Plate Shape', min: -1, max: 1 },
  { key: 'glassGrooves', label: 'Grooved Glass', min: 0, max: 1 },
  { key: 'depthDrag', label: 'Depth Drag', min: 0, max: 3 },
  { key: 'tempoSync', label: 'Tempo Sync', min: 0, max: 1.6, wanderSpan: 1 },
  { key: 'vorticityConfinement', label: 'Swirl', min: 0, max: 2, wanderSpan: 1 },
  { key: 'oilTension', label: 'Oil Tension', min: 0, max: 1 },
  { key: 'surfactantFlow', label: 'Soap Bursts', min: 0, max: 1 },
  { key: 'solutalBuoyancy', label: 'Dye Weight', min: 0, max: 2, wanderSpan: 1 },
  { key: 'plateUpright', label: 'Gravity', min: 0, max: 1 },
  { key: 'tiltDirection', label: 'Tilt Direction', min: 0, max: 360 },
  { key: 'doubleDiffusion', label: 'Heat Spread', min: 0, max: 2, wanderSpan: 1 },
  { key: 'ferroLabyrinth', label: 'Labyrinth', min: 0, max: 1 },
  { key: 'phIndicator', label: 'pH Indicator', min: 0, max: 1 },
  { key: 'bzReaction', label: 'BZ Reaction', min: 0, max: 1 },
  { key: 'liesegang', label: 'Liesegang Rings', min: 0, max: 1 },
  { key: 'thicknessOptics', label: 'Layer Depth', min: 1, max: 3 },
  { key: 'spectralOptics', label: 'Spectral Mix', min: 0, max: 1 },
  { key: 'plateSpring', label: 'Press Lift', min: 0, max: 1 },
  { key: 'rainDrip', label: 'Rain Drip', min: 0, max: 2, wanderSpan: 1 },
  { key: 'holdApart', label: 'Hold Apart', min: 0, max: 1 },
  { key: 'evaporationRate', label: 'Evaporation Rate', min: 0, max: 0.5, curve: 3, wanderSpan: 0.08 },
  { key: 'heatDecay', label: 'Heat Decay', min: 0.8, max: 1 },
  { key: 'airVelocity', label: 'Updraft', min: 0, max: 1 },
  { key: 'vibrationFrequency', label: 'Vibration', min: 0, max: 1 },
  { key: 'dropHeight', label: 'Drop Height', min: 0, max: 2, wanderSpan: 1 },
  { key: 'surge', label: 'Surge', min: 0, max: 1 },
  /*
    The ceiling is the control's own maximum, which is the only place a
    ceiling can honestly live.

    Dye diffusion costs 1.34 ms of a step and takes structure *out* of the
    plate — switched off on one running plate at 768², hard edges went from
    11.1% and 12.5% of pixels to 13.1% and 14.6%, the typical local gradient
    from 1.3 and 1.4 to 1.6 and 1.9, and the frame from 36.8 ms to 32.9
    (docs/webgpu-plan.md). It is not worth what it cost above about this, and
    the nine presets that were above it have come down.

    Lowered to 0.0002 from 0.001, measured at the top of the old range:
    Boiling Point, the heaviest diffuser there was, is still recognisably
    itself at the ceiling and carries *more* of the filament structure a
    boiling plate should have. What is kept is that some looks do lean on a
    little diffusion, so this is a ceiling rather than a switch — and the
    saving only arrives at exactly zero, where the solver skips the stage, so
    a look that wants none should say none.
  */
  { key: 'diffusionRate', label: 'Diffusion Rate', min: 0, max: DIFFUSION_CEILING },
  { key: 'buoyancy', label: 'Buoyancy', min: 0, max: 2 },
  { key: 'advection', label: 'Advection', min: 0, max: 2 },
  { key: 'damping', label: 'Momentum', min: 0.8, max: 1 },
  // The mark. Opacity above all, because taking a logo off between sets is a
  // thing a hand does on a fader rather than a thing anyone opens a panel for.
  // Its size and its place stay pinnable only (`deskPins.ts`): the item that
  // opened these rows to MIDI says itself that the logo's place is not one to
  // learn (PLAN 35c-9).
  { key: 'markMix', label: 'Logo Opacity', min: 0, max: 1 },
  { key: 'rotationSpeed', label: 'Rotation Speed', min: 0, max: 1.3, wanderSpan: 1 },
  { key: 'spinImpulse', label: 'Flick Strength', min: 0, max: 2, curve: 1.5, wanderSpan: 1 },
  { key: 'spinDrag', label: 'Plate Drag', min: 0, max: 1 },
  { key: 'spinDirection', label: 'Spin Direction', min: -1, max: 1, step: 1 },
  { key: 'spinWander', label: 'Spin Wander', min: 0, max: 1 },
  { key: 'spinAudioDepth', label: 'Spin From Music', min: 0, max: 1 },
  { key: 'ledSpeed', label: 'LED Rotation Speed', min: 0, max: 2 },
  { key: 'centerGravity', label: 'Center Gravity (Concave)', min: 0, max: 1 },
  { key: 'cometSpeed', label: 'Comet Flow', min: 0, max: 2 },
  { key: 'cometAngle', label: 'Flow Direction', min: 0, max: 360 },
  { key: 'gooeyEffect', label: 'Gooey Blending', min: 0, max: 1 },
];
