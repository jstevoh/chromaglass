/**
 * Alcohol on the plate's surface: how far it pulls the surface tension down,
 * and how fast it leaves into the air (PLAN 42n-1, the first step of the
 * evaporation plate).
 *
 * What was there. The Alcohol bottle carried ethanol's own numbers (22 mN/m,
 * 0.79 g/cm³, 1.2 mPa·s), and only its viscosity was read: poured on a thin
 * gap it went into the species field as a share of the column, thinned the
 * liquid's drag there, and stayed until it was carried over the rim. Its
 * tension was read by nothing, and nothing ever evaporated: a drop of alcohol
 * on water did what a drop of water does, slightly thinner.
 *
 * What alcohol on water is. Ethanol and water mix in any proportion, and the
 * mixture's surface tension falls steeply with the first few percent of
 * alcohol (5% by mass already takes water's 72 mN/m to 56) and slowly after
 * (40% is 30, pure ethanol 21.8). A surface pulls toward where its tension is
 * higher, so where alcohol lands the surface streams away from it, carrying
 * what rides on it and the alcohol with it, until the tension is level again:
 * the Marangoni burst a drop of spirit makes on a plate of water, the same
 * flow soap drives (src/gpu/fluid/soap.ts), and the reason an oil film
 * beads up under a mist of alcohol (42n's next step, through the spreading
 * coefficient). Alcohol also leaves: it is volatile, so the surface gives it
 * up to the air above, and the tension climbs back as it goes.
 *
 * - **The tension, measured.** ALCOHOL_SIGMA is the measured surface tension
 *   of ethanol–water mixtures against the ethanol's mass fraction, the table
 *   compiled in de Goede et al., Langmuir 34 (2018) 5163, Table 1 (from the
 *   literature it cites, about 20 °C): read between its points, linearly. The
 *   plate's field holds the alcohol as a share of the column's volume (the
 *   pour lays it that way, lib/liquidProps.ts), which `massShare` turns into
 *   the mass share the table is written in, from the two liquids' densities
 *   (the same table's 789.3 and 997.0 kg/m³; the mixture's few percent of
 *   volume contraction is left out).
 *
 * - **Mixed through the column.** On a thin gap the poured alcohol is a share
 *   of the whole column, so its surface sees the column's composition. That
 *   is a good account of water a couple of millimetres deep, where the roll a
 *   surface stress drives is as deep as the layer and mixes it in seconds (the
 *   soap's dye carry, SOAP_EXCHANGE_METRES, says the same). It is not one of
 *   alcohol sprayed on glycerine, which mixes so slowly that the alcohol stays
 *   a skin on top for minutes: that bed, and its skin, are 42n's third step.
 *
 * - **Evaporation, from the air's side.** Alcohol leaves a surface as fast as
 *   the air can carry its vapour away: a flux J = k·c_v, with c_v the vapour's
 *   concentration in equilibrium with the surface and k the mass-transfer
 *   coefficient of the air moving over it. Dissolved in water, ethanol's
 *   vapour follows Henry's law, the measured partition between the liquid and
 *   the air (Hcp 1.9 mol/(m³·Pa) at 25 °C, Sander's compilation, version 5,
 *   Atmos. Chem. Phys. 23 (2023) 10901), so the vapour over a column holding
 *   a share φ of ethanol is φ·ρ_e/(M·Hcp) in pascals, and the volume of
 *   ethanol the surface loses a second is k·φ/K, with K = Hcp·R·T, about 4700:
 *   a liquid that holds ethanol four thousand seven hundred times as densely
 *   as the air over it does. Over a column h deep that is a loss of φ at the
 *   rate k/(K·h), exponential while it holds. Henry's law is the dilute end;
 *   followed all the way to pure ethanol it asks for 9.0 kPa of vapour, where
 *   pure ethanol has 7.87 kPa (its vapour pressure at 25 °C, NIST), so the
 *   vapour is held at that (ALCOHOL_VAPOUR_CAP), which only a column more
 *   than 87% alcohol reaches.
 *
 * - **The air decides how fast.** k is the laminar boundary layer's, the
 *   flat-plate average k = 0.664·Re^½·Sc^⅓·D/L (Re = U·L/ν of the air, Sc =
 *   ν/D, D ethanol's diffusivity in air, 1.18e-5 m²/s at 25 °C, Lugg, Anal.
 *   Chem. 40 (1968) 1072). A still room is not still: its draughts run at
 *   about a tenth of a metre a second (the 0.1–0.2 m/s ASHRAE 55 calls still
 *   air), over the whole dish, which gives k about 1.5 mm/s and, on the plate's
 *   2 mm of water, a half-life of about seventy minutes: dissolved alcohol
 *   barely leaves during a song, as a glass of wine keeps its alcohol on the
 *   table. A Blow is a jet: its speed at the surface comes from the stress
 *   the plate already lays for it (lib/breath.ts, τ = ½·ρ·C_f·U², so U =
 *   √(2τ/ρC_f), 14 m/s at a firm breath), over the patch it lands on, about
 *   twelve millimetres, where the boundary layer starts again thin: k about
 *   75 mm/s, fifty times the room's, a half-life of about a minute and a half
 *   under a held breath. The thinner the column, the faster: a press that
 *   squeezes the liquid to half its depth halves the time.
 *
 * The heat the evaporation takes (it cools the surface, which raises the
 * tension a little more) and the vapour's own weight over the dish (heavier
 * than air, so it pools) are left out; both are small beside the draught.
 */
