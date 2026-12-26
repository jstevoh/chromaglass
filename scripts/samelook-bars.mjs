/**
 * What "the same picture" means, for the two guards that ask it (PLAN.md 46-0,
 * 46-0c-d).
 *
 * `npm run samelook` compares two trees' plates in the lab and `npm run
 * samelookapp` compares the two trees' apps. They must mean one thing by "the
 * same", or a speed-up refused by one could be taken to the other, so the bars
 * and the comparison are here once. Moved whole out of samelook.mjs, with
 * nothing in them changed: the bars are the owner's to move, never a builder's
 * (docs/handoff.md).
 */

/** The steps after which two plates are held pixel for pixel; past them, as pictures. */
export const FIRST = 5, MID = 20;

/*
  The bars, set from the controls' own numbers on main at 9c89a28 (printed by
  every run, so a reader can see the margin), Classic then Roy, plate then
  close-up:
    - after five steps no more than 0.5 % of a picture's pixels more than two
      levels of 255 apart in any channel, after twenty no more than 2 %, and
      at both no more than 0.05 % more than 24 apart (a share, not a maximum:
      Roy's dots are a threshold, where one rounding flips a pixel whole).
      The same tree twice, and the advection one part in ten thousand off:
      0.00 % and 0.000 % everywhere. The flow a tenth slower, at five: 0.78,
      0.68, 1.01, 0.88 % (Roy also past 24 at 0.066 and 0.049 %) when it was
      first laid; measured again on SwiftShader at 46-0c, on Roy 0.83 and
      1.49 % at five and 2.00 and 2.49 % at twenty, on Classic 0.11 and
      0.20 % at five and 0.05 and 0.21 % at twenty, none of them past 24 on
      Classic (the same with the stir a tenth slower, or dt a tenth less:
      the plate cannot tell which of the three slowed it). The flow half as
      fast: Classic 2.03 and 2.58 % at five, 2.09 and 2.05 % at twenty, Roy
      2.79 and 2.20 % at five, 4.04 and 3.32 % at twenty. The thin gap's
      current damping (0.99 to 0.9) moved not one pixel on either, so it is
      no control either. A grid of
      96² for 128²: 3.0 to 5.7 %, past 24 0.6 to 3.0 %. Half the pixels: 4.6
      to 15.2 %, past 24 1.3 to 10.1 %. Ferro Paint's magnet off: 9.7 and
      23.9 % at five, 37.8 and 50.4 % at twenty.
    - after sixty: the mean of each channel within 2.5 levels, the detail
      within 6 % either way, and the histograms within 0.06 (half the summed
      difference of three 32-bin channel histograms, 0 the same, 1 disjoint).
      Half the pixels: detail -11.7 % and -27.9 % on Classic. The coarser grid
      and the slower flow pass this one (detail within 1 %, colour within
      0.35): sixty steps on, a 96² plate draws as fine a picture of its own,
      which is why the early lines hold the solver and this one holds what
      the display and the camera make of it.
  What no control has shown yet is an honest change that moves bytes (a
  fused kernel that adds in another order): the rounding-sized control moved
  none. The first such pull request's numbers say whether 0.5 % holds it; if
  it does not, the bar is the owner's to move, in a Claude PR.
*/
export const BAR = { share: { [FIRST]: 0.005, [MID]: 0.02 }, far: 0.0005, mean: 2.5, detail: 0.06, hist: 0.06 };

export const px = (s) => Buffer.from(s.rgba, 'base64');
/** Luminance, Rec. 709 on the 8-bit values (the comparison is of pictures, not light). */
const lum = (b, i) => 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2];

export function stats(b, n) {
  const mean = [0, 0, 0], hist = new Float64Array(96);
  let detail = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (x + y * n) * 4;
    for (let c = 0; c < 3; c++) { mean[c] += b[i + c]; hist[c * 32 + (b[i + c] >> 3)]++; }
    if (x + 1 < n && y + 1 < n) detail += Math.hypot(lum(b, i + 4) - lum(b, i), lum(b, i + n * 4) - lum(b, i));
  }
  const np = n * n;
  return { mean: mean.map((m) => m / np), hist: Array.from(hist, (h) => h / np), detail: detail / ((n - 1) * (n - 1)) };
}

/** `b` scaled up to `n` pixels a side, bilinear, as a browser scales a canvas drawn at a lower share. */
export function upscale(b, m, n) {
  const out = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = Math.max(0, (x + 0.5) * m / n - 0.5), fy = Math.max(0, (y + 0.5) * m / n - 0.5);
    const x0 = Math.min(m - 1, Math.floor(fx)), y0 = Math.min(m - 1, Math.floor(fy)), x1 = Math.min(m - 1, x0 + 1), y1 = Math.min(m - 1, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    for (let c = 0; c < 4; c++) {
      const v = (b[(x0 + y0 * m) * 4 + c] * (1 - tx) + b[(x1 + y0 * m) * 4 + c] * tx) * (1 - ty)
        + (b[(x0 + y1 * m) * 4 + c] * (1 - tx) + b[(x1 + y1 * m) * 4 + c] * tx) * ty;
      out[(x + y * n) * 4 + c] = Math.round(v);
    }
  }
  return out;
}

export function compare(a, b) {
  const n = a.size, A = px(a), B = b.size === n ? px(b) : upscale(px(b), b.size, n);
  if (a.steps === FIRST || a.steps === MID) {
    let near = 0, far = 0;
    for (let i = 0; i < A.length; i += 4) {
      const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
      if (d > 2) near++;
      if (d > 24) far++;
    }
    const np = A.length / 4, share = near / np, farShare = far / np;
    return { kind: 'pixels', share, far: farShare, ok: share <= BAR.share[a.steps] && farShare <= BAR.far,
      text: `${(share * 100).toFixed(2)} % of pixels past 2, ${(farShare * 100).toFixed(3)} % past 24` };
  }
  const sa = stats(A, n), sb = stats(B, n);
  const mean = Math.max(...sa.mean.map((m, c) => Math.abs(m - sb.mean[c])));
  const detail = sa.detail > 0.05 ? sb.detail / sa.detail - 1 : sb.detail - sa.detail;
  const hist = sa.hist.reduce((s, h, k) => s + Math.abs(h - sb.hist[k]), 0) / 6;
  const ok = mean <= BAR.mean && Math.abs(detail) <= BAR.detail && hist <= BAR.hist;
  return { kind: 'picture', mean, detail, hist, ok, text: `colour ${mean.toFixed(2)}, detail ${(detail * 100).toFixed(1)} %, histogram ${hist.toFixed(3)}` };
}

/** Each shot of `b` against its twin in `a`; the worst of each look's shots decides it. */
export function judge(a, b) {
  const byKey = new Map(a.shots.map((s) => [`${s.look}|${s.steps}|${s.cam}`, s]));
  const rows = [];
  for (const s of b.shots) {
    const twin = byKey.get(`${s.look}|${s.steps}|${s.cam}`);
    if (!twin) { rows.push({ look: s.look, steps: s.steps, cam: s.cam, ok: false, text: 'no twin in the other tree' }); continue; }
    rows.push({ look: s.look, steps: s.steps, cam: s.cam, ...compare(twin, s) });
  }
  return rows;
}
