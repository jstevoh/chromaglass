/**
 * What the ray tracer's denoiser makes of its frames (PLAN 52-13i, 52-13p): the readings, and the lines that need a Mac.
 *
 * Line 6 of `npm run raytrace` asked how far 32 denoised frames were from the reference and was happy with half
 * of one raw frame's distance. They were at 0.063 against the raw frame's 0.127, so it was green, while the
 * denoiser's own first frame, with nothing to lean on, was at 0.041: every frame it added made the picture worse,
 * the bubbles' rims went soft, and nothing said so. So the still plate is asked that here (6b), and how much of
 * the reference's edges is left (6c), since a soft rim is few pixels and a root mean square hardly hears of it.
 *
 * And line 6's plate stands still, where nothing beats averaging. The denoiser is for the plate that moves, and
 * whether it reads our motion the way we write it was never asked: a sign turned round looks like a little more
 * smear. Line 11 moves the scene's bubbles a known step a frame and holds the last frame to the reference of where
 * they have got to, one direction at a time (told both at once, one sign right and one wrong still beats none),
 * and tells the denoiser the motion, none of it, half of it, half as much again, and its opposite.
 */
const p3 = (v) => v.toPrecision(3);
const CLIP = 4, light = (im, x, y) => { const i = (y * im.w + x) * 4; return Math.min(im.px[i], CLIP) + Math.min(im.px[i + 1], CLIP) + Math.min(im.px[i + 2], CLIP); };

/** Root mean square between two pictures, over their three colours, brightest light cut at four lamps (a lamp's image in a dome is a few pixels that would be the whole sum). */
export function apart(a, b) {
  let s = 0;
  for (let i = 0; i < a.px.length; i++) if (i % 4 < 3) s += (Math.min(a.px[i], CLIP) - Math.min(b.px[i], CLIP)) ** 2;
  return Math.sqrt(s / (a.px.length * 0.75));
}

/**
 * How much of the reference's edges a picture has kept: 1 all of them, 0 none. Over the tenth of the reference's
 * pixels that change fastest, the picture's slope along the reference's slope, over that slope. Along it and not by
 * its size, because noise has steep slopes too, and pointing anywhere they come to nothing here where a plain sum of
 * sizes would call the noisiest picture the sharpest.
 */
export function edgesKept(im, ref) {
  const slope = (q, x, y) => [light(q, x + 1, y) - light(q, x - 1, y), light(q, x, y + 1) - light(q, x, y - 1)], all = [];
  for (let y = 1; y < ref.h - 1; y++) for (let x = 1; x < ref.w - 1; x++) { const g = slope(ref, x, y); all.push([g[0] ** 2 + g[1] ** 2, x, y, g]); }
  all.sort((a, b) => b[0] - a[0]);
  let along = 0, whole = 0;
  for (const [g2, x, y, g] of all.slice(0, Math.ceil(all.length / 10))) { const q = slope(im, x, y); along += q[0] * g[0] + q[1] * g[1]; whole += g2; }
  return along / whole;
}

/** The walk Apple asks a temporal scaler's frames to take: eight places for each shown pixel a traced one covers. */
const placesWanted = (scale) => Math.max(8, Math.round(8 / scale ** 2));

/** Line 0i, anywhere: the two readings themselves, on pictures whose answer is known. `ref` is a picture the kernel drew on this machine. */
export function readingLines(check, ref) {
  const like = (f) => { const px = ref.px.slice(); for (let y = 0; y < ref.h; y++) for (let x = 0; x < ref.w; x++) for (let c = 0; c < 3; c++) px[(y * ref.w + x) * 4 + c] = f(x, y, c); return { ...ref, px }; };
  const at = (x, y, c) => ref.px[(Math.min(ref.h - 1, Math.max(0, y)) * ref.w + Math.min(ref.w - 1, Math.max(0, x))) * 4 + c];
  const soft = like((x, y, c) => { let s = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += at(x + i, y + j, c); return s / 25; });
  let k = 1; const dice = () => { k = (k * 48271) % 2147483647; return k / 2147483647 - 0.5; };
  const noisy = like((x, y, c) => at(x, y, c) + 0.4 * dice());
  const moved = like((x, y, c) => at(x - 3, y, c)), e = [ref, soft, noisy, moved].map((q) => edgesKept(q, ref)), d = [ref, soft, noisy, moved].map((q) => apart(q, ref));
  check('0i. the readings of the denoiser say what they are for: a softened picture has lost its edges, a noisy one has not, a moved one has, and all three are apart from the reference',
    Math.abs(e[0] - 1) < 1e-9 && d[0] === 0 && e[1] < 0.7 && Math.abs(e[2] - 1) < 0.1 && e[3] < 0.7 && Math.min(...d.slice(1)) > 0.01,
    `edges kept: itself ${p3(e[0])}, averaged five pixels square ${p3(e[1])}, noise of 0.2 either way ${p3(e[2])}, moved three pixels ${p3(e[3])}; apart ${d.map(p3).join(', ')}`);
}

/**
 * Lines 6b and 6c: line 6's pictures of a plate that stands still. `plain` is what the app draws with no denoiser:
 * a running average that keeps nine tenths of what it had each frame, so about its last nineteen frames count.
 */
