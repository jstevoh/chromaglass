// Bundled into a page by scripts/lab.mjs for `npm run ndigrab`: the GPU read
// NDI® Out takes the frame by (gpu/padGrab.ts, PLAN 13.3-9), on a frame whose
// every pixel is known, so the check can say what came back pixel by pixel.
import { WebGPUPadGrab } from '../src/gpu/padGrab';

/**
 * The frame: a texture of `format` (the canvas's own on a Mac is bgra8unorm,
 * elsewhere rgba8unorm), each pixel's red its column mod 256, green its row
 * mod 256 and blue a checkerboard of 8-pixel squares, so a pixel taken from
 * the wrong place, a row read from the bottom, a red and blue swapped or an
 * edge blurred each shows as a number.
 */
function pattern(w: number, h: number, bgra: boolean): Uint8Array {
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = x & 255, g = y & 255, b = ((x >> 3) + (y >> 3)) & 1 ? 255 : 0;
    px[i] = bgra ? b : r; px[i + 1] = g; px[i + 2] = bgra ? r : b; px[i + 3] = 255;
  }
  return px;
}

async function grab(fw: number, fh: number, w: number, h: number, format: GPUTextureFormat, label?: string) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) return { error: 'no adapter' };
  const device = await adapter.requestDevice();
  const frame = device.createTexture({ size: [fw, fh], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: frame }, pattern(fw, fh, format === 'bgra8unorm'), { bytesPerRow: fw * 4 }, [fw, fh]);
  const g = new WebGPUPadGrab(device, label ? { label, slots: 4 } : undefined);
  // Every slot out at once: the fifth asks while four are out, and gets none.
  const reads = [0, 1, 2, 3, 4].map(() => g.grab(frame, w, h));
  const got = await Promise.all(reads.map((r) => r ?? Promise.resolve(null)));
  const out = got[0];
  g.dispose();
  device.destroy();
  return { pixels: out ? Array.from(out) : null, outs: reads.filter(Boolean).length };
}

(window as unknown as { ndigrab: unknown }).ndigrab = { grab, pattern: (w: number, h: number) => Array.from(pattern(w, h, false)) };
// scripts/lab.mjs waits for this before it hands the page over.
(window as unknown as { labReady: boolean }).labReady = true;
