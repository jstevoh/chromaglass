/**
 * The soap on the plate: how much there is, how it spreads, and what its
 * tension does (PLAN 38c).
 *
 * What was there before, and why it went. The mix's soap (its .g) faded to
 * a tenth every ten seconds, and spread by a diffusion of 0.08 cells² a step
 * on whatever grid and frame rate the plate ran at: about 1.3e-6 m²/s at
 * 384² and 60 Hz on the 0.2 m plate, where a surfactant's own diffusivity is
 * about 5e-10, so two and a half thousand times too fast, and four times
 * faster again on a grid half as fine. Its Marangoni pull was written per
 * cell of difference, so the same soap pulled half as hard on a grid twice
 * as fine, and it ran two substeps of the whole frame's time whatever the
 * grid. Soap never disappears, and a real soap front stops where the
 * tension has gone level, after which the plate remembers where soap was:
 * a second drop where the first went does next to nothing. With the fade a
 * second drop thirty seconds later burst as the first had.
 *
 * What it is now:
 *
 * - **An amount, kept.** The mix's .g is the soap a cell holds, in units of
 *   the full monolayer Γ∞ that saturates a surface (Langmuir). Nothing
 *   takes it off a closed plate unless Soap Breakdown is turned up
 *   (`soapBreakdownRate`, PLAN 38c-3: dΓ/dt = −k Γ in real seconds, for soap
 *   taken up by the oil or washed through the trough; 0 by default). On a
 *   thin gap it leaves as the dye
 *   does, carried by the liquid over the open rim into the trough
 *   (`OPEN_RIM`, decayDye's rule): the surface flow is not let across the
 *   rim, because the trough is full of the same soapy overflow and has no
 *   clean surface to pull the plate's soap toward.
 *
 * - **A surface that fills.** The surface holds at most one monolayer: the
 *   coverage θ = min(soap, 1). What is over it stays in the water as
 *   micelles (above the critical micelle concentration a surface is full
 *   and the tension sits at its floor, σ_CMC), riding the bulk flow, and
 *   feeds the surface as it is drawn off. So a pool of strong soap has a
 *   level tension inside it and pulls only at its edge, and a plate soaped
 *   all over pulls nowhere: which is why a second drop does nothing.
 *
 * - **Tension from coverage.** σ = σ₀ − Δσ·θ, the dilute end of the
 *   Szyszkowski law (18d-5 owes its curve). The Marangoni surface flow is
 *   accelerated by that tension gradient against the shallow layer's viscous
 *   drag (PLAN 38c-1): on a layer of thickness h with zero depth-averaged
 *   flux (the return flow underneath brings back what the surface takes),
 *   the Couette–Poiseuille profile u(z) = u_s·(z/h)(3z/h − 2) has an upper
 *   outflowing layer of thickness δ = h/3 and free-surface shear stress
 *   4μ·u_s/h, so
 *     ρ·δ·∂u_s/∂t = −Δσ·∇θ − (4μ/h)·u_s
 *   with semi-implicit viscous drag. That single equation gives both
 *   regimes with no artificial front cap and no clock:
 *   - Early time (t ≪ ρ·δ·h/(4μ) ≈ 0.33 s on 2 mm of water): the surface
 *     launches at the elastic Marangoni wave speed c_M = √(Δσ/(ρ·δ))
 *     ≈ 0.23 m/s (right in the 0.1–0.3 m/s range of dish soap on water),
 *     carrying its own monolayer θ and the dye under it outward, and
 *     slowing as the same tension drop spreads across a wider ring
 *     (Jensen 1995).
 *   - Late time (t ≫ 0.33 s): viscous drag balances tension, recovering
 *     the steady lubrication flow u_s = −(h·Δσ/(4μ))·∇θ (K = 0.0175 m²/s
 *     on a 2 mm water layer, a quarter of the open-Couette h·Δσ/μ because
 *     the return flow shears the surface four times harder).
 *
 * - **Molecular diffusion at its own rate.** SOAP_D, a surfactant
 *   monomer's diffusivity, converted to cells² a step through the plate's
 *   size, the grid and the step's seconds. On a show's time scale it is
 *   nothing (a millimetre in half an hour); the soap's spread is the
 *   Marangoni flow's, as it is in a dish.
 *
 * The Soap Bursts dial scales Δσ (how far the soap drops the tension), so
 * the surface acceleration scales with it and the wave speed with √dial.
 *
 * **What replaced the explicit shortcut (PLAN 38c-1).** Until now K was
 * SOAP_SPREAD (1.04e-4 m²/s, some 170× under h·Δσ/(4μ) and 670× under
 * h·Δσ/μ), the surface speed was capped at SOAP_FRONT (15 mm/s), and the
 * soap's self-spread was capped at SOAP_SPREAD_MAX (3.9e-6 m²/s), because
 * the flux was explicit in diffusion form. Moving the surface velocity onto
 * a staggered face field stepped by the inertial momentum equation lets
 * substeps follow the finite elastic wave speed c_M ≈ 0.23 m/s at the
 * explicit staggered-grid CFL (SOAP_CELLS, up to SOAP_SUBSTEPS), instead
 * of the parabolic diffusion limit ~K·dt/dx².
 *
 * **Named shortcuts remaining.** Two: (1) the layer depth and viscosity
 * are fixed at REST_GAP_METRES (2 mm) and water's SOAP_MU (1 mPa·s) rather
 * than reading each cell's live cover gap and Thickness (a dish-soap burst
 * runs on water, whose viscous diffusion time h²/ν ≈ 4 s exceeds the burst);
 * (2) the surface velocity field is compressible (no 2D pressure projection
 * across clean water far ahead of the front), so clean water begins moving
 * as the front and its momentum reach it rather than instantaneously across
 * the whole dish.
 */
