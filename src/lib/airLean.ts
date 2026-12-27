/*
  The dish's lean as the hand with the straw feels it (PLAN 57-32): the rocking
  of `plateRock.ts` and `rockStyles.ts`, read once a step into the few numbers
  a breath is aimed by (airSong.ts `Straw`).

  What was asked for (the owner, 2026-12-26): "Let's get blowing and rocking
  linked to the music in intelligent ways". By 57-31 each of them followed the
  song and neither knew of the other. One person has both hands: the puff that
  comes as the dish goes down one side is blown down that side, and the two
  shove the colour the same way. Left to itself the straw stood on the bar's
  own clock and the lean on an axis that turns with each stroke, so the two
  agreed by luck.

  What each is worth, on the app's solver over a dense drop on the 2 mm film,
  Plate Rock at the looks' own 0.45: at a lean's height the drop slides at 0.4
  to 2 mm/s, and a full puff drives what is under the straw at 27 mm/s. So the air is the shove and the lean is where it is going. A
  puff against the lean does not hold the colour still, as was first written
  down for this: that would take 2.6 m/s of air where a look blows 14 to 28,
  and nobody would see it. It turns the colour back. Nothing coasts either (a
  film this thin lets go in 15 ms), so there is no slide left over to stop. In
  a quiet passage that is what is wanted all the same: lean one way, breath the
  other, and at the end of the bar the colour is about where it was.

  Directions are the room's, as the straw's are: the rock leans the dish about
  the room's axes and not its own, and `puffAt` turns both into the dish by the
  same angle. Where the picture does not show the whole dish the straw's places
  are squeezed to fit it, which turns a slanting breath, by up to 19 degrees on a
  16:9 wall and 25 on an upright phone; let be (PLAN 57-32c).
*/
import type { RockHand } from './plateRock';
import type { SongShapeState } from './songShape';

/** A steady passage leans × 1 and a quiet one × 0.35 (rockStyles.ts): below halfway between, the breath settles the dish and does not drive it. */
const SETTLE_BELOW = 0.675;
/**
 * How long a song is heard before it can be called quiet, seconds. The slow
 * loudness this goes by climbs from nothing with a time constant of eight
 * (songShape.ts), so the first five seconds of a loud song read as hushed, and
 * its first puffs went up the lean and then changed their minds.
 */
const SURE_S = 8;
/** A slow loudness under this is silence, and what comes after it is heard afresh. */
const SILENT = 0.02;
/** How long after its last lean the dish is still being rocked, beats: the gap in a stroke's own cycle, and a missed kick. */
const ROCKING_BEATS = 4;
/** How far ahead a sway or a swirl is read for a drum, beats: which side it is on its way to. */
const AHEAD = 0.25;
/** Leans smaller than this, in swing units, have no direction worth having. */
const LEVEL = 1e-3;

export class AirLean {
  /** The dish is being rocked: a breath held through a build goes by `pull` and `way`. */
  rocking = false;
  /** There is a lean for a drum heard now to be blown along, and which way it goes, radians. */
  aimed = false;
  coming = 0.5;
  /** Which way the dish leans now, and how much of its stroke's height it has, 0 to 1. */
  way = 0.5;
  pull = 0.5;
  /** The breath goes up the lean and settles it: a quiet passage. */
  against = false;
  /** A lean is on its way up. */
  began = false;
  /** A drop's throw is on its way out. */
  thrown = false;
  /** How long there has been music, seconds. */
  private sure = 0.5;

  constructor() { this.forget(); }

  forget(): void { this.sure = 0; this.level(); }

  private level(): void { this.rocking = false; this.aimed = false; this.coming = 0; this.way = 0; this.pull = 0; this.against = false; this.began = false; this.thrown = false; }

  /** Once a step, before `read`: the song's slow loudness, by which a quiet passage is told from a song just begun. */
  listen(shape: Readonly<SongShapeState>, step: number): void { this.sure = shape.intensity > SILENT ? this.sure + step : 0; }

  /** Once a step. `rock` is null where the dish is not rocked at all (Plate Rock at nothing), and every straw then does as it did. */
  read(rock: Readonly<RockHand> | null): void {
    if (!rock) { this.level(); return; }
    const stage = rock.stage ?? 7, stroke = stage < 7 && rock.toX !== undefined && rock.toY !== undefined;
    const tall = Math.sqrt(rock.x * rock.x + rock.y * rock.y);
    if (tall > LEVEL) this.way = Math.atan2(rock.y, rock.x);
    this.thrown = stroke && rock.thrown === true && stage <= 1;
    this.against = this.sure > SURE_S && !rock.tight && !this.thrown && (rock.size ?? 1) < SETTLE_BELOW;
    if (stroke) {
      // Halfway down from a lean, the next thing the dish does is its counter-tip. A throw has none.
      const back = stage > 2 || (stage === 2 && !rock.thrown && (rock.t ?? 0) > 0.5 * (rock.dur ?? 0)), x = (back ? -1 : 1) * (rock.toX as number), y = (back ? -1 : 1) * (rock.toY as number);
      const peak = Math.sqrt(x * x + y * y);
      this.aimed = peak > LEVEL;
      this.coming = Math.atan2(y, x);
      this.pull = peak > LEVEL ? Math.min(1, tall / peak) : 0;
      this.rocking = true;
      this.began = stage === 0;
      return;
    }
    this.began = false;
    const high = rock.high ?? 0;
    if (high > LEVEL) {
      const on = AHEAD * (rock.period && rock.period > 0 ? rock.period : 0.5), x = rock.x + rock.vx * on, y = rock.y + rock.vy * on;
      this.aimed = Math.sqrt(x * x + y * y) > LEVEL;
      this.coming = Math.atan2(y, x);
      this.pull = Math.min(1, tall / high);
      this.rocking = true;
      return;
    }
    this.aimed = false;
    this.pull = 0;
    this.rocking = (rock.since ?? Infinity) < ROCKING_BEATS * (rock.beat ?? 0.5);
  }
}
