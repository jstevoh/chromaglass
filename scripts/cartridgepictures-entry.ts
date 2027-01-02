/**
 * The page `npm run cartridgepictures` runs in (scripts/cartridgepictures.mjs): the app's own cartridge pass
 * handed pictures made here, whose every pixel is known, and the app's own shelf, bridge and panel handed
 * picture and video files made here.
 *
 * The counted device, the plate and the base64 are the ones `npm run cartridgepasses` uses.
 *
 * Everything the feature adds is reached by name through `part()`, never by an import, so this page builds
 * both before and after it exists. What is missing then is said by the runner as owed, and not by esbuild.
 */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { BUILT_IN_LENSES, WebGPUCartridgePass, type CartridgeFrameInput } from '../src/gpu/cartridgePass';
import { wrapCartridgeWgsl } from '../src/gpu/wgsl/cartridge';
import * as bridge from '../src/lib/cartridgeBridge';
import * as shelf from '../src/app/cartridgeShelf';
import { makeWorkerPictures } from '../src/engine/workerPictures';
import * as pagePictures from '../src/components/plateWorkerPictures';
import { CartridgesPanel } from '../src/components/CartridgesPanel';
import { PhoneCartridges } from '../src/components/phone/PhoneCartridges';
import { base64, plateBytes, realDevice, watched, type Made } from './cartridgepasses-entry';

type Fn = (...a: unknown[]) => unknown;
/** A thing the feature adds to a module, or undefined before it does. */
const part = (module: object, name: string): Fn | undefined => (module as Record<string, unknown>)[name] as Fn | undefined;
const carryPictures = () => part(bridge, 'carryCartridgePictures');
const pickPicture = () => part(shelf, 'pickCartridgePicture');

// ── A picture drawn ──────────────────────────────────────────────────

/** A picture to hand the pass: `place` paints each pixel with where it is, `ends` its left half black and its right white, an array all of it one colour. */
export interface Painted { kind: 'bitmap' | 'pixels'; width: number; height: number; paint: 'place' | 'ends' | [number, number, number, number] }

export interface PictureStep {
  revision: number;
  wgsl: string;
  /** One entry for each place the cartridge asks for, null an empty one. Left out, it asks for none. */
  pictures?: Array<Painted | null> | null;
  passes?: Array<{ name: string; size: string }>;
  draws: number;
  /** Draw on for this many frames and count what they asked for. */
  settle?: number;
  /** In those frames the first place is a video: each one brings it a new picture of the same size. */
  video?: boolean;
  hurried?: boolean;
  /** One of the app's own looks takes over, which is built by another road (its pipeline is kept from look to look). */
  ownLook?: boolean;
}

export interface PictureResult {
  compiled: bridge.CartridgeReport | null;
  drew: boolean;
  after: { frames: number; drew: number };
  rgba: string;
  errors: string[];
  settled: Made & { uploads: number };
  /** The biggest textures the pass holds, as width x height, the ones of the pass's own small furniture left out. */
  held: string[];
  /** Whether the first place's own bitmap is still open. The pass reads it and does not close it: a pass made anew (the GPU lost and found again) reads it once more. */
  open: boolean;
  textures: number;
  shaders: string[];
  pipelineGroups: number[];
}

const W = 160; const H = 24;
const FORMAT: GPUTextureFormat = 'rgba8unorm';

function painted(p: Painted): Uint8ClampedArray<ArrayBuffer> {
  const px = new Uint8ClampedArray(p.width * p.height * 4);
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const end = x < p.width / 2 ? 0 : 255;
    px.set(p.paint === 'place' ? [x & 255, 255 - (y & 255), 200, 255] : p.paint === 'ends' ? [end, end, end, 255] : p.paint, (y * p.width + x) * 4);
  }
  return px;
}
/** The two carriages a picture reaches an engine by: a bitmap in this browser, its pixels as text in the Mac app. */
async function carried(p: Painted): Promise<Record<string, unknown>> {
  const px = painted(p);
  if (p.kind === 'pixels') return { kind: 'pixels', width: p.width, height: p.height, rgba: base64(new Uint8Array(px.buffer)) };
  return { kind: 'bitmap', width: p.width, height: p.height, bitmap: await realBitmap(new ImageData(px, p.width, p.height)) };
}

