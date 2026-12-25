/**
 * What a poured liquid is, as the GPU's species field carries it (PLAN 18d).
 *
 * The plate's clear liquid is one liquid, the look's Thickness. A bottle that
 * is a different liquid and mixes with it (glycerine, syrup, milk, alcohol)
 * replaces a share of the column where it lands, and that share keeps its own
 * viscosity as the flow carries it about: four numbers a cell, each a sum over
 * the poured liquids weighted by their share of the column, so the flux-form
 * carry that moves them conserves every one.
 *
 *   r  the share of the column that is poured liquid, 0 to 1
 *   g  Σ share · ln(ν / ν_water), the kinematic viscosity's log
 *   b  Σ share · ρ, g/cm³
 *   a  Σ share · n, the refractive index
 *
 * The log, because that is how two miscible liquids' viscosities mix: the
 * Arrhenius (Grunberg–Nissan) rule, ln μ = Σ xᵢ ln μᵢ, so glycerine half
 * mixed into water is about the geometric mean of the two, about 38 times
 * water, where the arithmetic mean would say 700. It is the rule PLAN 18d
 * names (μ = μ_w^(1−c) μ_g^c) and the one the ferrofluid's share already
 * takes against the clear liquid in hsPrep. And it is linear in the shares,
 * which is what lets a carry that only conserves move it.
 *
 * With the clear liquid ν_p making up the rest of the column, a cell's
 * viscosity against the plate's is exp(g − r·ln(ν_p/ν_w)) (hsPrep in
 * src/gpu/wgsl/thinGap.ts).
 *
 * Kinematic, ν = μ/ρ, because the thin gap's drag is 12ν/h² per unit of the
 * liquid's own inertia: alcohol at 1.2 mPa·s and 0.79 g/cm³ answers a push
 * a little faster than water, not a little slower.
 */
import type { LiquidBehaviour } from '../types';
import { DISH_METRES, DISH_GAP_METRES } from './turntable.ts';

/** What speciesOf reads of a bottle: its behaviour, or the deposit made from it (lib/liquidPhase.ts). */
type Poured = Pick<LiquidBehaviour, 'magnetic' | 'polarity' | 'body' | 'weight' | 'viscosity' | 'density' | 'tension' | 'index' | 'scatter' | 'ethanol' | 'anise' | 'metal' | 'silicate'>;

/** Water's kinematic viscosity, m²/s: Thickness 0 (thinGapViscosity). */
export const WATER_NU = 1e-6;

/*
  How long the CPU's body lasts, in seconds to a third of itself
  (lib/liquidPhase.ts): only where the GPU does not hold the liquid itself,
  the old plate and a plate with no thin gap. On a thin gap nothing fades
  the poured liquid any more: it stays until clear liquid poured after it
  has pushed it out over the rim, as a real dish is flushed (PLAN 18d-2),
  and the automation's headroom reads the GPU's share instead.
*/
export const SPECIES_SECONDS = 22;

/*
  A bottle the owner made in the Liquid Designer has `body` (thicker than
  water, 0 to 1) and no viscosity. Glycerine is body 1 on the shelf, so a
  body is read as that share of glycerine's log viscosity: body 0.5 is about
  33 times water by the kinematic measure, the geometric mean, the same
  order as the shelf's own syrup (body 0.5, 111 times water by its real
  numbers).
*/
/**
 * Log kinematic viscosity ratio of pure glycerine (1412 mPa·s at 1.261 g/cm³) to water,
 * used as `body = 1` in `speciesOf` and to interpolate thermal thinning slopes across
 * aqueous mixtures in `thinGap.ts` (PLAN 18d, 18f-4).
 */
export const GLYCERINE_LN_NU = Math.log((1412 / 1.261) * 1e-6 / WATER_NU);

