import type { Preset } from './presets';
import { shakeCord } from './lib/shakeCord';

/**
 * The 10 Liquid Physics Looks (PLAN 34a-11, built on 34a-10's WebGPU Solver-to-Cartridge Bridge).
 *
 * Six pure material showcases — one for each Part-1 solver-driven liquid physics lens
 * (Rheoscopic Mica, Schlieren Optics, Elastic Turbulence, Oobleck Fingers, Active Nematics,
 * and Cholesteric Opal) — plus four blended house looks that combine the new lenses with
 * ChromaGlass's existing fluid worlds (Oil Cells, Bioluminescent Night Sea, Kodak TRI-X 16mm
 * Film Stock, and Ferrofluid Dark-Field).
 *
 * In a module of its own beside `presets.ts` because that file sits at the 100 KB `sizes` bar.
 * `presetsLay.ts` places these looks among the house looks right after `Night Sea`, before
 * stir, slide, music, and opening passes lay their cords over every look.
 */

const BASE_DARK_PLATE = {
  globalSpeed: 0.0132,
  surge: 0.28,
  layerCount: 1,
  blendMode: 'screen' as const,
  gooeyEffect: 0.15,
  rotationSpeed: 0,
  centerGravity: 0.04,
  ledPlatform: false,
  ledMode: 'single' as const,
  ledColor: '#000000',
  ledSpeed: 0,
  lampGround: 0,
  bubbles: 0,
  beads: 0,
  diffusionRate: 0.00004,
  buoyancy: 0.22,
  advection: 0.48,
  damping: 0.988,
  heatDecay: 0.992,
  automateRate: 0.07,
  platePressure: 0.22,
  glassSmear: 0,
  rainDrip: 0,
  viscosity: 'thin' as const,
  gapThickness: 0,
  evaporationRate: 0.002,
  airVelocity: 0.02,
  vibrationFrequency: 0.05,
  audioImpact: 0.55,
  boundaryContrast: 0.35,
  saturationBoost: 1.05,
  transmission: 0.45,
  dishVignette: 0.35,
  audioMappings: { velocity: 'bass' as const, density: 'mid' as const, color: 'none' as const, rotation: 'none' as const },
};

