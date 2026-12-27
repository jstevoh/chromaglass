/**
 * Counting the bodies of a phase on a plate (PLAN 38h-16al), shared by
 * `crowdlife` (the solver alone, in the lab) and `crowdapp` (the app with its
 * music), so the two say the same thing by the same number.
 *
 * A body is a run of touching cells whose share of oil passes `want`, of six
 * cells or more (a speck of a cell or two is the grid's, not the dish's),
 * inside 0.46 of the plate's width of the middle: the dish less its rim, where
 * the oil that wets the wall would be counted as one long body.
 */
export function bodies(oil, M, want) {
  const seen = new Uint8Array(M * M), stack = new Int32Array(M * M);
  const areas = [];
  const R = 0.46 * M;
  const inDish = (i, j) => Math.hypot(i + 0.5 - M / 2, j + 0.5 - M / 2) < R;
  let dish = 0, covered = 0;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    if (!inDish(i, j)) continue;
    dish++;
    const k = i + j * M, on = want(oil[k]);
    if (on) covered++;
    if (!on || seen[k]) continue;
    let n = 0, area = 0;
    stack[n++] = k; seen[k] = 1;
    while (n) {
      const q = stack[--n]; area++;
      const x = q % M, y = (q / M) | 0;
      for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (u < 0 || v < 0 || u >= M || v >= M || !inDish(u, v)) continue;
        const z = u + v * M;
        if (!seen[z] && want(oil[z])) { seen[z] = 1; stack[n++] = z; }
      }
    }
    if (area >= 6) areas.push(area);
  }
  // Each as the width of a disc of its area, a share of the dish's width.
  const d = areas.map((a) => 2 * Math.sqrt(a / Math.PI) / (2 * R)).sort((a, b) => a - b);
  const q = (p) => (d.length ? (100 * d[Math.min(d.length - 1, Math.floor(p * d.length))]).toFixed(1) : '-');
  const cover = 100 * covered / dish;
  return { n: d.length, cover, widest: d.length ? 100 * d[d.length - 1] : 0, text: `${String(d.length).padStart(4)} bodies cover ${cover.toFixed(1)}% med ${q(0.5)} p90 ${q(0.9)} widest ${q(1)}` };
}

/**
 * How round the rims of a phase's bodies are (PLAN 38h-16dq).
 *
 * A drop at rest between two glasses is a disc: its tension leaves no wave on
 * its rim standing. So each body wide enough to carry a wave (`least` cells of
 * radius) has its rim read as a radius at `K` angles about its own middle,
 * where its share of oil crosses a half along each ray, and that radius is
 * split into the waves that fit round it. Wave 1 is the middle being a little
 * off and waves 2 and 3 are a drop pressed long or being pushed along, which
 * a hand and a neighbour both do; from four round the rim up it is a lobed
 * rim. `wavy` is the height of those together, root mean square, as a share of
 * the body's radius; `count` is the wave that carries the most and `apart` is
 * its length along the rim in cells, which says whether the lobes keep to the
 * grid or to the dish when the grid changes; `hollow` is the share of the rim
 * that bows inward, which on a disc and on a pressed oval alike is none.
 *
 * A body whose middle is not its own (a crescent, two drops mid join) is not
 * read: `skipped` counts them, so a plate of nothing but those cannot pass.
 */
