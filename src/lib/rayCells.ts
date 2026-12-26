/**
 * Foam cells as clipped spheres (PLAN 52-13g): the radical planes shared by
 * crossing bubbles and the Plateau borders where three cells meet.
 *
 * Bubbles pressed together on the plate overlap as soft discs in the solver
 * (lib/bubbleStep.ts), and `encodeRayFields` has always handed the Mac ray
 * tracer each bubble as a whole sphere. Two whole spheres passing through each
 * other draw the shared lens twice with no film between them. Here each pair
 * of crossing spheres is cut by the radical plane through the circle where
 * they meet:
 *
 *   n_i = (c_j − c_i) / d,   off_i = (d² + R_i² − R_j²) / (2 d)
 *
 * in three dimensions (unequal bubbles sit at different heights by
 * `bubbleCentreZ`, so the line of centres tilts). Viewed from either cell it
 * is the same wall: n_i = −n_j, off_i + off_j = d, and one film thickness.
 * Only that plane leaves neither gap nor overlap between the two clipped
 * spheres. A sphere wholly inside another (d ≤ |R_i − R_j|) or apart from it
 * (d ≥ R_i + R_j) carries no plane for it.
 *
 * Where three cells each cross the other two, their three radical planes meet
 * along one line, the spheres' radical axis. The point on that line in the
 * plane of the three centres has equal power to all three spheres; when it
 * lies strictly inside one (hence all three), the axis cuts a shared chord
 * through the foam cluster and forms a Plateau border there. Where a fourth
 * bubble crowds the triple, every point along that chord where the fourth
 * sphere has strictly lower power lies inside the fourth bubble's Laguerre
 * cell rather than between the three. Because the difference of two spheres'
 * powers is linear along the axis, each crowding bubble trims one end (or all)
 * of the chord; a thread whose whole chord is swallowed is omitted, and a
 * surviving thread's emitted point is kept inside the exposed segment.
 *
 * Named shortcuts (tracked in docs/plan/):
 * - PLAN 52-13o-3b: `CGP1` sends a border as a point, direction and radius
 *   with no segment endpoints, so a partially cut thread (as in a tetrahedral
 *   node where four threads meet) relies on the fourth bubble's wall plane in
 *   the tracer rather than carrying explicit start and end bounds on the wire.
 * - PLAN 52-13g-3: a real wall between two unequal bubbles is a spherical cap
 *   of radius R_i R_j / (R_j − R_i) bowed into the larger bubble (Plateau,
 *   from the Young–Laplace pressure difference), flat only for equal bubbles,
 *   and three films meet at 120°; three radical planes of unequal spheres do
 *   not hold the 120° rule.
 * - PLAN 52-13g-4: the body carries no foam liquid fraction yet, so the film
 *   thickness is the mean of the two spheres' crown and waterline thicknesses
 *   (385 nm for the house 120 / 650 nm constants, symmetric from both sides and
 *   within a soap film's 4 nm to 5 µm range), and the Plateau border radius of
 *   curvature is a fixed dry-foam share (`BORDER_RADIUS_SHARE`, 0.1) of the
 *   smallest of its three cells.
 */

/** A clipping plane on one sphere: unit normal toward the neighbour, signed offset along it in metres from the sphere's centre, and wall film thickness in nm. */
export interface RayPlane {
  nx: number;
  ny: number;
  nz: number;
  off: number;
  film: number;
}

/** A Plateau border where three mutually crossing cells meet: sorted sphere indices, a point on the radical axis inside all three cells and outside other bubbles' Laguerre cells (m), its unit direction, and radius of curvature (m). */
export interface RayBorder {
  cells: [number, number, number];
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  r: number;
}

/** Packed foam cell geometry computed once from a frame's spheres (zero per-plane or per-border objects on the encode path). */
export interface FoamCells {
  planeCount: number;
  /** Target sphere index for each directed plane (`planeCount` entries). */
  planeSphere: Uint32Array;
  /** Five f32 per plane: nx, ny, nz, off (m), film (nm). */
  planeData: Float32Array;
  borderCount: number;
  /** Three u32 sphere indices (ascending) per border. */
  borderCells: Uint32Array;
  /** Seven f32 per border: x, y, z (m), dx, dy, dz (unit), r (m). */
  borderData: Float32Array;
}

/** Soap film thickness clamp (nm): Newton black film to a young film. */
const FILM_MIN_NM = 4;
const FILM_MAX_NM = 5000;
/**
 * Plateau border radius of curvature as a share of the smallest cell in the
 * triple. For a monodisperse Kelvin foam φ_l ≈ 0.33 (r / R)², so 0.1 corresponds
 * to a dry-to-moderate dish-soap foam (liquid fraction under 1%). Replaced once
 * the body carries a foam liquid fraction (PLAN 52-13g-4).
 */
