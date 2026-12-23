import type { SceneMapping, VisualizerSettings } from './types';
import type { Preset } from './presets';

/**
 * The drawn looks (PLAN 59-20): two of flat shapes, two of laser light and two
 * tunnels, for the kinds of visual 50 of the 359 collected films are and none
 * of our looks was (docs/amazing.md, "The kinds of visual"). Two of each,
 * because one look of a kind cannot be judged against its own kind.
 *
 * Each is a figure from lib/drawn.ts over the liquid of a look that already
 * ships, which plays on underneath as it always does. In three of them the
 * liquid is what the figure is made of: two tiles in three are windows onto it
 * (Liquid Tiles), and it runs along the walls (Liquid Tunnel, Star Gate).
 * That is what makes them ours; a tunnel of plain lines anyone has.
 *
 * The music, by parts, the owner's rule being that sound moves things only
 * through patch cords: the kick, the snare and the hats each land on their own
 * part of the figure, so each part of the drums is seen to do something of its
 * own. The parts change sizes, turns and which beams are lit, never the light
 * of the whole wall, which at a drum's rate would be a strobe. The two tunnels
 * give the hats up for the level on Drawn Speed, so they run faster as a song builds and coast when it drops away.
 *
 * The house look's own hits are left out (its cords that move a dial of the
 * liquid): three things on the drums is as many as can be read on a wall
 * (PLAN 28i-3b). The music's stir and its hands, which every look is given, are
 * laid after these and move the liquid as they do anywhere. The three figures
 * over Classic take its air bubbles off: nobody can see them. The three over
 * other looks leave out the glass's slide and Aurora's walking melody: a slow
 * drift under a figure that is itself always moving is not seen, and the look
 * would carry a cord with nothing to show for it.
 */
const parts = (kick: number, snare: number, hats: number): SceneMapping[] => [
  { source: 'hits', feature: 'kickHit', setting: 'drawnKick', depth: kick },
  { source: 'hits', feature: 'snareHit', setting: 'drawnSnare', depth: snare },
  ...(hats > 0 ? [{ source: 'hits', feature: 'hatsHit', setting: 'drawnHats', depth: hats } as SceneMapping] : []),
];
// None past 0.6: a deeper cord is seen to step as a look fades in (lib/drawn.ts, `part`).
/** The song's level on the speed; the figure's own weight (lib/stageClocks.ts) is what makes it a run-up and not a lurch. */
const build = (depth: number): SceneMapping => ({ source: 'bands', feature: 'level', setting: 'drawnSpeed', depth });