import { LIQUID_DENSITY, PLATE_METRES, REST_GAP_METRES } from './constants';

/**
 * How far a full monolayer of soap pulls the surface tension under clean
 * water's, N/m: the Δσ the Marangoni acceleration is written for, and the
 * unit the flow is driven in. Alcohol's pull is written in it too
 * (wgsl/fluid/alcohol.ts tensionDrive, PLAN 42n-1).
 */
export const SOAP_DROP = 0.035;
/** A surfactant monomer's diffusivity in water, m²/s (SDS about 7.7e-10; dish soap's mixed ones 4–8e-10). */
export const SOAP_D = 5e-10;
/** Water's dynamic viscosity at 20 °C, Pa·s: dish-soap bursts run on water. */
export const SOAP_MU = 0.001;
/**
 * Upper outflowing layer thickness δ = h/3 (m) of the zero-net-flux
 * Couette–Poiseuille profile u(z) = u_s·(z/h)(3z/h − 2) on REST_GAP_METRES.
 */
export const SOAP_LAYER = REST_GAP_METRES / 3;
/**
 * Linear viscous damping rate 4μ/(ρ·h·δ) (1/s) on the surface velocity u_s
 * (3.0 s⁻¹ on 2 mm of water, timescale τ = 0.33 s).
 */
export const SOAP_DRAG = (4 * SOAP_MU) / (LIQUID_DENSITY * REST_GAP_METRES * SOAP_LAYER);
/** Surface acceleration Δσ/(ρ·δ) (m²/s² per unit ∇θ) at full Soap Bursts. */
export const SOAP_ACCEL = SOAP_DROP / (LIQUID_DENSITY * SOAP_LAYER);
/** Elastic Marangoni wave speed √(Δσ/(ρ·δ)) (m/s, ≈ 0.229 m/s on 2 mm of water). */
export const SOAP_WAVE_SPEED = Math.sqrt(SOAP_ACCEL);
/**
 * Steady-state lubrication K = h·Δσ/(4μ) at full Soap Bursts, m²/s
 * (0.0175 m²/s on 2 mm of water, replacing the old 1.04e-4 shortcut).
 */
export const SOAP_SPREAD = (REST_GAP_METRES * SOAP_DROP) / (4 * SOAP_MU);
/** The explicit staggered-grid CFL limit per substep (cells), keeping upwind soap positive on all 4 faces. */
export const SOAP_CELLS = 0.24;
/** The most substeps a step may take for the soap's Marangoni wave. */
export const SOAP_SUBSTEPS = 64;
/**
 * The dye's carry under the soap (PLAN 34a-9e). The dye is dissolved
 * through the liquid's depth, so a surface flow cannot heap it: where the
 * flow converges the liquid it brings goes down and back underneath, and a
 * column fills toward the liquid that arrives and never past it
 * (marangoniFlux in ../wgsl/fluid/oil.ts says it at length). Between two
 * columns that both hold dye, what the surface carries one way the return
 * flow carries back, and what is left is the exchange between them, which
 * reaches across the layer's own depth (the roll a surface stress drives in
 * a layer is as deep as the layer): a mixing of D = u·H, with u the surface
 * speed and H the rest gap. Written per face as the share
 * min(1, (H/dx)·(1 − ρ_into/ρ_from)) of the giver's column, which is that D
 * on a smooth field and the whole column onto clear water. Explicitly it is
 * monotone (no column pushed past its giver) only while each face moves
 * under a quarter of that, so the dye takes SOAP_DYE_PASSES of its own per
 * soap substep, each with a share of the substep's speed. Before this the
 * share was the receiver's shortfall alone, a mixing of u·dx: the same
 * burst spread its dye 1.75 times as far on a grid half as fine
 * (`npm run soap`).
 */
