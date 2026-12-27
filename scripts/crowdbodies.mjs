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
