/**
 * The page `npm run fxprep` asks its questions in (scripts/fxprep.mjs): the
 * lab's page, with the prepare lists the check reads and the passes it
 * makes by hand. They are here and not in lab-entry.ts because that file is
 * near its size limit and no other check wants them.
 */
import './lab-entry';
import { PipelineCache } from '../src/gpu/kit';
import { WebGPUPostChain, PICTURE_FORMAT } from '../src/gpu/post';
import { WebGPULivingMatterPass } from '../src/gpu/livingMatterPass';
import { WebGPUOpticsPass } from '../src/gpu/opticsPass';
import { WebGPUPourMapPass } from '../src/gpu/pourMapPass';
import { WebGPUFluid } from '../src/gpu/fluid';
import { WebGPUPlate } from '../src/gpu/plate';
import { openingOf } from '../src/gpu/opening';
import { WebGPUCartridgePass, BUILT_IN_LENSES, type CartridgeFrameInput } from '../src/gpu/cartridgePass';
import { CARTRIDGE_AUDIO_BINS, CARTRIDGE_MAX_PARAMS } from '../src/lib/cartridgeBridge';
import { wrapCartridgeWgsl } from '../src/gpu/wgsl/cartridge';
import { REBUILT_LENSES } from '../src/gpu/wgsl/lenses';

/*
  The lens pass asks for nothing when it is made: it asks when a frame hands
  it a lens, so the check has to draw one. These are that frame, as the
  painter fills it for a built-in lens (engine/frame/draw.ts: the source from
  the pass's own list, the revision 100000 and the lens's number), over two
  small pictures and no plate. `lensPick` says whether the lens picked is the
  one the pass drew with in that very frame: the pass goes on drawing the
  lens before while a new one compiles, so "it drew" alone would say yes for
  a lens that was not there yet. The pipeline it holds has to be the one the
  cache made under this lens's name, which the cache writes on it as its
  label. A pass that kept the first lens it was given and said "compiled" for
  each one after would otherwise read eleven of eleven.
*/
const lensPictures = (device: GPUDevice): GPUTexture[] => [0, 1].map(() => device.createTexture({
  label: 'fxprep lens picture', size: [64, 64], format: PICTURE_FORMAT,
  usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
}));
function lensPick(device: GPUDevice, pass: WebGPUCartridgePass, pictures: GPUTexture[], kind: number): boolean {
  const lens = BUILT_IN_LENSES[kind];
  const frame: CartridgeFrameInput = {
    revision: 100000 + kind, id: lens.id, wgsl: lens.wgsl, usesFeedback: lens.usesFeedback,
    time: 0, frame: 0, bpm: 120, beatPhase: 0, barPhase: 0, onset: 0, energy: 0, bass: 0, mid: 0, treble: 0, level: 0, hit: 0,
    gain: 1, speed: 1, lamp: 1, night: 0, mix: 1, physical: false,
    paletteRgb: new Float32Array(9), params: new Float32Array(CARTRIDGE_MAX_PARAMS),
    audioPixels: new Uint8Array(CARTRIDGE_AUDIO_BINS * 2 * 4), audioRevision: 1,
  };
  const encoder = device.createCommandEncoder({ label: 'fxprep lens frame' });
  const drew = pass.draw(encoder, pictures, 0, null, frame) !== 0;
  device.queue.submit([encoder.finish()]);
  const held = pass as unknown as { pipeline: GPURenderPipeline | null };
  return drew && held.pipeline?.label === `lens ${lens.id} ${PICTURE_FORMAT}`;
}
/*
  What a lens's pipeline is made of, read where the device is asked for it.
  The cache knows a render pipeline by name alone, so a list that built one
  lens's shader under another's name, or the lens turned the other way up,
  would be found by name and drawn: "there under its name" is not "its own
  shader". This stands between the cache and the device for the length of
  the lens lines and writes, for each pipeline labelled as a lens, whether
  its two stages are the module of that lens's own wrapped source (the
  cache keeps one module per source, so the same source is the same
  object), whether it is turned as the pass draws (`FLIP_Y` -1) and whether
  it writes the chain's picture format.
*/
interface LensMade { id: string; own: boolean; flip: number | undefined; format: string | undefined }
function lensWatch(device: GPUDevice): { made: LensMade[]; stop: () => void } {
  const made: LensMade[] = [];
  const cache = PipelineCache.for(device, 'cartridge');
  const real = device.createRenderPipelineAsync;
  device.createRenderPipelineAsync = function (desc: GPURenderPipelineDescriptor) {
    const lens = BUILT_IN_LENSES.find((l) => desc.label === `lens ${l.id} ${PICTURE_FORMAT}`);
    if (lens) {
      const module = cache.module(wrapCartridgeWgsl(lens.wgsl));
      const targets = [...(desc.fragment?.targets ?? [])];
      made.push({
        id: lens.id,
        own: desc.vertex.module === module && desc.fragment?.module === module,
        flip: (desc.vertex.constants as Record<string, number> | undefined)?.FLIP_Y,
        format: targets[0]?.format,
      });
    }
    return real.call(device, desc);
  };
  return { made, stop: () => { device.createRenderPipelineAsync = real; } };
}
const lensIds = BUILT_IN_LENSES.map((lens) => lens.id);
// Every lens rebuilt on real physics, and whether the list the painter and `prepare` both read holds it at its own type. A list that fell back to the formulas would be built ahead and drawn without a fault in any line above, as the old pictures.
const lensRebuilt = REBUILT_LENSES.flatMap((rebuilt, kind) => (rebuilt ? [{ id: rebuilt.lens.id, listed: BUILT_IN_LENSES[kind]?.wgsl === rebuilt.lens.wgsl }] : []));
/*
  A driver that falls over once while it builds a lens (the error WebGPU
  calls 'internal', PLAN 19ak-a9d), on a device of its own so the cache here
  starts empty and its memory of the failure spoils nothing after. The cache
  remembers a failure for the life of the page, so the lens comes only if the
  pass then asks the device itself. Frames every 20 ms until it is drawn, or
  four seconds.
*/
async function lensRefused(kind: number): Promise<{ refused: number; asks: number; frames: number; drew: boolean }> {
  const adapter = await navigator.gpu.requestAdapter();
  const device = await adapter!.requestDevice();
  const real = device.createRenderPipelineAsync.bind(device);
  const out = { refused: 0, asks: 0, frames: 0, drew: false };
  device.createRenderPipelineAsync = (desc: GPURenderPipelineDescriptor) => {
    out.asks++;
    if (out.refused > 0) return real(desc);
    out.refused++;
    return Promise.reject(new GPUPipelineError('the driver fell over', { reason: 'internal' }));
  };
  const pictures = lensPictures(device);
  const pass = new WebGPUCartridgePass(device, PICTURE_FORMAT);
  const held = pass as unknown as { pipeline: GPURenderPipeline | null };
  for (; out.frames < 200 && !out.drew; out.frames++) {
    lensPick(device, pass, pictures, kind);
    out.drew = !!held.pipeline;
    await new Promise((done) => setTimeout(done, 20));
  }
  pass.dispose();
  for (const t of pictures) t.destroy();
  device.destroy();
  return out;
}

(window as unknown as { fxPrep: unknown }).fxPrep = { PipelineCache, WebGPUPostChain, PICTURE_FORMAT, WebGPULivingMatterPass, WebGPUOpticsPass, WebGPUPourMapPass, WebGPUFluid, WebGPUPlate, openingOf, WebGPUCartridgePass, lensPictures, lensPick, lensWatch, lensIds, lensRebuilt, lensRefused };
