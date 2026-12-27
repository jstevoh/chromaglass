/**
 * The music's hands, for one solver step (PLAN 50c-7c): the section of the
 * step loop that runs while the show is running and not draining, between
 * the seed trigger and the rock, moved here from `step.ts` as it was
 * written.
 *
 * It keeps two accounts of what used to be here and is not (the ambient
 * seeding, PLAN 18c-14, and the music's own hands, which became cords, PLAN
 * 38v-1), and then does what is left: a kick on a frame's first step moves
 * the bass on to its next area; the area cords play their hands on the
 * plate the music plays, each area warmed, stirred, poured into or pressed
 * as its cords ask; the melody's walk and the note voices lay their drops;
 * and last the bass's press is put on the plate the music plays and let up
 * on every other.
 *
 * Why here. This is where a cord becomes a hand on the plate, the part a
 * session reads for "the music does nothing in this area", and it is 6 KB
 * that had the tools above it and the rock below. It reads seven of the
 * frame's values: which step of the frame this is, the step's length, the
 * settings, the frame's sound, the patch bay's context and its clock (for
 * the cords' readings), and whether this frame's first step carries a kick
 * (`kickNow`, which `step.ts` takes from the beat clock once a frame, before
 * the loop: PLAN 30a-3).
 *
 * The lines are the loop's, two spaces to the left: they were six in under
 * the `for` and are four in as this arrow's body. Nothing was renamed,
 * copied or reordered in the move. Since then the closures it made every
 * step are made once, above the arrow (`layMelody`, `readCord`, `layColour`)
 * or are a plain loop (the bass's press), PLAN 50c-7c-2, -3 and -5, held by
 * `npm run eargc`: the music's step runs on every solver step, up to 120 a
 * second, and each closure was garbage the frame's collector had to clear.
 */
import type { StepRefs } from './stepRefs';
import { PALETTE_RGB } from '../../constants';
import { plateArea, routeHandCords, type PressAt } from '../../lib/areaCords';
import type { PlateArea } from '../../lib/plateAreas';
import type { BandRange } from '../../lib/audioFeatures';
import { lookTarget as dyeLookTarget } from '../../lib/dyeTarget';
import { cordReading, type PatchContext } from '../../lib/sceneMap';
import { showNow } from '../../lib/showClock';
import { viewerShare } from '../../lib/viewers';
import { GRID_SIZE } from '../../sim/constants';
import { stepMelodyAndVoices, type LayMelodyDropFn } from '../../sim/noteVoicesStep';
import { areaSink } from '../../sim/tools';
import type { SceneMapping, VisualizerSettings } from '../../types';

/**
 * The music's step: made once in `makeStep`, called once a solver step after the handover.
 * `currentAudioData` is the audio hook's `AudioData` by the part read (the engine may not import from hooks/).
 */
