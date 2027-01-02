import type { Preset } from './presets';
import type { VisualizerSettings } from './types';

/*
  The built-in looks that the real dye mixing left looking wrong, re-tuned
  with their own dials (PLAN 28i-8).

  What was reported (2026-11-27): once the real dye mixing landed, the owner
  asked for the looks to be re-tuned, but only the ones that look bad. The
  stills of PR #1020 named six suspects; this file holds the four built-in
  ones (Classical Vibe and Mushy Mushy are the owner's own, edited in place
  in presetsOwner.ts).

  How each was judged: every look rendered in the lab (scripts/lookstills-
  entry.ts `renderLook`, the real solver and plate shader on this Mac's GPU,
  the synth band at a sixtieth of a second a step) at 10, 30 and 60 s,
  measuring the picture's mean luminance (Y), the share of the frame
  clipped to white, the share near black, and colourfulness (Hasler and
  Süsstrunk), and then looked at by eye. All four were as bad as their stills.

  What this file may touch: a look's light, exposure, lamp, dye budget and
  the liquid's own dials. No shader is changed and no look is given a stir,
  a pour or a liquid it did not have; the physics is what it was. Kept out
  of presets.ts, which sits at its size ceiling (`npm run sizes`).

  Where it runs (presetsLay.ts): after layPaceLooks and before
  layStirCords, so the music's stir cord is sized from the Turbulence set
  here, and after layMoireLooks, whose moiré copies of Poster and Lava Lamp
  keep the settings they were made from.
*/
const RETUNES: Record<string, Partial<VisualizerSettings>> = {
  // Poster, 1969: tame 40% white blowout and crisp up screen-printed liquid edges.
  'poster-1969': { lampGround: 0.35, exposure: 0.42, gooeyEffect: 0.15, crispEdges: 0.85, edgeRelief: 0.42 },
  // Turing Print: brighten and sharpen living starch-gel reaction-diffusion stripes.
  'turing-print': { dyeBudget: 0.52, exposure: 0.9, boundaryContrast: 0.62, edgeRelief: 0.48, crispEdges: 0.6, globalSpeed: 0.028, surge: 0.45 },
  // Lava Lamp (59-37): backlit wax glow against deep plum liquid.
  'lava-lamp': { ledColor: '#6a1440', waxGlow: 0.75, globalSpeed: 0.024, hueJourney: 0, beads: 0, oilTension: 0.18 },
  // Lacing Run: hold lacing edges without macro camera blinking, with richer multi-hue jewel iridescence.
  'lace-run': { turbulenceScale: 0, macroHold: 5.5, postBlurRadius: 0.02, gooeyEffect: 0.10, crispEdges: 0.62, edgeRelief: 0.56, exposure: 0.20, saturationBoost: 1.78, iridescence: 0.48, hueJourney: 6 },
  // Cyberpunk Neon: sharpen glowing neon dye interfaces and lift momentum.
  cyberpunk: { postBlurRadius: 0.02, crispEdges: 0.75, edgeRelief: 0.55, boundaryContrast: 0.8, bloom: 0.35, surge: 0.65 },
  // Acid Trip (also inherited by Worn Tape): full psychedelic liquid-light redo with gel wheel, iridescent oil veins and swirling motion.
  'acid-trip': {
    blendMode: 'screen', lampGround: 0, globalSpeed: 0.048, surge: 0.92, layerCount: 2,
    gooeyEffect: 0.06, postBlurRadius: 0, crispEdges: 0.82, edgeRelief: 0.78, boundaryContrast: 0.88,
    iridescence: 0.85, thinFilm: 0.55, oilTension: 0.68, oilBodies: 0.72, surfactantFlow: 0.58,
    vorticityConfinement: 0.78, advection: 0.82, turbulenceScale: 0.45, turbulenceDetail: 4,
    gelWheel: 0.72, gelSpeed: 0.85, saturationBoost: 1.85, dyeBudget: 0.78, hueJourney: 6,
    bloom: 0.32, chromaticAberration: 0.32, dishVignette: 0.10,
  },
  // Bass Drop (black ground): exposure 0 keeps full midtone body with crisp sculptural shockwaves.
  'bass-drop': { exposure: 0, dyeBudget: 0.68, gooeyEffect: 0.2, postBlurRadius: 0.02, crispEdges: 0.45, boundaryContrast: 0.65, edgeRelief: 0.55, saturationBoost: 1.6, bloom: 0.28 },
  // Microscopic Chaos: crisp dark-field slide optics with vivid jewel counterstain contrast.
  'microscopic-chaos': {
    lampGround: 0.35, ledColor: '#0c1824', blendMode: 'screen',
    postBlurRadius: 0, gooeyEffect: 0.06, crispEdges: 0.78, edgeRelief: 0.62, boundaryContrast: 0.75,
    oilTension: 0.72, oilBodies: 0.78, saturationBoost: 1.65, dyeBudget: 0.62, exposure: 0.18,
  },
  // Jellyfish Bloom: crisp translucent tentacles with subtle subsurface glow.
  'jellyfish-bloom': { gooeyEffect: 0.08, postBlurRadius: 0.02, crispEdges: 0.68, boundaryContrast: 0.65, edgeRelief: 0.55, subsurfaceGlow: 0.32, saturationBoost: 1.5 },
  // Fractal Dream (black ground): cohesive cosmic jewel filaments with crisp edges.
  'fractal-dream': { exposure: 0, dyeBudget: 0.85, gooeyEffect: 0.08, postBlurRadius: 0, crispEdges: 0.72, boundaryContrast: 0.72, edgeRelief: 0.58, bloom: 0.32, saturationBoost: 1.65, transmission: 0.6, dishVignette: 0.15 },
  // Velvet Underground (black ground): lower black-floor exposure (0.78 -> 0.12) to reveal rich flowing velvet pools.
  'velvet-underground': { exposure: 0.12, dyeBudget: 0.72, gooeyEffect: 0.22, boundaryContrast: 0.62, edgeRelief: 0.58, globalSpeed: 0.018, surge: 0.45, saturationBoost: 1.55, bloom: 0.22 },
  // Stardust Collapse: dark-void gravitational accretion vortex in deep sapphire, electric teal, nebula magenta & royal purple (cool celestial rim light, zero amber/yellow/orange/brown).
  'stardust-collapse': {
    globalSpeed: 0.022, surge: 0.52, centerGravity: 0.26, rotationSpeed: 0.48,
    advection: 0.88, vorticityConfinement: 0.88, dishVignette: 0.24, exposure: 0,
    oilTension: 0.64, oilBodies: 0.58, beads: 0.42, hueJourney: 0,
    postBlurRadius: 0.01, gooeyEffect: 0.04, crispEdges: 0.76, sharpness: 0, edgeRelief: 0.68, boundaryContrast: 0.80,
    diffusionRate: 0, bloom: 0.38, chromaticAberration: 0.26, photonCaustics: 0,
    particles: 0.34, particleMix: 0.42, particleTracers: 0.28, tracerShimmer: 0.65,
    glitter: 0.48, sideLight: 0.54, sideLightHue: 215, sideLightGel: 0.90, sideLightAngle: 150,
    dyeBudget: 0.58, saturationBoost: 1.86,
  },
  // Macro Bead: longer macroHold eliminates 2.5s BLINK jump cuts while keeping glossy bead optics.
  'macro-bead': { macroHold: 5.5, postBlurRadius: 0.03, crispEdges: 0.65, edgeRelief: 0.55, macroRelief: 0.85, glossiness: 0.55 },
  // Red Cabbage: sharpen pH indicator dye fronts while keeping rich deep pigment.
  'red-cabbage': { gooeyEffect: 0.16, postBlurRadius: 0.02, crispEdges: 0.62, boundaryContrast: 0.68, edgeRelief: 0.52, exposure: 0.25 },
  // Saffron Lace (also inherited by Lace Mandala): lower lampGround & exposure 0 eliminates yellow blowout.
  'saffron-lace': { exposure: 0, lampGround: 0.62, gooeyEffect: 0.15, postBlurRadius: 0.02, crispEdges: 0.55, boundaryContrast: 0.65, edgeRelief: 0.52, saturationBoost: 1.45 },
  // Milk Marbling: vibrant warm dynamic lighting with controlled white highlight range (no white washout).
  'milk-marble': {
    lampGround: 0.74, exposure: 0.22, lampHotspot: 0.32, lightPlay: 0.42, saturationBoost: 1.75, dyeBudget: 1.15,
    boundaryContrast: 0.68, crispEdges: 0.55, edgeRelief: 0.48, gooeyEffect: 0.32, postBlurRadius: 0.02, surfactantFlow: 0.92,
  },
  // Cell Bloom: crisp botanical oil cells with smooth anti-aliased rims and steady macro camera hold (no beat zoom jitter).
  'cell-bloom': {
    macroHold: 6.5, macroSync: 0, macroDepth: 0.15, postBlurRadius: 0.05, gooeyEffect: 0.18, sharpness: 0, crispEdges: 0.45, edgeRelief: 0.52,
    macroRelief: 0.72, boundaryContrast: 0.64, oilTension: 0.72, oilBodies: 0.78, meniscus: 0.56, glossiness: 0.58, saturationBoost: 1.65,
  },
  // Crowd Plate: exposure 0 + gentler lampGround (0.72) eliminates white blowout cleanly with smooth edges.
  'crowd-plate': { exposure: 0, lampGround: 0.72, gooeyEffect: 0.32, crispEdges: 0.25, boundaryContrast: 0.45, edgeRelief: 0.38, saturationBoost: 1.55 },
};

/** Lay the re-tunes over the looks they name (PLAN 28i-8). */
export function layRetuneLooks(looks: Preset[]): void {
  for (const look of looks) {
    const p = RETUNES[look.id];
    if (p) look.settings = { ...look.settings, ...p };
  }
}
