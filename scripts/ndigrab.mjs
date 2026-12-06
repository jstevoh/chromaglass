/**
 * NDI® Out's frame, read on the GPU (PLAN 13.3-9): `npm run ndigrab`.
 *
 * Why this exists. The Mac app's NDI line (`npm run desktop`) failed on six
 * unrelated PRs on GitHub's Mac VM, and #1172's first run said why: the
 * canvas's VideoFrame `copyTo` read the GPU back inside the frame task (501
 * of 507 ms a frame), and the plate fell from 17.1 frames a second to 2.6
 * while NDI was on. So the WebGPU engine now reads NDI's frame the way the
 * pad's picture was already read (gpu/padGrab.ts): a render pass samples
 * the frame into a texture the stage's size, a copy puts that in a buffer,
 * and the buffer maps when the GPU gets there. That read only ever ran
 * shrinking a frame two to eight times for a pad. NDI's stage is the frame
 * itself, or a little under it (2940 x 1846 to 1720 x 1080 on the owner's
 * Air), and the desktop line can show that frames arrive, not that they are
 * the plate's own pixels. This does, on a frame whose every pixel is known
 * (scripts/lab-ndigrab.ts: red the column, green the row, blue a
 * checkerboard of 8-pixel squares), on the lab's software WebGPU here or a
 * Mac's Metal:
 *
 *   1. at one to one, every pixel back exactly, from an rgba8unorm frame and
 *      from a bgra8unorm one (the canvas's format on a Mac), with no edge of
 *      the checkerboard softened (the pad's four taps a quarter of a pixel
 *      apart would have made every edge pixel 191 or 64);
 *   2. shrunk 1.71 times (the Air's wall), each pixel's red and green the
 *      column and row its centre falls on, within a level, away from where
 *      the pattern wraps from 255 to 0: a linear ramp averaged by symmetric
 *      taps is the ramp at their centre, so any other number is a pixel
 *      taken from the wrong place or a row read from the bottom;
 *   2b. drawn up from a lower rung to the wall's size (768 x 576 to 1024 x 768,
 *      what GitHub's Mac VM drew under NDI, PLAN 13.3-8), the same, bilinear;
 *   3. the pad's own read (480 x 360 from 1024 x 768, its default slots)
 *      held to the same, so widening the read for NDI left the pad's as it
 *      was;
 *   4. NDI's instance lets out only the slots it was given (four), and the
 *      pad's its eight.
 *
 * The control (`-- --control`): the same with the spread fixed at the pad's
 * quarter pixel whatever the shrink, which is the read before this change.
 * Line 1 must be red there; if it is green, this check cannot tell a blurred
 * NDI picture from a sharp one.
 */
import { openLab } from './lab.mjs';

const control = process.argv.includes('--control');
const QUARTER_ALWAYS = {
  name: 'spread-always-quarter',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]padGrab\.ts$/ }, async (args) => {
      const { readFile } = await import('node:fs/promises');
      const src = await readFile(args.path, 'utf8');
      const out = src.replace('Math.min(1, Math.max(0, k - 1))', '1');
      if (out === src) throw new Error('the control found no spread to fix in padGrab.ts');
      return { contents: out, loader: 'ts' };
    });
  },
};

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const { page, close } = await openLab({
  entry: 'scripts/lab-ndigrab.ts',
  ...(control ? { plugins: [QUARTER_ALWAYS], tag: 'control' } : {}),
});
try {
  const run = (fw, fh, w, h, format, label) => page.evaluate(
    ([a, b, c, d, f, l]) => window.ndigrab.grab(a, b, c, d, f, l), [fw, fh, w, h, format, label]);

  // 1. One to one, both formats.
  const W = 1024, H = 768;
  const want = await page.evaluate(([a, b]) => window.ndigrab.pattern(a, b), [W, H]);
  for (const format of ['rgba8unorm', 'bgra8unorm']) {
    const r = await run(W, H, W, H, format, 'ndi frame');
    if (r.error || !r.pixels) { check(`one to one from ${format}: every pixel the frame's own`, false, r.error ?? 'no pixels back'); continue; }
    let off = 0, worst = 0, edgesSoft = 0;
    for (let i = 0; i < want.length; i++) {
      const d = Math.abs(r.pixels[i] - want[i]);
      if (d) off++;
      worst = Math.max(worst, d);
      if (i % 4 === 2 && r.pixels[i] > 8 && r.pixels[i] < 247) edgesSoft++;
    }
    check(`one to one from ${format}: every pixel the frame's own, no checkerboard edge softened`,
      off === 0 && edgesSoft === 0,
      `${off} of ${want.length} channel values off (worst by ${worst}), ${edgesSoft} blue values between 8 and 247 of ${W * H}`);
  }

  // 2 and 3. Shrunk: the ramps land where the pixel's centre falls.
  const ramp = (r, fw, fh, w, h) => {
    const kx = fw / w, ky = fh / h;
    let tested = 0, bad = 0, worst = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ex = ((x + 0.5) * kx - 0.5), ey = ((y + 0.5) * ky - 0.5);
      const mx = ex % 256, my = ey % 256;
      // Away from the wrap: the taps reach about 1.5 texels each way.
      if (mx < 3 || mx > 252 || my < 3 || my > 252) continue;
      const i = (y * w + x) * 4;
      const d = Math.max(Math.abs(r.pixels[i] - mx), Math.abs(r.pixels[i + 1] - my));
      tested++;
      worst = Math.max(worst, d);
      if (d > 1) bad++;
    }
    return { tested, bad, worst };
  };
  for (const [fw, fh, w, h, label, what] of [
    [2940, 1846, 1720, 1080, 'ndi frame', "NDI's stage from the Air's wall, shrunk 1.71 times"],
    [768, 576, 1024, 768, 'ndi frame', "NDI's stage at the wall's size from a lower rung (13.3-8), drawn up 1.33 times"],
    [1024, 768, 480, 360, undefined, "the pad's picture, shrunk 2.13 times, as it always was"],
  ]) {
    const r = await run(fw, fh, w, h, 'bgra8unorm', label);
    if (r.error || !r.pixels) { check(`${what}: each pixel the place its centre falls`, false, r.error ?? 'no pixels back'); continue; }
    const m = ramp(r, fw, fh, w, h);
    check(`${what}: each pixel the place its centre falls, within a level`,
      m.tested > (w * h) / 2 && m.bad === 0,
      `${m.bad} of ${m.tested} pixels tested more than a level off (worst ${m.worst.toFixed(2)}), ${w}x${h} from ${fw}x${fh}`);
    // 4. The slots each instance lets out.
    const most = label ? 4 : 5;
    check(`${label ? "NDI's read lets out four at once, and no more" : "the pad's read lets out all five asked (it keeps eight)"}`,
      r.outs === most, `${r.outs} of 5 asked at once were taken`);
  }
} finally {
  await close();
}
const pass = checks.filter(Boolean).length;
console.log(`\n${pass}/${checks.length} ndigrab checks passed${control ? ' (control: line 1 should be red)' : ''}`);
process.exit(pass === checks.length ? 0 : 1);
