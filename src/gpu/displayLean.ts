/**
 * The plate's display compiled for the look the show opens on, and the whole
 * display built behind it (PLAN.md 14v-12, the owner's "30 seconds to load
 * on mobile", 2026-11-14).
 *
 * What was measured. The display is one fragment shader of 255 kB of WGSL
 * that draws every look: the second plate, the bubbles, the lacing, the
 * lumia, the beads, the Ben-Day dots, the paper and its softbox, each behind
 * a test of one uniform (`if (U.lacing > 0.005)`). Every one of those
 * branches is compiled whether or not a look turns it on, and the opening
 * waits for that compile: on the lab's software WebGPU, where a compile is
 * all CPU as it is on a phone, `npm run openingtime` read the display at
 * 7.63 s of a 9.61 s opening (the other 66 pipelines ran beside it in the
 * other lanes), and on the owner's Mac cold it was 6.77 s of 15.48 s (PLAN
 * 46a-2). One compile of the same text with those tests fixed false took
 * 0.9 s against 4.6 to 5.4 s whole (`scratch`'s compile timer, 2026-11-14),
 * and none of them is most of it: each optional effect alone added 0.1 to
 * 0.34 s (the second plate 0.34, the bubbles 0.25, the lacing 0.24, the
 * lumia 0.23, the edge line 0.21, the ferrofluid 0.20 ...). So the cut is
 * not one effect taken out but every effect the opening look does not use.
 *
 * How, without a look changing by a byte. The lean display is the same text
 * with each test its look cannot reach (`displayMayMask`, from the look's
 * settings and its cords) written `false`, which WebGPU compiles out; the
 * whole display is the text untouched. Exact by construction: `false` and
 * `TEST` are the same value whenever TEST is false, and the frame draws with
 * the lean display only while every test it wrote `false` is false in that
 * draw's own uniforms (`displayNeeds`, read from the very bytes the GPU is
 * given, by the same text the shader tests). Otherwise it draws with the
 * whole one, which `WebGPUPlate.prepare` builds first behind the show.
 *
 * Only a test that stands alone as an operand is rewritten (after `(`, `= `,
 * `, `, `&& ` or `|| `; before `)`, `;`, `,`, ` &&` or ` ||`): inside
 * `U.gooey * U.postBlur > 0.01` the text `U.postBlur > 0.01` is not the
 * comparison it reads as, and rewriting it would have changed the sum.
 * `npm run leandisplay` says how many places each test was found in, and
 * fails a test found nowhere (renamed in the shader, so its gate is gone).
 */

import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import { PLATE_LAYOUT } from './wgsl/plateFields';
import { stripDeadWgsl } from './wgslStrip';

/**
 * One optional effect of the display: the uniform test the shader makes,
 * word for word, and the settings a look reaches it through.
 */
interface Gate {
  /** The shader's test, exactly as `wgsl/plate.ts` writes it. */
  test: string;
  /** Whether a look with these settings can turn it on, loosely: any setting above nothing, or a cord on it. */
  may: (s: Partial<VisualizerSettings>) => boolean;
  /** The settings whose cords can raise it from nothing. */
  corded: readonly (keyof VisualizerSettings)[];
}

const val = <K extends keyof VisualizerSettings>(s: Partial<VisualizerSettings>, k: K): VisualizerSettings[K] => (s[k] ?? DEFAULT_SETTINGS[k]) as VisualizerSettings[K];
const above = (k: keyof VisualizerSettings) => (s: Partial<VisualizerSettings>) => Number(val(s, k) ?? 0) > 0;