export const PHYSICS_SHOWCASE_LOOKS: Preset[] = [
  // 1. Rheoscopic Mica (Kalliroscope suspended pearlescent flakes)
  {
    id: 'mica-silk',
    name: 'Mica Silk',
    description: 'Kalliroscope rheoscopic fluid: microscopic pearlescent mica platelets align with invisible shear currents and vortex sheets, turning quiet jazz and ambient motion into liquid silver and champagne silk.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.92,
      physicsLensType: 0,
      physicsLensDetail: 0.55,
      dyeBudget: 0.32,
      vorticityConfinement: 0.55,
      advection: 0.58,
      turbulenceScale: 0.18,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.28 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.25 },
      ],
    },
  },
  // 2. Color-Grid Schlieren Optics (invisible heat/density plumes)
  {
    id: 'schlieren-plume',
    name: 'Schlieren Plume',
    description: 'Optical knife-edge Schlieren photography: buoyant thermal convection currents and faint density gradients bend light into razor-sharp, luminous glass ribbons against pure obsidian black.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.94,
      physicsLensType: 1,
      physicsLensDetail: 0.48,
      dyeBudget: 0.26,
      buoyancy: 0.58,
      solutalBuoyancy: 0.45,
      heatDecay: 0.996,
      advection: 0.52,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'buoyancy', depth: 0.35, attack: 0.03, release: 0.24 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.24, attack: 0.03, release: 0.22 },
      ],
    },
  },
  // 3. Viscoelastic Polymer Webs (Elastic Turbulence)
  {
    id: 'polymer-whip',
    name: 'Polymer Whip',
    description: 'Viscoelastic elastic turbulence: long-chain polymer filaments stretch along the fluid strain eigenvectors into taut, glowing silk webs that coil and recoil on tight basslines and funk grooves.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.90,
      physicsLensType: 2,
      physicsLensDetail: 0.64,
      viscosity: 'thick',
      dyeBudget: 0.42,
      advection: 0.65,
      vorticityConfinement: 0.62,
      damping: 0.982,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.34, attack: 0.03, release: 0.22 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.26, attack: 0.03, release: 0.22 },
      ],
    },
  },
  // 4. Shear-Thickening Oobleck Fingers
  {
    id: 'oobleck-drop',
    name: 'Oobleck Drop',
    description: 'Non-Newtonian shear-thickening cornstarch-and-bronze fluid: velvet-smooth during quiet verses, then locking instantaneously into jagged sculptural Faraday ridges whenever the kick and sub-bass hit.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.86,
      physicsLensType: 3,
      physicsLensDetail: 0.58,
      viscosity: 'thick',
      shearThickening: 0.72,
      ssfrDroplets: 0.42,
      ssfrGloss: 0.55,
      subsurfaceGlow: 0.56,
      dyeBudget: 0.48,
      faradayHz: 36,
      faraday: 0.06,
      platePressure: 0.3,
      sceneMappings: [
        shakeCord(0.18),
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.38, attack: 0.03, release: 0.24 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.24, attack: 0.03, release: 0.22 },
      ],
    },
  },
  // 5. Active Nematics (self-propelled living liquid crystal, GPU Beris–Edwards Q-tensor)
  {
    id: 'living-silk',
    name: 'Living Silk',
    description: 'Solver-coupled 2D Beris–Edwards active nematic liquid crystal: velvety dark four-brush extinction crosses and live ±1/2 topological defects dock to oil menisci, annihilate and re-ignite continuously.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.92,
      physicsLensType: 4,
      physicsLensDetail: 0.56,
      activeNematic: 0.78,
      oilTension: 0.58,
      oilBodies: 0.65,
      dyeBudget: 0.38,
      advection: 0.5,
      vorticityConfinement: 0.42,
      automateRate: 0.11,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.30, attack: 0.03, release: 0.24 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.24, attack: 0.03, release: 0.22 },
      ],
    },
  },
  // 6. Cholesteric Liquid-Opal Mirror
  {
    id: 'black-opal',
    name: 'Black Opal',
    description: 'Helical cholesteric liquid-crystal mirror: deep obsidian liquid flashing Australian black-opal and morpho-butterfly Bragg iridescence (emerald, electric violet, molten gold) wherever shear compresses the helix.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 1.0,
      physicsLensType: 5,
      physicsLensDetail: 0.62,
      viscosity: 'thick',
      damping: 0.95,
      dyeBudget: 0.44,
      oilTension: 0,
      oilBodies: 0,
      filmHold: 0,
      platePressure: 0.18,
      boundaryContrast: 0.42,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.22, mode: 'gate', threshold: 0.3, attack: 0.08, release: 0.65 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.20, mode: 'gate', threshold: 0.3, attack: 0.08, release: 0.65 },
      ],
    },
  },
];

// Redundant Part-1 physics blends (opal-lava, mica-tide, schlieren-cinema, velvet-whip) were
// retired into RETIRED_PRESETS so each physics phenomenon stands cleanly on its own.
export const PHYSICS_BLEND_LOOKS: Preset[] = [];

