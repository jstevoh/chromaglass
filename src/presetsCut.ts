import type { SceneMapping, VisualizerSettings } from './types';
import type { Preset } from './presets';

/**
 * The looks with something lying on the glass, and the ones filmed through a
 * slit (PLAN 59-20): for the flat shapes and the tunnels that 45 of the 359
 * collected films are and none of our looks was (docs/amazing.md, "The kinds
 * of visual").
 *
 * The first version of these drew its shapes, two laser figures and two
 * tunnels of light over the liquid. The owner turned that down before it
 * merged (2026-12-23): no lasers, only physical objects, as the moiré sheets
 * are, and camera effects as analogue as possible. So the shapes are gel and
 * black card on the lamp (lib/cutGels.ts), and the tunnels are what a slit-scan
 * camera makes of the liquid (gpu/slitScan.ts). Nothing here gives off light.
 *
 * Each is laid over the liquid of a look that already ships, which plays on
 * underneath as it always does, and no two over the same one, so a random pick
 * still reaches every liquid as often (lib/lookPick.ts). The slits stand over the two liquids that fill
 * the whole glass with fine marbling: over one that is mostly dark (Comet,
 * Aurora) the walls were black with a streak in them.
 *
 * The music, by parts, the owner's rule being that sound moves things only
 * through patch cords: the kick, the snare and the hats each land on their own
 * pieces, so each part of the drums is seen to do something of its own. On the
 * slit-scan looks the kick is the lamp behind the slit, a bright band that
 * runs down the walls, and the song's level is the film's speed: the tunnel
 * runs up through a build and coasts when it drops away.
 *
 * The house look's own hits are left out (its cords that move a dial of the
 * liquid): three things on the drums is as many as can be read on a wall
 * (PLAN 28i-3b). The music's stir and its hands, which every look is given,
 * are there too and move the liquid as they do anywhere. The glass's slide
 * and a walking melody are left out too: a slow drift under pieces that
 * are themselves always moving is not seen, and the look would carry a cord
 * with nothing to show for it.
 */
const parts = (kick: number, snare: number, hats: number): SceneMapping[] => [
  { source: 'hits', feature: 'kickHit', setting: 'cutKick', depth: kick },
  { source: 'hits', feature: 'snareHit', setting: 'cutSnare', depth: snare },
  { source: 'hits', feature: 'hatsHit', setting: 'cutHats', depth: hats },
];
// None past 0.6: a deeper cord is seen to step as a look fades in (lib/cutGels.ts, `part`).
const slit = (flash: number, build: number): SceneMapping[] => [
  { source: 'hits', feature: 'kickHit', setting: 'slitFlash', depth: flash },
  // The motor's own weight (gpu/slitScan.ts) is what makes this a run-up and not a lurch.
  { source: 'bands', feature: 'level', setting: 'slitSpeed', depth: build },
];

