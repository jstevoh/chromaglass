// Bundled into a page by scripts/lab.mjs for `npm run lensreal` (PLAN.md
// 34a-22): the lab, and the Physics Lens pass drawn after its plate as the
// app's post chain draws it (gpu/post.ts, cartridge), into half floats that
// are read back whole. Its own entry beside lab-entry.ts, as lab-chain.ts is,
// so the lab's entry stays the size it was.
import './lab-entry.ts';
import { WebGPUCartridgePass, type CartridgeFrameInput, type PlateFluidFields } from '../src/gpu/cartridgePass';
import { REBUILT_LENSES } from '../src/gpu/wgsl/lenses';
import { BUILTIN_PHYSICS_CARTRIDGES } from '../src/gpu/wgsl/physicsCartridges';
import { CARTRIDGE_AUDIO_BINS, CARTRIDGE_MAX_PARAMS } from '../src/lib/cartridgeBridge';
import * as oobleck from '../src/gpu/wgsl/lenses/oobleck';
import { DISH_METRES } from '../src/lib/turntable';
import { bands } from '../src/lib/optics';
import { SCHLIEREN_OPTICS } from '../src/gpu/wgsl/lenses/schlieren';
import { MICA_OPTICS } from '../src/gpu/wgsl/lenses/mica';
import { PEARLS_OPTICS } from '../src/gpu/wgsl/lenses/pearls';
import { ODD_OPTICS } from '../src/gpu/wgsl/lenses/oddViscosity';
import { OPAL_OPTICS } from '../src/gpu/wgsl/lenses/opal';
import { LENS_DYE_NAT, LENS_FLOW_UV, LENS_OIL_N, LENS_REST_M } from '../src/gpu/wgsl/lensSurface';
import { layPlate, type LaidPlate } from './lab-lay';
import type { VisualizerSettings } from '../src/types';

type Cam = Record<string, unknown>;
const lab = (window as unknown as {
  lab: {
    solver(): { device: GPUDevice };
    render(size: number, over: Partial<VisualizerSettings>, cam: Cam): Promise<unknown>;
    keptPlate(): { leadFields: PlateFluidFields } | undefined;
  };
}).lab;

/** One draw of the plate and the lens over it. */
interface LensDraw {
  /** The Lens Type (lib/physicsLens.ts). */
  kind: number;
  /** Draw the type's formula (wgsl/physicsCartridges.ts) even where it has been rebuilt: the check's control. */
  formula?: boolean;
  settings?: Partial<VisualizerSettings>;
  /** The lens's clock and frame count; the plate's own clock stays at 0. */
  time?: number;
  /** Every sound value the pass hands a lens (the beat, the onset, the bands, the level, the spectrum's picture), 0 to 1. */
  sound?: number;
  mix?: number;
  /** The lens's dials; its defaults when left out. */
  params?: number[];
  /** Draw the lab's own two-dial lens (below) in place of a lens type: a lens with no last frame, whose picture is its dials. */
  dials?: boolean;
  /** Draw the lab's clock lens (below): the control that a pair of draws changed the clock, the sound and the colours. */
  clock?: boolean;
  /** Draw the lab's waves lens (below): a cartridge of somebody's own that reads the shaken dish. */
  waves?: boolean;
  /** Draw the lab's noise cartridge (below): what a person's own shader finds in the noise's place. */
  noise?: boolean;
  /** Ask for a shader with a mistake in it, as a visitor's edit can be: the last good one goes on drawing, under this draw's dials. */
  broken?: boolean;
  lamp?: number;
  physical?: boolean;
  rotation?: number; zoom?: number; cx?: number; cy?: number;
  /** Whether the plate writes its surface for the lens; as the painter sets it (a rebuilt lens asks, a formula does not) when left out. */
  surface?: boolean;
  /** The dish has not been touched since this check's last draw: where the plate is also seen the same way, keep its picture and draw the lens alone. */
  again?: boolean;
  /** Fields put in place of the plate's own for this draw, null for one the solver does not carry. */
  fields?: Partial<PlateFluidFields>;
  /** Draw at once, without waiting for this lens's shader: the frame the app draws while a newly picked lens still compiles. */
  hurry?: boolean;
  /** With `hurry`: a number this page has not asked with before, which makes the lens's text one that was never built. A text built once is kept (PLAN 34a-rev-3) and drawn the moment it is asked for, so a repeated one has no frame before its shader. */
  fresh?: number;
  /** With `hurry`: hand the pass the new lens's dials as if its shader were already the one drawn, which is what the pass did before PLAN 34a-22. */
  stale?: boolean;
  /** The name the two pictures are kept under: `<as>.plate` and `<as>.lens`. */
  as: string;
}

