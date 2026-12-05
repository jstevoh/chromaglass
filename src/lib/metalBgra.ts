/**
 * The Metal projector's 8-bit copy of a frame drawn in another format
 * (PLAN 13-native-1f).
 *
 * What was reported: the Air's run of `npm run macshell` on 2026-12-04 (main
 * 8d56fd6d) opened the projector drawn by Metal, and the wall stayed empty:
 * "drawn  rgba16float", no size, 596 frames drawn, 0 sent, 0 taken, 0
 * presented. The projector had worked when it shipped (#1132, 600 of 600
 * frames on the wall, 2026-11-29 12:36 AM PST). Three hours later the HDR, P3
 * canvas shipped (#1141, PLAN 52-3): on a screen that reports headroom, as
 * the Air's own screen does to the native app, the stage's canvas is
 * `rgba16float` for its whole life, and only its tone mapping and colour space
 * change frame by frame. The Metal projector's copy (metalProjector.ts, `tap`)
 * reads the canvas's texture straight into a buffer and the wall takes BGRA
 * bytes, so #1141 put a guard there that refuses any other format rather than
 * send half floats as if they were bytes. The guard was right and the wall was
 * left with nothing: on the Air, every frame was refused.
 *
 * Why turning the half floats into bytes here is the right picture and not a
 * shortcut. While the Metal projector is open the show is being cast
 * (useCastSession's `hold`, which holds the frame SDR: `holdSdr('cast')`), so
 * the canvas is configured in sRGB's standard range: its values are the
 * 8-bit picture's own levels, stored in half floats, and whatever is above
 * white is clamped there by the browser, exactly as an 8-bit canvas clamps it.
 * Writing them into a `bgra8unorm` texture is that same clamp, done by the
 * GPU's float-to-unorm conversion, and it is what `halfPixels` (screenRange.ts)
 * does on the CPU for the stage's own read-back. Nothing is tone mapped here.
 * Carrying the half floats all the way to the wall, for a projector or a
 * screen that can show above white, is 13.8e's (the wall in half float and
 * P3), and needs the wall's IOSurfaces in `RGBA16Float`: twice the bytes a
 * frame through the scheme handler, which is why it is not done here first.
 *
 * Why a draw and not a copy: copyTextureToTexture between formats is refused
 * by WebGPU (the formats must match but for an -srgb suffix). The canvas is
 * made with TEXTURE_BINDING (gpu/stage.ts, for the flash probe), so a
 * full-screen triangle reads each texel with `textureLoad` (no sampler, no
 * filtering: one texel in, one texel out, no flip) into a pooled `bgra8unorm`
 * texture, and the copy into the mapped buffer reads that. One pass over a
 * 1440x805 frame; the copy and map that follow are what they were.
 */

const WGSL = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let c = textureLoad(src, vec2i(at.xy), 0);
  return vec4f(clamp(c.rgb, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

interface Converter { pipeline: GPURenderPipeline; target: GPUTexture | null; key: string }

const converters = new WeakMap<GPUDevice, Converter>();

function converterFor(device: GPUDevice): Converter {
  let c = converters.get(device);
  if (!c) {
    const module = device.createShaderModule({ label: 'metal-bgra', code: WGSL });
    const pipeline = device.createRenderPipeline({
      label: 'metal-bgra',
      layout: 'auto',
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: [{ format: 'bgra8unorm' }] },
      primitive: { topology: 'triangle-list' },
    });
    c = { pipeline, target: null, key: '' };
    converters.set(device, c);
  }
  return c;
}

/**
 * Encode, into `enc`, `src`'s picture as `bgra8unorm` at the same size, each
 * channel clamped to [0, 1] and opaque, and return the texture it is in (kept
 * and reused while the size holds, so the caller must copy out of it in the
 * same submit). `src` must have TEXTURE_BINDING and a float-readable format.
 */
export function encodeBgraCopy(device: GPUDevice, enc: GPUCommandEncoder, src: GPUTexture): GPUTexture {
  const c = converterFor(device);
  const key = `${src.width}x${src.height}`;
  if (!c.target || c.key !== key) {
    c.target?.destroy();
    c.target = device.createTexture({
      label: 'metal-bgra',
      size: [src.width, src.height],
      format: 'bgra8unorm',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    });
    c.key = key;
  }
  const bind = device.createBindGroup({ layout: c.pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: src.createView() }] });
  const pass = enc.beginRenderPass({ label: 'metal-bgra', colorAttachments: [{ view: c.target.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
  pass.setPipeline(c.pipeline);
  pass.setBindGroup(0, bind);
  pass.draw(3);
  pass.end();
  return c.target;
}