/** Reference room temperature (°C) for thermal viscosity ratios (`HEAT_ROOM`). */
export const THERMAL_ROOM_C = 20;
/** Glycerine Vogel-law B constant (K) fitted to Segur & Oberstar (1951), 20–100 °C. */
export const THERMAL_GLYCERINE_B = 2250;
/** Glycerine Vogel-law T0 offset (K). */
export const THERMAL_GLYCERINE_T0 = 130;
/** Light mineral oil Arrhenius activation temperature E_a/R (K) (~2× water's room-temp slope). */
export const THERMAL_OIL_E = 3600;
/** Interfacial tension temperature slope −dσ/dT (N/(m·K)) for mineral/vegetable oil against water (PLAN 48y). */
export const OIL_THERMAL_DSIGMA = 6e-5;
/**
 * Water/air surface tension temperature slope −dσ/dT (N/(m·K)) for thermal
 * Marangoni stress (PLAN 18f-2). From Vargaftik, Volkov & Voljak (1983),
 * J. Phys. Chem. Ref. Data 12(3) / IAPWS R1-76 (72.75 mN/m at 20 °C,
 * 66.24 mN/m at 60 °C: 1.63e-4 N/(m·K) average; 1.64e-4 matches
 * scripts/heathole.mjs and the 25–60 °C slope).
 */
export const WATER_THERMAL_DSIGMA = 1.64e-4;

/**
 * Water dynamic viscosity ratio μ(20 + ΔT) / μ(20) by Vogel's equation,
 * μ = 2.414e-5 · 10^(247.8 / (T_K − 140)) (PLAN 18f-4 / 38v, 0.2785 at ΔT = 80 K).
 */
export function waterThermalViscRatio(dT: number): number {
  const dt = Math.max(-15, Math.min(130, Number.isFinite(dT) ? dT : 0));
  const tK = THERMAL_ROOM_C + 273.15 + dt;
  return Math.pow(10, 247.8 / (tK - 140) - 247.8 / (THERMAL_ROOM_C + 273.15 - 140));
}

/**
 * Glycerine dynamic viscosity ratio μ(20 + ΔT) / μ(20) by Vogel's equation
 * (~4× steeper than water near room temperature, ~95× thinner at 100 °C; PLAN 18f-4).
 */
export function glycerineThermalViscRatio(dT: number): number {
  const dt = Math.max(-15, Math.min(130, Number.isFinite(dT) ? dT : 0));
  const tK = THERMAL_ROOM_C + 273.15 + dt;
  const refK = THERMAL_ROOM_C + 273.15;
  return Math.exp(THERMAL_GLYCERINE_B / (tK - THERMAL_GLYCERINE_T0) - THERMAL_GLYCERINE_B / (refK - THERMAL_GLYCERINE_T0));
}

/**
 * Light mineral oil dynamic viscosity ratio μ(20 + ΔT) / μ(20) by Arrhenius law
 * (~2× steeper than water near room temperature; PLAN 18f-4).
 */
export function oilThermalViscRatio(dT: number): number {
  const dt = Math.max(-15, Math.min(130, Number.isFinite(dT) ? dT : 0));
  const tK = THERMAL_ROOM_C + 273.15 + dt;
  const refK = THERMAL_ROOM_C + 273.15;
  return Math.exp(THERMAL_OIL_E / tK - THERMAL_OIL_E / refK);
}

/** What a bottle puts into the species field, or null when it is not a liquid of its own that mixes with the plate's. */
export interface Species {
  /** ln(ν / ν_water). */
  lnNu: number;
  /** g/cm³. */
  density: number;
  /** Refractive index. */
  index: number;
  /** Reduced scattering coefficient μs′, 1/mm. */
  scatter: number;
  /** Surface tension against air, mN/m (when the bottle names one). */
  tension?: number;
  /** The bottle's ethanol and anise oil, volume fractions of it (when it holds any): the ouzo's solvent field, PLAN 48s, lib/ouzo.ts. */
  ethanol?: number;
  anise?: number;
  /** The bottle's metal salt and silicate, shares of the shelf bottles' strength (when it holds any): the chemical garden's field, PLAN 48t, lib/garden.ts. */
  metal?: number;
  silicate?: number;
}

/**
 * The species a pour lays, from its behaviour.
 *
 * None for the immiscible bottles: the ferrofluid has its own phase (whose
 * viscosity hsPrep already takes, FERRO_NU), and oil and silicone go into
 * the oil's phase (Oil Tension) or the clear film; 18d's next piece gives
 * that phase its own viscosity (PLAN 18d-3). None for a solution either
 * (no viscosity and no body): it is the plate's own liquid.
 */