/*
  The list, costliest first by what each added alone to a compile of the
  display with every other effect out (software WebGPU, 2026-11-14). Effects
  a user can reach at any moment on any look stay in every lean display
  rather than miss their first seconds: the bubbles (any look can be blown
  into, 0.25 s). A mask is a whole number of up to 52 bits (see `maskHas`), so the
  ones nearly every look turns on are not gated, as there is nothing to gain on them: the moiré sheets'
  three tests (every look's sheets are named, the ink's amount is what turns
  them off), the hot-spot and the edge relief (on in 40 and 37 of 41 looks).
  Nor are those a look's view reaches rather than its settings (the second
  plate's zoom, the dark blend), the tests every look passes (`derivedOn`) or
  that pick between finishes (`finishInMain`, `ledMode`).
*/
const GATES: readonly Gate[] = [
  { test: 'U.layerCount > 1', may: (s) => Math.round(Number(val(s, 'layerCount') ?? 1)) > 1, corded: ['layerCount'] },
  { test: 'U.lacing > 0.005', may: above('lacing'), corded: ['lacing'] },
  { test: 'U.lumia > 0.001', may: above('lumia'), corded: ['lumia'] },
  { test: 'U.boundaryContrast > 0.005', may: above('boundaryContrast'), corded: ['boundaryContrast'] },
  { test: 'U.phaseAmount > 0.002', may: above('phaseAmount'), corded: ['phaseAmount'] },
  { test: 'U.ledPlatform != 0', may: (s) => !!val(s, 'ledPlatform'), corded: [] },
  { test: 'U.macroCells > 0.005', may: above('macroCells'), corded: ['macroCells'] },
  { test: 'U.beads > 0.001', may: above('beads'), corded: ['beads'] },
  { test: 'U.beadDrops > 0.001', may: above('beadDrops'), corded: ['beadDrops'] },
  { test: 'U.photo > 0.5', may: (s) => val(s, 'renderStyle') === 'photo', corded: [] },
  { test: 'U.dishSpread > 0.001', may: above('dishSpread'), corded: ['dishSpread'] },
  { test: 'U.gelWheel > 0.001', may: above('gelWheel'), corded: ['gelWheel'] },
  { test: 'U.lampWarmth > 0.001', may: above('lampWarmth'), corded: ['lampWarmth'] },
  { test: 'U.twoProjectors > 0.5', may: above('twoProjectors'), corded: ['twoProjectors'] },
  { test: 'U.phIndicator > 0.001', may: above('phIndicator'), corded: ['phIndicator'] },
  { test: 'U.benDay > 0.001', may: above('benDay'), corded: ['benDay'] },
  { test: 'U.thinFilm > 0.001', may: above('thinFilm'), corded: ['thinFilm'] },
  { test: 'U.droplets > 0.001', may: above('microDroplets'), corded: ['microDroplets'] },
  { test: 'U.kaleido >= 2.0', may: (s) => Math.round(Number(val(s, 'kaleidoscope') ?? 0)) >= 2, corded: ['kaleidoscope'] },
  { test: 'U.dish > 0.001', may: above('dishVignette'), corded: ['dishVignette'] },
  { test: 'U.lampGround > 0.001', may: (s) => val(s, 'renderStyle') !== 'photo' && above('lampGround')(s), corded: ['lampGround'] },
  { test: 'U.liesShow > 0.001', may: above('liesegang'), corded: ['liesegang'] },
  { test: 'U.spectral > 0.001', may: above('spectralOptics'), corded: ['spectralOptics'] },
  { test: 'U.bzShow > 0.001', may: above('bzReaction'), corded: ['bzReaction'] },
  { test: 'U.filmPhysics > 0.0', may: above('filmPhysics'), corded: ['filmPhysics'] },
  // Nothing alone, and 0.6 s together with the next four once the rest are out.
  { test: 'U.cells > 0.005', may: above('cells'), corded: ['cells'] },
  { test: 'U.granulation > 0.002', may: above('granulation'), corded: ['granulation'] },
  { test: 'U.grainOn > 0.5', may: above('granulation'), corded: ['granulation'] },
  { test: 'U.soapFilm > 0.001', may: above('soapFilm'), corded: ['soapFilm'] },
  { test: 'U.glow > 0.001', may: above('glow'), corded: ['glow'] },
  { test: 'U.faraday > 0.5', may: above('faradayHz'), corded: ['faradayHz'] },
  { test: 'U.macroLacing > 0.005', may: above('macroLacing'), corded: ['macroLacing'] },
  // 50e-6b, past the 32nd bit: the foam's own light (foamOver, 1.6 KB), the moiré sheets' call (moireSheet and
  // its pack of sheets, 2.6 KB) and the polarising sheets (polar, 2.1 KB). Each default is 0, and only the
  // looks that set them are kept their code.
  { test: 'U.foamOptics > 0.001', may: above('foamOptics'), corded: ['foamOptics'] },
  { test: 'U.moireAmount >= 0.001', may: above('moireAmount'), corded: ['moireAmount'] },
  { test: 'U.polariser > 0.0', may: above('polariser'), corded: ['polariser'] },
  // 50e-6d: the physical lens's surface height for the camera's aux target (cameraOn 2; 1 is the classic
  // lens, 0 no camera). Its two sites in layer1 and phaseChem were written "at most 1" with the camera's
  // body in the else, which this list cannot fold; they now test "above 1" first. The camera setting is the
  // superset (a classic lens is on too), which only keeps the branch in a look that did not need it.
  { test: 'U.cameraOn > 1', may: above('camera'), corded: ['camera'] },
  // 50e-6c: the particles' fold (foldRaw and its walk over the particle texture). Its one stand-alone test
  // was `U.particles > 0.001 || fine` in decodeFluidParts, which a false cannot fold while the closeup's fine
  // dye shares the branch; the fold now has its own `else if` beside fineRaw, and with this gate shut the
  // dead else-if goes and foldRaw with it. The default is 0: two of the owner's looks set particles.
  { test: 'U.particles > 0.001', may: above('particles'), corded: ['particles'] },
  // 14ag-11: the video on the spinning LED platform (`videoRing` and its frame read in `mixLamp`).
  // Shut, the three `U.filmRing != 0` sites fold `false`, dropping the ring branch and `videoRing`
  // (-817 B from every shipped look, since none sets `filmRing > 0`); `filmRing` is in `NOT_A_TARGET`
  // (`src/lib/sceneMap.ts`), like `ledPlatform`, so no cord can raise it.
  { test: 'U.filmRing != 0', may: above('filmRing'), corded: [] },
  // 47b-9: Dark Field (`fieldLight` and `darkWall` in `plateDarkField.ts`). Both sites were written
  // `<= 0.001` with early returns, which this list cannot fold; they now test `> 0.001` first, so
  // shutting this gate folds both to `false` and `wgslStrip.ts` drops their branches. Default is 0
  // (only Foam Light sets it), and `darkField` is a cordable target (`src/lib/midi.ts`).
  { test: 'U.darkField > 0.001', may: above('darkField'), corded: ['darkField'] },
  // 62-1: the black light (`blackLightOver` and its six bands, plateBlackLight.ts). Default 0; Glow Ink sets it.
  { test: 'U.uvLamp > 0.001', may: above('uvLamp'), corded: ['uvLamp'] },
  // 62-2: the fires' sum over the plate, and the black water in the dish (plateFireLight.ts). Default 0; Embers sets both.
  { test: 'U.fireLamp > 0.001', may: above('fireLamp'), corded: ['fireLamp'] },
  { test: 'U.edgeLamp > 0.001', may: above('edgeLamp'), corded: ['edgeLamp'] },
  // 62-5: the chemical clock's luminol light on the activator alone (plateClockGlow.ts). Default 0; Night Rings sets it.
  { test: 'U.clockGlow > 0.001', may: above('clockGlow'), corded: ['clockGlow'] },
  { test: 'U.inkWater > 0.001', may: above('inkWater'), corded: ['inkWater'] },
];

