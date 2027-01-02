/**
 * The settings worth a MIDI fader or encoder, split out of `midi.ts` to keep
 * `midi.ts` under the 100 KB file-size limit (re-exported by `midi.ts`).
 */

import type { VisualizerSettings } from '../types.ts';
// Extensions kept so strip-types node harnesses can load this file directly.
import { MIX_CONTROLS } from './mixer.ts';
import { FADE_CONTROLS } from './mixFade.ts';
import { LENS_TYPE_MAX } from './lensUi.ts';
import { KALEIDO_FOLD_STEP, KALEIDO_MAX_FOLDS } from './kaleido.ts';
import { PANEL_LEARNABLE } from './panelLearnable.ts';

/**
 * The settings worth a fader, with their travel.
 *
 * The travel is the settings sheet's, number for number. It used to be MIDI's
 * own — Speed started at 0.005 where the sheet starts at 0, the macro zoom
 * stopped at 12 where the sheet, the zoom keys and the wheel go to 16, and the
 * folds ran 0 to 12 continuously where the sheet offers five buttons — so a
 * fader at the top of its travel was not the sheet at the top of its travel,
 * and every desk and patch that took its range from here inherited the
 * difference. `npm run panel` holds the two together now.
 *
 * `step` marks a control that only takes whole steps; see `deskPins.ts`.
 *
 * `wanderSpan` is the width the travel had before the dial was widened to its
 * extreme (the owner, 2026-10-31: every dial from very gentle to very
 * extreme). The hand and a fader reach `max`; Evolve's wander is still a
 * fifth of this old width (`dialWindow`, `drift.ts`), so a slow drift moves a
 * widened dial by what it always moved it by and never walks a look out to
 * the far end on its own. The far end is the performer's to take.
 */
