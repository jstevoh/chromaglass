/**
 * Pure physics sweep definitions, dimensionless-to-SI mappings, regime
 * classifiers, deterministic PRNG, and ChromaGlass Look / SI JSON exporters
 * for the Interactive Phase-Diagram Explorer (public/explorer.html, PLAN 34a-19).
 */

export function mulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function round(v, dp = 3) {
  const k = 10 ** dp;
  return Math.round(v * k) / k;
}

const GAP_MM = 2.0; // standard 2 mm Hele-Shaw cover-glass dish
const DISH_M = 0.2;
const RHO_WATER = 998.0; // kg/m³
const SIGMA_REF_MN = 32.0; // mN/m sunflower oil / water reference tension

export const SWEEPS = [
  {
    id: 'chiral-capillary',
    name: 'Chiral Capillary',
    shortLabel: '(Ca, ν_o/ν_e)',
    subtitle: 'Capillary number vs. parity-breaking odd/Hall viscosity ratio',
    description:
      'Sweeps viscous-to-capillary drive Ca = μU/σ against signed odd viscosity ν_o/ν_e. Positive odd viscosity twists Darcy–Hall surges counter-clockwise with unidirectional emerald edge waves; negative reverses chirality; low Ca pins menisci into Plateau–Rayleigh pearls.',
    xAxis: { symbol: 'Ca', label: 'Capillary number Ca', min: 0.04, max: 1.8, unit: '' },
    yAxis: { symbol: 'ν_o/ν_e', label: 'Odd viscosity ratio ν_o / ν_e', min: -1.0, max: 1.0, unit: '' },
    defaultPoint: { u: 0.56, v: 0.78 },
    evaluate(u, v) {
      const Ca = lerp(0.04, 1.8, u);
      const odd = lerp(-1.0, 1.0, v);
      const absOdd = Math.abs(odd);
      const oilTension = round(clamp(0.95 - u * 0.52, 0.2, 0.96), 2);
      const gapThickness = round(clamp(0.25 + u * 0.55, 0.1, 0.9), 2);
      const muMpaS = round(1.0 * 10 ** (gapThickness * 2.5), 1);
      const sigmaMn = round(SIGMA_REF_MN * oilTension, 1);
      const speedMmS = round((Ca * sigmaMn) / Math.max(0.5, muMpaS) * 18.0, 2);
      const reH = round((RHO_WATER * (speedMmS * 1e-3) * (GAP_MM * 1e-3)) / (muMpaS * 1e-3), 4);
      const hallAngleDeg = round((Math.atan(absOdd * 1.65) * 180) / Math.PI * Math.sign(odd), 1);

      let regime = 'Axisymmetric Capillary Pinning';
      let badge = 'pearls';
      let look = 'glass-pearls';
      if (absOdd < 0.18 && Ca < 0.48) {
        regime = 'Plateau–Rayleigh Pearling';
        badge = 'pearls';
        look = 'glass-pearls';
      } else if (absOdd < 0.22) {
        regime = 'Achiral Saffman–Taylor Fingers';
        badge = 'viscous';
        look = 'glass-pearls';
      } else if (Ca > 1.05 && absOdd > 0.52) {
        regime = odd > 0 ? 'Topological CCW Spiral Cascade' : 'Topological CW Spiral Cascade';
        badge = 'chiral';
        look = 'chiral-edge';
      } else {
        regime = odd > 0 ? 'CCW Chiral Edge Wave' : 'CW Chiral Edge Wave';
        badge = 'chiral';
        look = 'chiral-edge';
      }

      const settings = {
        oilTension,
        oilBodies: round(clamp(0.65 + (1 - u) * 0.3, 0.5, 0.98), 2),
        oddViscosity: round(odd, 2),
        gapThickness,
        vorticityConfinement: round(clamp(0.32 + absOdd * 0.48, 0.2, 0.85), 2),
        physicsLens: round(clamp(0.76 + absOdd * 0.18, 0.72, 0.95), 2),
        physicsLensDetail: round(clamp(0.42 + u * 0.36, 0.35, 0.85), 2),
      };

      return {
        regime,
        badge,
        look,
        dimensionless: {
          Ca: round(Ca, 3),
          'ν_o/ν_e': round(odd, 3),
          'α_H (°)': hallAngleDeg,
          'Re·h/L': round(reH * (GAP_MM / (DISH_M * 1000)), 5),
        },
        si: {
          gap_mm: GAP_MM,
          viscosity_mPa_s: muMpaS,
          interfacial_tension_mN_m: sigmaMn,
          characteristic_speed_mm_s: speedMmS,
          hall_deflection_deg: hallAngleDeg,
        },
        settings,
      };
    },
  },
  {
    id: 'jamming-viscoelastic',
    name: 'Jamming & Viscoelasticity',
    shortLabel: '(Ca, Wi/DST)',
    subtitle: 'Capillary drive vs. Wyart–Cates shear thickening & elastic turbulence',
    description:
      'Maps soft Newtonian Hele-Shaw flow through viscoelastic polymer webs (moderate Wi) into discontinuous Wyart–Cates shear thickening (Oobleck jamming, f = r⁶/(1+r⁶)), where high-shear lobes lock up to 221× stiffer and fracture into sculptural Faraday ridges.',
    xAxis: { symbol: 'Ca', label: 'Capillary number Ca', min: 0.05, max: 2.0, unit: '' },
    yAxis: { symbol: 'Wi/DST', label: 'Jamming / Weissenberg drive', min: 0.0, max: 1.0, unit: '' },
    defaultPoint: { u: 0.68, v: 0.76 },
    evaluate(u, v) {
      const Ca = lerp(0.05, 2.0, u);
      const dst = clamp(v, 0, 1);
      const shearRateS = round(4.0 + u * 68.0, 1);
      const wi = round(dst * shearRateS * 0.065, 2);
      const rJam = (shearRateS / 26.0) * (0.4 + 1.15 * dst);
      const r6 = rJam ** 6;
      const fJam = round(r6 / (1 + r6), 3);
      const dragGain = round(1 + 220 * dst * fJam, 1);
      const muMpaS = round(12 + u * 45, 1);
      const faradayAmp = round(clamp(0.02 + dst * 0.055, 0.015, 0.08), 3);

      let regime = 'Newtonian Hele-Shaw Flow';
      let badge = 'viscous';
      let look = 'polymer-whip';
      if (dst < 0.22) {
        regime = Ca > 0.7 ? 'Saffman–Taylor Viscous Fingers' : 'Newtonian Hele-Shaw Flow';
        badge = 'viscous';
        look = 'polymer-whip';
      } else if (dst < 0.52 && fJam < 0.45) {
        regime = 'Viscoelastic Polymer Web';
        badge = 'elastic';
        look = 'polymer-whip';
      } else if (fJam >= 0.75 && dst >= 0.65) {
        regime = 'Fractured Canyon Jamming';
        badge = 'jammed';
        look = 'oobleck-drop';
      } else {
        regime = 'Wyart–Cates Shear-Jammed Ridge';
        badge = 'jammed';
        look = 'oobleck-drop';
      }

      const settings = {
        shearThickening: round(dst, 2),
        shearThinning: round(clamp(dst < 0.45 ? (0.45 - dst) * 0.8 : 0, 0, 0.6), 2),
        oilTension: round(clamp(0.84 - u * 0.45, 0.2, 0.88), 2),
        faradayHz: Math.round(28 + dst * 18),
        faraday: faradayAmp,
        platePressure: round(clamp(0.2 + u * 0.35, 0.18, 0.62), 2),
        physicsLens: round(clamp(0.74 + dst * 0.18, 0.72, 0.94), 2),
        physicsLensDetail: round(clamp(0.4 + u * 0.34, 0.36, 0.84), 2),
      };

      return {
        regime,
        badge,
        look,
        dimensionless: {
          Ca: round(Ca, 3),
          Wi: wi,
          'f_jam': fJam,
          'μ_eff/μ_0': dragGain,
        },
        si: {
          gap_mm: GAP_MM,
          base_viscosity_mPa_s: muMpaS,
          wall_shear_rate_inv_s: shearRateS,
          faraday_hz: settings.faradayHz,
          faraday_g: round(faradayAmp * 20, 2),
        },
        settings,
      };
    },
  },
  {
    id: 'magneto-acoustic',
    name: 'Magneto-Acoustic Lattice',
    shortLabel: '(Bo_m, Γ)',
    subtitle: 'Magnetic Bond number vs. dual-tone Faraday shaking acceleration',
    description:
      'Intersects Rosensweig ferrofluid labyrinth instability (magnetic Bond number Bo_m) with subharmonic Faraday standing waves (Γ/Γ_c), spanning flat interfaces, Couder–Bush pilot-wave quantum corrals, and locked magneto-acoustic superlattices.',
    xAxis: { symbol: 'Bo_m', label: 'Magnetic Bond number Bo_m', min: 0.0, max: 3.0, unit: '' },
    yAxis: { symbol: 'Γ/Γ_c', label: 'Faraday drive ratio Γ / Γ_c', min: 0.0, max: 2.0, unit: '' },
    defaultPoint: { u: 0.64, v: 0.68 },
    evaluate(u, v) {
      const BoM = lerp(0.0, 3.0, u);
      const gamma = lerp(0.0, 2.0, v);
      const bFieldMt = round(Math.sqrt(BoM) * 14.5, 1);
      const f1 = Math.round(28 + v * 12);
      const f2 = Math.round(f1 * 1.5);
      const faraday1 = round(clamp(gamma * 0.032, 0.0, 0.068), 3);
      const faraday2 = round(clamp(gamma > 0.7 ? (gamma - 0.5) * 0.018 : 0, 0.0, 0.034), 3);
      const phaseAmount = round(clamp(u * 0.85, 0.0, 0.82), 2);
      const magnetStrength = round(clamp(u * 1.05, 0.0, 1.15), 2);
      const ferroLabyrinth = round(clamp(BoM > 0.85 ? (BoM - 0.7) * 0.34 : 0, 0.0, 0.78), 2);

      let regime = 'Flat Oil–Water Interface';
      let badge = 'flat';
      let look = 'quantum-walkers';
      if (BoM < 0.55 && gamma < 0.65) {
        regime = 'Flat Oil–Water Interface';
        badge = 'flat';
        look = 'quantum-walkers';
      } else if (BoM < 0.65 && gamma >= 0.65) {
        regime = gamma > 1.35 ? 'Couder–Bush Pilot-Wave Corral' : 'Subharmonic Faraday Squares';
        badge = 'wave';
        look = 'quantum-walkers';
      } else if (BoM >= 0.65 && gamma < 0.68) {
        regime = 'Rosensweig Ferrofluid Labyrinth';
        badge = 'ferro';
        look = 'magnetic-lattice';
      } else {
        regime = 'Magneto-Acoustic Superlattice';
        badge = 'lattice';
        look = 'magnetic-lattice';
      }

      const settings = {
        phaseAmount,
        magnetStrength,
        ferroLabyrinth,
        faradayHz: f1,
        faraday: faraday1,
        faradayHz2: f2,
        faraday2,
        oilTension: round(clamp(0.42 + (1 - u * 0.25) * 0.36, 0.38, 0.82), 2),
        oilBodies: round(clamp(0.5 + (1 - u * 0.2) * 0.35, 0.48, 0.88), 2),
        oilPartition: round(clamp(0.35 + u * 0.35, 0.25, 0.75), 2),
        physicsLens: look === 'magnetic-lattice' ? 0.54 : 0.88,
        physicsLensDetail: look === 'magnetic-lattice' ? 0.34 : 0.56,
      };

      return {
        regime,
        badge,
        look,
        dimensionless: {
          'Bo_m': round(BoM, 3),
          'Γ/Γ_c': round(gamma, 3),
          'f_2/f_1': 1.5,
          'λ_c (mm)': round(1.8 + (1 - v) * 1.4, 2),
        },
        si: {
          gap_mm: GAP_MM,
          magnetic_field_mT: bFieldMt,
          faraday_f1_Hz: f1,
          faraday_f2_Hz: f2,
          peak_accel_g: round(gamma * 1.65, 2),
        },
        settings,
      };
    },
  },
  {
    id: 'active-marbling',
    name: 'Active Nematics & Marbling',
    shortLabel: '(ζ, σ)',
    subtitle: 'Beris–Edwards active nematic stress vs. oil-meniscus partitioning',
    description:
      'Sweeps active extensile stress ζ (2D Beris–Edwards Q-tensor solver) against hydrophobic oil/water interfacial partitioning σ/σ_0, transitioning from combed Ebru marbling and glass stick-slip ribbons into meniscus-docked Schlieren domains and ±1/2 defect turbulence.',
    xAxis: { symbol: 'ζ', label: 'Active nematic stress ζ', min: 0.0, max: 1.0, unit: '' },
    yAxis: { symbol: 'σ/σ_0', label: 'Oil-meniscus tension & partitioning', min: 0.0, max: 1.0, unit: '' },
    defaultPoint: { u: 0.76, v: 0.62 },
    evaluate(u, v) {
      const zeta = clamp(u, 0, 1);
      const sigma = clamp(v, 0, 1);
      const sigmaMn = round(4.0 + sigma * SIGMA_REF_MN, 1);
      const activityPa = round(zeta * 4.2, 2);
      const barrierExp = round(Math.exp(-24 * sigma * 0.5), 4);
      const defectDensity = round(zeta > 0.2 ? (zeta - 0.15) ** 1.4 * 18.0 : 0.0, 1);

      let regime = 'Passive Isotropic Wash';
      let badge = 'marble';
      let look = 'ebru-marble';
      if (zeta < 0.22 && sigma >= 0.55) {
        regime = 'Combed Ebru Marbling';
        badge = 'marble';
        look = 'ebru-marble';
      } else if (zeta < 0.35 && sigma >= 0.25) {
        regime = 'Stick-Slip Striated Shear';
        badge = 'slip';
        look = 'glass-slip';
      } else if (zeta >= 0.35 && sigma >= 0.45) {
        regime = 'Meniscus-Docked Nematic Domains';
        badge = 'nematic';
        look = 'living-silk';
      } else if (zeta >= 0.35) {
        regime = 'Active ±1/2 Defect Turbulence';
        badge = 'nematic';
        look = 'living-silk';
      }

      const settings = {
        activeNematic: round(zeta, 2),
        oilTension: round(clamp(0.25 + sigma * 0.68, 0.2, 0.94), 2),
        oilBodies: round(clamp(0.32 + sigma * 0.62, 0.25, 0.95), 2),
        oilPartition: round(clamp(sigma * 0.95, 0.0, 0.95), 2),
        stickSlip: round(clamp(zeta < 0.35 ? 0.25 + (1 - zeta) * 0.62 : 0.12, 0.0, 0.9), 2),
        physicsLens: look === 'ebru-marble' ? 0 : look === 'glass-slip' ? 0.58 : 0.92,
        physicsLensDetail: round(clamp(0.45 + zeta * 0.28, 0.35, 0.8), 2),
      };

      return {
        regime,
        badge,
        look,
        dimensionless: {
          'ζ (active)': round(zeta, 3),
          'σ/σ_0': round(sigma, 3),
          'exp(-12·P)': barrierExp,
          '±1/2 defects': defectDensity,
        },
        si: {
          gap_mm: GAP_MM,
          active_stress_Pa: activityPa,
          interfacial_tension_mN_m: sigmaMn,
          anchoring_W_uN_m: round(sigma * 18.5, 1),
          relaxation_ms: round(140 / (0.35 + zeta), 0),
        },
        settings,
      };
    },
  },
];

