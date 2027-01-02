/**
 * The dish itself, for one solver step (PLAN 50c-7c): the section of the
 * step loop headed "Rock the plate", with the oil beads and the bubbles
 * that ride on it, moved here from `step.ts` as it was written.
 *
 * One block, because everything in it reads the same few numbers it works
 * out at its top (the rock setting, the bass, whether this step carries the
 * kick, the bar's accent): the kick tips the rock; Beat Squeeze presses the
 * top glass on it; the rock is stepped and its swing, with the hand's tilt,
 * tips every plate; the cover glass slides on the lead plate's slope; the
 * oil beads are stepped on it; and the bubbles are stepped, the ones a look
 * asks for and the ones blown by hand. It ends by remembering the bass for
 * the next step.
 *
 * Why here. It is the glass and what rides on the glass, 12 KB that is
 * neither a hand nor the solver, and it was the last thing before the
 * layers' step with a block scope of its own, so it lifts out whole. It
 * reads seven of the frame's values: which step of the frame this is, the
 * step's length, the frame's time (for the sway between leans), the
 * settings, the frame's sound, and the frame's kick: whether its first step
 * carries one (`kickNow`) and the clock's `plateKick` that says which beat
 * it meant, both taken in `step.ts` before the loop (PLAN 30a-3).
 *
 * The lines are the loop's, two spaces to the left: they were six in under
 * the `for` and are four in as this arrow's body. Nothing was renamed,
 * copied or reordered.
 */
