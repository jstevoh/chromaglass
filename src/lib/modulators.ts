/**
 * Modulators: shapes to plug into the patch bay.
 *
 * The patch bay already had the hard part — a source, a destination, a bipolar
 * depth, summed across patches, folded per plate and clamped to each setting's
 * travel. What it did not have was anything to plug in that was not a *sensor*.
 * Room, film and sound all answer "what is happening out there", and a show
 * often wants the other thing: a shape that is happening because you said so.
 *
 * Four LFOs and two envelopes, which is the set a hardware synth settled on
 * long ago for good reasons.
 *
 * ## The LFOs run on bars, not on seconds
 *
 * A free-running LFO against music is a phaser: it drifts in and out of time
 * and everything it touches looks almost-but-not-quite deliberate. The app
 * already knows the tempo — from MIDI clock, from a tap, or from the beat
 * clock listening — so the LFOs are divisions of a bar and stay put against
 * it. With no tempo at all they fall back to the same rates in seconds at 120,
 * which is a guess but a stable one.
 *
 * ## The envelopes are fired, not free
 *
 * They do nothing until something fires them, which is what makes them
 * different from a fifth LFO. A MIDI note fires both; so does a pad, a phone
 * tap, or anything else that calls `fire`. One is short and one is long, so a
 * single press can do a snap and a swell at once.
 */
// With the extension: `npm run shapes` loads this file straight into node
// with --experimental-strip-types, which resolves nothing it is not told the
// exact name of. The other libraries reach rng through esbuild or vite and
// can leave it off; this one is read by node itself.
import { stream } from './rng.ts';

/** What a patch can name on the `shape` source. */
export type ModulatorFeature = 'lfo1' | 'lfo2' | 'lfo3' | 'lfo4' | 'env1' | 'env2';
export type LfoId = 'lfo1' | 'lfo2' | 'lfo3' | 'lfo4';
export type EnvelopeId = 'env1' | 'env2';

export const MODULATOR_FEATURES: ModulatorFeature[] = ['lfo1', 'lfo2', 'lfo3', 'lfo4', 'env1', 'env2'];

/** The bar divisions an LFO may run at (from a quarter-bar beat to sixteen bars). */
export const LFO_BARS = [0.25, 0.5, 1, 2, 4, 8, 16] as const;
export type LfoBars = typeof LFO_BARS[number];

/** The shapes an LFO may trace over its cycle. */
export const LFO_SHAPES = ['sine', 'triangle', 'ramp', 'stepped', 'smooth'] as const;
export type LfoShape = typeof LFO_SHAPES[number];

/** What may restart an LFO's cycle on a hit or note. */
export const LFO_TRIGGERS = ['none', 'kick', 'snare', 'note', 'pad'] as const;
export type LfoTrigger = typeof LFO_TRIGGERS[number] | null;

/** What may fire an envelope. */
export const ENVELOPE_TRIGGERS = ['any', 'kick', 'snare', 'note', 'pad'] as const;
export type EnvelopeTrigger = typeof ENVELOPE_TRIGGERS[number];

/** Snap any bar count to the closest musical bar division in `LFO_BARS`. */
export function nearestLfoBars(bars: number): LfoBars {
  if (!Number.isFinite(bars)) return 1;
  let best: LfoBars = LFO_BARS[0];
  let bestDist = Math.abs(bars - best);
  for (let i = 1; i < LFO_BARS.length; i++) {
    const b = LFO_BARS[i];
    const d = Math.abs(bars - b);
    if (d < bestDist) { best = b; bestDist = d; }
  }
  return best;
}

export function formatLfoBars(bars: number): string {
  const b = nearestLfoBars(bars);
  if (b === 0.25) return '¼ bar';
  if (b === 0.5) return '½ bar';
  if (b === 1) return 'one bar';
  if (b === 2) return 'two bars';
  if (b === 4) return 'four bars';
  if (b === 8) return 'eight bars';
  return 'sixteen bars';
}

/** What each one is at its default settings, for a panel to print without knowing the arithmetic. */
export const MODULATOR_LABELS: Record<ModulatorFeature, string> = {
  lfo1: 'LFO 1 — sine, eight bars',
  lfo2: 'LFO 2 — sine, two bars',
  lfo3: 'LFO 3 — triangle, one bar',
  lfo4: 'LFO 4 — stepped, every beat',
  env1: 'Envelope 1 — snap',
  env2: 'Envelope 2 — swell',
};

