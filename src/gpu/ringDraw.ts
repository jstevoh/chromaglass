/**
 * The Vortex Rings look's rings drawn as light over the plate (PLAN 56-1b).
 *
 * Rendering reads, physics writes: the rings are the filament model's
 * (lib/vortexFilaments.ts, stepped by sim/vortexRingsLayer.ts), handed over
 * a frame at a time as a list of segments on the plate, each with its light
 * already worked out (Spin Light × the core's spin^0.4, the fade, a depth
 * cue). This only puts that light on the picture.
 *
 * Why its own pass, after the plate's display, and not a 2D canvas over the
 * page: Record, the wall, the stream, NDI and the TVs all take the plate's
 * own picture (frameTaps.ts), so anything drawn over the page would be
 * missing from every one of them. Drawn here, into the same target the
 * plate drew into, before the camera, the effects and the film stock, the
 * rings are photographed with the dye, as a lit ring in a tank would be.
 * And not inside the display shader: every pixel testing every segment is
 * 440 tests a pixel, a few billion a frame at 4K; a segment drawn as its own
 * narrow quad costs only the pixels it lights.
 *
 * Each segment is a quad along it, widened by six of its half widths, lit
 * as a Gaussian across it (the core) with a quarter as bright and three
 * times as wide beside it (the glow round a bright thin line, the eye's and
 * the lens's spread), added onto the picture. Segments butt end to end
 * (no caps), so a joint is not drawn twice and the line has no beads.
 *
 * The plate's own place on the screen is the display's `uvToFluid`
 * (wgsl/plate/lighting.ts) run backwards: the zoom, the view's middle and
 * the front plate's turn, read from the plate's uniforms each frame, so a
 * ring's crossing of the sheet lands on the dye it lays.
 */
import { layoutFromWgsl, type PipelineCache, type RenderRecipe } from './kit';

/** The most segments a frame draws: two rings at their most points (MAX_POINTS in lib/vortexFilaments.ts). */
export const RING_MAX_SEGMENTS = 2 * 220;
/** Floats a segment takes: (ax, ay, bx, by), (r, g, b, half width), all on the plate. */
export const RING_SEGMENT_FLOATS = 8;

export const RING_DRAW_WGSL = /* wgsl */ `
override FLIP_Y: f32 = 1.0;
struct RingU { res: vec2f, cen: vec2f, zoom: f32, turn: f32, pad0: f32, pad1: f32 };
@group(0) @binding(0) var<uniform> R: RingU;
@group(0) @binding(1) var<storage, read> segs: array<vec4f>;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) across: f32,
  @location(1) colour: vec3f,
};

// A plate point to the screen's pixels: uvToFluid backwards.
fn toPx(f: vec2f) -> vec2f {
  var p = (f - R.cen) * (1.5 * max(R.res.x, R.res.y) * R.zoom);
  let c = cos(R.turn);
  let s = sin(R.turn);
  p = vec2f(c * p.x - s * p.y, s * p.x + c * p.y);
  return p + 0.5 * R.res;
}

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VsOut {
  let a = segs[ii * 2u];
  let b = segs[ii * 2u + 1u];
  let pa = toPx(a.xy);
  let pb = toPx(a.zw);
  let pxPerPlate = 1.5 * max(R.res.x, R.res.y) * R.zoom;
  // At least a pixel and a bit, so a thin core still reads as a line.
  let w = max(1.2, b.w * pxPerPlate);
  var d = pb - pa;
  let len = length(d);
  d = select(vec2f(1.0, 0.0), d / max(len, 1e-6), len > 1e-6);
  let nrm = vec2f(-d.y, d.x);
  // Two triangles: along 0 or 1, across -1 or +1.
  var along = array<f32, 6>(0.0, 1.0, 0.0, 0.0, 1.0, 1.0);
  var side = array<f32, 6>(-1.0, -1.0, 1.0, 1.0, -1.0, 1.0);
  let ext = 6.0 * side[vi];
  let px = mix(pa, pb, along[vi]) + nrm * (ext * w);
  let uv = px / R.res;
  var out: VsOut;
  out.pos = vec4f(uv.x * 2.0 - 1.0, (uv.y * 2.0 - 1.0) * FLIP_Y, 0.0, 1.0);
  out.across = ext;
  out.colour = b.xyz;
  return out;
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let x = in.across;
  let light = exp(-x * x) + 0.25 * exp(-x * x / 9.0);
  return vec4f(in.colour * light, 0.0);
}
`;