async function steps(list: PictureStep[]): Promise<{ results: PictureResult[]; afterDispose: number }> {
  const dev = await realDevice();
  const errors: string[] = [];
  const onErr = (e: GPUUncapturedErrorEvent) => { e.preventDefault(); errors.push(e.error.message); };
  dev.addEventListener('uncapturederror', onErr);
  const w = watched(dev);
  let uploads = 0;
  const queue = new Proxy(dev.queue, {
    get(target, key) {
      const v = Reflect.get(target, key, target) as unknown;
      if (typeof v !== 'function') return v;
      if (key === 'copyExternalImageToTexture' || key === 'writeTexture') return (...a: unknown[]) => { uploads += 1; return (v as Fn).apply(target, a); };
      return (v as Fn).bind(target);
    },
  });
  // How many groups each pipeline was made behind: one layout is shared by every cartridge without a feature, so its making says nothing of who uses it.
  const groupsOf = new Map<unknown, number>(); const pipelineGroups: number[] = [];
  const own: Record<string, Fn> = {
    createPipelineLayout: (d) => { const made = w.device.createPipelineLayout(d as GPUPipelineLayoutDescriptor); groupsOf.set(made, [...(d as GPUPipelineLayoutDescriptor).bindGroupLayouts].length); return made; },
    createRenderPipelineAsync: (d) => { pipelineGroups.push(groupsOf.get((d as GPURenderPipelineDescriptor).layout) ?? -1); return w.device.createRenderPipelineAsync(d as GPURenderPipelineDescriptor); },
    createRenderPipeline: (d) => { pipelineGroups.push(groupsOf.get((d as GPURenderPipelineDescriptor).layout) ?? -1); return w.device.createRenderPipeline(d as GPURenderPipelineDescriptor); },
  };
  const device = new Proxy(w.device, { get: (target, key) => (key === 'queue' ? queue : typeof key === 'string' && Object.hasOwn(own, key) ? own[key] : Reflect.get(target, key, target) as unknown) });
  const pass = new WebGPUCartridgePass(device, FORMAT);
  const results: PictureResult[] = [];
  // The shortest of them, since it is only there to take over and software compiles it.
  const ownLook = [...BUILT_IN_LENSES].sort((a, b) => a.wgsl.length - b.wgsl.length)[0].wgsl;
  const params = new Float32Array(64); const paletteRgb = new Float32Array(9).fill(0.5);
  const audioPixels = new Uint8Array(bridge.CARTRIDGE_AUDIO_BINS * 2 * 4);
  let n = 0; let seen = -1;
  let slots: Array<{ n: number; picture: unknown }> | null = null;
  for (const s of list) {
    const from = { shaders: w.shaders.length, errors: errors.length, pipelines: pipelineGroups.length };
    const fresh = s.revision !== seen;
    // As the bridge keeps them: new slots for a cartridge newly loaded, and a slot written in place, its number raised, for a pick while it plays.
    const made = s.pictures ? await Promise.all(s.pictures.map((p) => (p ? carried(p) : null))) : null;
    if (fresh) slots = made ? made.map((picture) => ({ n: picture ? ++n : 0, picture })) : (s.pictures as null | undefined) ?? null;
    else if (made && slots) made.forEach((picture, i) => { slots![i].n = ++n; slots![i].picture = picture; });
    const pair = [0, 1].map((i) => dev.createTexture({
      label: `picture ${i}`, size: [W, H], format: FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    }));
    dev.queue.writeTexture({ texture: pair[0] }, plateBytes(W, H), { bytesPerRow: W * 4 }, [W, H]);
    const frame = {
      revision: s.revision, id: `step-${s.revision}`, wgsl: s.ownLook ? ownLook : s.wgsl, usesFeedback: false, passes: s.passes, pictures: slots,
      time: 0, frame: 0, bpm: 0, beatPhase: 0, barPhase: 0, onset: 0, energy: 0, bass: 0, mid: 0, treble: 0, level: 0, hit: 0,
      gain: 1, speed: 1, lamp: 1, night: 0, mix: 1, physical: false, paletteRgb, params, audioPixels, audioRevision: 1,
    } as unknown as CartridgeFrameInput;
    const draw = (): number => {
      const enc = dev.createCommandEncoder();
      const out = pass.draw(enc, pair, 0, null, frame);
      dev.queue.submit([enc.finish()]);
      return out;
    };
    let compiled: bridge.CartridgeReport | null = null;
    if (fresh) {
      seen = s.revision;
      const off = bridge.onCartridgeReport((r) => { if (r.id === frame.id) compiled = r; });
      if (s.hurried) w.holdBack(s.wgsl);
      const until = performance.now() + 20_000;
      do { draw(); if (s.hurried) break; await new Promise((r) => setTimeout(r, 0)); } while (!compiled && performance.now() < until);
      off();
      if (!s.hurried && !compiled) throw new Error(`step ${s.revision}: no word of its shader in 20 seconds`);
      if (!s.hurried) await w.letIn();
    }
    if (s.hurried) { await dev.queue.onSubmittedWorkDone(); for (const t of pair) t.destroy(); continue; }
    const ok = compiled === null || (compiled as bridge.CartridgeReport).ok;
    const after = { frames: 0, drew: 0 };
    let out = 0;
    if (!ok) for (let i = 0; i < 3; i++) { after.frames += 1; out = draw(); after.drew += out; }
    else for (let i = 0; i < s.draws; i++) out = draw();
    const settled = { textures: 0, views: 0, groups: 0, buffers: 0, layouts: 0, modules: 0, pipelines: 0, uploads: 0 };
    if (ok && s.settle) {
      const first = s.pictures?.[0];
      // Each frame of the video is one grey darker than the last, so the last one drawn is known by its colour.
      const frames = s.video && first ? await Promise.all(Array.from({ length: s.settle }, (_, i) => carried({ ...first, paint: [100 - i, 100 - i, 100 - i, 255] }))) : [];
      const was = { ...w.made, uploads };
      for (let i = 0; i < s.settle; i++) { if (frames[i] && slots) { slots[0].n = ++n; slots[0].picture = frames[i]; } out = draw(); }
      const now: typeof settled = { ...w.made, uploads };
      for (const k of Object.keys(settled) as Array<keyof typeof settled>) settled[k] = now[k] - was[k];
    }
    let rgba = '';
    if (out === 1) {
      const row = Math.ceil((W * 4) / 256) * 256;
      const buf = dev.createBuffer({ size: row * H, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = dev.createCommandEncoder();
      enc.copyTextureToBuffer({ texture: pair[1] }, { buffer: buf, bytesPerRow: row }, [W, H]);
      dev.queue.submit([enc.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const src = new Uint8Array(buf.getMappedRange());
      const bytes = new Uint8Array(W * H * 4);
      for (let y = 0; y < H; y++) bytes.set(src.subarray(y * row, y * row + W * 4), y * W * 4);
      buf.unmap(); buf.destroy();
      rgba = base64(bytes);
    }
    await dev.queue.onSubmittedWorkDone();
    await new Promise((r) => setTimeout(r, 0));
    for (const t of pair) t.destroy();
    const alive = [...w.alive.values()];
    results.push({
      compiled, drew: out === 1, after, rgba, errors: errors.slice(from.errors), settled,
      // The noise is 256 square and the sound 256 by 2; no picture here has a side of 256.
      held: alive.filter((t) => t.width !== 256 && t.width * t.height > 1).map((t) => `${t.width}x${t.height}`).sort(),
      open: ((slots?.[0]?.picture as { bitmap?: ImageBitmap } | null | undefined)?.bitmap?.width ?? 0) > 0,
      textures: alive.length, shaders: w.shaders.slice(from.shaders), pipelineGroups: pipelineGroups.slice(from.pipelines),
    });
  }
  pass.dispose();
  dev.removeEventListener('uncapturederror', onErr);
  // One small noise is made for the card and shared by every pass on it (34a-rev-3), so it outlives the
  // pass that made it. That one is not counted as left behind. A second pass is made and let go first:
  // a noise of each pass's own would be two by then, and the second is counted.
  new WebGPUCartridgePass(device, FORMAT).dispose();
  const noise = [...w.alive.keys()].filter((t) => t.label === 'cartridge noise' && t.width === 256 && t.height === 256).length;
  return { results, afterDispose: w.alive.size - Math.min(1, noise) };
}

// ── A file picked ────────────────────────────────────────────────────

/** Every bitmap this page makes from here on, so what is never let go of is counted; and a gate to hold one back by. */
const bitmaps: ImageBitmap[] = [];
let gate: Promise<void> | null = null;
const realBitmap = window.createImageBitmap.bind(window);
window.createImageBitmap = (async (...a: Parameters<typeof createImageBitmap>) => {
  const b = await realBitmap(...a);
  bitmaps.push(b);
  if (gate) await gate;
  return b;
}) as typeof createImageBitmap;
/** A bitmap that was closed, or given to another thread, has no width left. */
const openBitmaps = () => bitmaps.filter((b) => b.width > 0).length;

/** What left the page while the files were handled. */
const sent: string[] = [];
for (const [on, name] of [[window, 'fetch'], [XMLHttpRequest.prototype, 'send'], [navigator, 'sendBeacon'], [WebSocket.prototype, 'send']] as Array<[object, string]>) {
  const real = (on as Record<string, Fn>)[name];
  (on as Record<string, Fn>)[name] = function spied(this: unknown, ...a: unknown[]) { sent.push(name); return real.apply(this, a); };
}

const canvasOf = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  return c;
};
const blobOf = (c: HTMLCanvasElement, type: string): Promise<Blob> => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error(`no ${type}`))), type, 1));
/** Red on its left half and blue on its right. */
const halves = (w: number, h: number) => canvasOf(w, h, (g) => { g.fillStyle = '#f00'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#00f'; g.fillRect(w / 2, 0, w / 2, h); });

/** A photo taken with the phone on its side: small, or as large as a phone takes one. The camera stores it lying down and writes in the file that it is to be turned a quarter. */
async function turnedPhoto(w: number, h: number): Promise<File> {
  const jpg = new Uint8Array(await (await blobOf(halves(w, h), 'image/jpeg')).arrayBuffer());
  const exif = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
  return new File([jpg.slice(0, 2), new Uint8Array(exif), jpg.slice(2)], 'phone.jpg', { type: 'image/jpeg' });
}
/**
 * A second of video, its grey changing as it goes so that every frame is a new one. It is a kept file which the runner
 * hands over, and not one recorded here: on a busy machine the browser's recorder wrote one frame of fourteen, or none.
 */
let clipBytes = '';
const FILES: Record<string, () => Promise<File>> = {
  poster: async () => new File([await blobOf(halves(300, 100), 'image/png')], 'my poster.png', { type: 'image/png' }),
  small: async () => new File([await blobOf(halves(64, 32), 'image/png')], 'small.png', { type: 'image/png' }),
  wide: async () => new File([await blobOf(halves(3000, 1000), 'image/png')], 'wide.png', { type: 'image/png' }),
  tall: async () => new File([await blobOf(halves(600, 2400), 'image/png')], 'tall.png', { type: 'image/png' }),
  turned: () => turnedPhoto(64, 32),
  turnedBig: () => turnedPhoto(3000, 1500),
  clip: async () => new File([Uint8Array.from(atob(clipBytes), (c) => c.charCodeAt(0))], 'clip.webm', { type: 'video/webm' }),
  // Each of these is refused. The SVG is a good one and would decode; the next says it is a PNG and is not; the last says it is a video.
  svg: async () => new File(['<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>'], 'logo.svg', { type: 'image/svg+xml' }),
  text: async () => new File(['just some words'], 'notes.png', { type: 'image/png' }),
  badclip: async () => new File(['just some words'], 'broken.mp4', { type: 'video/mp4' }),
  empty: async () => new File([], 'nothing.png', { type: 'image/png' }),
};

interface Slot { n: number; picture: { kind: string; bitmap?: ImageBitmap; width: number; height: number; rgba?: string } | null }
const slotsNow = (): Slot[] | null => (bridge.readLiveCartridgeState() as unknown as { pictures?: Slot[] | null }).pictures ?? null;
/** The slots as plain words: the picture's size in each, null for an empty one. */
const said = (): Array<string | null> | null => slotsNow()?.map((s) => (s.picture ? `${s.picture.width}x${s.picture.height}` : null)) ?? null;
interface Place { name: string; file: string | null; words: string | null }
/** A row's places, by the three things a place says; what else a row may carry is the builder's. Null where there is no such list. */
const placesOf = (id: string): Place[] | null => {
  const row = shelf.readCartridgeShelf().rows.find((r) => r.id === id) as unknown as { pictures?: Place[] } | undefined;
  return row?.pictures?.map(({ name, file, words }) => ({ name, file: file ?? null, words: words ?? null })) ?? null;
};
/** What the browser keeps for this page from one visit to the next, and what the tab keeps: where the dials stand is kept today, in the first of the two. */
const dialsKept = () => JSON.stringify(Object.entries(localStorage).sort());
const elseKept = async () => JSON.stringify([Object.entries(sessionStorage).sort(), (await indexedDB.databases()).map((d) => d.name).sort(), (await caches.keys()).sort(), document.cookie]);
/** As the page opens, before any file is picked. Taken later, a store that the first pick made would count as having been there. */
const elseBefore = elseKept();
const soon = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (is: () => boolean, ms = 4000): Promise<boolean> => { const end = performance.now() + ms; while (!is()) { if (performance.now() > end) return false; await soon(10); } return true; };
/** The colours of a picture's two ends along its longer side, as 'red' and 'blue' where they are. */
const ends = (p: Slot['picture']): string => {
  if (!p?.bitmap || p.bitmap.width === 0) return 'nothing';
  const b = p.bitmap; const g = canvasOf(b.width, b.height, (c) => c.drawImage(b, 0, 0)).getContext('2d')!;
  const at = (x: number, y: number) => { const [r, , l] = g.getImageData(x, y, 1, 1).data; return r > 200 && l < 60 ? 'red' : l > 200 && r < 60 ? 'blue' : 'neither'; };
  const q = (n: number, k: number) => Math.min(n - 1, Math.floor(n * k));
  return b.width >= b.height ? `left ${at(q(b.width, 0.2), q(b.height, 0.5))}, right ${at(q(b.width, 0.8), q(b.height, 0.5))}` : `top ${at(q(b.width, 0.5), q(b.height, 0.2))}, bottom ${at(q(b.width, 0.5), q(b.height, 0.8))}`;
};
const clearShelf = (): void => { shelf.stopCartridge(); for (const r of shelf.readCartridgeShelf().rows) if (!r.builtIn) shelf.removeCartridge(r.id); };
/** The engine says the shader compiled, as it would: a row is on once it has. */
const took = (id: string): void => bridge.hearCartridgeReport({ id, ok: true, error: '' });

const api = {
  steps,
  clip(b64: string): void { clipBytes = b64; },
  wrapped: (wgsl: string): string => wrapCartridgeWgsl(wgsl),

  /** Whether the two functions the files are picked and carried by are there at all. */
  there: () => ({ pick: !!pickPicture(), carry: !!carryPictures() }),

  /** Files picked one after another for a cartridge that is playing: what the frame is handed at the end, and what the row says. */
  async pick(text: string, id: string, which: string[]) {
    clearShelf();
    shelf.addCartridgeFile(text); shelf.playCartridge(id); took(id);
    let threw: string | null = null;
    for (const name of which) {
      const file = await FILES[name]();
      try { await pickPicture()!(id, 0, file); } catch (e) { threw = String(e); }
      await until(() => !!slotsNow()?.[0]?.picture, 800);
    }
    const row = placesOf(id)?.[0] ?? null;
    const out = { threw, slots: said(), ends: ends(slotsNow()?.[0]?.picture ?? null), row };
    clearShelf(); await soon(30);
    return { ...out, left: openBitmaps() };
  },

  /** A video picked: how its frames come while it plays, and that they stop with it, whichever way it goes. */
  async film(text: string, id: string, other: string, otherId: string) {
    clearShelf();
    const plays = HTMLMediaElement.prototype.play; const videos = new Set<HTMLMediaElement>();
    HTMLMediaElement.prototype.play = function spied(this: HTMLMediaElement) { videos.add(this); return plays.call(this); };
    // A file is given an address to be played from, and is held whole in memory until the address is given back.
    const give = URL.createObjectURL; const back = URL.revokeObjectURL; const addresses = new Set<string>();
    URL.createObjectURL = (o) => { const u = give.call(URL, o); addresses.add(u); return u; };
    URL.revokeObjectURL = (u) => { addresses.delete(u); back.call(URL, u); };
    const pick = pickPicture()!; const clip = await FILES.clip();
    const running = () => [...videos].filter((v) => !v.paused).length;
    const start = async () => { clearShelf(); shelf.addCartridgeFile(text); shelf.addCartridgeFile(other); shelf.playCartridge(id); took(id); await pick(id, 0, clip); await until(() => !!slotsNow()?.[0]?.picture && running() === 1); };
    try {
      await start();
      const size = said()?.[0] ?? null; const first = slotsNow()?.[0]?.n ?? 0;
      let most = 0; const began = performance.now();
      // Long enough for the clip to come round again, since it is a loop.
      while (performance.now() - began < 2200) { most = Math.max(most, openBitmaps()); await soon(40); }
      const more = (slotsNow()?.[0]?.n ?? 0) - first;
      const video = [...videos][0] as HTMLVideoElement | undefined;
      const how = video ? { muted: video.muted || video.volume === 0, loop: video.loop, played: !video.paused, inline: video.playsInline } : null;
      const row = placesOf(id)?.[0] ?? null;
      shelf.stopCartridge(); await soon(120);
      const made = bitmaps.length; await soon(400);
      const madeAfter = bitmaps.length - made; const left = openBitmaps();
      const ways: Record<string, number> = { stopped: running() };

      // Played again it starts again, with nothing picked anew.
      shelf.playCartridge(id); took(id);
      await until(() => !!slotsNow()?.[0]?.picture); const again = said()?.[0] ?? null;
      // A film in each place: both go on.
      await pick(id, 1, clip); await until(() => !!slotsNow()?.[1]?.picture);
      const was = slotsNow()!.map((s) => s.n); await soon(1000);
      const both = slotsNow()!.map((s, i) => s.n - was[i] >= 3);
      await pick(id, 1, null);

      // Taken off while it plays, and it does not come back; another picked over it, and it does not play on behind.
      await pick(id, 0, null); await soon(400); const off = said(); ways['taken off'] = running();
      await pick(id, 0, clip); await until(() => !!slotsNow()?.[0]?.picture && running() === 1);
      await pick(id, 0, await FILES.small()); await until(() => said()?.[0] === '64x32'); await soon(250); const over = said(); ways['replaced by a still'] = running();
      await start(); shelf.playCartridge(otherId); took(otherId); await soon(60); ways['another cartridge started'] = running();
      await start(); shelf.removeCartridge(id); await soon(60); ways['its cartridge removed'] = running();
      await start(); shelf.addCartridgeFile(text); await soon(60); ways['its file opened again'] = running();
      await start(); bridge.hearCartridgeReport({ id, ok: false, error: 'no' }); await soon(60); ways['its shader refused'] = running();
      clearShelf(); await soon(60);
      return { size, more, most, how, row, madeAfter, left, again, both, off, over, ways, addresses: addresses.size, leftAtLast: openBitmaps() };
    } finally { HTMLMediaElement.prototype.play = plays; URL.createObjectURL = give; URL.revokeObjectURL = back; clearShelf(); }
  },

  /** The way a pick goes to the engine, in the order a performer does it. */
  async carried(two: string, twoId: string, one: string, oneId: string, none: string, noneId: string) {
    clearShelf(); localStorage.clear(); sent.length = 0;
    const out: Record<string, unknown> = {};
    const asks: Array<Record<string, { pictures?: unknown }>> = [];
    const unAsk = bridge.carryCartridge((a) => asks.push(JSON.parse(JSON.stringify(a))));
    unAsk();
    shelf.addCartridgeFile(two); shelf.addCartridgeFile(one); shelf.addCartridgeFile(none);
    out.rows = placesOf(twoId); out.noneRow = placesOf(noneId) ?? [];
    const unAsks = bridge.carryCartridge((a) => asks.push(JSON.parse(JSON.stringify(a))));
    shelf.playCartridge(twoId);
    out.asked = asks.find((a) => 'play' in a)?.play.pictures ?? null;
    shelf.stopCartridge(); unAsks();
    const pick = pickPicture(); const carry = carryPictures();
    if (!pick || !carry) { clearShelf(); return out; }

    const dialsWere = dialsKept();
    // Picked before it plays: named on its row, and nothing held for it yet.
    await pick(twoId, 1, await FILES.poster()); await soon(30);
    out.picked = placesOf(twoId); out.heldBefore = openBitmaps();
    shelf.playCartridge(twoId); took(twoId);
    await until(() => !!slotsNow()?.[1]?.picture);
    out.playing = said();
    const was = slotsNow()?.[1]?.picture?.bitmap;

    // Another engine opens late. It is given pictures of its own, since a bitmap handed to a thread is gone from this one.
    const heard: Array<[number, string | null, string]> = [];
    let twice = false;
    const un = carry((place: number, p: Slot['picture']) => { heard.push([place, p ? `${p.width}x${p.height}` : null, p?.kind ?? '']); if (p?.bitmap) { twice ||= p.bitmap === was; p.bitmap.close(); } }) as () => void;
    await until(() => heard.some((h) => h[1] !== null)); await soon(30);
    out.late = heard.filter((h) => h[1] !== null); out.shared = twice;
    heard.length = 0;
    await pick(twoId, 0, await FILES.small()); await until(() => heard.length > 0); out.next = [...heard];
    heard.length = 0;
    await pick(twoId, 0, null); await until(() => heard.length > 0); await soon(30); out.cleared = [...heard]; out.clearedRow = placesOf(twoId)?.[0] ?? null;
    // And another beside it, a second window say: a bitmap goes to one thread only, so each is handed one of its own, open when it comes.
    const pair: Array<[string, boolean, ImageBitmap | undefined]> = [];
    const un2 = carry((_place: number, p: Slot['picture']) => { if (p) pair.push(['second', (p.bitmap?.width ?? 0) > 0, p.bitmap]); p?.bitmap?.close(); }) as () => void;
    await until(() => pair.length > 0); await soon(30); pair.length = 0;
    const un3 = carry((_place: number, p: Slot['picture']) => { if (p) pair.push(['third', (p.bitmap?.width ?? 0) > 0, p.bitmap]); p?.bitmap?.close(); }) as () => void;
    await until(() => pair.some((h) => h[0] === 'third')); await soon(30); pair.length = 0;
    await pick(twoId, 0, await FILES.small()); await until(() => new Set(pair.map((h) => h[0])).size === 2, 1500);
    out.pair = { open: pair.every((h) => h[1]), each: new Set(pair.map((h) => h[0])).size, own: new Set(pair.map((h) => h[2])).size === pair.length };
    await pick(twoId, 0, null); await soon(30);
    un(); un2(); un3();
    // The same, to the Mac app: no bitmap crosses to it, so a still goes as its pixels, and never more of them than a poured one.
    const mac: Array<[number, string | null, string, number]> = [];
    await pick(twoId, 1, await FILES.wide());
    const unMac = carry((place: number, p: Slot['picture']) => mac.push([place, p ? `${p.width}x${p.height}` : null, p?.kind ?? '', p?.rgba ? atob(p.rgba).length : 0]), 'pixels') as () => void;
    await until(() => mac.some((h) => h[1] !== null)); out.mac = mac.filter((h) => h[1] !== null);
    mac.length = 0;
    await pick(twoId, 1, await FILES.clip()); await soon(500);
    out.macVideo = mac.filter((h) => h[1] !== null); out.macLast = mac.at(-1)?.slice(0, 2) ?? null; out.macRow = placesOf(twoId)?.[1] ?? null;
    unMac();

    // With this page drawing again: taken off while it plays, and then stopped.
    await pick(twoId, 1, await FILES.poster()); await until(() => said()?.[1] === '300x100'); out.back = said();
    const gone = slotsNow()?.[1]?.picture?.bitmap;
    const n = slotsNow()?.[1]?.n ?? 0;
    await pick(twoId, 1, null); await until(() => said()?.[1] === null); out.off = said(); out.raised = (slotsNow()?.[1]?.n ?? 0) > n; out.offClosed = await until(() => gone?.width === 0, 500);
    await pick(twoId, 1, await FILES.poster()); await until(() => said()?.[1] === '300x100');

    // Two files picked one straight after the other, the first slower to open: the last one picked is the one drawn and named.
    let first = (): void => {}; gate = new Promise((ok) => { first = ok; });
    const slow = pick(twoId, 0, await FILES.poster()); await soon(40); gate = null;
    const quick = pick(twoId, 0, await FILES.small()); await soon(120); first(); await Promise.all([slow, quick]); await soon(60);
    out.raced = [said()?.[0] ?? null, placesOf(twoId)?.[0]?.file ?? null];

    // A picture still being made for one cartridge when another is started never gets into the other.
    shelf.stopCartridge(); await soon(30); out.stopped = openBitmaps();
    let open = (): void => {}; gate = new Promise((r) => { open = r; });
    shelf.playCartridge(twoId); took(twoId); await soon(60);
    shelf.playCartridge(oneId); took(oneId);
    open(); gate = null; await soon(120);
    out.crossed = said();
    shelf.playCartridge(noneId); took(noneId); await soon(30); out.afterNone = slotsNow();
    shelf.playCartridge(twoId); took(twoId); await until(() => said()?.[1] === '300x100'); out.again = said();
    const [then, now] = [dialsWere + await elseBefore, dialsKept() + await elseKept()]; out.kept = now === then ? 'nothing new' : now.slice(0, 300);
    clearShelf(); await soon(60);
    out.left = openBitmaps(); out.sent = [...sent];
    return out;
  },

  /** The engine's end, in a worker or the Mac app: the message its host hands it, and the slot the frame reads. */
  async arrives(): Promise<{ bitmap: unknown; pixels: unknown; gone: unknown; elsewhere: unknown; poured: number; closed: boolean }> {
    let poured = 0;
    const box = <T,>(current: T) => ({ current });
    const engine = makeWorkerPictures(
      { filmRef: box({ kind: 'none', frame: null }), pourFrameRef: box(null), markRef: box(null), videoPourReadsRef: box(0) } as unknown as Parameters<typeof makeWorkerPictures>[0],
      { injectImage: () => { poured += 1; }, loadMark: () => { poured += 1; } } as unknown as Parameters<typeof makeWorkerPictures>[1],
    );
    const hand = (place: number, picture: unknown) => { try { engine.picture({ type: 'picture', at: 0, use: 'cartridge', place, picture } as unknown as Parameters<typeof engine.picture>[0]); } catch { /* before the feature a null is not looked for */ } };
    bridge.applyCartridgeAsk({ play: { id: 'asks', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(1.0); }', params: [], mix: 1, usesFeedback: false, pictures: 2 } } as unknown as bridge.CartridgeAsk);
    const red: Painted = { kind: 'bitmap', width: 30, height: 20, paint: [255, 0, 0, 255] };
    hand(0, await carried(red)); const bitmap = said();
    hand(1, await carried({ ...red, kind: 'pixels', width: 12 })); const pixels = said();
    const held = slotsNow()?.[0]?.picture?.bitmap;
    hand(0, null); const gone = said();
    // A place the cartridge has not got: dropped, its bitmap let go, and nothing written past the end.
    const stray = await carried(red); hand(7, stray); const elsewhere = said();
    const closed = await until(() => held?.width === 0 && (stray.bitmap as ImageBitmap).width === 0, 500);
    bridge.applyCartridgeAsk({ stop: true });
    return { bitmap, pixels, gone, elsewhere, poured, closed };
  },

  /** The page's end of the same thread: what it posts to a worker, or to the Mac app, for a pick, and that it stops when the worker goes. */
  async posts(text: string, id: string, mac: boolean) {
    const send = part(pagePictures, 'sendCartridgePictures');
    if (!send) return null;
    clearShelf(); shelf.addCartridgeFile(text); shelf.playCartridge(id); took(id);
    const heard: unknown[] = [];
    const un = send((m: { type: string; use: string; place: number; picture: Slot['picture'] }, transfer?: unknown[]) => {
      const b = m.picture?.bitmap;
      heard.push([m.type, m.use, m.place, m.picture?.kind ?? null, !!b && !!transfer?.includes(b), transfer?.length ?? 0]);
      b?.close();
    }, mac) as () => void;
    const hear = async (place: number, file: File | null) => { heard.length = 0; await pickPicture()!(id, place, file); await until(() => heard.length > 0, 1500); await soon(30); return [...heard]; };
    const still = await hear(1, await FILES.small()); const off = await hear(1, null); const first = await hear(0, await FILES.small());
    un(); await soon(60); heard.length = 0;
    await pickPicture()!(id, 1, await FILES.small()); await soon(150);
    const after = heard.length;
    clearShelf(); await soon(30);
    return { still, off, first, after };
  },

  /** The desk's panel and the phone's card, with a cartridge that asks for two pictures on the shelf, for the runner to use. */
  show(text: string): void {
    clearShelf(); document.body.replaceChildren();
    for (const [id, what] of [['desk', CartridgesPanel], ['phone', PhoneCartridges]] as const) {
      const at = document.createElement('div'); at.id = id; document.body.append(at);
      createRoot(at).render(createElement(what as unknown as () => null));
    }
    shelf.addCartridgeFile(text);
  },
};

Object.assign(window, { cartridgePictures: api, labReady: true });