export function rims(oil, M, want, { least = 8, K = 128 } = {}) {
  const label = new Int32Array(M * M), stack = new Int32Array(M * M);
  const R = 0.46 * M;
  const inDish = (i, j) => Math.hypot(i + 0.5 - M / 2, j + 0.5 - M / 2) < R;
  const at = (x, y) => {   // the oil at a point, between the four cell middles round it
    const u = Math.max(0, Math.min(M - 1.001, x - 0.5)), v = Math.max(0, Math.min(M - 1.001, y - 0.5));
    const i = u | 0, j = v | 0, a = u - i, b = v - j;
    return (oil[i + j * M] * (1 - a) + oil[i + 1 + j * M] * a) * (1 - b) + (oil[i + (j + 1) * M] * (1 - a) + oil[i + 1 + (j + 1) * M] * a) * b;
  };
  const read = [];
  let skipped = 0, next = 0;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = i + j * M;
    if (!inDish(i, j) || label[k] || !want(oil[k])) continue;
    let n = 0, area = 0, sx = 0, sy = 0, edge = false;
    stack[n++] = k; label[k] = ++next;
    while (n) {
      const q = stack[--n]; area++;
      const x = q % M, y = (q / M) | 0; sx += x + 0.5; sy += y + 0.5;
      for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (u < 0 || v < 0 || u >= M || v >= M || !inDish(u, v)) { edge = true; continue; }
        const z = u + v * M;
        if (!label[z] && want(oil[z])) { label[z] = next; stack[n++] = z; }
      }
    }
    if (edge || Math.sqrt(area / Math.PI) < least) continue;
    const cx = sx / area, cy = sy / area;
    if (label[(cx | 0) + (cy | 0) * M] !== next) { skipped++; continue; }
    // The rim along each ray: the first crossing of a half, a quarter cell at a time, then between the two samples.
    const r = new Float64Array(K);
    let whole = true;
    for (let a = 0; a < K && whole; a++) {
      const dx = Math.cos(2 * Math.PI * a / K), dy = Math.sin(2 * Math.PI * a / K);
      let s = 0, was = at(cx, cy);
      for (;;) {
        s += 0.25;
        if (s > M) { whole = false; break; }
        const now = at(cx + dx * s, cy + dy * s);
        if (now < 0.5) { r[a] = s - 0.25 * (0.5 - now) / Math.max(1e-9, was - now); break; }
        was = now;
      }
    }
    if (!whole) { skipped++; continue; }
    let mean = 0; for (const v of r) mean += v / K;
    let sum = 0, most = 0, count = 0;
    for (let m = 4; m <= K / 4; m++) {
      let re = 0, im = 0;
      for (let a = 0; a < K; a++) { re += r[a] * Math.cos(2 * Math.PI * m * a / K); im -= r[a] * Math.sin(2 * Math.PI * m * a / K); }
      const amp2 = 4 * (re * re + im * im) / (K * K);   // the wave's height, squared
      sum += amp2 / 2;
      if (amp2 > most) { most = amp2; count = m; }
    }
    // Which way the rim bows, from the radius and its two slopes round the body: r² + 2r′² − r r″ is under zero where it bows in.
    // The slopes are taken over two cells of rim on each side, so one cell's step in the rim is not read as a hollow.
    const w = Math.max(1, Math.round(2 * K / (2 * Math.PI * mean))), h = 2 * Math.PI * w / K;
    let hollow = 0;
    for (let a = 0; a < K; a++) {
      const p = r[(a + w) % K], q = r[(a - w + K) % K], d1 = (p - q) / (2 * h), d2 = (p - 2 * r[a] + q) / (h * h);
      if (r[a] * r[a] + 2 * d1 * d1 - r[a] * d2 < 0) hollow++;
    }
    read.push({ x: cx / M, y: cy / M, radius: mean, wavy: Math.sqrt(sum) / mean, count, apart: 2 * Math.PI * mean / count, hollow: hollow / K });
  }
  read.sort((a, b) => b.wavy - a.wavy);
  const by = (f) => read.map(f).sort((a, b) => a - b);
  const q = (v, p) => (v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : 0);
  const wavy = by((b) => b.wavy), hollow = by((b) => b.hollow);
  const pc = (v) => (100 * v).toFixed(1);
  return {
    n: read.length, skipped, read, wavy: { mid: q(wavy, 0.5), p90: q(wavy, 0.9), most: q(wavy, 1) }, hollow: { mid: q(hollow, 0.5), p90: q(hollow, 0.9), most: q(hollow, 1) },
    text: `${String(read.length).padStart(3)} rims read (${skipped} skipped): wavy med ${pc(q(wavy, 0.5))}% p90 ${pc(q(wavy, 0.9))}% most ${pc(q(wavy, 1))}% of the radius | hollow med ${pc(q(hollow, 0.5))}% p90 ${pc(q(hollow, 0.9))}% most ${pc(q(hollow, 1))}% of the rim`
      + read.slice(0, 4).map((b) => `\n      at ${b.x.toFixed(2)},${b.y.toFixed(2)} radius ${b.radius.toFixed(1)} cells: wavy ${pc(b.wavy)}%, ${b.count} waves ${b.apart.toFixed(1)} cells apart, hollow ${pc(b.hollow)}%`).join(''),
  };
}
