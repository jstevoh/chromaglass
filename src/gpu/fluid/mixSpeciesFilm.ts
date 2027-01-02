/**
 * The `mix`, `species` and `film` stages of a solver step, written once and
 * called either inside each half of a doubled thirty-step (PLAN 38h-16cy-6d)
 * or once after `phase displace` on every other step.
 *
 * Kept in its own module beside `fluid.ts` so both call sites share the same
 * code and `fluid.ts` stays under its 100 KB ceiling (`npm run sizes`) with
 * its comments intact. No allocations happen here: the caller passes `this`
 * typed as `MixSpeciesFilmHost`.
 */
import type { PingPong } from '../kit';
import type { GpuStepParams } from '../solverTypes';
import { OPEN_RIM } from '../../lib/turntable';
import { FILM_DT, FILM_HP, FILM_MAX, FILM_RATE, FILM_SUBSTEPS } from './constants';
import { list1, list2, nums4 } from './lists';

/** Fields and protected helpers `WebGPUFluid` exposes to `stepMixSpeciesFilm`. */
export interface MixSpeciesFilmHost {
  readonly mixLive: boolean;
  readonly mixNums: Float64Array;
  speciesDisp: number;
  lastSpeciesCarry: 'pair' | 'alone' | null;
  filmLaid: number;
  readonly filmP: GPUTexture | null;
  stage(label: string): GPUComputePassEncoder;
  stepMixStage(
    pass: GPUComputePassEncoder,
    p: GpuStepParams,
    m: PingPong,
    disp: number,
    thin: boolean,
    sealed: boolean,
    oil: number,
    sp: Float64Array,
    rim: number,
    out: Float64Array,
  ): void;
  stepSpecies(pass: GPUComputePassEncoder, carry: boolean): void;
  ensureFilm(): PingPong;
  armsOf(p: GpuStepParams): number;
  layArms(pass: GPUComputePassEncoder, f: PingPong, n: number, h: number, dust: number): void;
  feedArms(pass: GPUComputePassEncoder, f: PingPong, n: number, h: number, arms: number, p: GpuStepParams): void;
  carryFilm(pass: GPUComputePassEncoder, f: PingPong, cells: number, n: number): void;
  fill(pass: GPUComputePassEncoder, dst: GPUTexture, rgba: number[], n: number): void;
  run(pass: GPUComputePassEncoder, name: string, dst: GPUTexture, reads: (GPUTexture | GPUBuffer)[], args: GPUBuffer, n?: number): void;
  arg8(name: string, a: number, b: number, c: number, d: number, e?: number, f?: number, g?: number, h?: number): GPUBuffer;
}