/** All of them on: the whole display. */
export const WHOLE_DISPLAY = 2 ** GATES.length - 1;

/*
  Masks are plain numbers, not 32-bit words. `1 << i` wraps at 32 (it is
  `1 << 32 === 1`), and the list stood at 32 gates, so the last gate that fit
  was the end of what this file could name, and 50e-6b's five more (foamOver,
  moireSheet, polar, foldRaw, the camera test) had nowhere to go. A double
  holds a whole number exactly up to 2^53, so a mask of up to 52 gates is
  still one number: it crosses the page boundary of the lab as JSON, names a
  pipeline with `toString(36)`, and keys the lean-text cache, exactly as it did,
  where a BigInt would have been none of those (JSON refuses it) and would have
  allocated on every draw in `displayNeeds`, which the frame calls per pass.
  The arithmetic is the bit arithmetic on two halves, a number below 2^32 and
  the rest, each half a 32-bit word the `&` operators handle. Nothing here
  allocates.
*/
const word32 = 2 ** 32;
if (GATES.length > 52) throw new Error(`displayLean: ${GATES.length} gates; a mask is a number, exact to 52 bits`);

/** The mask with only gate `i` in it. */
export const gateBit = (i: number): number => 2 ** i;
/** Whether `mask` holds gate `i`. */
export const maskHas = (mask: number, i: number): boolean => Math.floor(mask / 2 ** i) % 2 === 1;
/** `a` with every gate of `b` taken out (`a & ~b`, over more than 32 bits). */
export const maskMinus = (a: number, b: number): number =>
  (((a % word32) & ~(b % word32)) >>> 0) + (Math.floor(a / word32) & ~Math.floor(b / word32)) * word32;