export function lfoLabel(id: LfoId, o: { bars: number; shape: LfoShape; restart?: LfoTrigger }): string {
  const n = id.slice(3);
  const shapeWord = o.shape === 'smooth' ? 'smoothed random' : o.shape;
  const rateWord = o.bars === 0.25 && o.shape === 'stepped' ? 'every beat' : formatLfoBars(o.bars);
  const rst = o.restart && o.restart !== 'none' ? ` (${o.restart})` : '';
  return `LFO ${n} — ${shapeWord}, ${rateWord}${rst}`;
}

export function envLabel(id: EnvelopeId, o: { attack: number; decay: number; on?: EnvelopeTrigger }): string {
  const n = id.slice(3);
  const on = o.on ?? 'any';
  const def = id === 'env1'
    ? Math.abs(o.attack - 0.012) < 1e-4 && Math.abs(o.decay - 0.28) < 1e-4 && on === 'any'
    : Math.abs(o.attack - 0.09) < 1e-4 && Math.abs(o.decay - 1.6) < 1e-4 && on === 'any';
  if (def) return MODULATOR_LABELS[id];
  const ms = Math.round(o.attack * 1000);
  const dec = o.decay >= 1 ? `${o.decay.toFixed(1).replace(/\.0$/, '')} s` : `${Math.round(o.decay * 1000)} ms`;
  return `Envelope ${n} — ${ms} ms / ${dec}${on !== 'any' ? ` (${on})` : ''}`;
}

/** Subset of `VisualizerSettings` read to keep the modulators in step with the desk. */
export interface ModulatorSettingsSlice {
  lfo1Bars?: number; lfo1Shape?: number; lfo1Restart?: number;
  lfo2Bars?: number; lfo2Shape?: number; lfo2Restart?: number;
  lfo3Bars?: number; lfo3Shape?: number; lfo3Restart?: number;
  lfo4Bars?: number; lfo4Shape?: number; lfo4Restart?: number;
  env1Attack?: number; env1Decay?: number; env1On?: number;
  env2Attack?: number; env2Decay?: number; env2On?: number;
}

/** Pure label for a modulator feature given the current settings slice. */
export function modulatorLabel(feature: ModulatorFeature, s?: ModulatorSettingsSlice): string {
  if (!s) return MODULATOR_LABELS[feature];
  const shapeAt = (v: number | undefined, def: number) =>
    LFO_SHAPES[Math.max(0, Math.min(LFO_SHAPES.length - 1, Math.round(v ?? def)))];
  const restartAt = (v: number | undefined) =>
    LFO_TRIGGERS[Math.max(0, Math.min(LFO_TRIGGERS.length - 1, Math.round(v ?? 0)))];
  const envOnAt = (v: number | undefined) =>
    ENVELOPE_TRIGGERS[Math.max(0, Math.min(ENVELOPE_TRIGGERS.length - 1, Math.round(v ?? 0)))];
  switch (feature) {
    case 'lfo1': return lfoLabel('lfo1', { bars: nearestLfoBars(s.lfo1Bars ?? 8), shape: shapeAt(s.lfo1Shape, 0), restart: restartAt(s.lfo1Restart) });
    case 'lfo2': return lfoLabel('lfo2', { bars: nearestLfoBars(s.lfo2Bars ?? 2), shape: shapeAt(s.lfo2Shape, 0), restart: restartAt(s.lfo2Restart) });
    case 'lfo3': return lfoLabel('lfo3', { bars: nearestLfoBars(s.lfo3Bars ?? 1), shape: shapeAt(s.lfo3Shape, 1), restart: restartAt(s.lfo3Restart) });
    case 'lfo4': return lfoLabel('lfo4', { bars: nearestLfoBars(s.lfo4Bars ?? 0.25), shape: shapeAt(s.lfo4Shape, 3), restart: restartAt(s.lfo4Restart) });
    case 'env1': return envLabel('env1', { attack: s.env1Attack ?? 0.012, decay: s.env1Decay ?? 0.28, on: envOnAt(s.env1On) });
    case 'env2': return envLabel('env2', { attack: s.env2Attack ?? 0.09, decay: s.env2Decay ?? 1.6, on: envOnAt(s.env2On) });
  }
}

