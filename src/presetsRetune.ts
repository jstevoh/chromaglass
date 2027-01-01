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
  // Lacing Run: hold lacing edges without macro camera blinking (exposure 0.2 keeps dark-ground midtones).
  'lace-run': { turbulenceScale: 0, macroHold: 5.5, postBlurRadius: 0.02, crispEdges: 0.65, edgeRelief: 0.52, exposure: 0.2, saturationBoost: 1.6 },
  // Cyberpunk Neon: sharpen glowing neon dye interfaces and lift momentum.
  cyberpunk: { postBlurRadius: 0.02, crispEdges: 0.75, edgeRelief: 0.55, boundaryContrast: 0.8, bloom: 0.35, surge: 0.65 },
  // Acid Trip (also inherited by Worn Tape): crisp iridescent psychedelic oil veins.
  'acid-trip': { gooeyEffect: 0.1, postBlurRadius: 0.02, crispEdges: 0.72, edgeRelief: 0.75, boundaryContrast: 0.82, iridescence: 0.55, surge: 0.65 },
  // Bass Drop (black ground): exposure 0 keeps full midtone body with crisp sculptural shockwaves.
  'bass-drop': { exposure: 0, dyeBudget: 0.68, gooeyEffect: 0.2, postBlurRadius: 0.02, crispEdges: 0.45, boundaryContrast: 0.65, edgeRelief: 0.55, saturationBoost: 1.6, bloom: 0.28 },
  // Microscopic Chaos: remove extreme postBlurRadius (1.0) for crisp dark-field slide optics without blowing highlights.
  'microscopic-chaos': { postBlurRadius: 0.04, gooeyEffect: 0.1, crispEdges: 0.6, boundaryContrast: 0.6, edgeRelief: 0.45, exposure: 0.22, saturationBoost: 1.45 },
  // Jellyfish Bloom: crisp translucent tentacles with subtle subsurface glow.
  'jellyfish-bloom': { gooeyEffect: 0.08, postBlurRadius: 0.02, crispEdges: 0.68, boundaryContrast: 0.65, edgeRelief: 0.55, subsurfaceGlow: 0.32, saturationBoost: 1.5 },
  // Fractal Dream (black ground): exposure 0 + richer dye lifts filaments out of darkness with crisp edges.
  'fractal-dream': { exposure: 0, dyeBudget: 0.85, gooeyEffect: 0.1, crispEdges: 0.55, boundaryContrast: 0.7, edgeRelief: 0.55, bloom: 0.35, saturationBoost: 1.65, transmission: 0.6 },
  // Velvet Underground (black ground): lower black-floor exposure (0.78 -> 0.12) to reveal rich flowing velvet pools.
  'velvet-underground': { exposure: 0.12, dyeBudget: 0.72, gooeyEffect: 0.22, boundaryContrast: 0.62, edgeRelief: 0.58, globalSpeed: 0.018, surge: 0.45, saturationBoost: 1.55, bloom: 0.22 },
  // Stardust Collapse: add fine tracer shimmer and sharper cosmic dye structure.
  'stardust-collapse': { crispEdges: 0.65, edgeRelief: 0.45, particleTracers: 0.35, tracerShimmer: 0.75, bloom: 0.32, dyeBudget: 0.36 },
  // Macro Bead: longer macroHold eliminates 2.5s BLINK jump cuts while keeping glossy bead optics.
  'macro-bead': { macroHold: 5.5, postBlurRadius: 0.03, crispEdges: 0.65, edgeRelief: 0.55, macroRelief: 0.85, glossiness: 0.55 },
  // Red Cabbage: sharpen pH indicator dye fronts while keeping rich deep pigment.
  'red-cabbage': { gooeyEffect: 0.16, postBlurRadius: 0.02, crispEdges: 0.62, boundaryContrast: 0.68, edgeRelief: 0.52, exposure: 0.25 },
  // Saffron Lace (also inherited by Lace Mandala): lower lampGround & exposure 0 eliminates yellow blowout.
  'saffron-lace': { exposure: 0, lampGround: 0.62, gooeyEffect: 0.15, postBlurRadius: 0.02, crispEdges: 0.55, boundaryContrast: 0.65, edgeRelief: 0.52, saturationBoost: 1.45 },
  // Milk Marbling: exposure 0 + gentler lampGround (0.75) eliminates white blowout while keeping crisp ink marbling.
  'milk-marble': { exposure: 0, lampGround: 0.75, gooeyEffect: 0.35, postBlurRadius: 0.04, crispEdges: 0.45, edgeRelief: 0.42, boundaryContrast: 0.62 },
  // Cell Bloom: sharper glossy botanical oil cells.
  'cell-bloom': { crispEdges: 0.72, edgeRelief: 0.55, postBlurRadius: 0.02, boundaryContrast: 0.85, glossiness: 0.45 },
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