export function sweepById(id) {
  return SWEEPS.find((s) => s.id === id) || SWEEPS[0];
}

/** Build a relative launch URL into ChromaGlass (`show?look=...&set=...`) that works on both `/` and `/latest/`. */
export function buildChromaGlassUrl(evaluation) {
  const pairs = Object.entries(evaluation.settings)
    .filter(([, val]) => Number.isFinite(val))
    .map(([k, val]) => `${k}=${val}`);
  const params = new URLSearchParams();
  params.set('look', evaluation.look);
  if (pairs.length) params.set('set', pairs.join(','));
  const basePath = typeof location !== 'undefined' && location.pathname.includes('/latest/')
    ? '/latest/show'
    : '/show';
  return `${basePath}?${params.toString()}`;
}

/** Build a deterministic SI + dimensionless experiment record JSON object. */
export function buildSiExport(sweep, u, v, seed, evaluation) {
  return {
    schema: 'chromaglass.phase-explorer.si/v1',
    sweep: sweep.id,
    sweepName: sweep.name,
    seed: Number(seed) >>> 0,
    coordinates: {
      u: round(u, 4),
      v: round(v, 4),
      [sweep.xAxis.symbol]: round(lerp(sweep.xAxis.min, sweep.xAxis.max, u), 4),
      [sweep.yAxis.symbol]: round(lerp(sweep.yAxis.min, sweep.yAxis.max, v), 4),
    },
    regime: evaluation.regime,
    recommendedLook: evaluation.look,
    dimensionless: evaluation.dimensionless,
    si: evaluation.si,
    chromaglassSettings: evaluation.settings,
  };
}

/** Build a ChromaGlass-compatible Look JSON file for direct import. */
export function buildLookExport(sweep, u, v, seed, evaluation) {
  const xVal = round(lerp(sweep.xAxis.min, sweep.xAxis.max, u), 2);
  const yVal = round(lerp(sweep.yAxis.min, sweep.yAxis.max, v), 2);
  const slug = `${sweep.id}-${evaluation.look}-s${Number(seed) >>> 0}`;
  return {
    version: 1,
    id: slug,
    name: `${evaluation.regime} (${sweep.xAxis.symbol}=${xVal}, ${sweep.yAxis.symbol}=${yVal})`,
    baseLook: evaluation.look,
    description: `Exported from ChromaGlass Phase-Diagram Explorer (${sweep.name}, seed ${Number(seed) >>> 0}).`,
    settings: { ...evaluation.settings },
  };
}