/** Subset of `AudioReading` read to trigger kick and snare onsets. */
export interface ModulatorReadingSlice {
  time?: number;
  onsets?: {
    kick?: { at: number | null; last?: number; strength?: number };
    snare?: { at: number | null; last?: number; strength?: number };
  };
}

/** Bars per cycle for each LFO; lfo4 steps once a beat instead. */
const BARS = { lfo1: 8, lfo2: 2, lfo3: 1 } as const;
/** Attack and decay in seconds at default settings. */
const ENVS = { env1: { a: 0.012, d: 0.28 }, env2: { a: 0.09, d: 1.6 } } as const;
/** With no tempo to hold onto, this is the one assumed. */
const FALLBACK_BPM = 120;

const SHAPE_SINE = 0;
const SHAPE_TRIANGLE = 1;
const SHAPE_RAMP = 2;
const SHAPE_STEPPED = 3;
const SHAPE_SMOOTH = 4;

const lfoIndex = (id: LfoId): number => (id === 'lfo1' ? 0 : id === 'lfo2' ? 1 : id === 'lfo3' ? 2 : 3);
const envIndex = (id: EnvelopeId): number => (id === 'env1' ? 0 : 1);
const shapeIndex = (s: LfoShape): number => {
  for (let i = 0; i < LFO_SHAPES.length; i++) if (LFO_SHAPES[i] === s) return i;
  return 0;
};
const triggerIndex = (t: LfoTrigger | undefined): number => {
  if (!t || t === 'none') return 0;
  for (let i = 1; i < LFO_TRIGGERS.length; i++) if (LFO_TRIGGERS[i] === t) return i;
  return 0;
};
const envTriggerIndex = (t: EnvelopeTrigger | undefined): number => {
  if (!t) return 0;
  for (let i = 0; i < ENVELOPE_TRIGGERS.length; i++) if (ENVELOPE_TRIGGERS[i] === t) return i;
  return 0;
};

export class Modulators {
  /** Phase 0..1 per LFO, advanced on wall-clock seconds against the tempo. */
  private readonly ph = new Float64Array(4);
  /** Seconds since each envelope was fired; -1 for one that never has been. */
  private readonly fired = new Float64Array([-1, -1]);
  private rand: () => number;
  private readonly lfoBars = new Float64Array([BARS.lfo1, BARS.lfo2, BARS.lfo3, 0.25]);
  private readonly lfoShape = new Uint8Array([SHAPE_SINE, SHAPE_SINE, SHAPE_TRIANGLE, SHAPE_STEPPED]);
  private readonly lfoRestart = new Uint8Array(4);
  private readonly rndFrom = new Float64Array([0.5, 0.5, 0.5, 0.5]);
  private readonly rndTo = new Float64Array([0.5, 0.5, 0.5, 0.5]);
  private readonly rndHeld = new Float64Array([0.5, 0.5, 0.5, 0.5]);
  private readonly rndSeeded = new Uint8Array(4);
  private readonly envA = new Float64Array([ENVS.env1.a, ENVS.env2.a]);
  private readonly envD = new Float64Array([ENVS.env1.d, ENVS.env2.d]);
  private readonly envOn = new Uint8Array(2);
  private readonly vel = new Float64Array([1, 1]);
  private hitKickAt: number | null = null;
  private hitSnareAt: number | null = null;

  /**
   * The stepped LFO's next value: the show's `plate.modulators` stream, so a
   * patch riding lfo4 steps through the same values on a render of the same
   * seed (lib/rng.ts). Injectable for a check, as it always was.
   */
  constructor(random: () => number = stream('plate.modulators').float) {
    this.rand = random;
  }

  /** Set an LFO's bar rate, waveform shape, and optional restart trigger, keeping its current phase fraction. */
  setLfo(id: LfoId, o: { bars: number; shape: LfoShape; restart?: LfoTrigger }): void {
    const i = lfoIndex(id);
    const s = shapeIndex(o.shape);
    this.lfoBars[i] = o.bars > 0 ? o.bars : 1;
    this.lfoShape[i] = s;
    this.lfoRestart[i] = triggerIndex(o.restart);
    if (s === SHAPE_SMOOTH && !this.rndSeeded[i]) {
      this.rndFrom[i] = 0.5;
      this.rndTo[i] = this.rand();
      this.rndSeeded[i] = 1;
    }
  }