import { AIR_DENSITY, WALL_JET_FRICTION } from './breath';

/** Ethanol's and water's densities, kg/m³ (de Goede et al. 2018, Table 1). */
export const ETHANOL_DENSITY = 789.3;
export const WATER_DENSITY = 997.0;
/**
 * The measured surface tension of ethanol–water mixtures, [mass share of
 * ethanol, N/m] (de Goede et al., Langmuir 34 (2018) 5163, Table 1).
 */
export const ALCOHOL_SIGMA: readonly (readonly [number, number])[] = [
  [0, 0.0720], [0.05, 0.0564], [0.10, 0.0481], [0.15, 0.0427], [0.20, 0.0380],
  [0.40, 0.0302], [0.60, 0.0262], [0.80, 0.0238], [1.00, 0.0218],
];
/** Clean water's tension, the table's first row, N/m. */
export const WATER_SIGMA = ALCOHOL_SIGMA[0][1];
/** Pure ethanol's, its last, N/m. */
export const ETHANOL_SIGMA = ALCOHOL_SIGMA[ALCOHOL_SIGMA.length - 1][1];
/**
 * Sunflower oil's surface tension against air, N/m (Keiser et al., Phys. Rev.
 * Lett. 118, 074504, 2017; lib/liquidProps.ts uses 0.033 as its generic oil
 * fallback).
 */
export const OIL_AIR_SIGMA = 0.032;
/**
 * Pure water against sunflower oil, N/m: the shelf's OIL_SIGMA in
 * lib/liquidProps.ts (Fisher, Mitchell & Parker, J. Food Sci. 50 (1985)
 * 1201-1202 report 23-26 mN/m across refined vegetable oils; Keshanidokht et
 * al., Food Hydrocolloids 2022 report 24.4 +- 0.9 mN/m for water-oil).
 */
export const WATER_OIL_SIGMA = 0.027;
/**
 * Pure ethanol against sunflower oil, N/m. Keshanidokht et al. (2022) measured
 * oil against aqueous ethanol falling from 24.4 mN/m in pure water to
 * 4.5 +- 0.08 mN/m at 90% v/v ethanol (mass fraction ~0.876); intermediate
 * fractions (roughly 30-80%) cannot be read cleanly by pendant drop because
 * the phases' densities converge and they become partly miscible, so
 * `mixtureOilSigma` interpolates linearly in mass share toward low single
 * digits at pure ethanol (0.002 N/m; Keiser's IPA-water on sunflower oil is
 * likewise ~3 mN/m near spreading).
 */
export const ETHANOL_OIL_SIGMA = 0.002;
/**
 * Minimum oil share in a cell for an alcohol-water mixture touching that face
 * to feel the oil via the spreading coefficient rather than bare water.
 */
export const ALCOHOL_OIL_EDGE = 0.01;

/** A share of the column's volume as a share of its mass. */
export function massShare(phi: number): number {
  const f = Math.max(0, Math.min(1, phi));
  const e = f * ETHANOL_DENSITY;
  return e / (e + (1 - f) * WATER_DENSITY);
}

/** The mixture's surface tension, N/m, at a volume share φ of ethanol: the table, read between its points. */
export function alcoholSigma(phi: number): number {
  const w = massShare(phi);
  for (let i = 1; i < ALCOHOL_SIGMA.length; i++) {
    const [w1, s1] = ALCOHOL_SIGMA[i];
    if (w <= w1) {
      const [w0, s0] = ALCOHOL_SIGMA[i - 1];
      return s0 + (s1 - s0) * (w - w0) / (w1 - w0);
    }
  }
  return ETHANOL_SIGMA;
}

