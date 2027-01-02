/**
 * The housekeeping and the plates' turning (PLAN 50c-7d-7): the stage of
 * `renderFrame` that runs right after the solver's steps and the fields'
 * readback and before the macro camera, the block under "Housekeeping &
 * rotation", moved here from `components/LiquidVisualizer.tsx` as it was
 * written.
 *
 * What it does, in the order the frame has always done it. For each layer:
 * whether the plate has any dye left, and if the lead plate has gone empty
 * outside a drain or a Clear hold (`bare`, PLAN 37x-12p-1), a drop of the working harmony in its middle every five
 * seconds of show time, so a dish is never left black. Then, while the plate
 * is live, the plate's turning: the look's motor (the dial as a speed, its
 * way round, Spin Wander's drift on its own wall clock and the music's push)
 * relaxed into on a flywheel whose drag is the bed the plate rests on; the
 * turntable beside it (Auto Spin, its tempo lock and a hand on the Spin
 * tool); the liquid following the whole dish with the drag time of its gap;
 * and the angle, the liquid's and dish's spins and the view's half sizes
 * handed to the plate's solver for the draw.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to one engine with two hosts, the page's worker and the Mac app's
 * Dawn helper (50d, 13-native-6b), which the owner asked to speed up so the
 * plate can be climbed on the Mac's own GPU. This stage reads only boxes the
 * component already owns, the canvas, the plate's one spin scratch and the
 * frame's six values (the render in progress, the folded settings, the patch
 * bay, the frame's sound, its real seconds and its show time), which come in
 * as arguments. It hands back the one name a later stage reads, whether the
 * look blends dark (`isDarkBlend`, read by what the frame is), a boolean, so
 * the move adds no garbage to a frame.
 *
 * This is a move, not a change of behaviour: the lines are the frame's,
 * four spaces to the left (they were eight in under `renderFrame`'s `if` and
 * are four in as this arrow's body), with nothing renamed, copied or
 * reordered. The arrow's signature and its `return` are the only new lines.
 */
import { getAudioValue, harmonyColor, type AudioFeatureKey } from '../../constants';
import type { PatchBay } from '../../lib/sceneMap';
import { showNow } from '../../lib/showClock';
import {
  AutoSpin, GRIP_SECONDS, dishFollow, dishFrame, lookMotor, lookMotorRate, type SpinDrag,
} from '../../lib/turntable';
import { viewerShare } from '../../lib/viewers';
import { GRID_AREA, GRID_SIZE } from '../../sim/constants';
import type { SceneMapping, VisualizerSettings } from '../../types';
import type { ClockRefs } from '../clocks';
import type { DebugRefs } from '../debug';
import type { PointerRefs } from '../pointer';
import type { Box } from '../types';
import type { Folded } from './fold';
import type { StepRefs } from './stepRefs';

/**
 * What the housekeeping reads and writes of the component, each under its
 * own name there: the boxes the steps, the clocks, the debug report and the
 * pointer already name, by their shapes, and the rest beside them.
 */
export type HouseRefs = Pick<StepRefs, 'c01' | 'fluidsRef' | 'noise2D' | 'drainFrameRef' | 'harmonyRef'
  | 'isActiveRef' | 'rotationAnglesRef' | 'beatClockRef'>
  & Pick<ClockRefs, 'wanderClockRef'>
  & Pick<DebugRefs, 'spinVelRef' | 'dishSpinRef' | 'liquidSpinRef'>
  & Pick<PointerRefs, 'spinHandsRef'> & {
  /** The canvas the plate is drawn on: its pixels while rendering, its CSS box live. */
  canvas: HTMLCanvasElement;
  /** Each layer's turntable angle, for Tempo's lock (lib/turntable.ts). */
  dishAngleRef: Box<number[]>;
  /** Each layer's Auto Spin motor, made on first use. */
  autoSpinRef: Box<AutoSpin[]>;
  /** The one scratch a plate's spin drag is worked out in, so a frame makes none. */
  spinScratch: SpinDrag;
};

/** The render in progress, which frames by its film's pixels rather than the window's box. */
export type HouseRendering = object;

/**
 * The housekeeping and the turning: made once per effect run beside the
 * room, called once a frame where the block stood, right after the fields
 * come back from the GPU, inside the frame's "there is a plate to draw"
 * test.
 */