  /** Set an envelope's attack time, decay time, and trigger source. */
  setEnvelope(id: EnvelopeId, o: { attack: number; decay: number; on?: EnvelopeTrigger }): void {
    const i = envIndex(id);
    this.envA[i] = Math.max(0.001, o.attack);
    this.envD[i] = Math.max(0.001, o.decay);
    this.envOn[i] = envTriggerIndex(o.on);
  }

  /**
   * Fire envelopes listening for `source` (and `'any'` when `source` is a note
   * or a pad, as on main; kick and snare only fire envelopes explicitly set to
   * them) and restart LFOs synced to `source`.
   */
  trigger(source: Exclude<EnvelopeTrigger, 'any'>, velocity = 1): void {
    const v = Math.max(0, Math.min(1, velocity));
    const src = source === 'kick' ? 1 : source === 'snare' ? 2 : source === 'note' ? 3 : 4;
    const alsoAny = src === 3 || src === 4;
    for (let i = 0; i < 2; i++) {
      const on = this.envOn[i];
      if (on === src || (alsoAny && on === 0)) {
        this.fired[i] = 0;
        this.vel[i] = v;
      }
    }
    for (let i = 0; i < 4; i++) {
      if (this.lfoRestart[i] === src) this.ph[i] = 0;
    }
  }

  /** Strike from a note or a pad (or both when unspecified). */
  strike(velocity = 1, source?: 'note' | 'pad'): void {
    if (source) {
      this.trigger(source, velocity);
    } else {
      this.trigger('note', velocity);
      this.trigger('pad', velocity);
    }
  }

  private syncLfo(i: number, rawBars: number | undefined, rawShape: number | undefined, rawRestart: number | undefined): void {
    const bars = rawBars !== undefined ? nearestLfoBars(rawBars) : this.lfoBars[i];
    const shape = rawShape !== undefined ? Math.max(0, Math.min(LFO_SHAPES.length - 1, Math.round(rawShape))) : this.lfoShape[i];
    const restart = rawRestart !== undefined ? Math.max(0, Math.min(LFO_TRIGGERS.length - 1, Math.round(rawRestart))) : this.lfoRestart[i];
    if (bars !== this.lfoBars[i] || shape !== this.lfoShape[i] || restart !== this.lfoRestart[i]) {
      this.lfoBars[i] = bars;
      this.lfoShape[i] = shape;
      this.lfoRestart[i] = restart;
      if (shape === SHAPE_SMOOTH && !this.rndSeeded[i]) {
        this.rndFrom[i] = 0.5;
        this.rndTo[i] = this.rand();
        this.rndSeeded[i] = 1;
      }
    }
  }

  private syncEnv(i: number, rawA: number | undefined, rawD: number | undefined, rawOn: number | undefined): void {
    const a = rawA !== undefined ? Math.max(0.001, Math.min(2, rawA)) : this.envA[i];
    const d = rawD !== undefined ? Math.max(0.01, Math.min(8, rawD)) : this.envD[i];
    const on = rawOn !== undefined ? Math.max(0, Math.min(ENVELOPE_TRIGGERS.length - 1, Math.round(rawOn))) : this.envOn[i];
    if (Math.abs(a - this.envA[i]) > 1e-6 || Math.abs(d - this.envD[i]) > 1e-6 || on !== this.envOn[i]) {
      this.envA[i] = a;
      this.envD[i] = d;
      this.envOn[i] = on;
    }
  }

  private sync(s: ModulatorSettingsSlice): void {
    this.syncLfo(0, s.lfo1Bars, s.lfo1Shape, s.lfo1Restart);
    this.syncLfo(1, s.lfo2Bars, s.lfo2Shape, s.lfo2Restart);
    this.syncLfo(2, s.lfo3Bars, s.lfo3Shape, s.lfo3Restart);
    this.syncLfo(3, s.lfo4Bars, s.lfo4Shape, s.lfo4Restart);
    this.syncEnv(0, s.env1Attack, s.env1Decay, s.env1On);
    this.syncEnv(1, s.env2Attack, s.env2Decay, s.env2On);
  }

