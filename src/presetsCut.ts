import type { SceneMapping, VisualizerSettings } from './types';
import type { Preset } from './presets';
import { stirForDials } from './lib/stir';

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
 * underneath as it always does. Gel Pool and Black Card are both over Soap
 * Film's, and a random pick counts the two and Soap Film as one liquid between
 * them, so it still reaches every liquid as often (lib/lookPick.ts). The slits stand over the two liquids that fill
 * the whole glass with fine marbling: over one that is mostly dark (Comet,
 * Aurora) the walls were black with a streak in them.
 *
 * The music, by parts, the owner's rule being that sound moves things only
 * through patch cords: the kick, the snare and the hats each land on their own
 * pieces, so each part of the drums is seen to do something of its own. On the
 * slit-scan looks each part is something done to the light on its way to the
 * film: the kick fires the lamp behind the slit, the snare drops a gel in
 * front of it, a hi-hat is the shutter's blade crossing. Each is a band on the
 * film that runs off down the walls.
 *
 * The owner would not use either as they first shipped (round five,
 * 2026-12-24): "I don't like either one of these", and of the tunnel in a dark
 * club that it "isn't reactive to the music". The film was shown with its
 * newest row at the far end, a dot in the middle of the frame, and at the
 * speed they ran a kick's band took ten seconds to come out to the walls: by
 * then it belonged to no beat. Now the newest film is at the rim and the old
 * runs away from you (gpu/wgsl/slitScan.ts), the film runs twice as fast, and
 * a hit is on the wall within a frame of being played (PLAN 59-46).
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
  { source: 'hits', feature: 'kickHit', setting: 'cutKick', depth: kick, mode: 'gate', threshold: 0.3, attack: 0.08, release: 0.78 },
  { source: 'hits', feature: 'snareHit', setting: 'cutSnare', depth: snare, mode: 'gate', threshold: 0.3, attack: 0.08, release: 0.78 },
  { source: 'hits', feature: 'hatsHit', setting: 'cutHats', depth: hats, mode: 'gate', threshold: 0.3, attack: 0.08, release: 0.78 },
];
// None past 0.6: a deeper cord is seen to step as a look fades in (lib/cutGels.ts, `part`).
/**
 * The slit's three, and no fourth: a look carries three fast cords at most
 * (`npm run soundpatch`), so the song's level on the film's speed, which these
 * looks first shipped with, gave its place to the snare and the hats. The
 * hats' is the shallowest: at 0.6 their hairlines alone flashed 18% of the
 * frame at eight a second (`npm run cutgels` (l)).
 */