export function makeHouse(refs: HouseRefs) {
  const {
    c01, fluidsRef, noise2D, drainFrameRef, harmonyRef, isActiveRef, rotationAnglesRef, beatClockRef,
    wanderClockRef, spinVelRef, dishSpinRef, liquidSpinRef, spinHandsRef, canvas, dishAngleRef, autoSpinRef,
    spinScratch,
  } = refs;
  return (rendering: HouseRendering | null, currentSettings: VisualizerSettings, patch: PatchBay,
    currentAudioData: Folded['currentAudioData'], realDt: number, time: number): boolean => {
    // ── Housekeeping & rotation (once per rendered frame) ──
    let hasContent = false;
    const isDarkBlend = currentSettings.blendMode === 'multiply';

    for (let l = 0; l < fluidsRef.current.length; l++) {
      const fluid = fluidsRef.current[l];

      // Check if there's content
      for (let i = 0; i < GRID_AREA; i++) {
        if (fluid.readDensity[i] > 0.001) { hasContent = true; break; }
      }

      // Emergency seeding
      if (l === 0) fluid.bare?.see?.(hasContent);
      if (!hasContent && fluid.seedMean !== 0 && time % 5 < 0.02 && l === 0 && drainFrameRef.current === 0 && !fluid.bare?.held) {
        const color = harmonyColor(harmonyRef.current);
        fluid.addDensity(GRID_SIZE / 2, GRID_SIZE / 2, 5.0, color.r, color.g, color.b);
      }

      // Update rotation angles
      if (isActiveRef.current) {
        let rotationMod = 0;
        let dirMod = l % 2 === 0 ? 1 : -1;
        /*
          The motor's own way round, which the music does not sway.

          `dirMod` below becomes the music's sway on a look with a band
          routed to rotation, and it crosses zero: with the band quiet
          (every feature near 0) it is 0.4 − 1.2 = −0.8, the plate pushed
          backwards. That is the music's push, and it used to carry the
          motor with it, which cost nothing while the motor was a
          thousandth of a radian a second. Since the motor's stir went
          onto the dish (PLAN 22j) the motor is most of what turns
          acid-trip (0.31 rad/s), and a quiet bar would have turned that
          whole dish backwards at a quarter of a radian a second. A motor
          holds its way round whatever the band does; the band's share
          keeps its sway exactly as it had it.
        */
        let motorWay = dirMod;
        // Depth of the music's `spin` cord (PLAN 38x-2): scales the band's push speed while leaving its sway direction whole.
        let spinScale = 1;

        if (currentAudioData && currentSettings.sceneMappings) {
          let spinCord: SceneMapping | undefined;
          const cords = currentSettings.sceneMappings;
          for (let i = 0; i < cords.length; i++) {
            const m = cords[i];
            if (m && m.role === 'spin') { spinCord = m; break; }
          }
          const spinDepth = spinCord && Number.isFinite(spinCord.depth) && spinCord.depth > 0 ? spinCord.depth : 0;
          if (spinCord && spinDepth > 0) {
            /*
              Crossfade the spin cord's reading across a look fade (PLAN 28j-5,
              38x-2, 38x-7): when `readingFade` is present on the `role: 'spin'`
              cord, blend the departing feature's weight `1 - k` and the
              arriving feature's `k` rather than switching in one tick at the
              midpoint. The motor reads only the cord, never `audioMappings.rotation`
              behind it, so pulling the cord leaves the motor at its own speed
              and rewiring the cord turns it by the new band.
            */
            const fade = spinCord.readingFade;
            const fromSrc = fade ? (fade.from.source ?? 'sound') : 'none';
            const toSrc = fade ? (fade.to.source ?? 'sound') : (spinCord.source ?? 'sound');
            const fromFeat = fade ? fade.from.feature : 'none';
            const toFeat = fade ? fade.to.feature : spinCord.feature;
            const fk = fade ? (fade.k < 0 ? 0 : fade.k > 1 ? 1 : fade.k) : 1;
            const wFrom = fade && fromSrc === 'sound' && fromFeat !== 'none' ? 1 - fk : 0;
            const wTo = toSrc === 'sound' && toFeat !== 'none' ? fk : 0;
            const totalW = wFrom + wTo;
            if (totalW > 0) {
              const fromVal = wFrom > 0 ? getAudioValue(currentAudioData, fromFeat as AudioFeatureKey) : 0;
              const toVal = wTo > 0 ? getAudioValue(currentAudioData, toFeat as AudioFeatureKey) : 0;
              const mod4 = l & 3;
              const layerFeature = getAudioValue(
                currentAudioData,
                mod4 === 0 ? 'timbre' : mod4 === 1 ? 'complexity' : mod4 === 2 ? 'energy' : 'treble',
              );
              rotationMod = (wFrom * fromVal + wTo * toVal) * 0.04 + totalW * layerFeature * 0.03;
              const sway = (layerFeature - 0.4) * 3.0;
              dirMod = (l % 2 === 0 ? 1 : -1) * 0.4 + sway;
              spinScale = spinDepth;
            }
          }
        }

        /*
          Which way round, chosen rather than assumed.

          `dirMod` above is the plate's index: even plates one way, odd
          plates the other, which is where the shear between two dishes
          comes from and is why it stays the default. It was also the only
          option — a show could not turn its plates the same way, which is
          the projectionist's move, one motor under the whole wall.
        */
        const dirChoice = currentSettings.spinDirection ?? 0;
        if (dirChoice > 0.5) { dirMod = Math.abs(dirMod); motorWay = 1; }
        else if (dirChoice < -0.5) { dirMod = -Math.abs(dirMod); motorWay = -1; }

        /*
          A hand on a dish is never a motor.

          Wander moves the *direction* rather than the speed, which is why
          it can turn the plate back on itself: past about 0.45 the term
          crosses zero and the dish slows, stops and comes back, the way a
          plate being nudged by hand does. Under that it is a breath on a
          held speed. It is noise rather than a random number per frame,
          because the flywheel below integrates this and white noise would
          average to nothing at all — measured as no visible change at any
          setting before it was made coherent.
        */
        const wander = c01(currentSettings.spinWander ?? 0);
        if (wander > 0.001) {
          /*
            A wall clock, not the simulation's.

            This read `time`, which is `simulationTimeRef` — realDt times
            the time multiplier, so it runs at the look's own speed and
            all but stops on a slow one. The drift was then frozen at
            whatever value it happened to hold: measured at full wander as
            139 readings backwards out of 140 with *less* variation than a
            steady motor, which is a stuck number rather than a drift, and
            raising the multiplier only made the stuck value stronger.

            A hand nudging a dish does not slow down because the look is
            slow, so this runs on its own clock.
          */
          const w = noise2D(wanderClockRef.current * 0.12 + l * 37.1, 11.5);   // -1..1, drifting
          /*
            3.4, chosen from what the noise actually does.

            The term flips the plate when `w < -1/(wander*k)`, and the
            drift was measured over ten minutes rather than assumed: it
            runs to about ±0.93 and sits below -0.29 for 30% of the time,
            below -0.59 for 12%. At 3.4 that makes the top of the dial
            turn back on itself regularly, half the dial an occasional
            change of mind, and the bottom third a breath on a held speed
            — which is the progression the label promises. At 2.2 the top
            of the dial needed -0.455, a fifth of the time, and twenty
            seconds of watching never caught one.
          */
          dirMod *= 1 + w * wander * 3.4;
          motorWay *= 1 + w * wander * 3.4;
        }

        /*
          The dial as a speed, rad/s (lookMotorRate, lib/turntable.ts,
          which says why it bends at a tenth).
        */
        // This plate's own motor: `rotationSpeed` is a solver key, so a
        // back plate with a look of its own (§16a), or a patch aimed at
        // one plate, turns that dish at its own speed, not the front's.
        const asked = Math.max(0, patch.layer(l).rotationSpeed ?? 0);
        const motorRate = lookMotorRate(asked);

        /*
          How hard the music pushes, kept off by default.

          Nine shipped looks route a band to rotation already and the
          amount they get is part of how they read, so that arithmetic is
          untouched. This adds to it and starts at zero, which is what
          those looks have always had, and reaches a flick's worth at the
          top for anyone who wants the bass actually turning the plate.
        */
        const audioDepth = c01(currentSettings.spinAudioDepth ?? 0);

        // Use realDt only — never timeMultiplier, which spikes with audio energy
        const musicSpeed = Math.abs(rotationMod) * (0.3 + audioDepth * 26) * spinScale;
        /*
          An angle that accumulates cannot be allowed to go non-finite.

          Everything else recovers when the bad value goes away: a NaN
          velocity is overwritten next step, a NaN colour is one frame.
          This is a running total, so `angle += NaN` is NaN for the rest
          of the session — and the angle turns the dish, so the plate is
          sampled through a broken transform from then on and never comes
          back. A plate that has gone strange and *stays* strange after
          the setting is put back is this line.
        */
        /*
          The plate as a flywheel.

          `motor` is the motor: the speed the plate is *asked* to
          hold (the dial's, its way round, and the music's push), and the flywheel relaxes toward it rather than being set
          to it. With the motor at zero — which is most looks — a flick
          spins the plate up and the bed it rests on brings it back to
          rest, which is the whole point.

          Drag comes from what it is resting on, as well as from the
          slider. A syrupy dish squeezed flat against the glass takes the
          spin out of a plate faster than a thin one barely touching, so
          `viscosity` and `platePressure` are in it. Viscous relaxation
          on its own only ever *approaches* rest, so there is a dry
          friction term as well: without it a flicked plate creeps for
          ever at a speed too small to see and too large to be stopped.
        */
        /*
          And only as fast as the room allows (Closest Viewers,
          lib/viewers.ts): the motor's speed and the music's push on it,
          times the room's share, so a dish turning as one crosses the
          nearest eye no faster than it did from two picture widths
          back. It is the motor that is asked for less, so the flywheel,
          the drag and the liquid's lag behind the glass are the same
          physics at a lower speed. A flick's push takes the same share
          where it is given (inbox.ts `flickSpin`, PLAN 59-57b); a hand
          holding the dish on the Spin tool is not the motor and is not
          scaled. At Far, the default, the share is 1 and this is the
          arithmetic it was.
        */
        const roomShare = viewerShare(currentSettings.closestViewers);
        const motor = lookMotor(motorRate, motorWay, musicSpeed, dirMod);
        const roomMotor = roomShare === 1 ? motor : motor * roomShare;
        const bed = (currentSettings.viscosity === 'thin' ? 0.8 : 1.7)
          * (1 + (patch.layer(l).platePressure ?? 0) * 0.8);
        /*
          The range was measured and widened. At (0.15 + drag*3) a flicked
          plate lost three-quarters of its speed in 2s at the slowest
          setting and stopped dead at the fastest, so the slider had one
          useful end. This gives a half-life of about eight seconds at 0 —
          a plate that coasts lazily across a whole phrase — a second at
          the default, and a quarter of a second at 1.
        */
        const dragRate = (0.04 + (currentSettings.spinDrag ?? 0.25) * 1.2) * bed;
        const vel0 = spinVelRef.current[l] ?? 0;
        // Dry friction, toward the motor's speed: with no motor that is rest (dishFollow).
        const vel = dishFollow(vel0, roomMotor, dragRate, realDt);
        if (Number.isFinite(vel)) spinVelRef.current[l] = vel;
        /*
          The turntable (PLAN §22, lib/turntable.ts): Auto Spin's motor
          and a hand on the Spin tool, with the same bed and drag as the
          look's flywheel above. It is the same dish, not a second one
          (22h): the two speeds add, and the liquid follows their sum
          below. They are kept apart only because they are steered
          apart: the look's motor by the look and the music, this by
          Auto Spin, its tempo lock and the hand.

          Auto Spin's direction is the plate's (which layer, Spin
          Direction) and the Rate's sign, and nothing else: the music's
          sway moves the look's motor, not this one, or a dish locked to
          the tempo would be pushed off the beat by the music it is
          locked to. Its lock reads this dish's angle alone for the same
          reason.
        */
        const way = dirChoice > 0.5 ? 1 : dirChoice < -0.5 ? -1 : (l % 2 === 0 ? 1 : -1);
        const auto = (autoSpinRef.current[l] ??= new AutoSpin());
        const clock = beatClockRef.current;
        const tempo = clock.period > 0 && clock.confidence >= 0.5 && clock.nextBeat > 0
          ? { periodMs: clock.period, nextBeatMs: clock.nextBeat, nowMs: showNow() } : null;
        // Auto Spin at the room's share too. The tempo lock reads the dish's
        // angle, so it is shown the angle with the share divided out: a dish
        // asked for half the speed is then on its lock at half the angle, a
        // turn in twice the beats, still landing on the beat.
        const autoRate = way * roomShare * auto.target(Math.round(currentSettings.spinAuto ?? 0), currentSettings.spinRpm ?? 6,
          currentSettings.spinBeats ?? 16, tempo, way * (dishAngleRef.current[l] ?? 0) / roomShare);
        const dish0 = dishSpinRef.current[l] ?? 0;
        /*
          A hand on the dish turns it: the dish takes the hand's speed
          round its middle, times the tool's Amount, as fast as a hand
          grips glass, and a hand held still stops it. What the hand
          sets is the whole dish's speed, the look's turning included, so
          the turntable takes up the difference; let go, it coasts back
          to Auto Spin's speed on its drag. Tempo's lock lets go under a
          hand, so it does not wind the dish back to the beat against it.
        */
        const hands = spinHandsRef.current[l];
        hands?.forgetQuiet(showNow(), 250, 'gesture');
        const held = hands?.rate(showNow()) ?? null;
        let dishVel: number;
        if (held !== null && Number.isFinite(held)) {
          const want = held - (spinVelRef.current[l] ?? 0);
          dishVel = dish0 + (want - dish0) * (1 - Math.exp(-realDt / GRIP_SECONDS));
          auto.release();
        } else {
          dishVel = dishFollow(dish0, Number.isFinite(autoRate) ? autoRate : 0, dragRate, realDt);
        }
        if (Number.isFinite(dishVel)) dishSpinRef.current[l] = dishVel;
        const dishNow = dishSpinRef.current[l] ?? 0;
        if (Number.isFinite(dishNow * realDt)) dishAngleRef.current[l] = (dishAngleRef.current[l] ?? 0) + dishNow * realDt;
        /*
          And the liquid follows the whole dish with the drag time of its
          gap: three seconds for water, a sixth of one for the thick
          liquid. The picture turns with the liquid, because the liquid
          is what the lamp shines through; the dish itself is never seen.

          The whole dish, the look's turning included (PLAN 22h). Until
          then the look's motor, its music and a flick turned the picture
          rigidly, as if the liquid were bolted to the glass, and only
          the turntable went through the gap. That made a flicked plate
          of water go round at once and a turntable's the same speed
          trail by three seconds, two dishes of one glass. One dish now:
          a flick on a thin look leaves the water behind for a moment
          and it catches up (`npm run turntable`: 63% in one drag time,
          to 2%), and the solver's swirl, the dish's drag where the glass
          is pressed close (Ω − ω_l), and its centrifuge (ω_l) see every
          turn of the dish, not just the turntable's.

          What it changes on the shipped looks, measured in `npm run
          turntable` rather than guessed: a look with a steady motor ends
          where it did, Ωτ behind (a few thousandths of a radian on any
          of them); a thick look is unchanged to within its 0.15 s; the
          nine thin looks with music routed to rotation have their sway
          smoothed by the water's three seconds, as a dish of water
          would, and the swirl runs while they play. Judged on the Mac,
          `docs/judging.md` §28.

          An angle that accumulates cannot be allowed to go non-finite
          (the note above); dishFrame returns a finite turn or none.
        */
        const tau = fluidsRef.current[l]?.spinDrag(patch.layer(l), spinScratch).tau ?? 1;
        const frame = dishFrame(spinVelRef.current[l] ?? 0, dishNow, liquidSpinRef.current[l] ?? 0, realDt, tau);
        if (Number.isFinite(frame.liquid)) liquidSpinRef.current[l] = frame.liquid;
        if (fluidsRef.current[l]) {
          fluidsRef.current[l].dishSpin = frame.dish;
          fluidsRef.current[l].liquidSpin = liquidSpinRef.current[l] ?? 0;
        }
        rotationAnglesRef.current[l] += frame.turn;
        const fl = fluidsRef.current[l];
        if (fl) {
          fl.plateAngle = rotationAnglesRef.current[l] ?? 0;
          /*
            A render frames by its film, not by the window. The element's
            CSS box is the window's (a render letterboxes the canvas in it,
            `objectFit: contain`), so a 16:9 film rendered from a 16:10
            window got gravity's reach worked out for a frame it does not
            have, and the same seed rendered from two window sizes was two
            films. The canvas's pixels are the film's while rendering;
            live it reads the box, exactly as it always did.
          */
          const [vw, vh] = rendering ? [canvas.width, canvas.height] : [canvas.clientWidth, canvas.clientHeight];
          const drawn = Math.max(1, 1.5 * Math.max(vw, vh));
          fl.viewHalfW = 0.5 * vw / drawn;
          fl.viewHalfH = 0.5 * vh / drawn;
        }
      }
    }
    return isDarkBlend;
  };
}