export function stillLines(check, { ref, one, den, first, plain }) {
  const r = (q) => p3(apart(q, ref)), e = (q) => edgesKept(q, ref);
  // By a tenth: frames it threw away, each drawn as if it were the first, would land a hair to either side of the first.
  check('6b. 32 frames through the denoiser are nearer the reference than its first frame, by a tenth: what it adds up helps (PLAN 52-13i)', apart(den, ref) < 0.9 * apart(first, ref),
    `32 frames ${r(den)}, the first ${r(first)}, one raw frame ${r(one)}, the running average of the 32 ${r(plain)}; it was 0.063 and 0.041 when the guides and the walk were wrong`);
  // The average of the same half-size frames drawn up to size is the softest thing this could honestly be: it never
  // had the pixels between. A scaler handed 32 frames laid in different places has. Kept edges alone say nothing of
  // the denoising (noise has none to lose, line 0i), so this line stands beside 6b and never instead of it.
  check('6c. and they keep at least the edges the running average of as many frames keeps', e(den) >= e(plain),
    `of the reference's edges, 32 frames keep ${p3(e(den))}, the first ${p3(e(first))}, the running average ${p3(e(plain))}`);
}

/**
 * Line 6d: the places the frames looked from, one for each frame drawn, as the kernel was told them. Drawn past the
 * end of the walk, so that a renderer that stopped walking, or walked another walk than its tier's, is heard.
 */
export function walkLines(check, tiers) {
  const said = tiers.map(({ tier: name, scale, phases, jitter: looked }) => {
    const want = placesWanted(scale), jitter = looked.slice(0, want), round = looked.length > want && looked.every((j, i) => j.join() === looked[i % want].join()), inside = jitter.every(([x, y]) => Math.abs(x) <= 0.5 && Math.abs(y) <= 0.5);
    // Each of the shown pixels a traced one covers has to be looked through: a cell of a grid as fine as the shown picture.
    const n = Math.ceil(1 / scale), cells = new Set(jitter.map(([x, y]) => `${Math.floor((x + 0.5) * n)},${Math.floor((y + 0.5) * n)}`)).size;
    const apartAll = new Set(jitter.map((j) => j.join())).size;
    return { ok: phases === want && jitter.length === want && apartAll === want && round && inside && cells === n * n, text: `${name} at ${p3(scale)}: ${phases} places for ${want}, ${cells} of ${n * n} shown pixels looked through, ${looked.length} frames drawn${round ? '' : ' and the walk not gone round again'}` };
  });
  check('6d. the frames look through as many places in a traced pixel as the scaler asks for, each its own, and all over it', said.length > 0 && said.every((s) => s.ok), said.map((s) => s.text).join('; '));
}

/**
 * Line 11: the moving plate. `picture(name, scene, how)` draws with the probe; `base` and `lamp` are raytrace.mjs's
 * own scene parts. The picture is square and the lamp fills it, so all there is to see is what moves; a step is a
 * pixel and a half of the traced picture, and not a whole number, which a wrong history could land on by luck.
 */
export function movingLines(check, { picture, base, lamp }) {
  const field = 0.015, far = 0.298, side = 400, traced = side / 2, step = 1.5 * field / traced, frames = 32;
  const film = [150, 700, 1.33, 0];
  const scene = { ...base, layers: [{ flat: 0.002, above: 0, below: 1 }], lightBlur: 0.002, aperture: 0.002,
    spheres: [[0, 0, 0.0011, 0.001, ...film], [0.003, 0.002, 0.0018, 0.0015, ...film], [-0.003, -0.001, 0.0006, 0.0005, ...film], [0.001, -0.003, 0.0013, 0.0012, ...film]],
    lights: [lamp, [0, 0, 0.1, 1, 0, 0, 1, 0.02, 6, 6, 6, 0.03]], eye: [0, 0, 0.3], target: [0, 0, 0.002], fovY: 2 * Math.atan(field / 2 / far), focus: far };
  const size = [side, side], draw = (name, tier, n, probe = []) => picture(`move-${name}`, scene, { tier, frames: n, size, mean: tier === 'reference', probe });
  const ref = draw('ref', 'reference', 256), raw = draw('raw', 'still', 1), still = draw('still', 'low', frames);
  const of = (q) => apart(q, ref);
  for (const [way, dx, dy] of [['across', step, 0], ['up', 0, step]]) {
    const move = ['--move', `${dx},${dy}`];
    const [told, none, turned, half, over] = [1, 0, -1, 0.5, 1.5].map((k) => draw(`${way}-${k}`, 'low', frames, [...move, '--motion', String(k)]));
    const smear = draw(`${way}-mean`, 'still', frames, move), best = Math.min(...[none, turned, half, over].map(of));
    // Half the motion and half as much again are asked too: a scale that is wrong by a factor (traced pixels for
    // shown ones is a factor of two) still beats being told nothing.
    // By a tenth, and not by a hair: they differ in nothing but what the denoiser was told, so a scaler that
    // paid the motion no heed would put them side by side.
    check(`11. a plate moving ${way} is drawn where it has got to when the denoiser is told its motion, and not when it is told none, half, half as much again or the opposite (PLAN 52-13p)`,
      told.denoiser && of(told) < 0.9 * best && of(told) < of(raw),
      `from the reference of the last frame's place, told its motion ${p3(of(told))}, told none ${p3(of(none))}, half ${p3(of(half))}, half as much again ${p3(of(over))}, the opposite ${p3(of(turned))} (bar: under 0.9 of the nearest), one raw frame ${p3(of(raw))}; edges kept ${[told, none, turned].map((q) => p3(edgesKept(q, ref))).join(', ')}; for scale, standing still ${p3(of(still))}, a running mean's smear ${p3(of(smear))}; ${frames} frames of 1.5 traced pixels`);
  }
}