import type { StepRefs } from './stepRefs';
import { PALETTE_RGB } from '../../constants';
import { thinGapViscosity, THIN_GAP_THICKNESS } from '../../gpu/fluid';
import { stepHandTilt, tipPlate } from '../../lib/handTilt';
import { areaForBand } from '../../lib/plateAreas';
import { softenPress, viewerShare } from '../../lib/viewers';
import { openRock, hearRock, kickRock, stepRock, rockSwing, swayAt, rockPast, HOLD_TILT, stepCover, plateSin, coverDrag, coverRoom, roomSway } from '../../lib/plateRock';
import { rockDepth, stepLean } from '../../lib/coverLean';
import { showNow } from '../../lib/showClock';
import { kickPress, kickDepth } from '../../lib/squish';
import { stepPlateBeads } from '../../sim/beadStep';
import { GRID_SIZE, GRID_SCALE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import { airRoom, layLookAir } from '../../sim/lookAir';
import { musicAirRolls } from '../../sim/musicAir';
import { stepPlateBubbles } from '../../sim/speciesPoll';
import { requestGapRead } from '../../sim/sheetGapSync';
import { kickCenter } from '../../sim/tools';
import type { VisualizerSettings } from '../../types';
import type { PlateKick } from '../../lib/plateKick';

/**
 * The dish's step: made once in `makeStep`, called once a solver step, last before the solver advances.
 * `currentAudioData` is the audio hook's `AudioData` by the part read (the engine may not import from hooks/).
 */
export function makeStepDish(refs: StepRefs) {
  const {
    c01, fluidsRef, noise2D, drainFrameRef, harmonyRef, areasOf, bubblesRef, beadsRef, rockRef,
    coverRef, externalTiltRef, handTiltRef, areaKicksRef, isActiveRef, musicBubblesRef, musicDropsRef, musicAirRef, barGridRef,
    accentRef, beadFrameRef, songShapeRef
  } = refs;
  return (simStep: number, simStepS: number, time: number, currentSettings: VisualizerSettings, currentAudioData: { bass: number } | null, kickNow: boolean, plateKick: PlateKick): void => {
    // ── Rock the plate ─────────────────────────────────────
    // A hand on the clock face: on the one and on three it tips the
    // dish to its other side, and the colour runs downhill through the
    // clear liquid each way (lib/plateRock.ts, PLAN 27f-2). Between
    // leans a small sway keeps it alive.
    {
      const rock = rockRef.current;
      const R = Math.max(0, Math.min(3, currentSettings.plateRock ?? 0));
      const bass01 = currentAudioData ? Math.min(1, currentAudioData.bass / 70) : 0;
      const kickStep = kickNow && simStep === 0;
      /*
        Accent the One (lib/barGrid.ts): this kick's weight by where it
        falls in the bar, the one pressed hardest, two and four let go; or,
        in a song whose low end lands somewhere else, that place.
        Asked of every kick, whatever the setting, so the one after a
        fill is known when the setting comes up; at 0 it is exactly 1,
        and so are kicks the bar grid is unsure of. At the beat the kick
        means, from the song time it was decided at (lib/plateKick.ts `meant`).
      */
      const accentAt = plateKick.meant(currentSettings.beatLead);
      const accent = kickStep ? accentRef.current.kick(barGridRef.current, accentAt, currentSettings.beatAccent ?? 0) : 1;
      /*
        The hand's lean and sway, the slider applied once (lib/plateRock.ts,
        PLAN 27a). The hand leans on the strong beats only, so it is told
        where in the bar this kick fell, at the same beat the accent means and
        counted as the accent counts it, from where this song's weight falls
        (`weighAt`, PLAN 57-33: a one-drop is leaned on at three), and the
        grid's tempo for when the grid is unsure (27f-2). Before that it is
        told the passage the song is in, once a frame: how far to lean, how
        tight to wind a build, and a drop's throw (57-30, lib/rockStyles.ts).
        And whether the picture itself moves with the hand, which keeps the
        drop to one throw (57-30p): asked of the room's sway like every other
        reader, never of the bare dial.
        And until its first lean it is turned to the picture's long side (57-32f),
        by the framing the lead plate is drawn in.
      */
      const framed = fluidsRef.current[0];
      if (R > 0 && framed) openRock(rock, framed.viewHalfW, framed.viewHalfH);
      if (R > 0 && simStep === 0) hearRock(rock, songShapeRef.current.now, barGridRef.current.now, currentSettings.rockStyle, roomSway(currentSettings) > 0);
      if (R > 0 && kickStep) kickRock(rock, bass01, accent, barGridRef.current.weighAt(accentAt), barGridRef.current.now.period);
      // The rhythm plate: on a kick the projectionist presses the top
      // glass and the dye spreads out in a ring, then relaxes back.
      const squeezeAmt = c01(currentSettings.beatSqueeze ?? 0);
      if (squeezeAmt > 0 && kickStep && accent > 0 && isActiveRef.current && drainFrameRef.current === 0) {
        const leadPlate = fluidsRef.current[0];
        if (leadPlate) {
          // On an area look, the press lands on the kick's bass area.
          const sqAreas = areasOf(0);
          const sqArea = sqAreas ? areaForBand(sqAreas, 'bass', areaKicksRef.current) : null;
          /*
            The press is the rhythm sheet's dent, as wide as the sheet bends
            over this liquid, or the whole glass (lib/squish.ts kickPress,
            PLAN 27f-3, 38w-28). The dent lands anywhere in the middle
            half, a finger finding the glass where it falls; the glass
            about the middle.
          */
          const nu = thinGapViscosity(currentSettings.gapThickness ?? THIN_GAP_THICKNESS);
          // As the room allows it (Closest Viewers, lib/viewers.ts): at Far, the
          // default, the same press; nearer, the whole glass takes a smaller
          // footprint and a dent wider than that presses shallower.
          const press = softenPress(kickPress(nu, currentSettings.frameSway ?? 0, leadPlate.gpu?.coverMetres, currentSettings.kickGlass), currentSettings.closestViewers);
          const sheet = press.radii.length === 1;
          const { x: cx, y: cy } = kickCenter(sqArea, sheet, DICE.music);
          // Twice what it was: at full it showed on 6 looks of 24 with the band playing.
          // (Whatever showed then was not the press, which never landed
          // until the centre was rounded, PLAN §10 step 4.) Pressed and
          // let go: `pressKick`.
          /*
            And across the dish (KICK_RADII), deeper, and less at the
            mercy of the bass reading (PLAN 27b). Measured in the lab on
            a thin gap (`npm run rides`), a ring of colour 30 cells out
            from a kick's centre: the old kick at the default squeeze and
            the bass a kick usually reads (0.5, about 0.7) went out 1.7
            cells and back, a hundredth of the plate, which nobody sees.
            Now 5.7, and 11 at full. The glass closes as the film's own
            resistance lets it (0.0192 at the middle for 0.0024 a disc,
            0.0140 for 0.006), so deeper is not linear and never reaches
            the floor. The bass reading is already in the kick that
            fired this, and on top of it a soft kick pressed a third as
            deep as a hard one; now two thirds (kickDepth).
          */
          const a = kickDepth(squeezeAmt, bass01, accent);
          leadPlate.pressKick(cx, cy, a * press.share, currentSettings.fingering ?? 0, press.radii, nu, Math.max(-1, Math.min(1, currentSettings.plateCurve ?? 0)), currentSettings.glassRoll ?? 0);
        }
      }
      stepRock(rock, simStepS);
      const [swingX, swingY] = rockSwing(rock, R, ...swayAt(noise2D, time), viewerShare(currentSettings.closestViewers));
      /*
        The plate takes the swing itself (±1–2 at full), scaled by the
        slider, and a hand's tip joins it: the phone's and the Tilt
        knobs' (lib/handTilt.ts). On a thin gap that is the plate
        tipped (× CUR_ROCK, sinθ), PLAN 27a.
      */
      const hand = handTiltRef.current;
      stepHandTilt(hand, externalTiltRef.current, showNow() * 0.001, currentSettings.plateTiltX, currentSettings.plateTiltY, simStepS);
      for (const fluid of fluidsRef.current) { tipPlate(fluid, hand, swingX, swingY, viewerShare(currentSettings.closestViewers)); fluid.rockGain = rockPast(R); fluid.swingX = swingX; fluid.swingY = swingY; }
      // The lead plate's, for the cover, the beads and the bubbles.
      const lead = fluidsRef.current[0];
      const tiltX = lead ? lead.tiltX : swingX * HOLD_TILT, tiltY = lead ? lead.tiltY : swingY * HOLD_TILT;
      const rockX = lead ? lead.rockX : swingX, rockY = lead ? lead.rockY : swingY;
      /*
        And the cover glass slides on its film as the pair tips, and
        drags the liquid with it (lib/plateRock.ts, PLAN 27a-1), so a
        rock shows on a look whose colour is spread evenly. Its drag is
        the look's liquid's: it swings on light oil, creeps on glycerine.
        Tipped as the solver's plate is (plateSin, as rockX below).

        Only as far as Frame Sway lets it: the glass drags the whole
        picture, which is the frame moving rather than the liquid, and
        by default it sits seated in the rim and drags nothing
        (coverRoom, lib/plateRock.ts; `npm run framesway`), and the
        room's share of that when people sit close (lib/viewers.ts).
      */
      const cover = coverRef.current;
      stepCover(cover, plateSin(tiltX, rockX), plateSin(tiltY, rockY),
        coverDrag(currentSettings.gapThickness ?? THIN_GAP_THICKNESS, 1000, currentSettings.coverWeight, fluidsRef.current[0]?.gpu?.coverMetres), simStepS,
        coverRoom(roomSway(currentSettings)));
      /*
        And it leans on the pool under it, which deepens on the low side
        (Rock Depth, lib/coverLean.ts, PLAN 57-30f): the rock seen in an evenly
        coloured liquid, with nothing in the picture sliding. The same tilt as
        the solver's, so a phone's tip and the Tilt knobs do it too.
      */
      stepLean(cover, plateSin(tiltX, rockX), plateSin(tiltY, rockY), rockDepth(currentSettings.rockDepth),
        thinGapViscosity(currentSettings.gapThickness ?? THIN_GAP_THICKNESS), fluidsRef.current[0]?.gpu?.coverMetres ?? 0, simStepS);
      for (const fluid of fluidsRef.current) { fluid.coverX = cover.vx; fluid.coverY = cover.vy; }

      // ── Oil beads ───────────────────────────────────────
      if (stepPlateBeads(
        beadsRef.current,
        fluidsRef.current[0],
        currentSettings,
        harmonyRef.current,
        PALETTE_RGB,
        simStep,
        beadFrameRef.current,
        isActiveRef.current && drainFrameRef.current === 0,
        simStepS,
        plateSin(tiltX, rockX),
        plateSin(tiltY, rockY),
      )) beadFrameRef.current++;

      // ── Bubbles ─────────────────────────────────────────
      const bubbleAmt = c01(currentSettings.bubbles ?? 0);
      const bubbles = bubblesRef.current;
      // The bubbles the liquid gives up of itself (lib/bubbleGas.ts): a look may have these and none of the music's.
      const fizz = c01(currentSettings.bubbleFizz ?? 0);
      // A look with no bubbles of its own keeps the ones blown by hand, and an air stone's (lib/airStone.ts), which go by themselves.
      if (bubbleAmt <= 0 && fizz <= 0) {
        if (bubbles.anyKept) bubbles.clearLooks();
        else if (bubbles.bubbles.length) bubbles.clear();
      }
      if ((bubbleAmt > 0 || fizz > 0 || bubbles.anyKept) && isActiveRef.current && drainFrameRef.current === 0) {
        // A few bubbles at a time, not a foam: one on a kick (usually),
        // the odd extra under sustained bass, and none once the plate
        // already carries as many as the setting allows.
        // Air lives in the oil: a kick releases a few small bubbles into
        // the densest dye near the ring, where they gather into the packed
        // fields the references show, rather than one lens on bare glass.
        // Fewer than it used to be, on purpose. A field of forty reads as
        // foam on a shower door; three or four reading as air trapped in
        // the oil is the thing the references actually show.
        // Its own bubbles only: what fizz has let go is not the music's, and
        // a fizzing plate must not leave a kick with nothing to do.
        // Fewer again since 2026-12-26, and only balls under the gap at a look's amount (sim/lookAir.ts).
        const room = airRoom(bubbles, bubbleAmt, fizz);
        const onset = kickStep;
        /*
          And only as hard as Sound Drive lets the music reach the
          plate. Every other reaction to the music (the centre pulse,
          the bursts, the ring of dye on a kick, the liquids it doses)
          sits behind Audio Impact; these did not, so at 0, with every
          other reaction still, a fresh browser's first click started
          the built-in band and its kicks went on dropping air near the
          middle (found by the mirror check: 29 kicks over four drops,
          four bubbles near the middle, and the middle of the preview
          moving by itself from the second drop on). The odds follow
          the dye ring's own scale, impact over 0.45, up to 0.45 and no
          further: from 0.45 up (the defaults are 0.6, Classic's 0.55) a
          kick is as likely to release air as it always was, and the
          draws are the same draws in the same order, so a render there
          is the same render; below it the air thins with the fader, and
          at 0 the music releases none. The look's Bubbles setting still
          says how many the plate may carry, and the straw still blows
          its own.
        */
        const impactNow = currentSettings.audioImpact ?? 0.45;
        // Driven by the air cord stepped in stepMusic (PLAN 38x-1): pulled, drive is 0 and no bubbles rise.
        const air = musicAirRef.current;
        const drive = air.drive;
        const mb = musicBubblesRef.current;
        mb.impact = impactNow; mb.amount = bubbleAmt;
        const drops = musicDropsRef.current;
        const hasDrops = drops.length > 0;
        /*
          One chance a kick. The air is a cord's hit since 38x-1, so its drive
          is above 0 on the one step it opens and 0 on every other. The kick's
          own step and the step its drops land on are other steps, and the
          count read that 0 as "Sound Drive is down": it booked a second
          chance for the same kick and wrote the drive back to 0. `npm run
          kickbubbles` read it on the Mac as 192 chances for 132 kicks with a
          drive of 0, while the air itself was right (42 released). So a
          chance is the air opening, and a kick with no air counts as one only
          where Sound Drive really is 0, which is the case it was for.
        */
        const silenced = impactNow <= 0 && onset;
        if (currentAudioData && (air.fired || silenced)) {
          mb.drive = drive;
          if (room) mb.chances++;
        }
        // A chance a slug (its drops are this step's alone, stepMusic.ts), not a sixtieth's: 46e-7's sixtieth halved the air at 120 (sim/musicAir.ts, PLAN 46e-7c).
        const kickAir = !!currentAudioData && room && hasDrops && musicAirRolls(DICE.music, bubbleAmt, drive);
        const airNoDrop = !hasDrops && !!currentAudioData && room && air.fired && musicAirRolls(DICE.music, bubbleAmt, drive);
        if (kickAir || airNoDrop) {
          mb.kicks++;
          let bx: number, by: number;
          if (hasDrops) {
            const drop = DICE.music.pick(drops)!;
            bx = Math.round(drop.x);
            by = Math.round(drop.y);
          } else {
            // No slug fell this step (e.g. an air cord moved to the snare): rise within the cord's reach, inside the rim.
            const ang = DICE.music.float() * Math.PI * 2;
            const rad = Math.sqrt(DICE.music.float()) * Math.max(0, Math.min(air.r, GRID_SIZE * 0.5 - 2));
            bx = Math.max(2, Math.min(GRID_SIZE - 3, Math.round(air.x + Math.cos(ang) * rad)));
            by = Math.max(2, Math.min(GRID_SIZE - 3, Math.round(air.y + Math.sin(ang) * rad)));
          }
          // Half a millimetre of radius for most, a few to 3 mm on a hard bass once Bubbles is well up: balls that bend the dye under them, and the odd pancake only there (sim/lookAir.ts; they were 2 to 8 mm until 2026-12-22, every one a blot).
          layLookAir(bubbles, DICE.music, bx, by, (0.45 + bass01 * 0.5) * GRID_SCALE, 3 * GRID_SCALE, bubbleAmt);
        }
        stepPlateBubbles(bubbles, fluidsRef.current[0], currentSettings, simStepS, tiltX, tiltY);
      } else if (bubbles.bubbles.length === 0) {
        requestGapRead(fluidsRef.current[0]?.gpu ?? null, false);
      }
      rock.lastBass = bass01;
    }
  };
}