/** Each test read as the CPU reads it: which uniform, which component, how compared. */
interface Read { word: number; int: boolean; op: '>' | '>=' | '!='; than: number }
const READS: readonly Read[] = GATES.map(({ test }) => {
  const m = /^U\.([a-zA-Z0-9_]+)(?:\.([xyzw]))? (>=|>|!=) ([0-9.]+)$/.exec(test);
  if (!m) throw new Error(`displayLean: cannot read the test ${test}`);
  const f = PLATE_LAYOUT.byName.get(m[1]);
  if (!f) throw new Error(`displayLean: no uniform ${m[1]}`);
  const comp = m[2] ? 'xyzw'.indexOf(m[2]) : 0;
  // Compared in single precision, as the GPU compares them: a value on the
  // threshold itself reads the same either side.
  return { word: f.offset / 4 + comp, int: f.type === 'i32' || f.type === 'u32', op: m[3] as Read['op'], than: Math.fround(Number(m[4])) };
});

/**
 * The display's text for a lean display: every stand-alone use of a test the
 * mask leaves out written as `false`. The whole display is the text as it
 * is, untouched, so a returning visitor's compiled whole display is still
 * the browser's after this file shipped.
 *
 * Written out, not set by an override. The first version wrapped each test
 * as `(CG_X && TEST)` with `CG_X` a pipeline constant, one module for every
 * lean display; the compile of it with every gate off took 4.0 to 4.6 s on
 * software WebGPU, against 0.9 s with the same tests written `false`
 * (2026-11-14): `false && TEST` is not a constant expression in WGSL, so the
 * branch it guards was still compiled, only never taken. `false` is, and the
 * compiler drops the branch.
 */
export function leanDisplayWgsl(code: string, mask: number): string {
  if (mask === WHOLE_DISPLAY) return code;
  const key = `${mask}\n${code.length}`;
  const hit = leanTexts.get(key);
  if (hit && hit.from === code) return hit.text;
  // The `false`s written, then what they leave unreachable taken out of the
  // text the compiler reads (PLAN 50e-3, `wgslStrip.ts`): the branches were
  // compiled out already, but the browser still parsed and checked them,
  // 99.8% of the whole display's bytes in every lean one.
  const text = stripDeadWgsl(leanDisplayWgslCounted(code, mask).code);
  leanTexts.set(key, { from: code, text });
  return text;
}

/*
  Each lean text made once a mask: the recipe is asked for its text by the
  pipeline cache, by `layoutFromWgsl` and by the vertex and fragment stages,
  and the strip reads the whole display's 377 KB each time (about 10 ms).
*/
const leanTexts = new Map<string, { from: string; text: string }>();

/** The same, with how many places each test left out was written `false` (`npm run leandisplay`). */
export function leanDisplayWgslCounted(code: string, mask: number): { code: string; found: { test: string; places: number }[] } {
  let out = code;
  const found = GATES.map(({ test }, i) => {
    if (maskHas(mask, i)) return { test, places: 0 };
    const esc = test.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let places = 0;
    out = out.replace(new RegExp(`(\\(|= |, |&& |\\|\\| )${esc}(?=\\)|;|,| &&| \\|\\|)`, 'g'), (_m, before: string) => {
      places++;
      return `${before}false`;
    });
    return { test, places };
  });
  return { code: out, found };
}

