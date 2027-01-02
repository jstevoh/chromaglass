import type { VisualizerSettings } from './types';

/**
 * Foam Cells (PLAN 47z-5), the first look of the drops' physics (47z) to
 * ship, in a module of its own beside presets.ts because that file is over
 * the size limit (`npm run sizes`) and holds at its ceiling. It joins the
 * house looks where it is listed in PRESETS, after the Splodascope it
 * stands on (Film Hold, Oil Bodies).
 */
export const FOAM_CELLS: { id: string; name: string; description: string; settings: Partial<VisualizerSettings> } = {
  id: 'foam-cells',
  name: 'Foam Cells',
  description: 'Pale oil cells pressed into polygons across the whole plate, rust water in the thin films between them: three films meet at every corner and turn to 120° on their own. The films cling and slowly drain, and now and then a kick bursts one that has run thin: two cells become one and the rest slide round it.',
  settings: {
    lampGround: 1,
    /*
      PLAN 47z-5, after a macro film of a packed foam (cosmo-packed-foam-cells)
      and the cellular networks in five of Davy Evans' ten Microlab films
      (PLAN 47, 2026-11-13). Not drawn cells (the owner retired those,
      2026-10-29): a packed emulsion laid by seedPreset's 'foam-cells'
      (src/lib/oilLay.ts says why it is pressed and why the cells are the
      size they are), whose polygons, flat films and 120° junctions are the
      oil's tension working on drops with no water to round up in. Film
      Hold keeps the films (FILM_WGSL); Oil Bodies keeps the cells pale and
      the rust in the water.

      A ninth of Splodascope's tension. The cells' pressure (tension over
      size) thins the films, and at the app's 384² a cell is smaller on the
      plate than at the lab's 256², so its pressure higher: at 0.45 the films
      popped one after another until half the cells had merged in four
      seconds, at 0.2 a quarter, at 0.1 four of 39 (lab, 384², npm run
      foam). The junctions still came to 120° in two seconds at 0.1: their
      turning is the same tension against a film's drag, and nothing else
      holds them back. No bowed glass and no motor: a foam fills the dish,
      so there is nothing to gather, and a turning dish shears it apart.
    */
    oilTension: 0.1,
    oilBodies: 1,
    filmHold: 1,
    globalSpeed: 0.01342,
    surge: 0.2,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.4,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    diffusionRate: 0,
    buoyancy: 0.1,
    advection: 0.45,
    damping: 0.985,
    heatDecay: 0.99,
    automateRate: 0.05,
    platePressure: 0.3,
    glassSmear: 0,
    rainDrip: 0.0,
    viscosity: 'thick',
    evaporationRate: 0.002,
    airVelocity: 0.02,
    vibrationFrequency: 0.05,
    audioImpact: 0,
    boundaryContrast: 0.3,
    saturationBoost: 1.2,
    dyeBudget: 0.8,
    glossiness: 0.3,
    postBlurRadius: 0.1,
    depthDrag: 1.2,
    plateSpring: 0.35,
    beatSqueeze: 0.0,
    transmission: 0.4,
    dishVignette: 0.3,
    lampHotspot: 0.45,
    /*
      PLAN 47z-9: the music never pours or presses in a foam. The house
      cords each look gets from its wiring (lib/musicCords.ts) are a bloom
      of eight drops a kick, a pulse of dye on the bass and a press of the
      glass on it; in a foam each of those drives the cells into each other
      until the films give, and Foam Cells on the Mac with a band merged
      from about 13 s and had no polygons left by 20 s (2026-11-13), while
      the lab without sound kept every cell; the hands that pour a stream on
      the mids and a swell on the energy are laid whatever the routes say.
      So Sound Drive 0, the master every one of those hands rides (as Lava
      Lamp's), no route and no bloom: a kick only firms the glass under a
      hand that presses it (platePressure, the gain on a press, the look's
      own cord, on no master), and pushes nothing where no hand is; and the mids
      tighten the films (oilTension), which rounds each cell where it stands
      and pushes none (the snare's stir it had before set them swimming).
    */
    /*
      PLAN 47z-7b: no stick turns in a foam, and its bubbles burst on the kick.

      Turbulence is said here, at 0, because a look that leaves it out takes
      the default's 0.5, and the stick that turns in the dish at rest then
      shears the foam for as long as it is up: filmed on a Mac with a song
      (2027-01-02), 17 closed cells were 6 at 39 s. With the stick still and
      the mids' cord on it pulled, and the kick's palm, the
      rocking dish and the bowed glass all left as they were, 18 were 17.
      (The cord stays, as on every look: from a dial at 0 it is about a sixth
      of the stir there was, and on the lab the foam keeps every cell with it.)

      A foam that is never lost is a drawing of one, though. So its films
      cling, which flattens the wall two cells share, and drain, and one
      bursts now and then. How long a film stands is its drainage time: the
      liquid's thickness by the cell's radius squared, over the gap and the
      tension, by how much of its soap is gone. At Film Popping's rest here
      that outlasts a song. A kick (`burst`, presetsBeat.ts) takes more of it
      for as long as it sounds, which is a tap on the glass passing through
      films that are already thin: the thinnest goes, two cells run together,
      and the neighbours slide to new corners. So cells are lost on the beat, a
      few a song, and the foam coarsens as a real one does (`npm run foamlife`).

      PLAN 47z-7e: 0.05 and a kick of 0.25, where it shipped for half a day
      with 0.15 and 0.35. Filmed for four minutes with a song, that foam lost
      its first wall at 55 s, most by two minutes and had no whole cell left
      at the end. The life had been worked out with the kick's gate open a
      tenth of a second, and it stands open three tenths (a hit falls over a
      quarter of a second and the gate shuts at 0.3), and without the mids'
      cord on Oil Tension, which drains every film half as fast again while
      the band plays. With both in, this foam stands two minutes whole and
      loses about one film in ten in four.
    */
    turbulenceScale: 0,
    filmStick: 0.5,
    filmPop: 0.05,
    kickBloom: 0,
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.2 },
      { source: 'bands', feature: 'tonalMid', setting: 'oilTension', depth: 0.1 },
    ],
  }
};