function ringDrawName(format: GPUTextureFormat, toTexture: boolean): string {
  return `ring draw ${format}${toTexture ? ' flipped' : ''}`;
}

function ringDrawRecipe(device: GPUDevice, format: GPUTextureFormat, toTexture: boolean): RenderRecipe {
  return (module) => {
    const m = module(RING_DRAW_WGSL);
    const constants = toTexture ? { FLIP_Y: -1 } : undefined;
    return {
      layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, RING_DRAW_WGSL, 'ring draw', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT)] }),
      vertex: { module: m, entryPoint: 'vs', constants },
      fragment: {
        module: m, entryPoint: 'fs', constants,
        // Light added onto the picture; its alpha left as the plate wrote it.
        targets: [{ format, blend: { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } } }],
      },
      primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
    };
  };
}

/**
 * The buffers a plate draws rings from, made the first time it draws one and
 * kept for its life: keyed by its pipeline cache, which is the plate's own,
 * so they go with the plate's disposer (`track`) and a new plate makes its own.
 */
interface RingState { args: GPUBuffer; list: GPUBuffer; argData: Float32Array; groups: Map<GPURenderPipeline, GPUBindGroup> }
const states = new WeakMap<PipelineCache, RingState>();

/**
 * Draw `count` segments of `list` (RING_SEGMENT_FLOATS each, on the plate)
 * added onto `target`, placed as the plate places itself: `view` is the
 * plate's own camera (the view's middle, its zoom, the front plate's turn).
 * Nothing when there are none or the pipeline is not built yet.
 */
export function drawRings(
  device: GPUDevice,
  pipelines: PipelineCache,
  encoder: GPUCommandEncoder,
  target: GPUTextureView,
  size: { width: number; height: number },
  toTexture: boolean,
  format: GPUTextureFormat,
  list: Float32Array,
  count: number,
  view: { cx: number; cy: number; zoom: number; turn: number },
  track: (b: GPUBuffer) => GPUBuffer,
): void {
  const n = Math.min(count, RING_MAX_SEGMENTS);
  if (n <= 0) return;
  const pipe = pipelines.renderPipeline(ringDrawName(format, toTexture), ringDrawRecipe(device, format, toTexture));
  if (!pipe) return;
  let s = states.get(pipelines);
  if (!s) {
    s = {
      args: track(device.createBuffer({ label: 'ring draw args', size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })),
      list: track(device.createBuffer({ label: 'ring segments', size: RING_MAX_SEGMENTS * RING_SEGMENT_FLOATS * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })),
      argData: new Float32Array(8),
      groups: new Map(),
    };
    states.set(pipelines, s);
  }
  s.argData[0] = size.width; s.argData[1] = size.height;
  s.argData[2] = view.cx; s.argData[3] = view.cy; s.argData[4] = view.zoom; s.argData[5] = view.turn;
  device.queue.writeBuffer(s.args, 0, s.argData);
  device.queue.writeBuffer(s.list, 0, list.buffer, list.byteOffset, n * RING_SEGMENT_FLOATS * 4);
  let group = s.groups.get(pipe);
  if (!group) {
    group = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: s.args } }, { binding: 1, resource: { buffer: s.list } }] });
    s.groups.set(pipe, group);
  }
  const pass = encoder.beginRenderPass({ label: 'rings', colorAttachments: [{ view: target, loadOp: 'load', storeOp: 'store' }] });
  pass.setPipeline(pipe);
  pass.setBindGroup(0, group);
  pass.draw(6, n);
  pass.end();
}