/** The gates a look with these settings can reach in its first seconds: the lean display keeps these. */
export function displayMayMask(s: Partial<VisualizerSettings>): number {
  const cords = new Set<string>();
  for (const m of s.sceneMappings ?? []) if (m && m.depth !== 0 && typeof m.setting === 'string') cords.add(m.setting);
  let mask = 0;
  for (let i = 0; i < GATES.length; i++) {
    const g = GATES[i];
    if (g.may(s) || g.corded.some((k) => cords.has(k))) mask += gateBit(i);
  }
  return mask;
}

const views = new WeakMap<ArrayBuffer, { f: Float32Array; i: Int32Array }>();

/**
 * The gates this draw's uniforms turn on, read from the bytes the GPU is
 * given (`UniformPack.bytes`). The views onto a pack's bytes are made once.
 */
export function displayNeeds(bytes: ArrayBuffer): number {
  let v = views.get(bytes);
  if (!v) { v = { f: new Float32Array(bytes), i: new Int32Array(bytes) }; views.set(bytes, v); }
  let mask = 0;
  for (let k = 0; k < READS.length; k++) {
    const r = READS[k];
    const x = r.int ? v.i[r.word] : v.f[r.word];
    if (r.op === '>' ? x > r.than : r.op === '>=' ? x >= r.than : x !== r.than) mask += gateBit(k);
  }
  return mask;
}

/** Whether a display built for `mask` draws a frame needing `needs` exactly. */
export const leanCovers = (mask: number, needs: number): boolean =>
  ((needs % word32) & ~(mask % word32)) === 0 && (Math.floor(needs / word32) & ~Math.floor(mask / word32)) === 0;

/** `a` with every gate of `b` added (`a | b`, over more than 32 bits). */
export const maskOr = (a: number, b: number): number =>
  (((a % word32) | (b % word32)) >>> 0) + (Math.floor(a / word32) | Math.floor(b / word32)) * word32;

/*
  A renderer that cannot build the whole display (PLAN 19ak-a9b).

  What was reported: in a cloud session, on software WebGPU, the GPU process
  ended with signal 11 some twenty seconds after a lens look was turned on,
  with any lens shader, on the desk and the phone, and the page saw its
  device lost ("A valid external Instance reference no longer exists"). It
  was put down to the lens's own pass.

  What was measured: it is the whole display, and nothing about the lens.
  With the lens's module and pipeline never made the process still ended;
  film stock alone ended it; so did `?lean=0` with no effect on, and `npm run
  leandisplay` in the lab. SwiftShader compiles a draw's pixel program on the
  first draw that uses it, with a small JIT (Subzero) that allows one program
  524,288 bytes of stack. A debugger on the GPU process, stopped where that
  limit is tested, read 634,392 bytes for the whole display and 274,104 for
  Classic's lean one. Past the limit the JIT records "Stack size limit
  exceeded", the renderer does not look, and the draw calls a program whose
  address is zero. The whole display went over on 2026-12-23 (a bisect of the
  lab's check: the wide blur's texel-dense Gaussian, #2002) and has grown
  since, so taking that blur out again no longer brings it under.

  Why this and not a smaller whole display: every effect added to the plate
  is added to the whole display, so a diet holds only until the next one,
  and the limit is the renderer's to move, not ours. A lean display is the
  same picture wherever its gates cover the draw (`npm run leandisplay`
  holds that on a real GPU), so on this renderer the plate asks for a lean
  display wide enough for the draw instead (`plate.ts`, `widerLean`), and
  the whole one is never drawn. Real GPUs compile the whole display with
  their own compilers and are left exactly as they were.

  Read from the device itself (`adapterInfo`, which a device has carried
  since Chrome 131), so the app's engine, the worker's and the lab answer
  alike and nothing is passed between domains. A browser without it says
  no, which is today's behaviour.
*/
const tooBig = new WeakMap<GPUDevice, boolean>();
/** Whether this device's compiler cannot build the whole display: SwiftShader, as measured above. */
export function wholeDisplayTooBig(device: GPUDevice): boolean {
  let b = tooBig.get(device);
  if (b === undefined) {
    const info = (device as { adapterInfo?: { architecture?: string } }).adapterInfo;
    b = /swiftshader/i.test(info?.architecture ?? '');
    tooBig.set(device, b);
  }
  return b;
}

/** The gates, by their tests, for a harness to print. */
export const displayGateTests = (): string[] => GATES.map((g) => g.test);