export const LEARNABLE_SETTINGS: { key: keyof VisualizerSettings; label: string; min: number; max: number; step?: number; curve?: number; wanderSpan?: number }[] = [
  { key: 'dimmer',          label: 'Dimmer',           min: 0, max: 1 },
  // The room at night (lib/nightLamp.ts): less light, a warmer lamp, on any look.
  { key: 'night',           label: 'Night',            min: 0, max: 2, step: 0.05 },
  { key: 'stageMode',       label: 'Stage mode',       min: 0, max: 1, step: 1 },
  // Desk screen dimmer for dark rooms (PLAN 55-16): 25%..100%, never dims the plate.
  { key: 'deskBrightness',  label: 'Desk brightness',  min: 0.25, max: 1 },
  // Where the nearest viewers sit (lib/viewers.ts): Far, Middle, Close. A whole
  // step each, because it is a fact about the room set once at the load-in;
  // learnable all the same, as every setting is, for a rig that keeps its room
  // controls on a bank of buttons.
  { key: 'closestViewers',  label: 'Closest Viewers',  min: 0, max: 2, step: 1 },
  { key: 'audioImpact',     label: 'Sound Drive',      min: 0, max: 1 },
  { key: 'automateRate',    label: 'Evolve Speed',     min: 0, max: 3, curve: 2, wanderSpan: 1 },
  { key: 'globalSpeed',     label: 'Speed',            min: 0,   max: 0.3, curve: 3 },
  { key: 'twoProjectors',   label: 'Two Projectors',   min: 0, max: 1, step: 1 },
  // The projector bank (PLAN 51a): each lamp its variac to 160 V, each shutter its vane, the A/B crossfade linear in light.
  { key: 'projLampA',       label: 'Lamp A',           min: 0, max: 4 / 3 },
  { key: 'projLampB',       label: 'Lamp B',           min: 0, max: 4 / 3 },
  { key: 'projShutterA',    label: 'Shutter A',        min: 0, max: 1 },
  { key: 'projShutterB',    label: 'Shutter B',        min: 0, max: 1 },
  { key: 'projCross',       label: 'A/B Crossfade',    min: 0, max: 1 },
  // Each projector's focus (PLAN 51b): the head's rack, sharp at the middle.
  { key: 'projFocusA',      label: 'Focus A',          min: -1, max: 1 },
  { key: 'projFocusB',      label: 'Focus B',          min: -1, max: 1 },
  // A look change racked out and back (PLAN 51c): 0 off, a half the head's full rack, 1 a glow.
  { key: 'projRack',        label: 'Focus Dissolve',   min: 0, max: 1 },
  // A Go to the dark projector, the crossfade carrying the light (PLAN 51c-2): a switch.
  { key: 'projDeck',        label: 'Decks',            min: 0, max: 1, step: 1 },
  { key: 'dyeBudget',       label: 'Dye Budget',       min: 0.1, max: 1.2 },
  { key: 'turbulenceScale', label: 'Turbulence',       min: 0, max: 1 },
  { key: 'plateRock',       label: 'Plate Rock',       min: 0, max: 3, curve: 2, wanderSpan: 1 },
  { key: 'rockDepth',       label: 'Rock Depth',       min: 0, max: 1 },
  { key: 'dropAmount',      label: 'Drop Amount',      min: 0, max: 2 },
  { key: 'frameSway',       label: 'Frame Sway',       min: 0, max: 1 },
  { key: 'slosh',           label: 'Slosh',            min: 0, max: 1 },
  // A hand's tip of the flat plate, on two knobs (lib/handTilt.ts, PLAN 18a-13m): the middle is level.
  { key: 'plateTiltX',      label: 'Tilt Left/Right',  min: -1, max: 1 },
  { key: 'plateTiltY',      label: 'Tilt Up/Down',     min: -1, max: 1 },
  { key: 'kickBloom',       label: 'Kick Bloom',       min: 0, max: 4, curve: 1.5, wanderSpan: 1.5 },
  { key: 'melodyWalk',      label: 'Melody Walk',      min: 0, max: 2, wanderSpan: 1 },
  { key: 'beatSqueeze',     label: 'Beat Squeeze',     min: 0, max: 1 },
  { key: 'glassRoll',       label: 'Glass Roll',       min: 0, max: 1 },
  // A knob: a verse wants every kick, a chorus the one.
  { key: 'beatAccent',      label: 'Accent the One',   min: 0, max: 1 },
  { key: 'fingering',       label: 'Fingering',        min: 0, max: 1 },
  { key: 'beads',           label: 'Oil Beads',        min: 0, max: 1 },
  { key: 'beadDrops',       label: 'Bead Drops',       min: 0, max: 1 },
  { key: 'dishSpread',      label: 'Dish Spread',      min: 0, max: 1 },
  { key: 'cells',           label: 'Plate Cells',      min: 0, max: 1 },
  { key: 'bubbles',         label: 'Bubbles',          min: 0, max: 1 },
  { key: 'bubbleMelt',      label: 'Bubble Melt',      min: 0, max: 1 },
  { key: 'bubbleFizz',      label: 'Fizz',             min: 0, max: 1 },
  { key: 'bubbleWobble',    label: 'Bubble Wobble',    min: 0, max: 1 },
  { key: 'bubbleDrift',     label: 'Bubble Drift',     min: 0, max: 1 },
  { key: 'bubbleRaft',      label: 'Bubble Raft',      min: 0, max: 1 },
  { key: 'saturationBoost', label: 'Saturation',       min: 0, max: 3, wanderSpan: 1.5 },
  { key: 'edgeRelief',      label: 'Edge Relief',      min: 0, max: 1 },
  { key: 'crispEdges',      label: 'Crisp Edges',      min: 0, max: 1 },
  { key: 'pourSweep',       label: 'Pour Sweep',       min: 0, max: 1 },
  { key: 'projectorFocus',  label: 'Projector Focus',  min: 0, max: 1 },
  { key: 'bubbleGlow',     label: 'Bubble Glow',      min: 0, max: 1 },
  { key: 'bubbleTint',     label: 'Bubble Tint',      min: 0, max: 1 },
  { key: 'lacing',          label: 'Lacing',           min: 0, max: 1 },
  // The Roy look's own: the plate printed as a comic, a knob to print it by.
  { key: 'benDay',          label: 'Ben-Day Dots',     min: 0, max: 1 },
  { key: 'lightPlay',       label: 'Light Play',       min: 0, max: 1 },
  { key: 'lampMotion',      label: 'Lamp Motion',      min: 0, max: 1 },
  { key: 'lampHotspot',     label: 'Hot-Spot',         min: 0, max: 1 },
  { key: 'secondLamp',      label: 'Second Lamp',      min: 0, max: 1 },
  // The ground the dye is seen on (PLAN 18b): a fader fades a look from dye
  // as light on black to the lamp shining through it.
  { key: 'lampGround',      label: 'Lamp Ground',      min: 0, max: 1 },
  { key: 'heat',            label: 'Heat',             min: 0, max: 1 },
  { key: 'iridescence',     label: 'Iridescence',      min: 0, max: 1 },
  { key: 'camera',          label: 'Lens',             min: 0, max: 1 },
  // Stepped lens picker (0 = Classic, 1 = Standard, …; `lib/lensUi.ts`) and its optical dials (PLAN 31f-4).
  { key: 'lensType',        label: 'Lens Type',        min: 0, max: LENS_TYPE_MAX, step: 1 },
  { key: 'cameraShutter',   label: 'Shutter',          min: 0, max: 2, curve: 3 },
  { key: 'lensFNumber',     label: 'f-number',         min: 0, max: 22, curve: 2 },
  { key: 'lensDistortion',  label: 'Distortion',       min: 0, max: 3 },
  { key: 'lensDispersion',  label: 'Dispersion',       min: 0, max: 3 },
  { key: 'prismAngle',      label: 'Prism Turn',       min: -180, max: 180 },
  { key: 'focus',           label: 'Focus',            min: 0, max: 1 },
  { key: 'aperture',        label: 'Aperture',         min: 0, max: 1 },
  { key: 'bloom',           label: 'Bloom',            min: 0, max: 1 },
  { key: 'lightModel',      label: 'Light',            min: 0, max: 1 },
  { key: 'rays',            label: 'Rays',             min: 0, max: 4 },
  { key: 'raysLamp',        label: 'Rays Lamp',        min: 0, max: 2 },
  { key: 'sharpness',       label: 'Sharpness',        min: 0, max: 1 },
  { key: 'particles',       label: 'Dye Particles',    min: 0, max: 1 },
  { key: 'particleMix',     label: 'Particle Colour',  min: 0, max: 1 },
  { key: 'granulation',     label: 'Granulation',      min: 0, max: 1 },
  // A cube on the travel: 1 to 4000 is three and a half decades, real (1)
  // to the first stand-in's 300 to 600 in the bottom half, and 18e-2's
  // retuned stand-in (about 1500 to 3400, by the dye's colours: dyeIndex.ts)
  // in the top third.
  { key: 'dyeIndexBoost',   label: 'Dye Index Boost',  min: 1, max: 4000, curve: 3 },
  { key: 'glassSmear',      label: 'Glass Smear',      min: 0, max: 3, wanderSpan: 1 },
  { key: 'glassSmearAngle', label: 'Glass Direction',  min: 0, max: 360 },
  { key: 'macroZoom',       label: 'Zoom',             min: 1, max: 2 },
  { key: 'macroSync',       label: 'Macro Music Sync', min: 0, max: 1 },
  { key: 'macroChase',      label: 'Macro Chase',      min: 0, max: 3, wanderSpan: 1 },
  { key: 'hueJourney',      label: 'Hue Journey',      min: 0, max: 30, curve: 2, wanderSpan: 10 },
  // Read when a look is laid (PLAN 59-55): a knob sets how fresh the next opening is. Same Opening is a switch, not learnt.
  { key: 'openingVariety',  label: 'Opening Variety',  min: 0, max: 1 },
  { key: 'backgroundLoop',  label: 'Background Loop',  min: 0, max: 1.4, wanderSpan: 1 },
  { key: 'dishVignette',    label: 'Round Dish',       min: 0, max: 1 },
  { key: 'lumia',           label: 'Lumia',            min: 0, max: 1 },
  { key: 'lumiaSpeed',      label: 'Lumia Speed',      min: 0, max: 8 },
  { key: 'chemistry',       label: 'Chemistry',        min: 0, max: 1 },
  // The reaction's own (PLAN §26): Pearson's map, the stripe's width, and the print.
  { key: 'chemistryPattern', label: 'Pattern (Spots to Labyrinth)', min: 0, max: 1 },
  { key: 'chemistryWidth',  label: 'Pattern Width',    min: 0.1, max: 1 },
  { key: 'turingPrint',     label: 'Turing Print',     min: 0, max: 1 },
  { key: 'turingInk',       label: 'Turing Print Ink', min: 0, max: 1 },
  { key: 'turingDrift',     label: 'Turing Print Drift', min: 0, max: 1 },
  // Cut Gels and the slit-scan camera (PLAN 59-20).
  { key: 'cutGels',         label: 'Cut Gels',         min: 0, max: 1 },
  { key: 'cutSpeed',        label: 'Cut Speed',        min: 0, max: 4 },
  { key: 'cutCount',        label: 'Cut Count',        min: 0, max: 1 },
  { key: 'cutSize',         label: 'Cut Size',         min: 0, max: 1 },
  { key: 'cutHue',          label: 'Cut Colour',       min: 0, max: 360 },
  { key: 'cutSpread',       label: 'Cut Colour Spread', min: 0, max: 1 },
  { key: 'cutLiquid',       label: 'Cut Liquid',       min: 0, max: 1 },
  { key: 'cutLift',         label: 'Cut Lift',         min: 0, max: 1 },
  { key: 'cutKick',         label: 'Cut Kick',         min: 0, max: 1 },
  { key: 'cutSnare',        label: 'Cut Snare',        min: 0, max: 1 },
  { key: 'cutHats',         label: 'Cut Hats',         min: 0, max: 1 },
  { key: 'slitScan',        label: 'Slit-Scan',        min: 0, max: 1 },
  { key: 'slitSpeed',       label: 'Slit Speed',       min: 0, max: 4 },
  { key: 'slitReach',       label: 'Slit Reach',       min: 0, max: 1 },
  { key: 'slitAt',          label: 'Slit Place',       min: 0, max: 1 },
  { key: 'slitSweep',       label: 'Slit Sweep',       min: 0, max: 1 },
  { key: 'slitTurn',        label: 'Slit Turn',        min: -1, max: 1 },
  { key: 'slitFlash',       label: 'Slit Flash',       min: 0, max: 1 },
  { key: 'slitGel',         label: 'Slit Gel',         min: 0, max: 1 },
  { key: 'slitShut',        label: 'Slit Shutter',     min: 0, max: 1 },
  { key: 'gelWheel',        label: 'Gel Wheel',        min: 0, max: 1 },
  // The moiré pack's sheets (PLAN 45a): the ink, and the upper sheet's turn
  // and spin, the three a hand on the real stage plays.
  { key: 'moireAmount',     label: 'Moiré Sheets',     min: 0, max: 1 },
  { key: 'moireAngle',      label: 'Moiré Turn',       min: -180, max: 180 },
  { key: 'moireSpin',       label: 'Moiré Spin (rpm)', min: -30, max: 30 },
  // Video feedback (PLAN 59-19): the camera on the wall, every dial a hand's to ride.
  { key: 'feedback', label: 'Video Feedback', min: 0, max: 1 },
  { key: 'feedbackZoom', label: 'Loop Zoom', min: 0.6, max: 1.25 },
  { key: 'feedbackTurn', label: 'Loop Turn', min: -180, max: 180, wanderSpan: 20 },
  { key: 'feedbackShiftX', label: 'Loop Slide', min: -0.25, max: 0.25 },
  { key: 'feedbackShiftY', label: 'Loop Lift', min: -0.25, max: 0.25 },
  { key: 'feedbackDelay', label: 'Loop Delay', min: 0.017, max: 0.4 },
  { key: 'feedbackFocus', label: 'Loop Blur', min: 0, max: 10 },
  { key: 'feedbackPeaking', label: 'Loop Peaking', min: 0, max: 2 },
  { key: 'feedbackContrast', label: 'Loop Contrast', min: 0, max: 1 },
  { key: 'feedbackGain', label: 'Loop Gain', min: 0.5, max: 1.5 },
  { key: 'feedbackHue', label: 'Loop Hue', min: -60, max: 60 },
  { key: 'feedbackKey', label: 'Loop Key', min: -1, max: 1 },
  { key: 'feedbackGlass', label: 'Half Mirror', min: 0, max: 1 },
  { key: 'feedbackGlassTurn', label: 'Mirror Turn', min: -180, max: 180, wanderSpan: 40 },
  { key: 'feedbackEdge', label: 'Loop Edge', min: 0, max: 1 },
  // Analogue video (PLAN 59-19b): the tape, the lost sync, the colouriser and the scan processor.
  { key: 'tape', label: 'Worn Tape', min: 0, max: 1 },
  { key: 'tapeTear', label: 'Tape Tear', min: 0, max: 1 },
  { key: 'tapeRoll', label: 'Tape Roll', min: -1, max: 1 },
  { key: 'tapeSmear', label: 'Colour Smear', min: 0, max: 1 },
  { key: 'tapeSnow', label: 'Tape Snow', min: 0, max: 1 },
  { key: 'tapeLines', label: 'Tube Lines', min: 0, max: 1 },
  { key: 'glitch', label: 'Lost Sync', min: 0, max: 1 },
  { key: 'colorizer', label: 'Colouriser', min: 0, max: 1 },
  { key: 'colorizerBands', label: 'Colour Steps', min: 2, max: 16, step: 1, wanderSpan: 6 },
  { key: 'colorizerTurn', label: 'Colour Turn', min: -180, max: 180, wanderSpan: 60 },
  { key: 'raster', label: 'Scan Relief', min: 0, max: 1 },
  { key: 'rasterLines', label: 'Relief Lines', min: 24, max: 240, step: 1, wanderSpan: 60 },
  { key: 'rasterHeight', label: 'Relief Height', min: 0, max: 0.6 },
  { key: 'rasterSmooth', label: 'Relief Smooth', min: 0, max: 1 },
  // The mirror rig, which is the one optical trick people reach for mid-song.
  // Folds is a stepped choice and rides a fader as one: the sheet's seven
  // buttons, Off, 2, 4, 6, 8, 10 and 12, each a seventh of the travel.
  { key: 'kaleidoscope',   label: 'Kaleidoscope',     min: 0, max: KALEIDO_MAX_FOLDS, step: KALEIDO_FOLD_STEP },
  { key: 'kaleidoSpin',    label: 'Kaleido Spin',     min: -0.5, max: 0.5 },
  { key: 'kaleidoZoom',    label: 'Kaleido Zoom',     min: 0.2, max: 1.6 },
  { key: 'beatLead',        label: 'Beat Lead (ms)',   min: 0, max: 250 },
  { key: 'inputDelay',      label: 'Input Delay (ms)', min: 0, max: 80 },
  { key: 'lookShuffleEvery', label: 'Shuffle Every (s)', min: 10, max: 600 },
  // The film as a force rather than a slide. Worth a fader for the same
  // reason Room Drive is: how hard the reel pushes the plate is something you
  // ride between a verse and a chorus.
  { key: 'filmDrive',       label: 'Film Drive',       min: 0, max: 1 },
  { key: 'filmImpact',      label: 'Film Impact',      min: 0, max: 1 },
  // The video framed by hand mid-show (PLAN 14ag): a knob to push in on a
  // face, two to slide a 4:3 reel or a portrait phone clip where it reads.
  { key: 'filmZoom',        label: 'Video Zoom',       min: 0.25, max: 4 },
  { key: 'filmX',           label: 'Video Across',     min: -1, max: 1 },
  { key: 'filmY',           label: 'Video Up',         min: -1, max: 1 },
  // The video as the spinning LED platform (PLAN 14ag-9): a pad that throws it onto the ring and off.
  { key: 'filmRing',        label: 'Video on LED Ring', min: 0, max: 1, step: 1 },
  { key: 'soundImpact',     label: 'Sound Impact',     min: 0, max: 1 },
  // The fourth master, over the LFOs and envelopes. It had a setting and a
  // reader and no control anywhere, so a shape patch could not be pulled down
  // at all short of deleting it.
  { key: 'shapeImpact',     label: 'Shapes Impact',    min: 0, max: 1 },
  // The room. Worth a fader more than most: how hard the crowd drives the
  // plate is the thing you ride between a verse and a chorus.
  { key: 'sceneDrive',      label: 'Room Drive',       min: 0, max: 1 },
  { key: 'sceneHands',      label: 'Room Hands',       min: 0, max: 1 },
  { key: 'sceneImpact',     label: 'Room Impact',      min: 0, max: 1 },
  // How fine the ferrofluid's maze is. A fader because the reference films
  // ride it: the fingers split finer as the field comes up and fatten as it
  // falls, and that is a gesture across a song, not a setting for a night.
  // The grid sets how far it goes: on the hosted 512² nothing changes past
  // about 0.6 (MAZE_FINEST in src/gpu/fluid.ts).
  { key: 'mazeDetail',      label: 'Maze Detail',      min: 0, max: 1 },
  // The Magnet's size (lib/magnetSize.ts): a knob to grow the hedgehog under a held magnet.
  { key: 'magnetSize',      label: 'Magnet Size',      min: 0, max: 1.5, wanderSpan: 1 },
  // The film's colours, the rainbow to a real soap film's. A fader because
  // the mix between them is a look of its own, not only the two ends.
  { key: 'filmPhysics',     label: 'Film Physics',     min: 0, max: 1 },
  // The frame's soap film (PLAN 32d): how much of it, its clock, its angle.
  // Faders: riding the angle sweeps every band through the orders at once.
  { key: 'soapFilm',        label: 'Soap Film',        min: 0, max: 1 },
  { key: 'soapFilmRate',    label: 'Drain Rate',       min: 0.25, max: 8 },
  { key: 'soapFilmAngle',   label: 'Film Angle',       min: 0, max: 70 },
  { key: 'soapFilmTilt',    label: 'Frame Tilt',       min: 0, max: 90 },
  { key: 'soapFilmLamp',    label: 'Film Lamp',        min: 1, max: 64 },
  { key: 'soapFilmElastic', label: 'Film Stretch',     min: 0, max: 100 },
  { key: 'soapFilmThin',    label: 'Thinner Film',     min: 0, max: 300 },
  // The water's glow (PLAN 48c): how bright, the shear it fires at, how fast it refills.
  { key: 'glow',            label: 'Glow',             min: 0, max: 2 },
  { key: 'glowShear',       label: 'Glow Shear',       min: 5, max: 200 },
  { key: 'glowRecharge',    label: 'Glow Recharge',    min: 0.5, max: 60 },
  // The chemical garden (PLAN 48t): how much silicate the dish's water holds.
  { key: 'waterGlass',      label: 'Water Glass',      min: 0, max: 1 },
  // Glitter in the liquid and the lens photographing it (PLAN 47e, 47d): a
  // fader for how much, and the f-number on a curve, so the knob's travel
  // spends as long on the wide-open discs as on the stopped-down stars.
  { key: 'glitter',         label: 'Glitter',          min: 0, max: 1 },
  { key: 'lensStop',        label: 'Lens Stop',        min: 1.4, max: 22, curve: 2 },
  // The side lamp (PLAN 47b-side): its power, its gel's hue and where it stands round the dish.
  { key: 'sideLight',       label: 'Side Light',       min: 0, max: 1 },
  { key: 'sideLightHue',    label: 'Side Colour',      min: 0, max: 360 },
  { key: 'sideLightGel',    label: 'Side Gel',         min: 0, max: 1 },
  { key: 'sideLightAngle',  label: 'Side Angle',       min: 0, max: 360 },
  // Polarised light (PLAN 31p-1): the sheets in or out, the analyser's turn (a knob swept
  // from crossed to parallel swings every colour to its complement), and how hard the
  // liquid's stretch turns the light.
  { key: 'darkField',       label: 'Dark Field',       min: 0, max: 1 },
  { key: 'uvLamp',          label: 'UV Lamp',          min: 0, max: 3 },
  { key: 'uvFade',          label: 'Dye Fade',         min: 0, max: 1 },
  { key: 'edgeLamp',        label: 'Edge Lamps',       min: 0, max: 2 },
  { key: 'clockGlow',       label: 'Clock Glow',       min: 0, max: 1 },
  { key: 'fireLamp',        label: 'Firelight',        min: 0, max: 2 },
  { key: 'fireFlicker',     label: 'Flicker',          min: 0, max: 2 },
  { key: 'inkWater',        label: 'Black Water',      min: 0, max: 2 },
  { key: 'foamOptics',      label: 'Foam Optics',      min: 0, max: 1 },
  { key: 'foamBorder',      label: 'Foam Border',      min: 0, max: 1 },
  { key: 'rheinberg',       label: 'Ring Colour',      min: 0, max: 1 },
  { key: 'backDepth',       label: 'Back Depth',       min: 0, max: 1 },
  { key: 'rheinbergInner',  label: 'Inner Hue',        min: 0, max: 360 },
  { key: 'rheinbergOuter',  label: 'Outer Hue',        min: 0, max: 360 },
  { key: 'polariser',       label: 'Polarisers',       min: 0, max: 1 },
  { key: 'analyserAngle',   label: 'Analyser',         min: 0, max: 180 },
  { key: 'quarterWave',     label: 'Quarter Wave',     min: 0, max: 1 },
  { key: 'birefringence',   label: 'Birefringence',    min: 0, max: 1 },
  { key: 'dishStress',      label: 'Dish Stress',      min: 0, max: 1 },
  { key: 'cellophaneLayers', label: 'Cellophane',      min: 0, max: 6, step: 1 },
  { key: 'cellophaneAngle', label: 'Cellophane Angle', min: 0, max: 180 },
  { key: 'tank',            label: 'Tank',             min: 0, max: 1 },
  { key: 'tankFeed',        label: 'Feed',             min: 0, max: 6 },
  { key: 'tankWeight',      label: 'Dye Weight %',     min: 0.05, max: 3 },
  { key: 'tankNozzle',      label: 'Nozzle',           min: 0, max: 1 },
  { key: 'tankDrain',       label: 'Drain',            min: 0, max: 1 },
  { key: 'tankHue',         label: 'Glow Hue',         min: 0, max: 360 },
  // The dish on a speaker (PLAN 48f): the drive's frequency, and its shake in g, which the music's cord rides.
  { key: 'faradayHz',       label: 'Shaker',           min: 0, max: 150 },
  { key: 'faraday',         label: 'Shake',            min: 0, max: 2 },
  { key: 'faradayHz2',      label: 'Second Tone',      min: 0, max: 150 },
  { key: 'faraday2',        label: 'Second Shake',     min: 0, max: 2 },
  { key: 'faradayRock',     label: 'Rock',             min: 0, max: 2 },
  { key: 'faradayGain',     label: 'Wave Strength',    min: 1, max: 8 },
  // Vortex Rings (PLAN 56-1b): the look's switch and Hold whole steps; Edge the Reynolds number's race; the rings' speed, tilt, light and dyes.
  { key: 'vortexRings',     label: 'Vortex Rings',     min: 0, max: 1, step: 1 },
  { key: 'vortexEdge',      label: 'Edge',             min: 0, max: 1 },
  { key: 'vortexSpeed',     label: 'Ring Speed',       min: 0.5, max: 2 },
  { key: 'vortexAngle',     label: 'Collision Angle',  min: 0, max: 20 },
  { key: 'vortexLight',     label: 'Spin Light',       min: 0, max: 2 },
  { key: 'vortexHold',      label: 'Hold Rings',       min: 0, max: 1, step: 1 },
  { key: 'vortexHueA',      label: 'Ring Dye A',       min: 0, max: 360 },
  { key: 'vortexHueB',      label: 'Ring Dye B',       min: 0, max: 360 },
  // The Logo Reveal's hold (PLAN 37x-12), whole beats; the reveal itself is a pad (Reveal Logo, an action).
  { key: 'logoRevealBeats', label: 'Logo Hold',        min: 1, max: 32, step: 1 },
  // Logo keep (logoRevealKeep, 37x-12d) is left out: a switch set before the show, not ridden, like Logo melt.
  // How hard the ferrofluid shoves the colour aside. A fader because riding
  // it is a gesture: down, the black slides over still colour; up, it cuts
  // channels through it and the colour piles along its edges.
  { key: 'phaseDisplace',   label: 'Pushes Dye',       min: 0, max: 1.2, wanderSpan: 1 },
  // How firmly the oil and the water each keep their own colour. A fader
  // because the way down is a gesture too: the colours start to cross the
  // edges and the bodies bleed into the water they sit in.
  { key: 'oilBodies',       label: 'Oil Bodies',       min: 0, max: 1 },
  { key: 'filmHold',        label: 'Film Hold',        min: 0, max: 1 },
  { key: 'meniscus',        label: 'Meniscus',         min: 0, max: 1 },
  { key: 'filmStick',       label: 'Sticky Films',     min: 0, max: 1 },
  { key: 'filmPop',         label: 'Film Popping',     min: 0, max: 1 },
  { key: 'foamCoarsen',     label: 'Foam Coarsening',  min: 0, max: 1 },
  { key: 'satellites',      label: 'Satellites',       min: 0, max: 1 },
  // The oil's weight (PLAN 27f-9c): a fader sinks a floating oil to the bottom of a standing plate and lifts it again.
  { key: 'oilWeight',       label: 'Oil Weight',       min: -1, max: 1 },
  { key: 'oilThickness',    label: 'Oil Thickness',    min: 0, max: 1 },
  { key: 'waxGlow',         label: 'Wax Glow',         min: 0, max: 1 },
  { key: 'soapBreakdown',   label: 'Soap Breakdown',   min: 0, max: 1 },
  { key: 'alcoholBurst',    label: 'Alcohol Bursts',   min: 0, max: 2 },
  // The clear film (PLAN §20b): a fader pours clear oil over the dish and
  // draws it off again, and its first lift lays the film that tears.
  { key: 'clearFilm',       label: 'Clear Film',       min: 0, max: 1 },
  // Its dye (PLAN 20b-13): a fader deepens the lace's colour from clear.
  { key: 'clearFilmDye',    label: 'Film Dye',         min: 0, max: 1 },
  // The film as a spiral galaxy (PLAN 59-60): how firmly it is held, and the two strikes a pad or a cord gives it.
  { key: 'clearFilmArms',   label: 'Film Arms',        min: 0, max: 1 },
  { key: 'clearFilmPulse',  label: 'Film Pulse',       min: 0, max: 1 },
  { key: 'clearFilmStars',  label: 'Film Stars',       min: 0, max: 1 },
  // The plate as a thin gap (PLAN §18a). A switch, stepped, so a pad or the
  // top half of a fader turns it on; and the liquid's thickness in it on a
  // fader, because thinning the liquid mid-song is a gesture: pushes start
  // to coast and the plate loosens.
  { key: 'thinGap',         label: 'Thin Gap',         min: 0, max: 1, step: 1 },
  { key: 'gapThickness',    label: 'Thickness',        min: 0, max: 1 },
  // How much the gap's liquid thins where it is sheared (PLAN 53-17): a
  // fader up turns the oil into a paint, whose fingers narrow and branch.
  { key: 'shearThinning',   label: 'Shear Thinning',   min: 0, max: 1 },
  { key: 'wind',            label: 'Wind',             min: 0, max: 1 },
  { key: 'windFlutter',     label: 'Wind Flutter',     min: 0, max: 1 },
  { key: 'brushwork',       label: 'Brushwork',        min: 0, max: 1 },
  // The water layer under a poured drop (PLAN 47g), in millimetres: a fader
  // down makes the next pour drag the water into a ring.
  { key: 'layerDepth',      label: 'Pool Depth',      min: 0, max: 1 },
  // The liquid under the cover and the glass's weight (PLAN 38r-5). A fader
  // up pours liquid in at the rim and the glass rises; down wicks it off.
  // The weight on a squared curve, so the default 157 g sits two fifths up
  // and the bottom of the travel is a whisper of a glass.
  { key: 'liquidMl',        label: 'Liquid',           min: 1, max: 150 },
  { key: 'coverWeight',     label: 'Cover Weight',     min: 0, max: 1000, curve: 2 },
  { key: 'dryTime',         label: 'Dry Time',         min: 0, max: 120, step: 5 },
  // The song's title as ink (PLAN 37x-10) had its sweep, size and height on knobs here until the
  // owner shelved the ink on 2026-11-12 (37x-10m): titles are the corner caption, which has no dial,
  // and a knob learned to a setting nothing reads would move nothing on the plate.
  // How much a running sequence plays its stages as scenes (lib/scenePacing.ts).
  // A knob because a set breathes: flat for the opener, deeper as the night
  // goes on, back to 0 to hand the plate to the hands.
  { key: 'pacing',          label: 'Pacing',           min: 0, max: 1 },
  // How far those scenes follow the song's builds and drops. A knob for the
  // same reason: a DJ set wants the scenes on the drops, a band that plays
  // through its changes may want them planned.
  { key: 'songFollow',      label: 'Follow the Song',  min: 0, max: 1 },
  // The dish's own motor (PLAN §22). The Rate is a knob because a turntable's
  // speed is ridden: slowed into a breakdown, wound up into a drop, and through
  // zero to turn it back. The mode and the beats a turn are stepped choices.
  { key: 'spinRpm',         label: 'Spin Rate',        min: -45, max: 45 },
  { key: 'spinAuto',        label: 'Auto Spin',        min: 0, max: 2, step: 1 },
  { key: 'spinBeats',       label: 'Beats a Turn',     min: 1, max: 64, step: 1 },
  // The modulators (PLAN 30b): each LFO's bars, shape and restart trigger, and
  // each envelope's attack, decay and trigger source.
  { key: 'lfo1Bars',        label: 'LFO 1 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo1Shape',       label: 'LFO 1 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo1Restart',     label: 'LFO 1 Restart',    min: 0, max: 4, step: 1 },
  { key: 'lfo2Bars',        label: 'LFO 2 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo2Shape',       label: 'LFO 2 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo2Restart',     label: 'LFO 2 Restart',    min: 0, max: 4, step: 1 },
  { key: 'lfo3Bars',        label: 'LFO 3 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo3Shape',       label: 'LFO 3 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo3Restart',     label: 'LFO 3 Restart',    min: 0, max: 4, step: 1 },
  { key: 'lfo4Bars',        label: 'LFO 4 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo4Shape',       label: 'LFO 4 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo4Restart',     label: 'LFO 4 Restart',    min: 0, max: 4, step: 1 },
  { key: 'env1Attack',      label: 'Envelope 1 Attack', min: 0.001, max: 1 },
  { key: 'env1Decay',       label: 'Envelope 1 Decay',  min: 0.02, max: 4 },
  { key: 'env1On',          label: 'Envelope 1 Trigger', min: 0, max: 4, step: 1 },
  { key: 'env2Attack',      label: 'Envelope 2 Attack', min: 0.001, max: 1 },
  { key: 'env2Decay',       label: 'Envelope 2 Decay',  min: 0.02, max: 4 },
  { key: 'env2On',          label: 'Envelope 2 Trigger', min: 0, max: 4, step: 1 },
  /*
    The panel's sliders a hand rides (lib/panelLearnable.ts, PLAN 35c-9):
    Exposure, Lamp Warmth, Film Stock, Plate Pressure, Gravity, Ferrofluid,
    Magnet Strength and eighty more, which a desk could pin and no knob
    could learn. They are written in their own file because this one is
    close to the size `npm run sizes` allows a file; that file says which
    nine of the panel's sliders were left out, and why.
  */
  ...PANEL_LEARNABLE,
  /*
    The mixer (lib/mixer.ts): each source's level and its four grade controls.
    Learnable because they are what a video mixer's channel strip is, and a
    channel strip is ridden: the film's brightness down as a verse comes in,
    the LED ring's saturation up for the chorus. Thirty-one of them, which
    is what the shift banks are for. The rows' blends are not here: each is
    a choice of five, not a fader, so it is stepped by its Mixer: Next Blend
    pad (mix-blend-*) the way the order is walked by the raise pads.
    The rows' fade times are, in bars (lib/mixFade.ts): a knob per row is
    how a mixer sets its take time, and one turned between songs is the
    difference between a film cut in on the One and one eased in over a verse.
  */
  ...MIX_CONTROLS.map(({ key, label, min, max }) => ({ key, label, min, max })),
  ...FADE_CONTROLS,
];