export function makeStepMusic(refs: StepRefs) {
  const {
    fluidsRef, drainFrameRef, backDyesRef, harmonyOf, areasOf, areaDyeOf, layMelodyDrop,
    areaHandsRef, areaSinksRef, platesAreaRef, cordMastersRef, layOptsRef, musicSink, areaKicksRef,
    activeLayerRef, isActiveRef, melodyQueueRef, melodyLineRef, noteVoicesRef, voiceDropsRef, musicDropsRef, musicAirRef,
    songShapeRef, barGridRef, rockRef
  } = refs;
  // Made once per stepMusic instance (PLAN 50c-7c-2, 50c-7c-3): these read only
  // destructured refs and step-scoped locals updated synchronously before
  // `hands.step`, avoiding per-step closure allocations.
  const layMelody: LayMelodyDropFn = (mf, d, gain, room, liq, tool) =>
    layMelodyDrop(mf, activeLayerRef.current, d, melodyLineRef.current, gain, room, liq, tool);
  let curPatchCtx: PatchContext;
  let curPatchNow = 0;
  const readCord = (m: SceneMapping, band: BandRange): number | null =>
    cordReading(curPatchCtx, m, curPatchNow, band);
  /*
    The bottles' colours the hands pour (PLAN 50c-7c-5), made once here for
    the reason `readCord` is: written in the call, the arrow was a new
    closure every step a cord acted, holding the step's plate and its dyes.
    It reads them from these two, set just before `hands.lay` calls it, and
    `lay` calls it only inside that call, so it sees this step's plate as
    the inline arrow did. The active layer is read when it is called, as
    the inline arrow read it.
  */
  let curLayer = 0;
  let curPlate: PlateArea | null = null;
  let curPlateDyes: number[] = [];
  const layColour = (a: PlateArea, k: number): { r: number; g: number; b: number } => (a === curPlate
    ? PALETTE_RGB[curPlateDyes[k % curPlateDyes.length] ?? 0]
    : PALETTE_RGB[areaDyeOf(curLayer, a, 0, k)]);
  // Per-layer cord lists and press results, reused across steps (no per-step allocations, PLAN 25h-3 / eargc / 38x-3).
  const layerCords: SceneMapping[][] = [];
  const pressesPerLayer: (readonly PressAt[] | null)[] = [];
  let cachedCords: readonly SceneMapping[] | undefined;
  let cachedActive = -1;
  let cachedOwn = false;
  let cachedPlates = -1;
  return (simStep: number, simStepS: number, currentSettings: VisualizerSettings, currentAudioData: { bass: number } | null, patchCtx: PatchContext, patchNow: number, kickNow: boolean): void => {
    if (isActiveRef.current && drainFrameRef.current === 0) {
      /*
        There used to be "ambient seeding" here: three Lissajous orbits
        that laid 0.05 of dye and 0.02 of heat a frame each, every frame
        on every look, a quarter to a third of the plate out from its
        middle. No real plate has a hidden hand pouring into it, and it
        meant a quiet passage never settled: the plate's colour grew 6%
        in three seconds with nothing touching it (the tools check,
        2026-10), and every check that read where a hand's colour went
        had to switch it off first. A plate left alone now keeps what is
        on it and lets it spread, diffuse and drain the way the liquids
        do (PLAN 18c-14). The one seed left is the emergency seed below,
        which wakes a plate that is entirely empty.
      */
      /*
        The music's own hands are gone from here (PLAN 38v-1). This was
        a block of its own: a pulse of dye and heat at the middle on the
        Density route, the glass pressed on the Velocity route, a bloom
        of droplets and a dose on every kick, a stream on the mids,
        sparks on the treble and a swell on the energy, all under Sound
        Drive, on 33 of the built-in looks and on no patch bay, so the
        plate answered the music with every cord pulled out. Each is a
        cord now (lib/musicCords.ts), laid on every look and played by
        the hands below with every other cord, riding Sound Drive as its
        master; the sparks went with it. What stays here is the kick
        moving the bass on to its next area, which Beat Squeeze's press
        lands in.
      */
      if (currentAudioData && kickNow && simStep === 0 && areasOf(activeLayerRef.current)) areaKicksRef.current++;
      // Where the music's Press cords hold the glass this step (lib/areaCords.ts, the hands below); null lets it up.
      let bassPressAt: { x: number; y: number; r: number; depth: number } | null = null;
      const plates = fluidsRef.current;
      for (let li = 0; li < plates.length; li++) pressesPerLayer[li] = null;
      /*
        The area cords (PLAN 25h, lib/areaCords.ts; per-plate routing PLAN 25h-3):
        a cord aimed at one area of the dish is a hand there, warming it,
        stirring it with a paddle, pouring its bottles or picking which bottle
        pours. A cord aimed at a specific plate (`layer` as a number) runs on
        that plate in that plate's own areas (`areasOf(li)`), even when a back
        plate has its own look; an unpinned cord (`layer` unset or `'all'`)
        runs on `activeLayerRef.current` and skips area cords when `active` is
        a back plate with its own look so the front look's area indices do not
        hit the back look's areas. The regulator on its pours is AreaHands.lay's,
        by how full the plate is (28d-A).
      */
      if (isActiveRef.current && drainFrameRef.current === 0) {
        musicDropsRef.current.length = 0;
        // Cleared before stepping hands so a pulled air cord leaves drive at 0 for stepDish (PLAN 38x-1).
        const airOut = musicAirRef.current;
        airOut.drive = 0;
        airOut.fired = false;
        const cords = currentSettings.sceneMappings;
        if (cords && cords.length > 0) {
          const active = activeLayerRef.current;
          const own = !!backDyesRef.current;
          if (cords !== cachedCords || active !== cachedActive || own !== cachedOwn || plates.length !== cachedPlates) {
            cachedCords = cords; cachedActive = active; cachedOwn = own; cachedPlates = plates.length;
            routeHandCords(cords, active, own, plates.length, layerCords);
          }
          curPatchCtx = patchCtx;
          curPatchNow = patchNow;
          // Where the straws go and how hard they blow is the song's to say (lib/airSong.ts, 57-31), and which way the rocked dish's (57-32).
          const rocked = (currentSettings.plateRock ?? 0) > 0 ? rockRef.current : null;
          areaHandsRef.current.song.hear(songShapeRef.current.now, barGridRef.current.now, simStepS, rocked);
          for (let li = 0; li < plates.length; li++) {
            const list = layerCords[li];
            const af = plates[li];
            if (!af || !list || list.length === 0) continue;
            const hands = areaHandsRef.current.forLayer(li, true)!;
            const plateDyes = harmonyOf(li);
            const plate = platesAreaRef.current[plateDyes.length] ??= plateArea(plateDyes.length);
            const acts = hands.step(list, areasOf(li), readCord, simStepS, plate, cordMastersRef.current);
            if (acts.length > 0) {
              const fill = af.meanDensity / Math.max(0.06, dyeLookTarget(af.seedMean, currentSettings.dyeBudget ?? 0.85, af.seedBudget));
              let sink = areaSinksRef.current.get(af);
              if (!sink) { sink = musicSink(af, areaSink(af)); areaSinksRef.current.set(af, sink); }
              // 38x-5: dropper pours by volume/s regardless of gel pace.
              const opts = layOptsRef.current;
              opts.plate = plate;
              opts.view = af;
              curLayer = li;
              curPlate = plate;
              curPlateDyes = plateDyes;
              hands.lay(sink, GRID_SIZE, simStepS, layColour, fill, opts);
              bassPressAt = hands.pressAt;
              pressesPerLayer[li] = hands.presses;
              const airAt = hands.airAt;
              if (airAt && airAt.drive > airOut.drive) {
                airOut.drive = airAt.drive;
                airOut.fired = airAt.fired;
                airOut.x = airAt.x;
                airOut.y = airAt.y;
                airOut.r = airAt.r;
              }
            }
          }
        }
      }
      stepMelodyAndVoices(
        fluidsRef.current[activeLayerRef.current], currentSettings,
        isActiveRef.current && drainFrameRef.current === 0,
        melodyQueueRef.current, noteVoicesRef.current, voiceDropsRef.current,
        showNow() * 0.001, simStepS,
        layMelody,
      );
      /*
        The bass's hand on the glass, on each plate its Press cords work,
        every running step: let up on every other plate, and on this one when
        the music is quiet, off or Sound Drive is 0, so nothing is left pressed
        when the bass stops. Stopped or draining, the plate does not step, so
        a held press moves nothing; the first running step after lets it up
        if the music has gone, and a drain's clear forgets it.
      */
      /*
        A plain loop and not `forEach` (PLAN 50c-7c-5): the arrow held
        `bassPressAt`, so it was a new closure every running step.
      */
      /*
        The room's share of the palm (Closest Viewers, PLAN 59-57c). The cord
        gives the area's own radius, which is the whole plate when the cord
        is on the Whole area: a bass note then presses the glass down across
        the picture and every part of it runs outward at once, the motion the
        beat's kick was softened for and this hand was not. So the palm is
        the room's share as wide, as the kick's discs are (viewers.ts
        `softenPress`): the depth and the bass's timing stay, because how
        hard the bass leans is the music's, and the width the liquid is
        thrown over is what a near seat's eye is crossed by. A press on a
        small area shrinks by the same share and not from some size up,
        which is the rule at its plainest: the plate seen from a quarter of
        the distance is the same picture four times as wide, small palms
        included. One number for all the plates, read before the loop; at
        Far it is 1 and the radius is the number it was. `BassPress.follow`
        gives the old press back and presses anew when a radius changes, so
        a room changed while the bass holds leaves nothing pressed.
      */
      const room = viewerShare(currentSettings.closestViewers);
      for (let li = 0; li < plates.length; li++) {
        const pl = plates[li];
        if (!pl) continue;
        const list = pressesPerLayer[li];
        if (list && list.length > 1 && typeof pl.pressBasses === 'function') {
          pl.pressBasses(list, room);
        } else {
          const p = list && list.length > 0 ? list[0] : null;
          pl.pressBass(p ? p.x : 0, p ? p.y : 0, p ? p.r * room : 1, p ? p.depth : 0);
        }
      }
    }
  };
}