export function speciesOf(what: Poured | undefined): Species | null {
  if (!what || (what.magnetic ?? 0) > 0 || (what.polarity ?? 0) <= -0.5) return null;
  const body = what.body ?? 0;
  const scatter = what.scatter ?? 0;
  if (!(what.viscosity && what.viscosity > 0) && !(body > 0) && !(scatter > 0)) return null;
  const density = what.density && what.density > 0 ? what.density : 1 + (what.weight ?? 0);
  const lnNu = what.viscosity && what.viscosity > 0
    ? Math.log((what.viscosity / density) * 1e-6 / WATER_NU)
    : Math.min(1, body) * GLYCERINE_LN_NU;
  /*
    Floored at water's: the carry that moves the field never lets a channel
    go below zero (bodyAdvect, built for the dye), and nothing on the shelf
    is thinner than water by more than alcohol's few percent, which on a
    plate whose clear liquid is water is no contrast at all.
  */
  return {
    lnNu: Math.max(0, lnNu), density, index: what.index && what.index > 0 ? what.index : 1.333, scatter,
    ...(what.tension && what.tension > 0 ? { tension: what.tension } : {}),
    ...(what.ethanol && what.ethanol > 0 ? { ethanol: Math.min(1, what.ethanol) } : {}),
    ...(what.anise && what.anise > 0 ? { anise: Math.min(1, what.anise) } : {}),
    ...(what.metal && what.metal > 0 ? { metal: Math.min(1, what.metal) } : {}),
    ...(what.silicate && what.silicate > 0 ? { silicate: Math.min(1, what.silicate) } : {}),
  };
}

/*
  How fast a held bottle pours, m³ a second: 0.5 mL/s, a dropper's bulb
  squeezed steadily, about ten drops of 0.05 mL a second. On a thin gap a
  pour is volume (PLAN 18c): it pushes the liquid already there out of its
  way, and what reaches the rim leaves. So a held tool cannot put a whole
  column of its disc down every step, as the body's dose did (a disc a
  dropper wide holds a fifth of a millilitre, which a step would fill three
  times a second at this rate); it puts down what the dropper lets go in
  the step.

  It was 2 mL/s first, a bottle tipped to a thin stream, and on the Mac
  (`node scripts/mirror.mjs`) four held drops of the Dropper on Classic's
  second plate pushed the colour of the drops before them two cells of a
  6×6 grid out from the hand (74.7 past the plate's drift, 27 allowed,
  twice). A dropper is not a stream; a Pour should let go more (PLAN 18c-5).
*/
export const HELD_POUR = 0.5e-6;

/** Relative flow rate per held tool (18c-5): a Pour pours a 2 mL/s stream (4× a Dropper's 0.5 mL/s). */
export const TOOL_POUR_FACTORS: Record<string, number> = {
  dropper: 1,
  pour: 4,
  splatter: 2.5,
  streak: 1.5,
  spray: 0.6,
};

/** Volume rate multiplier for a laying tool relative to Dropper (`HELD_POUR`). */
export function toolPourFactor(tool: string): number {
  return TOOL_POUR_FACTORS[tool] ?? 1;
}

/**
 * The share of the column a pour adds at the middle of its disc: what the
 * GPU's `pour` takes (src/gpu/fluid.ts).
 *
 * `radius` is in plate widths. With `seconds`, a held bottle's stream for
 * that long: HELD_POUR·seconds over the dome the pour lands as, half the
 * disc's area times the rest gap (lib/turntable.ts DISH_GAP_METRES). Without, a one-shot dose (a drop
 * that falls, the automation's): `amount` is the share, as the body's is.
 */
export function pourShare(radius: number, amount: number, seconds?: number, gap = DISH_GAP_METRES): number {
  if (!(amount > 0)) return 0;
  if (seconds === undefined) return Math.min(1, amount);
  const r = radius * DISH_METRES;
  // At the cover's live gap (PLAN 38r-5): the same mL is less of a deep column.
  const dome = (Math.PI * r * r) / 2 * gap;
  return Math.min(1, (amount * HELD_POUR * Math.max(0, seconds)) / dome);
}