export const BORDER_RADIUS_SHARE = 0.1;

/** Empty cells constant shared when a frame has no crossing bubbles. */
export const EMPTY_FOAM_CELLS: FoamCells = {
  planeCount: 0,
  planeSphere: new Uint32Array(0),
  planeData: new Float32Array(0),
  borderCount: 0,
  borderCells: new Uint32Array(0),
  borderData: new Float32Array(0),
};

interface AdjEntry {
  j: number;
  /** Index of the `lo -> hi` plane inside the f64 working arrays. */
  p: number;
}

/**
 * Compute all radical planes and Plateau borders from a packed sphere buffer
 * (8 floats per sphere: x, y, z, r in metres; filmTopNm, filmWaterlineNm,
 * filmIor, inside). Uses a 1D sweep-and-prune along x so a full plate of
 * bubbles plus thousands of small non-overlapping satellite specks stays fast
 * without missing any crossing pair.
 */
export function computeFoamCells(spheres: Float32Array, count: number): FoamCells {
  if (count < 2) return EMPTY_FOAM_CELLS;

  const active: number[] = [];
  for (let i = 0; i < count; i++) {
    const b = i * 8;
    const x = spheres[b], y = spheres[b + 1], z = spheres[b + 2], r = spheres[b + 3];
    if (r > 0 && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) && Number.isFinite(r)) {
      active.push(i);
    }
  }
  const m = active.length;
  if (m < 2) return EMPTY_FOAM_CELLS;

  // Sort active spheres by (x - r) ascending for sweep-and-prune along x.
  const order = Int32Array.from(active);
  order.sort((a, b) => (spheres[a * 8] - spheres[a * 8 + 3]) - (spheres[b * 8] - spheres[b * 8 + 3]));

  // Keep f64 plane normals and offsets during the triple pass so the radical
  // axis is solved in double precision before rounding once into f32 for the wire.
  let pCap = 0, pCount = 0;
  let planeSphere = new Uint32Array(0);
  let planeData = new Float32Array(0);
  let pNx = new Float64Array(0);
  let pNy = new Float64Array(0);
  let pNz = new Float64Array(0);
  let pOff = new Float64Array(0);

  const growPlanes = (need: number) => {
    if (need <= pCap) return;
    pCap = Math.max(32, pCap * 2, need);
    const ns = new Uint32Array(pCap); ns.set(planeSphere); planeSphere = ns;
    const nd = new Float32Array(pCap * 5); nd.set(planeData); planeData = nd;
    const nx = new Float64Array(pCap); nx.set(pNx); pNx = nx;
    const ny = new Float64Array(pCap); ny.set(pNy); pNy = ny;
    const nz = new Float64Array(pCap); nz.set(pNz); pNz = nz;
    const no = new Float64Array(pCap); no.set(pOff); pOff = no;
  };

  // Lazy adjacency lists of crossing neighbours: `adj[lo]` holds higher indices
  // (with their f64 plane index), `adjLo[hi]` holds lower indices so the border
  // pass can visit every neighbour crossing sphere `i` without scanning specks.
  // `enclosed[s]` marks a sphere wholly inside a larger one, whose power is
  // strictly worse than the enclosing sphere's at every interior point.
  let adj: (AdjEntry[] | undefined)[] | null = null;
  let adjLo: (number[] | undefined)[] | null = null;
  let enclosed: Uint8Array | null = null;

  for (let a = 0; a < m; a++) {
    const i = order[a];
    const bi = i * 8;
    const xi = spheres[bi], yi = spheres[bi + 1], zi = spheres[bi + 2], ri = spheres[bi + 3];
    // Small slack prevents a float-rounding boundary from skipping a crossing pair.
    const maxXi = xi + ri + 1e-12;
    for (let b = a + 1; b < m; b++) {
      const j = order[b];
      const bj = j * 8;
      const xj = spheres[bj], rj = spheres[bj + 3];
      if (xj - rj >= maxXi) break;

      const rSum = ri + rj;
      const yj = spheres[bj + 1];
      const dy = yj - yi;
      if (dy >= rSum || dy <= -rSum) continue;
      const zj = spheres[bj + 2];
      const dz = zj - zi;
      if (dz >= rSum || dz <= -rSum) continue;
      const dx = xj - xi;
      const rDiff = Math.abs(ri - rj);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d >= rSum || d <= rDiff || d === 0) {
        if (d <= rDiff) {
          if (!enclosed) enclosed = new Uint8Array(count);
          if (ri < rj) enclosed[i] = 1;
          else if (rj < ri) enclosed[j] = 1;
        }
        continue;
      }

      // Store each pair canonically with lo < hi so adj[lo] holds only higher indices.
      const lo = i < j ? i : j;
      const hi = i < j ? j : i;
      const bl = lo * 8, bh = hi * 8;
      const rLo = spheres[bl + 3], rHi = spheres[bh + 3];
      const vx = spheres[bh] - spheres[bl];
      const vy = spheres[bh + 1] - spheres[bl + 1];
      const vz = spheres[bh + 2] - spheres[bl + 2];
      const invD = 1 / d;
      const nx = vx * invD, ny = vy * invD, nz = vz * invD;
      const d2 = d * d;
      const rLo2 = rLo * rLo, rHi2 = rHi * rHi;
      const offLo = (d2 + rLo2 - rHi2) / (2 * d);
      const offHi = (d2 + rHi2 - rLo2) / (2 * d);

      // Symmetric mean of both spheres' crown and waterline film thicknesses.
      const rawFilm = 0.25 * (spheres[bl + 4] + spheres[bl + 5] + spheres[bh + 4] + spheres[bh + 5]);
      const film = Number.isFinite(rawFilm) ? Math.max(FILM_MIN_NM, Math.min(FILM_MAX_NM, rawFilm)) : FILM_MIN_NM;

      growPlanes(pCount + 2);
      const pLo = pCount;
      planeSphere[pLo] = lo;
      pNx[pLo] = nx; pNy[pLo] = ny; pNz[pLo] = nz; pOff[pLo] = offLo;
      planeData[pLo * 5] = nx;
      planeData[pLo * 5 + 1] = ny;
      planeData[pLo * 5 + 2] = nz;
      planeData[pLo * 5 + 3] = offLo;
      planeData[pLo * 5 + 4] = film;

      const pHi = pCount + 1;
      planeSphere[pHi] = hi;
      pNx[pHi] = -nx; pNy[pHi] = -ny; pNz[pHi] = -nz; pOff[pHi] = offHi;
      planeData[pHi * 5] = -nx;
      planeData[pHi * 5 + 1] = -ny;
      planeData[pHi * 5 + 2] = -nz;
      planeData[pHi * 5 + 3] = offHi;
      planeData[pHi * 5 + 4] = film;
      pCount += 2;

      if (!adj) adj = new Array<AdjEntry[] | undefined>(count);
      let list = adj[lo];
      if (!list) { list = []; adj[lo] = list; }
      list.push({ j: hi, p: pLo });
      if (!adjLo) adjLo = new Array<number[] | undefined>(count);
      let loList = adjLo[hi];
      if (!loList) { loList = []; adjLo[hi] = loList; }
      loList.push(lo);
    }
  }

  if (pCount === 0) return EMPTY_FOAM_CELLS;

  // Sort each sphere's higher-indexed crossing list so triples are found by a linear two-pointer merge.
  for (let i = 0; i < count; i++) {
    const list = adj![i];
    if (list && list.length > 1) list.sort((u, v) => u.j - v.j);
  }

  let bCap = 0, bCount = 0;
  let borderCells = new Uint32Array(0);
  let borderData = new Float32Array(0);

  const growBorders = (need: number) => {
    if (need <= bCap) return;
    bCap = Math.max(16, bCap * 2, need);
    const nc = new Uint32Array(bCap * 3); nc.set(borderCells); borderCells = nc;
    const nd = new Float32Array(bCap * 7); nd.set(borderData); borderData = nd;
  };

  for (let i = 0; i < count; i++) {
    if (enclosed && enclosed[i]) continue;
    const list = adj![i];
    if (!list || list.length < 2) continue;
    const bi = i * 8;
    const xi = spheres[bi], yi = spheres[bi + 1], zi = spheres[bi + 2], ri = spheres[bi + 3];
    const ri2 = ri * ri;
    const powTol = 1e-12 * ri2;
    const dirTol = 1e-12 * ri;
    const loList = adjLo ? adjLo[i] : undefined;
    for (let a = 0; a < list.length - 1; a++) {
      const j = list[a].j;
      if (enclosed && enclosed[j]) continue;
      const listJ = adj![j];
      if (!listJ || listJ.length === 0) continue;
      const pA = list[a].p;
      const nax = pNx[pA], nay = pNy[pA], naz = pNz[pA], offA = pOff[pA];
      const rj = spheres[j * 8 + 3];

      let c = 0;
      for (let b = a + 1; b < list.length; b++) {
        const k = list[b].j;
        if (enclosed && enclosed[k]) continue;
        while (c < listJ.length && listJ[c].j < k) c++;
        if (c >= listJ.length) break;
        if (listJ[c].j !== k) continue;

        const pB = list[b].p;
        const nbx = pNx[pB], nby = pNy[pB], nbz = pNz[pB], offB = pOff[pB];
        const g = nax * nbx + nay * nby + naz * nbz;
        const denom = 1 - g * g;
        // Collinear centres share no unique radical axis line.
        if (denom <= 1e-12) continue;
        const u = (offA - g * offB) / denom;
        const v = (offB - g * offA) / denom;
        const px = u * nax + v * nbx;
        const py = u * nay + v * nby;
        const pz = u * naz + v * nbz;
        const p2 = px * px + py * py + pz * pz;
        // Equal power to all three spheres: inside sphere i iff the radical axis cuts all three.
        if (p2 >= ri2) continue;

        const ax = nay * nbz - naz * nby;
        const ay = naz * nbx - nax * nbz;
        const az = nax * nby - nay * nbx;
        const al = Math.sqrt(ax * ax + ay * ay + az * az);
        if (al <= 1e-12) continue;
        const invAl = 1 / al;
        const dx = ax * invAl, dy = ay * invAl, dz = az * invAl;

        // Trim the chord [-half, half] against every fourth sphere l that crosses i.
        // Any sphere with pow_l(Q) < pow_i(Q) < 0 inside i either encloses i (skipped
        // above) or crosses i, so adj[i] and adjLo[i] cover every possible occluder.
        // Because pow_l(P + t*d) - pow_i(P + t*d) = c0 + c1*t is linear (t² cancels),
        // each fourth sphere trims at most one side of the interval; if nothing remains,
        // the whole thread runs inside other bubbles and is left out (PLAN 52-13o-3).
        const half = Math.sqrt(ri2 - p2);
        const powI0 = p2 - ri2;
        let tMin = -half, tMax = half;
        let alive = true;
        for (let side = 0; side < 2 && alive; side++) {
          const nLen = side === 0 ? list.length : (loList ? loList.length : 0);
          for (let q = 0; q < nLen; q++) {
            const l = side === 0 ? list[q].j : loList![q];
            if (side === 0 && (l === j || l === k)) continue;
            const bl = l * 8;
            const dlx = xi - spheres[bl], dly = yi - spheres[bl + 1], dlz = zi - spheres[bl + 2];
            const rl = spheres[bl + 3];
            const qlx = dlx + px, qly = dly + py, qlz = dlz + pz;
            const c0 = (qlx * qlx + qly * qly + qlz * qlz - rl * rl) - powI0;
            const c1 = 2 * (dlx * dx + dly * dy + dlz * dz);
            if (Math.abs(c1) <= dirTol) {
              if (c0 < -powTol) { alive = false; break; }
              continue;
            }
            const root = -c0 / c1;
            if (c1 > 0) { if (root > tMin) tMin = root; }
            else if (root < tMax) tMax = root;
            if (tMax - tMin <= dirTol) { alive = false; break; }
          }
        }
        if (!alive) continue;

        // Keep P (t = 0) when it lies on the exposed segment so unoccluded triples keep
        // their exact point; otherwise move onto the midpoint of the surviving segment.
        const t = tMin <= 0 && tMax >= 0 ? 0 : 0.5 * (tMin + tMax);
        const rk = spheres[k * 8 + 3];

        growBorders(bCount + 1);
        borderCells[bCount * 3] = i;
        borderCells[bCount * 3 + 1] = j;
        borderCells[bCount * 3 + 2] = k;
        const bd = bCount * 7;
        borderData[bd] = xi + px + t * dx;
        borderData[bd + 1] = yi + py + t * dy;
        borderData[bd + 2] = zi + pz + t * dz;
        borderData[bd + 3] = dx;
        borderData[bd + 4] = dy;
        borderData[bd + 5] = dz;
        borderData[bd + 6] = BORDER_RADIUS_SHARE * Math.min(ri, rj, rk);
        bCount++;
      }
    }
  }

  return {
    planeCount: pCount,
    planeSphere: planeSphere.subarray(0, pCount),
    planeData: planeData.subarray(0, pCount * 5),
    borderCount: bCount,
    borderCells: borderCells.subarray(0, bCount * 3),
    borderData: borderData.subarray(0, bCount * 7),
  };
}