export const DRAWN_LOOKS: readonly {
  id: string; name: string; description: string; from: string; settings: Partial<VisualizerSettings>;
}[] = [
  {
    id: 'cut-paper',
    name: 'Cut Paper',
    description: 'Flat paper shapes on a dark sheet: a disc, a half disc, a triangle, bars and dots slide and turn from one arrangement to the next. The kick swells the disc and throws rings, the snare fattens the bars, the hats play the dots.',
    from: 'classic',
    settings: {
      drawnLight: 1, drawnKind: 'shapes', drawnSpeed: 1, drawnCount: 0.5, drawnSize: 0.6, drawnHue: 30, drawnSpread: 1,
      bubbles: 0, drawnGround: 0, drawnLiquid: 0, drawnGlow: 0.6, sceneMappings: parts(0.6, 0.6, 0.6),
    },
  },
  {
    id: 'liquid-tiles',
    name: 'Liquid Tiles',
    description: 'A wall of quarter circles, half circles and triangles that turn a quarter at a time in a wave. Two in three are windows onto the liquid, which turns with them. The kick swells the discs, the snare kicks the half circles.',
    from: 'neon-coral-reef',
    settings: {
      drawnLight: 1, glassSmear: 0, drawnKind: 'tiles', drawnSpeed: 0.8, drawnCount: 0.4, drawnSize: 0.5, drawnHue: 30, drawnSpread: 1,
      drawnGround: 0, drawnLiquid: 1, drawnGlow: 0.6, sceneMappings: parts(0.6, 0.6, 0.48),
    },
  },
  {
    id: 'laser-loom',
    name: 'Laser Loom',
    description: 'One laser beam scanned round a looping figure faster than the eye, its echoes trailing in other colours, over dim liquid. The kick opens it, the snare throws the echoes wide, the hats chop the beam into dashes.',
    from: 'classic',
    settings: {
      drawnLight: 1, drawnKind: 'scan', drawnSpeed: 0.9, drawnCount: 1, drawnSize: 0.5, drawnHue: 130, drawnSpread: 1,
      bubbles: 0, drawnGround: 0.2, drawnGlow: 0.9, drawnTwist: 0.45, sceneMappings: parts(0.54, 0.48, 0.27),
    },
  },
  {
    id: 'laser-fans',
    name: 'Laser Fans',
    description: 'Three laser heads throw fans of beams through haze, crossing, closing and opening on a new figure every four seconds. The kick opens the fans, the snare lights the head over the stage.',
    from: 'classic',
    settings: {
      drawnLight: 1, drawnKind: 'beams', drawnSpeed: 1, drawnCount: 0.6, drawnSize: 0.5, drawnHue: 130, drawnSpread: 0.8,
      bubbles: 0, drawnGround: 0, drawnGlow: 0.65, drawnTwist: 0.6, sceneMappings: parts(0.6, 0.48, 0.24),
    },
  },
  {
    id: 'liquid-tunnel',
    name: 'Liquid Tunnel',
    description: 'A winding tunnel with the liquid running along its walls and rings of light coming down it, round, then six-sided, then square. It runs faster as the song builds; the kick lights the rings and the snare twists it.',
    from: 'neon-coral-reef',
    settings: {
      drawnLight: 1, glassSmear: 0, drawnKind: 'tunnel', drawnSpeed: 0.7, drawnCount: 0.6, drawnSize: 0.45, drawnHue: 190, drawnSpread: 1,
      drawnGround: 0, drawnLiquid: 0.8, drawnGlow: 0.6, drawnTwist: 0.6, sceneMappings: [...parts(0.54, 0.36, 0), build(0.3)],
    },
  },
  {
    id: 'star-gate',
    name: 'Star Gate',
    description: 'Streaks of coloured light racing down two walls of liquid that meet at a line, rolling slowly from level to upright. It runs faster as the song builds; the kick lights the line.',
    from: 'aurora-borealis',
    settings: {
      drawnLight: 1, glassSmear: 0, melodyWalk: 0, drawnKind: 'gate', drawnSpeed: 0.7, drawnCount: 0.8, drawnSize: 0.5, drawnHue: 200, drawnSpread: 1,
      drawnGround: 0, drawnLiquid: 0.5, drawnGlow: 0.5, drawnTwist: 0.6, sceneMappings: [...parts(0.54, 0.3, 0), build(0.3)],
    },
  },
];

/** The ones whose figure shows their liquid, with the look it is: what a random pick counts them as (lib/lookPick.ts). */
export const DRAWN_BASE: readonly (readonly [string, string])[] = DRAWN_LOOKS.filter(d => (d.settings.drawnLiquid ?? 0) > 0).map(d => [d.id, d.from] as const);

/**
 * The drawn looks, each over the look it is copied from, as that look was
 * written: laid beside the moiré pack's, before the music's stir and its
 * hands (presetsLay.ts), so those are wired to the drawn look as to any other.
 */
export function layDrawnLooks(looks: Preset[]): void {
  for (const d of DRAWN_LOOKS) {
    const from = looks.find(p => p.id === d.from);
    if (!from || looks.some(p => p.id === d.id)) continue;
    looks.push({ id: d.id, name: d.name, description: d.description, settings: { ...from.settings, ...d.settings } });
  }
}
