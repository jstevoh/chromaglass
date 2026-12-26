/**
 * Evolve, the slow hand, for one solver step (PLAN 50c-7c): the section of
 * the step loop headed "Automation logic", moved here from `step.ts` as it
 * was written.
 *
 * It runs only while the show is automated, running and not draining. Each
 * step it reads the song over the last half minute and its section (not the
 * frame's sound: see the block's own account of why), shapes its rate by
 * the phrase, and then rolls Evolve's dice for a flood on a gust, a drop or
 * a breath of air, a thinning of the plate, and a slow stroke it then carries
 * on step by step until the hand lifts.
 *
 * Why here. Evolve is one subject with its own dice and its own history of
 * being too busy, and its 11 KB sat between the tools and the handover with
 * nothing in common with either but the plate. It reads two of the frame's
 * values, the show's clock and the frame's settings; the rest are refs.
 * `scripts/slowevolve.mjs` reads this file's text between the heading and
 * the end of the block, comments and all, to assert that these hands do not
 * read the frame's energy, treble or centroid.
 *
 * The lines are the loop's, two spaces to the left: they were six in under
 * the `for` and are four in as this arrow's body. Nothing was renamed,
 * copied or reordered.
 */
import type { StepRefs } from './stepRefs';
import { harmonyColor } from '../../constants';
import { musicDyeIn } from '../../lib/areaCords';
import { lookTarget as dyeLookTarget } from '../../lib/dyeTarget';
import { pickArea, pointInArea } from '../../lib/plateAreas';
import { GRID_SIZE, GRID_SCALE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import { feedDrops } from '../../sim/dropSplash';
import { EVOLVE_FLOODS, SIM_STEP, chanceIn, speedShare } from '../../sim/stepping';
import { doseLiquid } from '../../sim/tools';
import type { VisualizerSettings } from '../../types';

/** Evolve's step: made once in `makeStep`, called once a solver step after the hands. */
export function makeStepEvolve(refs: StepRefs) {
  const {
    fluidsRef, drainFrameRef, harmonyOf, stylesOf, liquidsOf, areasOf, areaColor, doseArea,
    bubblesRef, isAutomatedRef, isActiveRef, evolveLoudRef, songShapeRef, phraseRef, lastFloodRef,
    floodPour, paceNowRef, lastThinRef, autoEventsRef, autoStrokeRef
  } = refs;
  return (now: number, currentSettings: VisualizerSettings, simStepS: number): void => {
    // ── Automation logic ───────────────────────────────────
    if (isAutomatedRef.current && isActiveRef.current && drainFrameRef.current === 0) {
      const rate = Math.max(0, Math.min(3, currentSettings.automateRate ?? 0.12));
      /*
        Every chance below is a chance a sixtieth of a second, rolled a step
        as `chanceIn` of it, and the stroke goes its 1.6 cells a sixtieth
        (PLAN 46e-7). They were chances and cells a step, tuned at sixty, so
        on a 120 Hz screen Evolve dropped, breathed, thinned and stroked
        twice as often a second, and at thirty (the Air under the band) half.
      */
      const sixtieths = simStepS / SIM_STEP;
      /*
        What the hands hear: the song over the last half minute, and its
        section. Not the frame's energy, treble and spectral centroid,
        which they used to read for every drop: the size of a drop, the
        heat under it and whether it was a drop or a puff of air all
        followed the moment, and the owner saw Evolve "directly reacting
        to frequency and bouncing around" (2026-10-11). The kick and the
        bands still reach the plate through the look's own sound
        settings; Evolve is the slow hand, and now it is only that.

        A build reaches for the air more (a riser is a held breath) and a
        little more often; a breakdown leaves the dish alone more.
      */
      const energy = evolveLoudRef.current;
      const section = songShapeRef.current.now.section;
      const sectionRate = section === 'breakdown' ? 0.5 : section === 'build' ? 1.25 : 1;
      const airShare = section === 'build' ? 0.45 : 0.25;

      /*
        The rate scales everything: at the default it is one small drop
        or a soft breath every seven seconds or so, quickening a little
        with the music; at full, about one a second. Evolve is a
        slow drift by design — it used to be a drop or a blow every
        second at the default and a frenzy at full, with floods and the
        music's reactions doubled, and it read as fast, massive changes.

        The phrase is what gives it shape. Without it this is a Poisson
        process at a fixed rate, which means impulses arrive
        independently and the amount of them over any minute is the same
        as over any other — the plate is equally busy for as long as it
        is on. The phrase's drive bunches them into gusts with quiet
        between, which is what a dish being worked on actually looks
        like: a pour, then twenty seconds of watching it spread, then a
        press. At surge 0 the drive is 1 and this is the old behaviour
        exactly.
      */
      const ph = phraseRef.current;

      /*
        A gust does something, rather than doing more of the same.

        The first version of the phrasing only scaled the trickle — how
        often a drop lands and how big it is — and measured as changing
        nothing at all: the same frame-to-frame motion as with it
        switched off, at every lag from one second to fourteen. The
        reason is in `phrasing.ts`: a plate already covered in churning
        dye has a motion floor that swamps any modulation of small events
        on top of it. Filmed liquid gets its dynamics from whole-frame
        events, and from a dish that is often mostly still.

        So the peak of a gust pours. A wide, soft flood across a good
        share of the plate in one colour, which is the one thing here
        that changes the whole frame at once — and it is rare, because
        the rest between them is half of what makes it read.
      */
      // 0.45, not 0.82: the gust handed over here is already scaled by
      // surge, so a threshold near the top made the pour fire only above
      // surge 0.82 — nothing at the default of 0.55, and the feature was
      // a switch disguised as a dial. At 0.45 a quiet look still never
      // pours (its gust cannot reach it), the middle pours now and then,
      // and a loud one pours often, which is what the dial was for. The
      // size and the force still ride the gust, so a bigger surge is
      // also a bigger pour.
      /*
        Evolve is subtle now (the owner's call, after watching it: "fast
        changes that are massive on the screen"). A flood a third of the
        plate across is the opposite of subtle, so evolve no longer pours
        one; the plate is left to change the way a dish left on the
        projector does — slowly, in small places. `EVOLVE_FLOODS` brings
        it back.
      */
      if (EVOLVE_FLOODS && ph.gust > 0.45 && now - lastFloodRef.current > 4.5 && DICE.evolve.float() < chanceIn(0.06, simStepS)) {
        lastFloodRef.current = now;
        autoEventsRef.current.poured++;
        floodPour(ph.gust, energy, currentSettings.bubbles ?? 0, DICE.evolve);
      }

      // About one small event every seven seconds at the default rate,
      // about one a second at full — against two or three a
      // second before, each of them large.
      // A paced scene's rests are rests for the automation's hands too.
      if (DICE.evolve.float() < chanceIn(rate * (0.012 + energy * 0.03) * sectionRate * ph.drive * paceNowRef.current.activity, simStepS)) {
        const af = DICE.evolve.pick(fluidsRef.current);
        if (af) {
          // A look built on areas tends them: the drop lands in one of
          // its areas (the bigger the area, the more often), in that
          // area's dye, with that area's liquid. Otherwise anywhere.
          const evolveAreas = areasOf(fluidsRef.current.indexOf(af));
          const area = evolveAreas ? pickArea(evolveAreas, DICE.evolve) : null;
          const at = area ? pointInArea(area, GRID_SIZE, DICE.evolve) : null;
          const rx = at ? Math.floor(at.x) : DICE.evolve.int(GRID_SIZE - 20) + 10;
          const ry = at ? Math.floor(at.y) : DICE.evolve.int(GRID_SIZE - 20) + 10;
          const isBlow = DICE.evolve.float() < airShare;
          // A drop swallows whatever bubble it lands on, the look's or the liquid's own (Fizz).
          if (!isBlow && af === fluidsRef.current[0] && Math.max(currentSettings.bubbles ?? 0, currentSettings.bubbleFizz ?? 0) > 0) {
            bubblesRef.current.engulf(rx, ry, 4 * GRID_SCALE);
          }
          if (isBlow) {
            af.blowAir(rx, ry, 2 + Math.floor(energy * 2), 0.03 + energy * 0.05, true);
            if (af === fluidsRef.current[0] && (currentSettings.bubbles ?? 0) > 0 && DICE.evolve.float() < 0.12 + (currentSettings.bubbles ?? 0) * 0.25
                && bubblesRef.current.bubbles.length - ((currentSettings.bubbleFizz ?? 0) > 0 ? bubblesRef.current.bornCount : 0) < 3 + Math.round(14 * (currentSettings.bubbles ?? 0))) {
              // Mostly balls under a millimetre, as the music's (stepDish.ts, 2026-12-22).
              bubblesRef.current.spawn(rx, ry, (0.5 + energy * 0.6) * GRID_SCALE, 2 + DICE.evolve.int(3), 4 * GRID_SCALE);
            }
          } else {
            const li = fluidsRef.current.indexOf(af);
            const color = area ? areaColor(li, area) : harmonyColor(harmonyOf(li));
            const styles = stylesOf(li);
            const style = DICE.evolve.pick(styles);
            const clearPhase = af.seedMean === 0 && (currentSettings.phaseAmount ?? 0) > 0.002;
            const lookTarget = dyeLookTarget(af.seedMean, currentSettings.dyeBudget ?? 0.85, af.seedBudget);
            const evolveRoom = clearPhase ? 0 : Math.max(0, Math.min(1, (1.0 - af.meanDensity / Math.max(0.06, lookTarget)) * 2.5));
            // The look's Speed, the step's length taken out (speedShare): a drop is the same drop at any rate, now that it comes as often a second.
            const evolveDt = Math.min(1, Math.max(0.08, speedShare(af.dt, af.dtSeconds))) * evolveRoom;
            // A gust is a bigger pour, not just a more frequent one:
            // an even scatter of identical drops is the flatness this
            // is here to break.
            if (evolveDt > 0.001) {
              feedDrops(true);
              af.autoInject(style, rx, ry, (1.5 + energy * 4) * evolveDt, color.r, color.g, color.b, energy, false, musicDyeIn(area));
              feedDrops(false);
            }
            af.addTemp(rx, ry, 0.3 + energy * 1.5);
            // A hand reaching for the dropper reaches for whatever is on
            // the bench, and half the bottles there are not just colour.
            // At an area, the bottle is the one kept there.
            if (area) doseArea(af, li, area, rx, ry, 0.25 + energy * 0.25);
            else doseLiquid(af, liquidsOf(li), rx, ry, 0.25 + energy * 0.25);
          }
        }
      }

      // The palette turns at the song's drops and breakdowns now, or every
      // few minutes with no music, from App (lib/slowEvolve.ts, and
      // `evolvePalette` on the handle): it used to be a one-in-ten-thousand
      // roll every frame, so how often it came depended on the frame rate
      // and when had nothing to do with the song.

      /*
        And dye leaves, which nothing here used to do.

        Everything above adds: a drop, a blow, a flood. The only thing
        that ever took dye away was the global budget thinning the whole
        plate at once when it went over, so an evolving plate filled up
        and the only variety left was which colour came next. A patch
        going pale is what a dish does where the lamp is hottest, and it
        makes room for the next pour instead of painting over the last.

        Rarer than a pour and gentler: a fifth off the middle of a patch
        at most, softened to nothing at its rim.
      */
      if (now - lastThinRef.current > 9 && DICE.evolve.float() < chanceIn(rate * 0.004, simStepS)) {
        lastThinRef.current = now;
        autoEventsRef.current.thinned++;
        const af = DICE.evolve.pick(fluidsRef.current);
        if (af) {
          af.thinPatch(
            GRID_SIZE * (0.2 + DICE.evolve.float() * 0.6),
            GRID_SIZE * (0.2 + DICE.evolve.float() * 0.6),
            GRID_SIZE * (0.10 + DICE.evolve.float() * 0.12),
            0.80 + DICE.evolve.float() * 0.12,
          );
        }
      }

      /*
        And a finger goes through it now and then.

        The blow and the drop are the only gestures the automation had,
        and both of them arrive from outside the liquid. A finger is the
        one that works *what is already there* — it carries dye along its
        track and averages the chemistry under it, so two bottles that
        refuse each other come out briefly mixed. That is the gesture a
        person reaches for when a plate has gone static, which is exactly
        when this should be reaching for it.
      */
      if (!autoStrokeRef.current && DICE.evolve.float() < chanceIn(rate * 0.003, simStepS)) {
        autoEventsRef.current.stroked++;
        const a = DICE.evolve.angle();
        autoStrokeRef.current = {
          x: GRID_SIZE * (0.3 + DICE.evolve.float() * 0.4),
          y: GRID_SIZE * (0.3 + DICE.evolve.float() * 0.4),
          dx: Math.cos(a), dy: Math.sin(a),
          left: 18 + DICE.evolve.int(14),
        };
      }
      const stroke = autoStrokeRef.current;
      if (stroke) {
        const af = fluidsRef.current[0];
        if (af) {
          af.fingerDrag(stroke.x, stroke.y, 7, 0.07, stroke.dx * 3, stroke.dy * 3, false, { x: stroke.dx * 1.6 * sixtieths, y: stroke.dy * 1.6 * sixtieths });
        }
        stroke.x += stroke.dx * 1.6 * sixtieths;
        stroke.y += stroke.dy * 1.6 * sixtieths;
        // Off the plate, or done (`left` is sixtieths): the hand lifts.
        if ((stroke.left -= sixtieths) <= 0 || stroke.x < 8 || stroke.y < 8 ||
            stroke.x > GRID_SIZE - 8 || stroke.y > GRID_SIZE - 8) {
          autoStrokeRef.current = null;
        }
      }

    }
  };
}