/** Encode `mix`, `species` and `film` in order for a full step or one half-step. */
export function stepMixSpeciesFilm(
  host: MixSpeciesFilmHost,
  p: GpuStepParams,
  mix: PingPong | null,
  disp: number,
  thin: boolean,
  sealed: boolean,
  oil: number,
  sp: Float64Array,
  speciesOn: boolean,
  speciesCarried: boolean,
  filmWant: number,
  seconds: number,
): void {
  /*
    The mix: oil and water, soap, acidity (docs/physics-plan.md).

    Carried by the flow in flux form, then its own evolution: the oil
    separates from the water (Cahn–Hilliard), the soap spreads and breaks
    down, acid and base diffuse and cancel. And then what it does to the
    flow, for the next step's projection to shape: surface tension round
    the oil, Marangoni flow away from the soap, buoyancy from the dye's
    weight and the heat. The buoyancy needs no mix, but it shares the pass,
    so a plate asking for it gets an empty mix to read.
  */
  if (!!mix && host.mixLive) {
    const pass = host.stage('mix');
    if (host.mixLive) host.stepMixStage(pass, p, mix!, disp, thin, sealed, oil, sp, thin ? OPEN_RIM : 0, host.mixNums);
  }

  /*
    The poured liquids' species (PLAN 18d): carried with the colour, in
    its substeps and through the thin solve's own faces, so a pool of
    glycerine and its colour move as one and none of either is made or
    lost; and taken off where it has gone over the rim (stepSpecies). It
    does not fade (18d-2): a poured liquid leaves a dish by being flushed
    out of it as more liquid is poured in (pour, 18c). Only on a thin gap,
    the one plate whose drag a viscosity means anything to: off it, the
    CPU's body drag (lib/liquidPhase.ts) is the thickness, as before. Once
    the plate's poured share has been flushed to a millionth (speciesShare)
    the field is dropped and its stage stops running.
  */
  if (speciesOn) {
    const pass = host.stage('species');
    host.speciesDisp = disp;
    host.stepSpecies(pass, !speciesCarried);
  }
  host.lastSpeciesCarry = !speciesOn ? null : speciesCarried ? 'pair' : 'alone';

  /*
    The clear film (PLAN §20b, wgsl/film.ts).

    Laid the first step Clear Film is up, over the whole plate at its
    thickness, and raised or lowered everywhere by the difference when the
    control moves with a film on (more clear oil poured over the dish, or
    drawn off it). At 0 there is no film and nothing here runs.

    After the mix, on the same velocity the dye was carried by: the film is
    carried first, then evolved in substeps of its own time. The substeps
    share one dt (the same args each), so their uniforms are written once.
  */
  if (filmWant <= 0.001) host.filmLaid = 0;
  if (filmWant > 0.001) {
    const pass = host.stage('film');
    const f = host.ensureFilm();
    const n = f.size[0], arms = host.armsOf(p);
    /*
      What is on the plate is what was poured, so `filmLaid` follows the
      pours, not the control: a first lay at the precursor (a fade starting
      from 0 asks for less than a film can be) records the precursor, and a
      change too small to pour this frame is kept for a later one rather
      than counted as poured. Recording the control instead lost every
      step under 1e-4 of a long fade (the film stayed thick to the end,
      then went at once) and ended a fade-in from 0 a precursor thicker
      than the same setting laid at once.
    */
    if (host.filmLaid <= 0) {
      const h = Math.max(FILM_HP, FILM_MAX * filmWant);
      { const laid = nums4(h, 0, 0, 0); host.fill(pass, f.a, laid, n); host.fill(pass, f.b, laid, n); }
      host.filmLaid = h / FILM_MAX;
      if (arms) host.layArms(pass, f, n, h, p.filmDust ?? 1);
    } else if (arms) host.filmLaid = filmWant; // the feed lays it at its new thickness
    else if (Math.abs(filmWant - host.filmLaid) > 1e-4) {
      host.run(pass, 'filmSplat', f.write, list1(f.read), host.arg8('film level', 0, 0, 0, 1, FILM_MAX * (filmWant - host.filmLaid), 0, 0, 0), n);
      f.swap();
      host.filmLaid = filmWant;
    }
    if (arms) host.feedArms(pass, f, n, Math.max(FILM_HP, FILM_MAX * filmWant), arms, p); // Film Arms (fluid/filmArms.ts)
    host.carryFilm(pass, f, disp * n, n);   // in the colour's planned substeps (fluid/filmCarry.ts)
    const span = FILM_RATE * Math.max(0, seconds);
    const subs = Math.max(1, Math.min(FILM_SUBSTEPS, Math.ceil(span / FILM_DT)));
    const dust = host.arg8('film dust', Math.max(0, p.filmDust ?? 1), 0, 0, 0);
    const step = host.arg8('film step', Math.min(FILM_DT, span / subs), 0, 0, 0);
    for (let k = 0; k < subs; k++) {
      host.run(pass, 'filmMu', host.filmP!, list1(f.read), dust, n);
      host.run(pass, 'filmUpdate', f.write, list2(f.read, host.filmP!), step, n);
      f.swap();
    }
  }
}