/**
 * Interfacial tension between an ethanol-water mixture (volume share φ) and
 * sunflower oil, N/m: linear in mass share between WATER_OIL_SIGMA and
 * ETHANOL_OIL_SIGMA (see the constants' notes above).
 */
export function mixtureOilSigma(phi: number): number {
  const w = massShare(phi);
  return WATER_OIL_SIGMA + (ETHANOL_OIL_SIGMA - WATER_OIL_SIGMA) * w;
}

/**
 * Keiser et al. (2017) spreading parameter S = γ_oa − γ_ma(φ) − γ_mo(φ), N/m,
 * for an ethanol-water drop on sunflower oil. Positive S spreads the drop over
 * the oil; S <= 0 leaves it sitting as a lens. With the ethanol numbers above
 * S crosses zero near mass share w ≈ 0.77 (φ ≈ 0.81), above a tenth (S ≈ -41
 * mN/m) and below pure ethanol (S = +8.2 mN/m). Keiser's 0.35 +- 0.02 is for
 * isopropyl alcohol, which lowers both tensions faster than ethanol does.
 */
export function alcoholSpread(phi: number): number {
  return OIL_AIR_SIGMA - alcoholSigma(phi) - mixtureOilSigma(phi);
}

/** Ethanol's Henry's-law solubility in water, mol/(m³·Pa), 25 °C (Sander 2023). */
export const ETHANOL_HENRY = 1.9;
const R = 8.314, T = 298.15, M_ETHANOL = 0.04607;
/** The liquid's ethanol over the air's at equilibrium, Hcp·R·T: about 4700. */
export const ALCOHOL_PARTITION = ETHANOL_HENRY * R * T;
/** Pure ethanol's vapour pressure at 25 °C, Pa (NIST). */
export const ETHANOL_VAPOUR = 7870;
/**
 * The most the air over the surface can hold, as the volume of liquid
 * ethanol a cubic metre of it carries: p_sat·M/(R·T·ρ_e), about 1.85e-4. The
 * vapour's share φ/K reaches it only past φ 0.87.
 */
export const ALCOHOL_VAPOUR_CAP = ETHANOL_VAPOUR * M_ETHANOL / (R * T * ETHANOL_DENSITY);
/** Ethanol's diffusivity in air, m²/s, 25 °C (Lugg 1968), and air's kinematic viscosity. */
export const ETHANOL_AIR_D = 1.18e-5;
export const AIR_NU = 1.5e-5;
/** A still room's draught over the dish, m/s, and the length it runs over (the dish, lib/turntable.ts). */
export const ROOM_AIR = 0.1;
export const ROOM_LENGTH = 0.2;
/** The patch a Blow's jet lands on, metres: about the breath's footprint across (lib/handCarry.ts BLOW_RADIUS, 6 mm). */
export const BREATH_LENGTH = 0.012;

/** The air's mass-transfer coefficient, m/s, for air at U m/s over a length L: the laminar flat plate's average. */
export function airTransfer(U: number, L: number): number {
  if (!(U > 0) || !(L > 0)) return 0;
  return 0.664 * Math.sqrt(U * L / AIR_NU) * Math.cbrt(AIR_NU / ETHANOL_AIR_D) * ETHANOL_AIR_D / L;
}
/** The air's speed at the surface under a breath's stress τ (Pa): τ = ½ρC_fU². */
export const breathAir = (tau: number): number => Math.sqrt(2 * Math.max(0, tau) / (AIR_DENSITY * WALL_JET_FRICTION));
/** The coefficient over the plate where a breath lays τ pascals: the room's, or the jet's where it is the faster. */
export const surfaceTransfer = (tau: number): number => Math.max(airTransfer(ROOM_AIR, ROOM_LENGTH), airTransfer(breathAir(tau), BREATH_LENGTH));

/**
 * The column's ethanol after `seconds`, as the volume share φ of a column h
 * metres deep, under air whose coefficient is k: the dilute loss φ·k/(K·h)
 * exactly, or the capped vapour's straight-line loss where that is the less.
 */
export function evaporate(phi: number, h: number, k: number, seconds: number): number {
  if (!(phi > 0) || !(h > 0)) return Math.max(0, phi || 0);
  const dilute = phi * Math.exp(-k * seconds / (ALCOHOL_PARTITION * h));
  const capped = phi - seconds * k * ALCOHOL_VAPOUR_CAP / h;
  return Math.max(0, dilute, capped);
}