let pass: WebGPUCartridgePass | null = null;
let owner: GPUDevice | null = null;
let pair: GPUTexture[] = [];
/** The plate laid by hand in place of the solver's fields, or null. */
let laid: ReturnType<typeof layPlate> | null = null;
/** What the plate's picture in hand was drawn with (`again` in a draw). */
let kept = '';
const shots = new Map<string, Float32Array>();
const sides = new Map<string, number>();

// A half float to a number, for reading the chain's picture format back.
const HALF = new Float32Array(65536);
for (let v = 0; v < 65536; v++) {
  const e = (v >> 10) & 31, m = v & 1023, s = v & 0x8000 ? -1 : 1;
  HALF[v] = e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
}

async function read(device: GPUDevice, tex: GPUTexture): Promise<Float32Array> {
  const size = tex.width, row = Math.ceil(size * 8 / 256) * 256;
  const buf = device.createBuffer({ size: row * size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [size, size]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const src = new Uint16Array(buf.getMappedRange());
  const out = new Float32Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let i = 0; i < size * 4; i++) out[y * size * 4 + i] = HALF[src[y * (row / 2) + i]];
  buf.unmap(); buf.destroy();
  return out;
}

const shot = (name: string) => {
  const s = shots.get(name);
  if (!s) throw new Error(`lensLab: no picture kept as ${name}`);
  return s;
};

/**
 * A lens that is nothing but its first two dials and the pixel's column. The
 * formulas all keep a last frame, so none draws the same picture twice, and
 * the check of which dials a frame is drawn with needs a lens that does.
 */
/** A lens with no last frame that reads the clock, the bass and the first colour: the control that a pair of draws did change all three. */
const CLOCK_LENS = { id: 'lab-clock', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(fract(U.time * 0.1), U.bass, U.col0.b, 1.0); }', usesFeedback: false, defaultParams: [] as number[] };
/** A lens with no last frame that shows the shaken dish's surface, a tenth of a millimetre from black to white, and whether it was told there is one. */
const WAVES_LENS = { id: 'lab-waves', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { let told = (u32(U.flags) & 4u) != 0u; return vec4f(vec2f(0.5 + 1e4 * sampleFaradayEta(fluidUv(uv))), select(0.0, 1.0, told), 1.0); }', usesFeedback: false, defaultParams: [] as number[] };
/** A person's own cartridge that reads the noise, whose place a rebuilt lens may borrow (`ownPlaces`, wgsl/physicsCartridges.ts). */
const NOISE_LENS = { id: 'lab-noise', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(textureSampleLevel(noiseTex, repeatSamp, uv * 3.0, 0.0).rgb, 1.0); }', usesFeedback: false, defaultParams: [] as number[] };
const DIALS_LENS = { id: 'lab-dials', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(param(0u), param(1u), uv.x, 1.0); }', usesFeedback: false, defaultParams: [0.5, 0.5] };

/** A lab made again (`lab.create`) is another device: nothing built on the last one can be used on it. Asked before a plate is laid as well as before a draw, or the first draw after a new lab would throw away the plate just laid for it. */
const labDevice = () => {
  const device = lab.solver().device;
  if (device !== owner) { owner = device; pass = null; pair = []; laid = null; kept = ''; }
  return device;
};

const api = {
  /** What the check's own arithmetic needs of the rebuilt lenses: which types are rebuilt, each one's own source, and the Oobleck pool's numbers. */
  lenses() {
    return {
      rebuilt: REBUILT_LENSES.map((l) => (l ? { id: l.lens.id, body: l.body, feedback: l.lens.usesFeedback, params: [...l.lens.defaultParams], detailOnly: !!l.lens.detailOnly } : null)),
      formulas: BUILTIN_PHYSICS_CARTRIDGES.map((c) => c.id),
      oobleck: {
        poolKs: oobleck.OOBLECK_POOL_KS, scatter: oobleck.OOBLECK_PIGMENT_SCATTER, absorb: oobleck.OOBLECK_PIGMENT_ABSORB,
        airDiffuse: oobleck.OOBLECK_AIR_DIFFUSE, lamp: { ...oobleck.OOBLECK_LAMP }, radiance: oobleck.OOBLECK_LAMP_RADIANCE,
        glossRough: oobleck.OOBLECK_GLOSS_ROUGH, dishM: DISH_METRES,
      },
      // What the laws of the five lenses that only read the solver are worked with (scripts/lensbyhand.mjs).
      five: {
        dishM: DISH_METRES, restM: LENS_REST_M, oilN: LENS_OIL_N, dyeNat: LENS_DYE_NAT, flowUv: LENS_FLOW_UV,
        schlieren: { ...SCHLIEREN_OPTICS }, mica: { ...MICA_OPTICS }, pearls: { ...PEARLS_OPTICS }, odd: { ...ODD_OPTICS }, opal: { ...OPAL_OPTICS },
        bands: { nm: [...bands(8).nm], rgb: bands(8).rgb.map((w) => [...w]) },
      },
    };
  },

  /** Lay a plate by hand (scripts/lab-lay.ts): every lens drawn after this reads its surface, flow and dye in place of the solver's, until `lay(null)`. The plate's own picture stays the lab's. */
  lay(plate: LaidPlate | null) {
    const device = labDevice();
    laid?.destroy();
    laid = plate ? layPlate(device, plate) : null;
  },

  /**
   * The lab's plate drawn into the chain's half floats as the app draws it
   * there, and the lens over it. Both pictures are kept in the page under
   * `as` (they are too big to hand a check whole) and read with `at`,
   * `diff`, `spot` and `picture`. Says whether the lens drawn was this
   * draw's own (`own`: false on a hurried frame whose shader is not built
   * yet) and what the device refused, if anything.
   */
  async draw(size: number, o: LensDraw) {
    const device = labDevice();
    if (pair.length === 0 || pair[0].width !== size) {
      for (const t of pair) t.destroy();
      pair = [0, 1].map(() => device.createTexture({
        size: [size, size], format: 'rgba16float',
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
      }));
    }
    pass ??= new WebGPUCartridgePass(device, 'rgba16float');
    const kind = o.kind;
    const rebuilt = o.formula || o.dials || o.clock || o.waves || o.noise ? null : REBUILT_LENSES[kind];
    const lens = o.noise ? NOISE_LENS : o.clock ? CLOCK_LENS : o.waves ? WAVES_LENS : o.dials ? DIALS_LENS : rebuilt?.lens ?? BUILTIN_PHYSICS_CARTRIDGES[kind];
    device.pushErrorScope('validation');
    const view = { rotation: o.rotation ?? 0, zoom: o.zoom ?? 1, cx: o.cx ?? 0.5, cy: o.cy ?? 0.5 }, surface = o.surface ?? !!rebuilt;
    const key = JSON.stringify([size, o.settings ?? {}, view, surface]);
    // The plate is by far the slowest part of a draw here. A check that says `again` has not touched the dish since its last draw, so the same plate seen the same way is the picture already in hand (the lens writes the other one of the pair).
    if (!o.again || key !== kept) {
      await lab.render(size, o.settings ?? {}, { keepPlate: true, flip: true, into: { texture: pair[0], format: 'rgba16float' }, lensSurface: surface, ...view, macroAmount: 0, bubbles: 0, time: 0 });
      kept = key;
    }
    const plate = lab.keptPlate();
    if (!plate) throw new Error('lensLab.draw: the lab kept no plate');
    const fields: PlateFluidFields = laid ? { ...plate.leadFields, vel: laid.vel, dye: laid.dye, surface: laid.surface, ...o.fields } : { ...plate.leadFields, ...o.fields };
    const sound = o.sound ?? 0;
    const params = new Float32Array(CARTRIDGE_MAX_PARAMS);
    (o.params ?? lens.defaultParams).forEach((v, i) => { params[i] = v; });
    const frame: CartridgeFrameInput = {
      // The painter's own numbering (engine/frame/draw.ts); a formula drawn where a rebuilt lens stands is another shader, so another revision.
      revision: 100000 + kind + (o.formula ? 1000 : 0) + (o.dials ? 5000 : 0) + (o.clock ? 7000 : 0) + (o.noise ? 8000 : 0) + (o.broken ? 9000 : 0) + (o.fresh ?? 0) * 20000, id: lens.id, wgsl: o.broken ? 'fn cartridge(uv: vec2f) -> vec4f { return nope; }' : o.fresh ? `${lens.wgsl}\n// never built before: ${o.fresh}` : lens.wgsl, usesFeedback: lens.usesFeedback,
      time: o.time ?? 0, frame: Math.round((o.time ?? 0) * 60), bpm: 120, beatPhase: sound * 7.3, barPhase: sound * 1.825,
      onset: sound, energy: sound, bass: sound, mid: sound, treble: sound, level: sound, hit: sound,
      gain: 1, speed: 1, lamp: o.lamp ?? 1, night: 0, mix: o.mix ?? 1, physical: !!o.physical,
      // The loud draw changes the colours too: the app fills them from the music's harmony.
      paletteRgb: new Float32Array(sound > 0 ? [0.1, 0.9, 0.4, 0.3, 0.1, 0.8, 0.9, 0.2, 0.1] : [1, 0.7, 0, 1, 0.24, 0.5, 0, 0.83, 0.78]),
      params, audioPixels: new Uint8Array(CARTRIDGE_AUDIO_BINS * 2 * 4).fill(Math.round(sound * 255)), audioRevision: Math.round(sound * 1000) + 1,
    };
    const inner = pass as unknown as { pipelineRevision: number; failedRevision: number };
    const run = () => {
      const enc = device.createCommandEncoder();
      const cur = pass!.draw(enc, pair, 0, fields, frame);
      device.queue.submit([enc.finish()]);
      return cur;
    };
    let cur = 0;
    if (o.hurry) {
      // Ask for the shader (the draw that starts its build draws the old one), then draw the very next frame.
      run();
      // The fault put back for one frame only: the true revision is restored before anything can wait on it.
      const truly = inner.pipelineRevision;
      if (o.stale) inner.pipelineRevision = frame.revision;
      cur = run();
      if (o.stale) inner.pipelineRevision = truly;
    } else {
      run();
      for (let i = 0; i < 1500 && inner.pipelineRevision !== frame.revision && inner.failedRevision !== frame.revision; i++) await new Promise((r) => setTimeout(r, 20));
      cur = run();
    }
    const own = inner.pipelineRevision === frame.revision && !o.stale;
    shots.set(`${o.as}.plate`, await read(device, pair[0]));
    shots.set(`${o.as}.lens`, await read(device, pair[cur]));
    sides.set(`${o.as}.plate`, size); sides.set(`${o.as}.lens`, size);
    const err = await device.popErrorScope();
    return { own, drawn: cur === 1, error: err ? err.message : null };
  },

  /** Wait until the pass has built the last shader it was asked for (after hurried draws). */
  async settle(kind: number, formula = false, dials = false, fresh = 0) {
    const inner = pass as unknown as { pipelineRevision: number };
    const want = 100000 + kind + (formula ? 1000 : 0) + (dials ? 5000 : 0) + fresh * 20000;
    for (let i = 0; i < 1500 && inner.pipelineRevision !== want; i++) await new Promise((r) => setTimeout(r, 20));
    return inner.pipelineRevision === want;
  },

  /** The kept picture's colour at each texel (column, row as the texture holds them: row 0 is uv.y 0). */
  at(name: string, pts: [number, number][]) {
    const s = shot(name), size = sides.get(name)!;
    return pts.map(([x, y]) => { const i = (y * size + x) * 4; return [s[i], s[i + 1], s[i + 2]]; });
  },

  /** A kept picture whole, its three channels as 32-bit floats in base64: for arithmetic that reads the plate between its texels. */
  plane(name: string) {
    const s = shot(name), px = new Float32Array(s.length / 4 * 3);
    for (let i = 0, o = 0; i < s.length; i += 4) { px[o++] = s[i]; px[o++] = s[i + 1]; px[o++] = s[i + 2]; }
    const b = new Uint8Array(px.buffer);
    let bin = '';
    for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(bin);
  },

  /** Forget the two pictures kept under a name. */
  drop(name: string) { for (const k of [`${name}.plate`, `${name}.lens`]) { shots.delete(k); sides.delete(k); } },

  /** The mean brightness, as light (decoded from a Classic picture), over a disc of texels. */
  disc(name: string, x: number, y: number, r: number) {
    const s = shot(name), size = sides.get(name)!;
    let sum = 0, n = 0;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if ((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 < r * r) { const k = (j * size + i) * 4; for (let c = 0; c < 3; c++) sum += Math.max(0, s[k + c]) ** 2.2 / 3; n++; }
    return sum / n;
  },

  /** How far two kept pictures differ: the largest difference in any channel of any texel, how many texels differ at all, and whether either holds a value that is not a number. */
  diff(a: string, b: string) {
    const p = shot(a), q = shot(b);
    if (p.length !== q.length) throw new Error(`lensLab.diff: ${a} and ${b} are not the same size`);
    let max = 0, count = 0, bad = 0;
    for (let i = 0; i < p.length; i += 4) {
      let d = 0;
      for (let c = 0; c < 3; c++) {
        if (!Number.isFinite(p[i + c]) || !Number.isFinite(q[i + c])) bad++;
        d = Math.max(d, Math.abs(p[i + c] - q[i + c]));
      }
      if (d > 0) count++;
      if (d > max) max = d;
    }
    return { max, count, bad, texels: p.length / 4 };
  },

  /**
   * Where a mark sits in a kept picture: the centroid of how far each texel
   * is from the picture's own ground (the median of its border), over the
   * texels that differ from it by more than a fifth of the largest such
   * difference. The same rule on the plate's picture and the lens's, so the
   * two answers compare.
   */
  spot(name: string) {
    const s = shot(name), size = sides.get(name)!;
    const lum = (i: number) => s[i] + s[i + 1] + s[i + 2];
    const edge: number[] = [];
    for (let k = 0; k < size; k++) edge.push(lum(k * 4), lum(((size - 1) * size + k) * 4), lum(k * size * 4), lum((k * size + size - 1) * 4));
    edge.sort((a, b) => a - b);
    const ground = edge[edge.length >> 1];
    let top = 0;
    for (let i = 0; i < s.length; i += 4) top = Math.max(top, Math.abs(lum(i) - ground));
    let w = 0, sx = 0, sy = 0, n = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const d = Math.abs(lum((y * size + x) * 4) - ground);
      if (d > top * 0.2) { w += d; sx += d * (x + 0.5); sy += d * (y + 0.5); n++; }
    }
    return { x: w ? sx / w : NaN, y: w ? sy / w : NaN, texels: n, ground, top };
  },

  /** The least and the most of each channel over the whole of a kept picture: one colour all over, or not. */
  range(name: string) {
    const s = shot(name), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < s.length; i++) { const c = i % 4; if (c < 3) { lo[c] = Math.min(lo[c], s[i]); hi[c] = Math.max(hi[c], s[i]); } }
    return { lo, hi };
  },

  /** The spread of a kept picture's brightness (the mean of its three channels): mean, least, most and standard deviation. */
  spread(name: string) {
    const s = shot(name);
    let sum = 0, sq = 0, lo = Infinity, hi = -Infinity;
    const n = s.length / 4;
    for (let i = 0; i < s.length; i += 4) {
      const v = (s[i] + s[i + 1] + s[i + 2]) / 3;
      sum += v; sq += v * v; lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    const mean = sum / n;
    return { mean, lo, hi, sd: Math.sqrt(Math.max(0, sq / n - mean * mean)) };
  },

  /** A kept picture as 8-bit RGBA in base64, upright (the chain's pictures are held flipped), for a person to look at. `light`: the picture is light, and is encoded. */
  picture(name: string, light = false) {
    const s = shot(name), size = sides.get(name)!;
    const px = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = ((size - 1 - y) * size + x) * 4, o = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) {
        const v = Math.max(0, Math.min(1, s[i + c]));
        px[o + c] = Math.round(255 * (light ? v ** (1 / 2.2) : v));
      }
      px[o + 3] = 255;
    }
    let bin = '';
    for (let i = 0; i < px.length; i += 0x8000) bin += String.fromCharCode(...px.subarray(i, i + 0x8000));
    return btoa(bin);
  },

  /**
   * The surface the plate handed the lens on the last draw, read back and
   * unpacked (wgsl/plateSurface.ts): the grid's side, whether its header
   * holds the tag's word, layer 0's cells at each asked place (cell column
   * and row), and over the whole layer the steepest slope, the slope's root
   * mean square and the height's range in metres. Null when it handed none.
   */
  async surface(cells: [number, number][] = []) {
    const src = laid?.surface ?? lab.keptPlate()?.leadFields.surface;
    if (!src) return null;
    const device = lab.solver().device;
    const buf = device.createBuffer({ size: src.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(src, 0, buf, 0, src.size);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const w = new Uint32Array(buf.getMappedRange().slice(0));
    buf.destroy();
    const n = w[1];
    const cell = (x: number, y: number) => {
      const k = (1 + y * n + x) * 4;
      const lo = (i: number) => HALF[w[k + i] & 0xffff], hi = (i: number) => HALF[w[k + i] >>> 16];
      return { sx: lo(0), sy: hi(0), height: lo(1), liquid: hi(1), film: lo(2), ior: hi(2) + 1.333, kappa: lo(3), oil: hi(3) };
    };
    let steep = 0, sq = 0, lo = Infinity, hi = -Infinity;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = cell(x, y), m = Math.hypot(c.sx, c.sy);
      steep = Math.max(steep, m); sq += m * m; lo = Math.min(lo, c.height); hi = Math.max(hi, c.height);
    }
    return { n, tag: w[0], cells: cells.map(([x, y]) => cell(x, y)), steep, rms: Math.sqrt(sq / (n * n)), lo, hi };
  },
};

(window as unknown as { lensLab: typeof api }).lensLab = api;