export const PHYSICS_FRONTIER_LOOKS: Preset[] = [
  // 11. Frontier: Pilot-Wave Quantum Walkers (Couder / Bush)
  {
    id: 'quantum-walkers',
    name: 'Quantum Walkers',
    description: 'Hydrodynamic pilot-wave quantum analogs: bouncing droplets surf their own decaying Faraday standing-wave interference field, carving glowing cyan-and-gold quantum corrals across deep indigo fluid.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.94,
      physicsLensType: 6,
      physicsLensDetail: 0.58,
      faradayHz: 34,
      faraday: 0.055,
      oilTension: 0.76,
      oilBodies: 0.84,
      dyeBudget: 0.34,
      vorticityConfinement: 0.45,
      advection: 0.52,
      sceneMappings: [
        shakeCord(0.16),
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.34 },
        { source: 'bands', feature: 'note', setting: 'faradayHz', depth: 0.32 },
      ],
    },
  },
  // 12. Frontier: Chiral Odd-Viscosity Topological Edge Waves (Avron / Vitelli)
  {
    id: 'chiral-edge',
    name: 'Chiral Edge',
    description: 'Topological odd-viscosity active fluid: strictly unidirectional emerald-jade and molten-gold surface waves race one-way around every swirling fluid boundary with zero back-scattering.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.92,
      physicsLensType: 7,
      physicsLensDetail: 0.60,
      dyeBudget: 0.38,
      vorticityConfinement: 0.68,
      advection: 0.62,
      oilTension: 0.65,
      oilBodies: 0.78,
      oddViscosity: 0.56,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'vorticityConfinement', depth: 0.32, attack: 0.03, release: 0.22 },
        { source: 'hits', feature: 'snareHit', setting: 'platePressure', depth: 0.26, attack: 0.03, release: 0.22 },
        { source: 'bands', feature: 'note', setting: 'oddViscosity', depth: 0.35 },
      ],
    },
  },
  // 13. Frontier: Dynamic Contact-Line Pinning & Plateau-Rayleigh Pearling (De Gennes)
  {
    id: 'glass-pearls',
    name: 'Glass Pearls',
    description: 'Dynamic contact-line pinning and Plateau–Rayleigh pearling: receding liquid bridges snap into razor-sharp refracting glass pearls with prismatic edge dispersion over dark-mirror glass.',
    settings: {
      ...BASE_DARK_PLATE,
      globalSpeed: 0.022,
      surge: 0.52,
      physicsLens: 0.88,
      physicsLensType: 8,
      physicsLensDetail: 0.54,
      viscosity: 'thick',
      crispEdges: 1,
      meniscus: 0.74,
      dyeBudget: 0.44,
      oilTension: 0.88,
      oilBodies: 0.96,
      filmHold: 0.78,
      ssfrDroplets: 0.78,
      ssfrGloss: 0.76,
      photonCaustics: 0.56,
      causticDispersion: 0.52,
      advection: 0.62,
      vorticityConfinement: 0.46,
      plateRock: 0.32,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.38, attack: 0.03, release: 0.22 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.28, attack: 0.03, release: 0.22 },
      ],
    },
  },
  // 14. Frontier: Acoustic Cavitation & Sonoluminescence ("Star in a Jar")
  {
    id: 'star-in-a-jar',
    name: 'Star in a Jar',
    description: 'Acoustic cavitation and sonoluminescence: sub-bass standing waves weave microbubbles into branching Lichtenberg trees that collapse on beat drops in 15,000 K UV-cyan flashes and optical shockwave rings.',
    settings: {
      ...BASE_DARK_PLATE,
      physicsLens: 0.95,
      physicsLensType: 9,
      physicsLensDetail: 0.62,
      faradayHz: 44,
      faraday: 0.055,
      dyeBudget: 0.28,
      buoyancy: 0.42,
      advection: 0.56,
      vorticityConfinement: 0.52,
      sceneMappings: [
        shakeCord(0.18),
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.34, attack: 0.03, release: 0.24 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.28, attack: 0.03, release: 0.22 },
      ],
    },
  },
  // 15. Milestone 4: Razor-Sharp Marbling & Strict Oil/Water Dye Partitioning
  {
    id: 'ebru-marble',
    name: 'Ebru Marble',
    description: 'Traditional combed Ebru and Suminagashi marbling on backlit glass: hydrophobic oil/water dye partitioning and conservative TVD band sharpening keep fine pigment striations razor-crisp without muddy bleed.',
    settings: {
      ...BASE_DARK_PLATE,
      lampGround: 1,
      oilTension: 0.86,
      oilBodies: 0.92,
      filmHold: 0.72,
      crispEdges: 1,
      meniscus: 0.52,
      viscosity: 'thick',
      oilPartition: 0.92,
      stickSlip: 0.24,
      particleTracers: 0.72,
      tracerShimmer: 0.34,
      dyeBudget: 0.68,
      diffusionRate: 0.00001,
      advection: 0.54,
      vorticityConfinement: 0.42,
      plateRock: 0.28,
      boundaryContrast: 0.46,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.34 },
        { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.28 },
      ],
    },
  },
  // 18. Real-Physics 3D Optics: Curvature-Flow SSFR Liquid-Metal & Glass Droplets
  {
    id: 'mercury-dew',
    name: 'Mercury Dew',
    description: 'Screen-space curvature-flow 3D droplets with Snell refraction, Beer-Lambert depth absorption, and high-gloss Schlick Fresnel highlights rolling across dark backlit glass.',
    settings: {
      ...BASE_DARK_PLATE,
      ssfrDroplets: 0.92,
      ssfrGloss: 0.94,
      photonCaustics: 0.46,
      causticDispersion: 0.34,
      viscosity: 'thick',
      crispEdges: 1,
      meniscus: 0.80,
      oilTension: 0.90,
      oilBodies: 0.96,
      filmHold: 0.80,
      oilPartition: 0.78,
      dyeBudget: 0.42,
      advection: 0.50,
      vorticityConfinement: 0.44,
      plateRock: 0.26,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.38 },
        { source: 'hits', feature: 'snareHit', setting: 'ssfrGloss', depth: 0.24 },
        { source: 'hits', feature: 'hatsHit', setting: 'photonCaustics', depth: 0.28 },
      ],
    },
  },
  // 19. Real-Physics Forward Chromatic Photon Caustics & Condenser Iris Falloff
  {
    id: 'xenon-caustics',
    name: 'Xenon Caustics',
    description: '65,536-ray energy-conserving forward photon caustics with Cauchy RGB dispersion projected through live capillary waves and oil menisci inside a Kohler condenser iris.',
    settings: {
      ...BASE_DARK_PLATE,
      photonCaustics: 0.94,
      causticDispersion: 0.82,
      ssfrDroplets: 0.38,
      ssfrGloss: 0.72,
      falloffMode: 1,
      falloffRadius: 0.78,
      falloffSoftness: 0.34,
      faradayHz: 34,
      faraday: 0.042,
      oilTension: 0.74,
      oilBodies: 0.84,
      filmHold: 0.66,
      meniscus: 0.58,
      dyeBudget: 0.52,
      advection: 0.54,
      vorticityConfinement: 0.48,
      sceneMappings: [
        shakeCord(0.16),
        { source: 'hits', feature: 'kickHit', setting: 'causticDispersion', depth: 0.34 },
        { source: 'hits', feature: 'snareHit', setting: 'falloffRadius', depth: 0.24 },
      ],
    },
  },
  // 20. Real-Physics Spectral Dipole Subsurface Scattering Translucent Emulsion
  {
    id: 'opal-milk',
    name: 'Opal Milk',
    description: 'Wavelength-separated dipole subsurface scattering in a warm backlit milk-and-oil emulsion: long red wavelengths diffuse deeply through thick droplets while clear pools stay crisp.',
    settings: {
      ...BASE_DARK_PLATE,
      lampGround: 1,
      subsurfaceGlow: 0.90,
      ssfrDroplets: 0.52,
      ssfrGloss: 0.46,
      photonCaustics: 0.28,
      causticDispersion: 0.42,
      viscosity: 'thick',
      oilTension: 0.78,
      oilBodies: 0.88,
      filmHold: 0.70,
      oilPartition: 0.62,
      meniscus: 0.48,
      dyeBudget: 0.68,
      advection: 0.46,
      vorticityConfinement: 0.38,
      plateRock: 0.24,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.34 },
        { source: 'hits', feature: 'snareHit', setting: 'subsurfaceGlow', depth: 0.26 },
        { source: 'bands', feature: 'bass', setting: 'ssfrDroplets', depth: 0.22 },
      ],
    },
  },
  // 21. Real-Physics GPU Living Matter: Physarum Polycephalum Chemotaxis + Lagrangian Tracers
  {
    id: 'slime-veins',
    name: 'Slime Veins',
    description: '32,768 GPU Physarum polycephalum chemotaxis agents and 65,536 RK2 Lagrangian tracers weaving luminous bioluminescent vascular trunks along live oil menisci and dark-plate fluid currents.',
    settings: {
      ...BASE_DARK_PLATE,
      physarum: 0.92,
      physarumSense: 0.58,
      particleTracers: 0.46,
      tracerShimmer: 0.52,
      subsurfaceGlow: 0.44,
      oilTension: 0.68,
      oilBodies: 0.78,
      filmHold: 0.58,
      dyeBudget: 0.46,
      advection: 0.54,
      vorticityConfinement: 0.48,
      plateRock: 0.24,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'physarumSense', depth: 0.28 },
        { source: 'hits', feature: 'snareHit', setting: 'tracerShimmer', depth: 0.26 },
        { source: 'bands', feature: 'bass', setting: 'subsurfaceGlow', depth: 0.22 },
      ],
    },
  },
  // 22. Real-Physics GPU Living Matter: Witten-Sander DLA Crystal Dendrites + Photon Caustics
  {
    id: 'frost-garden',
    name: 'Frost Garden',
    description: '32,768 Brownian ion walkers growing fractal Witten-Sander DLA frost dendrites along oil rims and dynamically fracturing under fluid shear, lit by chromatic forward photon caustics.',
    settings: {
      ...BASE_DARK_PLATE,
      dlaGrowth: 0.94,
      dlaBranching: 0.76,
      particleTracers: 0.34,
      tracerShimmer: 0.62,
      photonCaustics: 0.74,
      causticDispersion: 0.66,
      ssfrDroplets: 0.44,
      ssfrGloss: 0.84,
      falloffMode: 0,
      oilTension: 0.76,
      oilBodies: 0.86,
      filmHold: 0.68,
      meniscus: 0.62,
      dyeBudget: 0.44,
      advection: 0.48,
      vorticityConfinement: 0.44,
      plateRock: 0.22,
      sceneMappings: [
        { source: 'hits', feature: 'kickHit', setting: 'dlaBranching', depth: 0.28 },
        { source: 'hits', feature: 'snareHit', setting: 'photonCaustics', depth: 0.26 },
        { source: 'bands', feature: 'bass', setting: 'falloffRadius', depth: 0.22 },
      ],
    },
  },
];

export const PHYSICS_LOOKS: Preset[] = [
  ...PHYSICS_SHOWCASE_LOOKS,
  ...PHYSICS_BLEND_LOOKS,
  ...PHYSICS_FRONTIER_LOOKS,
];

/** Set the 22 Liquid Physics looks (10 Part-1 + 4 Part-2 Frontier + 2 Milestone 4 + 1 Discovery Superlattice + 3 Real-Physics Optics + 2 GPU Living Matter) among the house looks, right after Night Sea. */
export function layPhysicsLooks(looks: Preset[]): void {
  const existing = new Set(looks.map((p) => p.id));
  const toAdd = PHYSICS_LOOKS.filter((p) => !existing.has(p.id));
  if (!toAdd.length) return;
  const at = looks.findIndex((p) => p.id === 'night-sea');
  looks.splice(at < 0 ? looks.length : at + 1, 0, ...toAdd);
}