/*
  The oil's surface tension against the water it floats in, N/m (PLAN 38e):
  the σ of the capillary force that rounds a drop and pulls a thread in
  (mixForce in src/gpu/wgsl/fluid/capillary.ts, whose speed is h²σκ/12μ
  between the glasses; oilMobility in src/gpu/fluid/constants.ts). What
  matters is the tension of the oil's interface with water, not with air:
  a bottle that will not mix carries it as `interfacial`, measured
  (sunflower oil about 27 mN/m, a 50 cSt silicone oil about 37). A bottle
  made in the Liquid Designer may carry only its tension against air, and
  then the interface's is Antonow's rule, the difference of the two
  liquids' own, |γ_w − γ_o|: right for an oil with no polar part (paraffin,
  72.8 − 30 = 43 against a measured 40 to 50) and high for a vegetable oil,
  whose polar traces sit at the interface, which is why the shelf's bottles
  carry the measured number instead. A bottle with neither, and oil a look
  lays without a bottle (lib/oilLay.ts), is the shelf's Oil.
*/
/** Water's surface tension against air, N/m. */
export const WATER_SIGMA = 0.0728;
/** The shelf's Oil (sunflower) against water, N/m: what any oil without a number of its own is. */
export const OIL_SIGMA = 0.027;
/** σ of a bottle's interface with water, N/m (the comment above says from what). */
export function interfacialTension(what: Pick<LiquidBehaviour, 'tension' | 'interfacial'> | undefined): number {
  if (what?.interfacial && what.interfacial > 0) return what.interfacial * 1e-3;
  if (what?.tension && what.tension > 0) return Math.max(0.001, Math.abs(WATER_SIGMA - what.tension * 1e-3));
  return OIL_SIGMA;
}

/** Reference liquid densities and EFH1 constants (PLAN 38s, 38k): water, pure glycerine, Ferrotec EFH1 (44 mT saturation, χ_i = 2.64), and mineral oil. */
export const FERRO_MS_TESLA = 0.044;
export const FERRO_CHI = 2.64;
export const WATER_DENSITY_KG = 1000;
export const GLYCERINE_DENSITY_KG = 1261;
export const FERRO_DENSITY_KG = 1210;
export const MINERAL_OIL_DENSITY_KG = 880;
/** Shliomis (1972) rotational viscosity ceiling Δν/ν₀ = (3/2)φ_h for EFH1 (φ_h ≈ 0.12, +18% at magnetic saturation). */
export const SHLIOMIS_MAX = 0.18;

/**
 * Carrier density ρ(t) in kg/m³ along the Thickness scale (0 = water 1000 kg/m³,
 * 1 = pure glycerine 1261 kg/m³, tracking Segur & Oberstar 1951 glycerine-water mixtures).
 */
export function carrierDensity(thickness?: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(thickness) ? (thickness as number) : 0));
  return WATER_DENSITY_KG + (GLYCERINE_DENSITY_KG - WATER_DENSITY_KG) * Math.pow(t, 0.6);
}

/** Ferrofluid relative buoyancy Δρ/ρ against a carrier of density `carrierRho` (kg/m³). */
export function ferroDeltaRhoRatio(carrierRho: number): number {
  const rho = Math.max(100, Number.isFinite(carrierRho) ? carrierRho : WATER_DENSITY_KG);
  return (FERRO_DENSITY_KG - rho) / rho;
}

/**
 * Effective kinematic viscosity of EFH1 ferrofluid in magnetic field `bTesla` (Shliomis 1972):
 * ν_eff(B) = ν₀ · (1 + (3/2)φ_h · (ξ − tanh ξ) / (ξ + tanh ξ)), ξ = 3χ_i B / (μ₀ M_s).
 */
export function ferroEffectiveNu(baseNu: number, bTesla: number): number {
  const b = Math.abs(Number.isFinite(bTesla) ? bTesla : 0);
  if (!(b > 1e-6)) return baseNu;
  const xi = (3 * FERRO_CHI * b) / FERRO_MS_TESLA;
  const th = Math.tanh(Math.min(xi, 20));
  const f = xi < 1e-3 ? (xi * xi) / 6 : (xi - th) / (xi + th);
  return baseNu * (1 + SHLIOMIS_MAX * f);
}

/**
 * Harkins' initial spreading coefficient S₀ = wet · γ_wa − (γ_oa + γ_ow) in N/m (PLAN RM-D, RM-F).
 * Positive S₀ (> 0) spreads an oil drop into a thin film on clean wet water; S₀ ≤ 0 beads or sits still.
 */
export function spreadingCoefficient(what: Pick<LiquidBehaviour, 'tension' | 'interfacial'> | undefined, wet = 1): number {
  const w = Math.max(0, Math.min(1, Number.isFinite(wet) ? wet : 1));
  const gammaOa = what?.tension && what.tension > 0 ? what.tension * 1e-3 : 0.033;
  const gammaOw = interfacialTension(what);
  return w * WATER_SIGMA - (gammaOa + gammaOw);
}