export const SOAP_EXCHANGE_METRES = REST_GAP_METRES;

/**
 * The first-order loss rate k (1/s) in dΓ/dt = −k Γ for Soap Breakdown (PLAN
 * 38c-3): the soap taken up by the oil's interface or washed through the
 * trough, in real seconds (never frames or the look's Speed). 0 is k = 0
 * exactly (all soap kept); above 0 the half-life ln(2)/k steps logarithmically
 * from 2 hours at 0+ (1.9 h at 0.01) down to 10 s at 1.
 */
export function soapBreakdownRate(dial: number): number {
  if (!(dial > 0)) return 0;
  return Math.LN2 / (7200 * (10 / 7200) ** Math.min(1, dial));
}

/**
 * The step's soap numbers, written into `out` (no object a frame):
 *   [0] substeps, [1] h/dx (s/m, converts m/s face speed to cells a substep),
 *   [2] the explicit staggered-grid CFL limit (cells a substep),
 *   [3] the semi-implicit drag factor 1/(1 + h·SOAP_DRAG),
 *   [4] the molecular diffusion in cells² for the step,
 *   [5] the step's retention exp(−k·seconds) for Soap Breakdown (1 at 0),
 *   [6] the dye's passes per soap substep, [7] the exchange's reach in cells
 *   (SOAP_EXCHANGE_METRES over dx), both for the dye's carry (PLAN 34a-9e).
 * `dial` is Soap Bursts (0..1, the share of Δσ), `seconds` the step's time
 * (a 60th when a caller has none, as the solver's step without real seconds
 * is), `n` the grid's edge, `breakdown` Soap Breakdown (0..1; none when left
 * out). Both defaults live here, not at the call in `../fluid.ts`, which sits
 * at its 100 KB limit (`npm run sizes`).
 */
export function soapPlan(dial: number, seconds: number | undefined, n: number, out: Float64Array, breakdown = 0, plate = PLATE_METRES): Float64Array {
  seconds ??= 1 / 60;
  const dx = plate / n;
  const s = Math.max(0, seconds);
  const cWave = SOAP_WAVE_SPEED * Math.sqrt(Math.max(0, dial));
  const subs = Math.max(1, Math.min(SOAP_SUBSTEPS, Math.ceil((cWave * s) / (SOAP_CELLS * dx) - 1e-9)));
  const h = s / subs;
  out[0] = subs;
  out[1] = h / dx;
  out[2] = SOAP_CELLS;
  out[3] = 1 / (1 + h * SOAP_DRAG);
  out[4] = SOAP_D * s / (dx * dx);
  out[5] = breakdown > 0 ? Math.exp(-soapBreakdownRate(breakdown) * s) : 1;
  if (out.length > 7) {
    out[7] = SOAP_EXCHANGE_METRES / dx;
    out[6] = Math.max(1, Math.ceil(4 * out[2] * out[7] - 1e-9));
  }
  return out;
}

/*
  The share of Δσ the Marangoni stage runs at (PLAN 38c-2). Surfactant Flow
  alone used to be it, so at its default of 0 a poured soap bottle laid its
  soap in the mix and nothing moved it: the old CPU soap path (liquids0.r
  and its 6 s fade) was what made a pour spread, and 38c-2 retires that path
  for this one. The owner's answer on 2026-12-22 ("Soap always spreads"):
  a poured soap drives the real spread at Surfactant Flow 0 and the dial
  adds more on top. So once a bottle has poured soap the strength starts at
  BOTTLE_SOAP and the dial carries it the rest of the way to the full drop:
  dial 1 is the full SOAP_DROP as before, so every look that sets the dial
  high is unchanged, and a plate with no soap poured runs exactly as before
  (the stage stays off at dial 0 and costs nothing).

  Why half and not the whole drop: a dish soap above its critical micelle
  concentration does take water from 72 to about 37 mN/m, the whole of
  SOAP_DROP, so a real pour is at 1. At 1 the dial would add nothing for any
  soap that is poured, and soap only arrives by pouring, so the dial would
  stop doing anything; the owner's "the dial adds more on top" keeps it
  live. Half the drop is what a soap well below its micelle point gives
  (Szyszkowski: the drop rises with the log of concentration), so the base
  is a real, dilute soap and the dial runs it up to a concentrated one.
*/
export const BOTTLE_SOAP = 0.5;

/** The Marangoni stage's share of Δσ for Surfactant Flow `dial` (0..1), floored at BOTTLE_SOAP once a bottle has poured soap. */
export function soapStrength(dial: number | undefined, poured: boolean): number {
  const d = Math.max(0, Math.min(1, dial ?? 0));
  return poured ? BOTTLE_SOAP + (1 - BOTTLE_SOAP) * d : d;
}