const slit = (flash: number): SceneMapping[] => [
  { source: 'hits', feature: 'kickHit', setting: 'slitFlash', depth: flash, mode: 'gate', threshold: 0.3, attack: 0.08, release: 0.72 },
  { source: 'hits', feature: 'snareHit', setting: 'slitGel', depth: 0.40, mode: 'gate', threshold: 0.3, attack: 0.08, release: 0.68 },
  { source: 'hits', feature: 'hatsHit', setting: 'slitShut', depth: 0.18, mode: 'gate', threshold: 0.3, attack: 0.06, release: 0.55 },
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
      cutGels: 1, cutKind: 'gels', cutSpeed: 0.38, cutCount: 0.3, cutSize: 0.65, cutHue: 25, cutSpread: 1,
      bubbles: 0, cutLiquid: 0.15, cutLift: 0.18, sceneMappings: parts(0.42, 0.42, 0.35),
    },
  },
  {
    id: 'gel-tiles',
    name: 'Gel Tiles',
    description: 'The glass laid with quarter circles, half circles and triangles of coloured gel that turn a quarter at a time, in a wave from corner to corner, with the liquid under them. The kick lifts the discs, the snare kicks the half circles round.',
    from: 'poster-1969',
    settings: {
      cutGels: 1, glassSmear: 0, cutKind: 'tiles', cutSpeed: 0.8, cutCount: 0.4, cutSize: 0.5, cutHue: 30, cutSpread: 1,
      cutLiquid: 0.52, cutLift: 0.05, saturationBoost: 1.65, hueJourney: 5, sceneMappings: parts(0.5, 0.5, 0.42),
    },
  },
  {
    id: 'black-card',
    name: 'Black Card',
    description: 'The lamp stopped by black card, and the liquid seen only through what is cut out of it: a disc in a ring, a half disc, a triangle, slots and a row of punched holes, sliding from one arrangement to the next. The kick lifts the disc, the snare fans the slots, the hats hop the holes.',
    from: 'soap-film',
    settings: {
      cutGels: 1, glassSmear: 0, cutKind: 'card', cutSpeed: 0.32, cutCount: 0.35, cutSize: 0.85,
      cutLiquid: 1, cutLift: 0.08, dishVignette: 0, postBlurRadius: 0, gooeyEffect: 0,
      crispEdges: 0.92, sharpness: 0.75, boundaryContrast: 0.92, edgeRelief: 0.82,
      turbulenceDetail: 4, turbulenceScale: 0.45, vorticityConfinement: 0.65,
      oilTension: 0.78, oilBodies: 0.72, sceneMappings: parts(0.42, 0.42, 0.35),
    },
  },
  {
    // The owner, of Cut Gels beside Black Card (round five, 2026-12-24): "I like the liquid in B, but A has better overall colors. It would be cool to combine the two" (PLAN 59-51). So Cut Gels' pieces and colours, on Black Card's liquid, left on the glass.
    id: 'gel-pool',
    name: 'Gel Pool',
    description: 'Cut Gels\' pieces of coloured gel laid on a glass full of Soap Film\'s liquid: the disc, the half disc, the triangle and the strips colour the liquid under them and make a third colour where they cross, and it goes on moving through all of them. The kick taps the disc up off the glass, the snare fans the strips, the hats hop the dots.',
    from: 'soap-film',
    settings: {
      cutGels: 1, glassSmear: 0, cutKind: 'gels', cutSpeed: 0.85, cutCount: 0.4, cutSize: 0.65, cutHue: 25, cutSpread: 1,
      cutLiquid: 0.8, cutLift: 0.06, dishVignette: 0, soapFilmTilt: 30, soapFilmLamp: 40, soapFilmThin: 200,
      oilTension: 0, oilBodies: 0, crispEdges: 0, meniscus: 0, boundaryContrast: 0.7, saturationBoost: 1.35,
      edgeRelief: 0.55, sceneMappings: parts(0.55, 0.55, 0.50),
    },
  },
  {
    id: 'slit-tunnel',
    name: 'Slit Tunnel',
    description: 'A camera films the liquid through a ring-shaped slit while its film runs past without stopping, and the film falls away from you down a tunnel whose walls are the liquid, a moment older all the way down. The newest film is at the rim, so the drums are seen as they are played: a kick is a flash of the lamp, a snare a pink gel dropped in front of it, a hi-hat the shutter\'s dark hairline, each a ring that runs off down the walls.',
    from: 'classical-vibe',
    settings: {
      /*
        The dish is not tipped or squeezed on the beat here. The film shows the liquid a frame at a
        time, 50 pixels of wall to a frame at the rim, so a streak the beat throws sideways comes out
        as a row of dashes, a saw's edge (the app's films of a song with a drop, 2026-12-24; the
        steady song's had none). The drums are on the lamp, the gel and the shutter instead.
      */
      plateRock: 0, beatSqueeze: 0, renderStyle: 'show', lampGround: 0, dishVignette: 0,
      globalSpeed: 0.072, surge: 0.56, advection: 0.74, vorticityConfinement: 0.58, damping: 0.984,
      turbulenceScale: 0.36, turbulenceDetail: 3, buoyancy: 0.50, rotationSpeed: 0.36, automateRate: 0.48, hueJourney: 6, audioImpact: 0.85,
      gooeyEffect: 0.48, postBlurRadius: 0.07, crispEdges: 0.06, sharpness: 0, edgeRelief: 0.25, dyeBudget: 1.0, exposure: 0.32, saturationBoost: 1.80,
      slitScan: 1, glassSmear: 0, melodyWalk: 0, slitShape: 'tunnel', slitSpeed: 0.96, slitReach: 1, slitAt: 0.50, slitSweep: 0.98, slitTurn: 0.24,
      sceneMappings: slit(0.19),
    },
  },
  {
    id: 'slit-gate',
    name: 'Slit Gate',
    description: 'Two straight slits and two walls of streaked neon liquid that run away from you to the line they meet at and roll slowly over, the way the star gate was filmed for the cinema in 1968. The drums are bands down both walls as they are played: a kick the lamp\'s flash, a snare a pink gel, a hi-hat the shutter\'s hairline.',
    from: 'neon-coral-reef',
    settings: {
      // No dish edge: its slits run the width of the frame, so their ends never film black cracks at the rim.
      dishVignette: 0, postBlurRadius: 0.04, gooeyEffect: 0.36, crispEdges: 0.14, saturationBoost: 1.80, dyeBudget: 1.0, exposure: 0.32,
      globalSpeed: 0.11, surge: 0.70, advection: 0.78, vorticityConfinement: 0.68, damping: 0.980,
      turbulenceScale: 0.46, turbulenceDetail: 3, buoyancy: 0.60, rotationSpeed: 0.68, automateRate: 0.54, hueJourney: 7, audioImpact: 0.95,
      slitScan: 1, glassSmear: 0, slitShape: 'gate', slitSpeed: 0.98, slitReach: 1, slitAt: 0.48, slitSweep: 0.98, slitTurn: 0.22,
      sceneMappings: slit(0.20),
    },
  },
];