/**
 * Foam Light (PLAN 47b-6), the owner's macro films of soap foam made one tap
 * (2026-11-28, Cosmodernism's: glowing pink and azure borders between black
 * cells, "ours look like sad illustrated versions"). Foam Cells' pressed
 * crowd, laid by the same lay (seedPreset's 'foam-cells' case takes both),
 * but clear: Pure White is no dye at all, so the cells and the water are
 * clear liquid and every colour on the wall is the light's. Three things the
 * films have and Foam Cells did not:
 *
 *   - Dark Field: the lamp a ring outside the lens's cone, so the level cells
 *     go black and only the bent light of the borders reaches the wall (47b).
 *   - Meniscus 1: each cell's edge the half-round wall it is in the gap, so a
 *     border is two curved lenses back to back with a clear core, lit across
 *     its whole width, not a hairline each side of a film (47b-7).
 *   - Rheinberg's gels the way round the films have them: a gentle bend (the
 *     flanks, where each wall is nearly level) turns in the ring's inner zone,
 *     azure 205; only the steep middle of a border reaches the outer, a
 *     deeper blue 255 (rose 330 until PLAN 47b-18: the owner chose azure
 *     walls, 2026-11-29). The reelreader structure read of the owner's film:
 *     border flanks azure 65%, border cores azure 50% and rose 13%.
 *   - A second foam a layer down (47b-11, lib/backDepth.ts): the back plate
 *     laid with its own cells (LAYS_BACK), its borders' bent light added to
 *     the front's through the black cells and soft by the projector lens's
 *     defocus at its depth, so the foam has the films' depth, not one sheet.
 */
export const FOAM_LIGHT: typeof FOAM_CELLS = {
  id: 'foam-light',
  name: 'Foam Light',
  description: 'Soap foam under a macro lens: clear domed bubbles over azure light, each mirroring the ring light round the lens as a small circle, thin pale blue borders where the liquid between them bends the light, tiny bubbles caught in the borders, and a softer foam a layer down seen through the clear films. Now and then a kick bursts a film that has drained thin.',
  settings: {
    ...FOAM_CELLS.settings,
    darkField: 1,
    rheinberg: 0.7,
    rheinbergInner: 205,
    /*
      The outer gel blue, not rose (PLAN 47b-18). The owner chose azure walls on
      the Mac film of 47b-16 (2026-11-29): their film's thin lines are pale azure
      (the structure read: border flanks azure 65%, cores azure 50% and rose
      13%), so the rose is a minor note there, where ours drew every border's
      middle rose.

      The wall's colour is the lamp's, not paint. Rheinberg's filter is two
      rings of coloured gel under the light: a ray the liquid barely bends
      comes from the inner ring, one it bends steeply from the outer, and the
      lens sees only what was bent into it. So a border's colour is which gel
      its slope reaches, the same as a photographer changing the outer gel on
      the rig. Why 255 and not the inner's 205: with both gels the same blue
      the steep middles lose the shade that tells a wall's core from its
      flanks; a deeper blue on the outer ring keeps that difference, and the
      walls still read azure, as the film's do, because the inner gel's light
      and the azure ground under each thin border mix into it. Read on the
      lab's laid foam (512 px, the pixels the outer gel lights): outer 330
      azure 53% / magenta 20% / rose 18%; 225 azure 100% (the walls one with
      the ground); 240 azure 80% / blue 20%; 255 azure 68% / blue 32%. The
      back layer at 255: azure 92% / blue 8% (at 330, violet 45% / magenta 17%).
      Why not swap the gels: the ground is the inner gel's, so that turns the
      whole plate rose (47b-16, tried).
    */
    rheinbergOuter: 255,
    meniscus: 1,
    layerCount: 2,
    backDepth: 0.6,
    // Satellite bubbles in the borders (PLAN 47b-8): about ten a cell on the screen, as the owner's film holds.
    satellites: 0.5,
    saturationBoost: 1,
    // The foam drawn from its own surface by the optics (PLAN 47b-12), not shaded by distance.
    foamOptics: 1,
    // Borders a little over half the wettest: the owner judged Foam Optics' Mac film at Foam
    // Border 1 still "magenta tubes" (2026-11-29), and with the macro lens's cone at 1:1 (PLAN
    // 47b-16) the borders at 0.6 draw as thin pale lines (the rose then kept in the nodes where
    // they meet, before the outer gel turned blue above), as the film's structure read finds it (border cores azure 50% + rose 13%, nodes
    // rose 24%). At 1 the Mac's zoom drew each border a broad lit band round every cell. (On the
    // 47b-12 lens, 0.12, the structure read's drawn-look index was 0.42 at 0.5 and 0.27 at 1.)
    foamBorder: 0.6,
    bloom: 0.8,
    chromaticAberration: 0.5,
    // Its own list: presets.ts lays each look's music cords into it.
    // Snare drops soap in place (57-21): size 0.5 and no wander keep it inside the picture (57-24).
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.2 },
      { source: 'bands', feature: 'tonalMid', setting: 'oilTension', depth: 0.1 },
      { source: 'hits', feature: 'snareHit', setting: 'areaPour', liquid: 'soap', depth: 0.45, mode: 'gate', threshold: 0.3, attack: 0.02, release: 0.25, size: 0.5, role: 'dose', masters: ['audioImpact'] },
    ],
  },
};