export const CUT_LOOKS: readonly {
  id: string; name: string; description: string; from: string; settings: Partial<VisualizerSettings>;
}[] = [
  {
    id: 'cut-gels',
    name: 'Cut Gels',
    description: 'Pieces of coloured gel on a lit glass, moved by hand: a disc, a half disc, a triangle, strips and card dots slide from one arrangement to the next, and make a third colour where they cross. The kick taps the disc up off the glass, the snare fans the strips, the hats hop the dots.',
    from: 'classic',
    settings: {
      cutGels: 1, cutKind: 'gels', cutSpeed: 1, cutCount: 0.4, cutSize: 0.65, cutHue: 25, cutSpread: 1,
      bubbles: 0, cutLiquid: 0.15, cutLift: 0.05, sceneMappings: parts(0.6, 0.6, 0.6),
    },
  },
  {
    id: 'gel-tiles',
    name: 'Gel Tiles',
    description: 'The glass laid with quarter circles, half circles and triangles of coloured gel that turn a quarter at a time, in a wave from corner to corner, with the liquid under them. The kick lifts the discs, the snare kicks the half circles round.',
    from: 'poster-1969',
    settings: {
      cutGels: 1, glassSmear: 0, cutKind: 'tiles', cutSpeed: 0.8, cutCount: 0.4, cutSize: 0.5, cutHue: 30, cutSpread: 1,
      cutLiquid: 0.35, cutLift: 0.05, sceneMappings: parts(0.6, 0.6, 0.48),
    },
  },
  {
    id: 'black-card',
    name: 'Black Card',
    description: 'The lamp stopped by black card, and the liquid seen only through what is cut out of it: a disc in a ring, a half disc, a triangle, slots and a row of punched holes, sliding from one arrangement to the next. The kick lifts the disc, the snare fans the slots, the hats hop the holes.',
    from: 'soap-film',
    settings: {
      cutGels: 1, glassSmear: 0, cutKind: 'card', cutSpeed: 0.8, cutCount: 0.6, cutSize: 0.85,
      cutLiquid: 1, cutLift: 0.08, sceneMappings: parts(0.6, 0.6, 0.6),
    },
  },
  {
    id: 'slit-tunnel',
    name: 'Slit Tunnel',
    description: 'A camera films the liquid through a ring-shaped slit while its film runs past without stopping, and the film comes toward you as a tunnel whose walls are the liquid, a moment later all the way down. It runs faster as the song builds; a kick is a bright band down the walls.',
    from: 'classical-vibe',
    settings: {
      slitScan: 1, glassSmear: 0, melodyWalk: 0, slitShape: 'tunnel', slitSpeed: 0.9, slitReach: 1, slitAt: 0.55, slitSweep: 0.8, slitTurn: 0.25,
      sceneMappings: slit(0.5, 0.3),
    },
  },
  {
    id: 'slit-gate',
    name: 'Slit Gate',
    description: 'Two straight slits and two walls of streaked liquid that meet at a line and roll slowly over, the way the star gate was filmed for the cinema in 1968. It runs faster as the song builds; a kick is a bright band down both walls.',
    from: 'saffron-lace',
    settings: {
      // No dish edge: its slits run the width of the frame, so their ends filmed the black past Saffron Lace's rim, and the walls, folded, drew it as crooked black cracks running to the line.
      dishVignette: 0,
      slitScan: 1, glassSmear: 0, slitShape: 'gate', slitSpeed: 1.1, slitReach: 1, slitAt: 0.4, slitSweep: 0.8, slitTurn: 0.12,
      sceneMappings: slit(0.5, 0.3),
    },
  },
];

const filmed = (d: { settings: Partial<VisualizerSettings> }) => (d.settings.slitScan ?? 0) > 0;

/** The ones that show their liquid, with the look it is: what a random pick counts them as (lib/lookPick.ts). Loose gels on a nearly clean glass are a look of their own. */
export const CUT_BASE: readonly (readonly [string, string])[] = CUT_LOOKS.filter(d => (d.settings.cutLiquid ?? 1) > 0.25).map(d => [d.id, d.from] as const);

/**
 * The three with pieces on the glass, each over the look it is copied from, as
 * that look was written: laid beside the moiré pack's, before the music's stir
 * and its hands (presetsLay.ts), so those are wired to them as to any other.
 */
export function layCutLooks(looks: Preset[]): void {
  for (const d of CUT_LOOKS) {
    const from = looks.find(p => p.id === d.from);
    if (filmed(d) || !from || looks.some(p => p.id === d.id)) continue;
    looks.push({ id: d.id, name: d.name, description: d.description, settings: { ...from.settings, ...d.settings } });
  }
}

/**
 * The two filmed through a slit, copied after every other pass as the video
 * looks are (presetsVideo.ts), because one of them films the owner's Classical
 * Vibe, which is laid last. What the liquid does with the song it still does,
 * all but the drum hits on its own dials: a look carries three fast cords at most
 * (`npm run soundpatch`), and the lamp's is the one that is seen here.
 */
export function laySlitLooks(looks: Preset[]): void {
  for (const d of CUT_LOOKS) {
    const from = looks.find(p => p.id === d.from);
    if (!filmed(d) || !from || looks.some(p => p.id === d.id)) continue;
    const kept = (from.settings.sceneMappings ?? []).filter(m => (m.source !== 'hits' || m.role) && m.setting !== 'glassSmear' && m.setting !== 'melodyWalk');
    looks.push({ id: d.id, name: d.name, description: d.description, settings: { ...from.settings, ...d.settings, sceneMappings: [...kept, ...(d.settings.sceneMappings ?? [])] } });
  }
}