  /** Advance by `dt` seconds at `bpm` (0 or absent for the fallback). */
  step(dt: number, bpm = 0, settings?: ModulatorSettingsSlice, heard?: ModulatorReadingSlice | null): void {
    if (settings) this.sync(settings);
    const onsets = heard?.onsets;
    if (onsets) {
      const heardTime = heard!.time;
      const kick = onsets.kick;
      if (kick && kick.at !== null && kick.at !== this.hitKickAt) {
        const stale = this.hitKickAt === null && heardTime !== undefined && kick.at < heardTime - 1;
        this.hitKickAt = kick.at;
        if (!stale) this.trigger('kick', kick.last ?? kick.strength ?? 1);
      }
      const snare = onsets.snare;
      if (snare && snare.at !== null && snare.at !== this.hitSnareAt) {
        const stale = this.hitSnareAt === null && heardTime !== undefined && snare.at < heardTime - 1;
        this.hitSnareAt = snare.at;
        if (!stale) this.trigger('snare', snare.last ?? snare.strength ?? 1);
      }
    }
    const step = Math.max(0, Math.min(0.25, dt));
    const beats = (bpm > 20 && bpm < 300 ? bpm : FALLBACK_BPM) / 60 * step;
    const bars = beats / 4;
    for (let i = 0; i < 4; i++) {
      const cfgBars = this.lfoBars[i];
      let n = this.ph[i] + bars / Math.max(0.0625, cfgBars);
      if (n >= 1) {
        const shape = this.lfoShape[i];
        while (n >= 1) {
          n -= 1;
          if (shape === SHAPE_STEPPED) {
            this.rndHeld[i] = this.rand();
          } else if (shape === SHAPE_SMOOTH) {
            this.rndFrom[i] = this.rndTo[i];
            this.rndTo[i] = this.rand();
          }
        }
      }
      this.ph[i] = n;
    }
    for (let i = 0; i < 2; i++) if (this.fired[i] >= 0) this.fired[i] += step;
  }

  /** Fire envelopes left on `'any'` — a note, a pad, a tap. `velocity` scales them. */
  fire(velocity = 1): void {
    const v = Math.max(0, Math.min(1, velocity));
    for (let i = 0; i < 2; i++) {
      if (this.envOn[i] === 0) {
        this.fired[i] = 0;
        this.vel[i] = v;
      }
    }
  }

  /** Every modulator's value, 0..1. */
  value(feature: ModulatorFeature): number {
    if (feature === 'lfo1' || feature === 'lfo2' || feature === 'lfo3' || feature === 'lfo4') {
      const i = lfoIndex(feature);
      const p = this.ph[i];
      const s = this.lfoShape[i];
      // Sine and triangle mapped to 0..1: the patch's own depth is what makes
      // a modulation bipolar, so a source that went negative here would be
      // bipolar twice and reach half as far in one direction.
      if (s === SHAPE_SINE) return 0.5 + 0.5 * Math.sin(p * Math.PI * 2);
      if (s === SHAPE_TRIANGLE) return 1 - Math.abs(p * 2 - 1);
      if (s === SHAPE_RAMP) return p;
      if (s === SHAPE_STEPPED) return this.rndHeld[i];
      if (s === SHAPE_SMOOTH) {
        const from = this.rndFrom[i];
        return from + (this.rndTo[i] - from) * (0.5 - 0.5 * Math.cos(Math.PI * p));
      }
    }
    if (feature === 'env1' || feature === 'env2') {
      const i = envIndex(feature);
      const t = this.fired[i];
      if (t < 0) return 0;
      const a = this.envA[i], d = this.envD[i];
      const v = this.vel[i];
      return (t < a ? t / a : Math.exp(-(t - a) / d)) * v;
    }
    return 0;
  }

  /** True while anything is worth reading — an envelope that has died is not. */
  get live(): boolean { return true; }

  reset(): void {
    this.ph.fill(0);
    this.fired.fill(-1);
    this.rndFrom.fill(0.5);
    this.rndTo.fill(0.5);
    this.rndHeld.fill(0.5);
    this.rndSeeded.fill(0);
    this.hitKickAt = null;
    this.hitSnareAt = null;
  }
}