/**
 * General logo stencil cut-gel look: matte black card cut crisply to whatever
 * logo is loaded in the Saved Logo Shelf, letting Soap Film's liquid glow
 * through the cutout while saturated accents act as coloured lighting gels.
 * Kept separate from `CUT_LOOKS` (which holds the six geometric cut-gel &
 * slit-scan looks measured by `npm run cutgels`).
 */
export const LOGO_STENCIL_LOOK: {
  id: string; name: string; description: string; from: string; settings: Partial<VisualizerSettings>;
} = {
  id: 'logo-stencil',
  name: 'Logo Stencil',
  description: 'Matte black card cut cleanly to your loaded logo, letting live liquid flow through razor-sharp edges while coloured accents act as stained-gel windows. Pick any logo from Stage → Logo & Titles (one you load stays on the shelf).',
  from: 'soap-film',
  settings: {
    cutGels: 1, glassSmear: 0, cutKind: 'logo', cutSpeed: 0.25, cutCount: 0.5, cutSize: 0.72,
    // No `markMix` here. The look came with `markMix: 0`, meant to take the room's
    // own logo (the watermark low on the frame) off while the card is cut to that
    // same logo. It never did that, and it must not: the logo's level is the room's
    // (`lib/lookFade.ts` RIG_KEYS), so the desk's look change (`targetLook`) leaves
    // it where the performer set it, and a look that did move it would carry the
    // hidden logo into every look played after it. All the key did was turn
    // `npm run desk` red ("no built-in look says anything about the room",
    // 66 of 67 lines passed; 67 of 67 without it). Whether the logo is in fact
    // seen twice with this look up, and whether the plate should hold the
    // watermark back while the card is cut to the logo, is 37x-12e-p: a reading on
    // a real GPU first, then a rule in the draw, never a setting in a look.
    cutHue: 25, cutSpread: 0.8, cutLiquid: 1, cutLift: 0.02,
    sceneMappings: parts(0.38, 0.32, 0.25),
  },
};

const filmed = (d: { settings: Partial<VisualizerSettings> }) => (d.settings.slitScan ?? 0) > 0;

/** The ones that show their liquid, with the look it is: what a random pick counts them as (lib/lookPick.ts). Loose gels on a nearly clean glass and Logo Stencil are looks of their own. */
export const CUT_BASE: readonly (readonly [string, string])[] =
  CUT_LOOKS.filter(d => (d.settings.cutLiquid ?? 1) > 0.25).map(d => [d.id, d.from] as const);

/**
 * The pieces-on-glass looks (plus Logo Stencil), each over the look it is copied
 * from, as that look was written: laid beside the moiré pack's, before the
 * music's stir and its hands (presetsLay.ts), so those are wired to them as to
 * any other.
 */
export function layCutLooks(looks: Preset[]): void {
  for (const d of [...CUT_LOOKS, LOGO_STENCIL_LOOK]) {
    const from = looks.find(p => p.id === d.from);
    if (filmed(d) || !from || looks.some(p => p.id === d.id)) continue;
    looks.push({ id: d.id, name: d.name, description: d.description, settings: { ...from.settings, ...d.settings } });
  }
}

/**
 * The two filmed through a slit, copied after every other pass as the video
 * looks are (presetsVideo.ts), because one of them films the owner's Classical
 * Vibe, which is laid last. What the liquid does with the song it still does,
 * all but the drum hits and the bands on its own dials: a look carries three
 * fast cords at most (`npm run soundpatch`), and the slit's three are the ones
 * that are seen here.
 */
export function laySlitLooks(looks: Preset[]): void {
  for (const d of CUT_LOOKS) {
    const from = looks.find(p => p.id === d.from);
    if (!filmed(d) || !from || looks.some(p => p.id === d.id)) continue;
    const kept = (from.settings.sceneMappings ?? []).filter(m => (m.source === 'sound' || m.role) && m.setting !== 'glassSmear' && m.setting !== 'melodyWalk');
    const settings = { ...from.settings, ...d.settings };
    // The house look's stir cord, at the depth this look's own Turbulence and Sound Drive call for (lib/stir.ts `stirForDials`).
    looks.push({ id: d.id, name: d.name, description: d.description, settings: { ...settings, sceneMappings: [...stirForDials(kept, settings), ...(d.settings.sceneMappings ?? [])] } });
  }
}
