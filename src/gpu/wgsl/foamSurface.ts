/**
 * The foam's surface, read from the oil's outline (PLAN 47b-12, Foam Optics).
 *
 * What was reported. The owner judged both foam looks on the Mac with a band
 * (2026-11-28): "Foam Cells still sucks", "Foam Light sucks too", and of the
 * back foam a layer down, "a cartoon vs. a photograph". The reelreader
 * structure read put Foam Light's picture at 0.35 to 0.45 "illustrated"
 * against 0.18 for his macro film of soap foam, and a side-by-side made the
 * reason plain: ours shaded a one-dimensional profile across each border,
 * the same stroke everywhere, where the film is a picture taken through
 * curved glass. Every cell in the film is a bubble's cap, a film curved like
 * a lens, mirroring a macro ring light as a circle of dots and the glowing
 * borders around it as bent streaks; every border is a wedge of liquid whose
 * two concave faces bend the dark-field light into two lines; and the borders
 * swell where three cells meet. None of it is dye.
 *
 * So the plate is given the surface those optics need, and draws the light
 * off it (plateFoam.ts). Physics writes, rendering reads: the solver's oil
 * share already says where every bubble is, and the surface is what a soap
 * film and a wetting liquid do with that outline, by their own laws.
 *
 *   The outline. Each cell's outline is the oil share's half level, found
 *   between grid cells by linear interpolation and spread to every cell as the
 *   distance to it by jump flooding (Rong and Tan, 2006): each cell keeps the
 *   nearest point on the outline it has heard of and asks its neighbours a
 *   step away, the steps halving from STEP_MAX to one, then one more pass at
 *   one to mend the few cells the halving misses.
 *
 *   The Plateau borders. Where three bubbles meet, the liquid between them
 *   is a prism whose faces are arcs of one radius, the same everywhere in a
 *   foam at rest (the liquid's pressure is one number, and Laplace's law
 *   makes each face's curvature its share of it): a two-dimensional wet
 *   foam's cells are its polygons with every corner rounded off by that
 *   radius. That is a morphological opening of the cells by a disc of the
 *   Plateau radius rv: erode by rv (the cells deeper than rv in), then grow
 *   back by rv. The second jump flood finds the distance to the eroded cells,
 *   so the opened outline is where it equals rv, and every cell gets its
 *   signed distance to that outline, positive inside a bubble.
 *
 *   The bubble's size. A cap's height and its curvature go with its bubble's
 *   radius, so every cell also carries its bubble's inradius R, the deepest
 *   distance in it. It is found the way the distance was, by jumps halving
 *   from STEP_MAX: each cell takes the deepest value it hears of a step away,
 *   but only from a cell it can see without leaving the bubble (walked to
 *   in at most RADIUS_WALK steps, each as long as the distance to the
 *   outline where it stands: a disc that size is all inside), so the deepest value fills each convex
 *   bubble in one frame and never crosses a film into the next.
 *
 *   The cap. A soap film over a bubble is a surface of one mean curvature
 *   (Laplace: the gas's excess pressure over the film's tension, 4γ/R for a
 *   bubble of radius R), pinned at the bubble's outline: for slopes the
 *   film's own, lap h = -4 CAP_RISE / R, h = 0 outside the bubble (a disc's
 *   solution is the cap of rise CAP_RISE R). A sphere's cap read off the
 *   distance, CAP_RISE R sqrt(1 - (1 - s/R)^2), is right near the outline
 *   and wrong along every bubble's medial lines, where the distance has a
 *   crease and the guess a roof's ridge; a ring light mirrored off a roof is
 *   a star, which is what the first lab render drew, and smoothing the guess
 *   on a coarser grid alone left every crease (a slope's jump survives the
 *   subtraction of anything smooth). So the film's equation is solved: the
 *   guess is the start, and CAP_CYCLES multigrid V-cycles (Brandt; red-black
 *   Gauss-Seidel, CAP_SMOOTH sweeps a level each way, the bubbles' mask
 *   taken down with the residual, levels halving to CAP_COARSEST) bring it to
 *   Laplace's solution, smooth everywhere inside. Within CAP_EDGE cells of the
 *   outline the guess is kept (blended in), whose distance is found between
 *   grid cells, where the solve's boundary is the grid's staircase.
 *
 * Out: a buffer of 4 + 3 N² floats: FOAM_MAGIC, N, rv, 0, then each cell's
 * signed distance, R and cap height, in cells. It is read in the soap film's slot
 * (binding 18, plateThinFilm.ts): the two are never on at once (the frame's
 * soap film has a look of its own), and the magic word says whose it is.
 */

/** The first word of the foam surface's buffer, so the soap film's reader and the foam's can tell whose it is. Never a thickness (those are 0 or more). */
export const FOAM_MAGIC = -72500000;
/** Words before the cells: magic, N, rv (cells), spare. */
export const FOAM_HEADER = 4;
/** Floats a cell: signed distance, bubble radius, cap height. */
export const FOAM_STRIDE = 3;
/** The cap's rise over its bubble's inradius (a free bubble's is a hemisphere, 1; pressed in a raft, flatter). */
export const CAP_RISE = 0.6;
/** The cap's solve: V-cycles a frame, red-black sweeps a level each way, sweeps on the coarsest grid, the coarsest grid's size, and the band by the outline where the distance's guess is kept. */
export const CAP_CYCLES = 2;
export const CAP_SMOOTH = 2;
export const CAP_BOTTOM = 12;
export const CAP_COARSEST = 12;
export const CAP_EDGE = 4;

/** The cap's levels for an n grid: sizes halving from n while above CAP_COARSEST. */
export function capLevels(n: number): number[] {
  const out = [n];
  while (out[out.length - 1] > CAP_COARSEST) out.push(Math.ceil(out[out.length - 1] / 2));
  return out;
}
/** The longest first jump, cells: distances past it are found only along chains of shorter jumps (a cap's radius, under a quarter of the plate in every foam look). */
export const STEP_MAX = 128;
/** The most steps the radius's jumps take walking from one cell to another to see that the way stays inside the bubble. */
export const RADIUS_WALK = 24;
/** The Plateau radius at Foam Border 1, as a share of the plate's width. */
export const FOAM_BORDER_MAX = 0.06;

const f = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/** The jump flood's steps for an N grid: STEP_MAX or the largest power of two under N, halving to 1, then 1 again. */
export function jumpSteps(n: number): number[] {
  let s = 1;
  while (s * 2 < n && s * 2 <= STEP_MAX) s *= 2;
  const out: number[] = [];
  for (; s >= 1; s >>= 1) out.push(s);
  out.push(1);
  return out;
}

const HEAD = /* wgsl */ `
struct FoamArgs { n: u32, step: i32, level: f32, mode: u32 };
@group(0) @binding(0) var<uniform> A: FoamArgs;
const NONE: f32 = -1e9;
fn inGrid(p: vec2i) -> bool { return all(p >= vec2i(0)) && all(p < vec2i(i32(A.n))); }
fn at(p: vec2i) -> u32 { return u32(p.y) * A.n + u32(p.x); }
fn centre(p: vec2i) -> vec2f { return vec2f(p) + 0.5; }
const FOAM_STRIDE: u32 = ${FOAM_STRIDE}u;
const CAP_RISE: f32 = ${f(CAP_RISE)};
fn cell(p: vec2i) -> u32 { return ${FOAM_HEADER}u + FOAM_STRIDE * at(p); }
fn capGuess(sd: f32, r: f32) -> f32 {
  if (sd <= 0.0 || r <= 0.0) { return 0.0; }
  let w = 1.0 - min(sd / r, 1.0);
  return CAP_RISE * r * sqrt(max(0.0, 1.0 - w * w));
}
`;

/*
  A seed is the nearest point on the outline a cell knows of, in cells, or
  NONE. The first is found where the field crosses its level between a cell
  and one of its four neighbours, at the linear crossing; the nearest of the
  four crossings is kept.
*/
const SEED_FROM = (read: string) => /* wgsl */ `
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  let a = ${read.replace(/Q/g, 'p')} - A.level;
  var best = vec2f(NONE);
  var bd = 1e9;
  for (var k = 0; k < 4; k++) {
    let o = select(select(vec2i(0, -1), vec2i(0, 1), k == 2), select(vec2i(-1, 0), vec2i(1, 0), k == 0), k < 2);
    let q = p + o;
    if (!inGrid(q)) { continue; }
    let b = ${read.replace(/Q/g, 'q')} - A.level;
    if ((a > 0.0) == (b > 0.0)) { continue; }
    let t = a / (a - b);
    let x = centre(p) + vec2f(o) * t;
    let d = t;
    if (d < bd) { bd = d; best = x; }
  }
  seedOut[at(p)] = best;
}
`;

export const FOAM_SURFACE_KERNELS = {
  /* The oil's outline: the oil share's half level (the mix field's red, as packOil reads it). */
  seedOil: HEAD + /* wgsl */ `
@group(0) @binding(1) var mixTex: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> seedOut: array<vec2f>;
fn oilAt(p: vec2i) -> f32 { return clamp(textureLoad(mixTex, p, 0).r, 0.0, 1.0); }
` + SEED_FROM('oilAt(Q)'),

  /* The eroded cells' outline: where the signed distance to the oil's outline is rv. */
  seedLevel: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> dist: array<f32>;
@group(0) @binding(2) var<storage, read_write> seedOut: array<vec2f>;
` + SEED_FROM('dist[at(Q)]'),

  /* One jump: the nearest of the seeds heard from a step away in the eight directions and here. */
  jump: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> seedIn: array<vec2f>;
@group(0) @binding(2) var<storage, read_write> seedOut: array<vec2f>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  let c = centre(p);
  var best = seedIn[at(p)];
  var bd = select(1e18, dot(best - c, best - c), best.x > NONE * 0.5);
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      if (i == 0 && j == 0) { continue; }
      let q = p + vec2i(i, j) * A.step;
      if (!inGrid(q)) { continue; }
      let s = seedIn[at(q)];
      if (s.x < NONE * 0.5) { continue; }
      let d = dot(s - c, s - c);
      if (d < bd) { bd = d; best = s; }
    }
  }
  seedOut[at(p)] = best;
}
`,

  /* The signed distance to the oil's outline, positive in the oil. */
  distOil: HEAD + /* wgsl */ `
@group(0) @binding(1) var mixTex: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> seedIn: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> dist: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  let s = seedIn[at(p)];
  let d = select(1e4, length(s - centre(p)), s.x > NONE * 0.5);
  dist[at(p)] = select(-d, d, textureLoad(mixTex, p, 0).r > 0.5);
}
`,

  /*
    The opened outline's signed distance, and the radius's start (the cell's
    own depth): a cell deeper than rv keeps its distance to the oil's outline
    (the opening moved nothing near it), any other is rv less its distance to
    the eroded cells. A cell outside every bubble holds no radius.
  */
  finish: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> dist: array<f32>;
@group(0) @binding(2) var<storage, read> seedIn: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> surf: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  let k = at(p);
  if (k == 0u) { surf[0] = ${f(FOAM_MAGIC)}; surf[1] = f32(A.n); surf[2] = A.level; surf[3] = 0.0; }
  let d0 = dist[k];
  let s = seedIn[k];
  let de = select(1e4, length(s - centre(p)), s.x > NONE * 0.5);
  let sd = select(A.level - de, d0, d0 >= A.level);
  let o = ${FOAM_HEADER}u + FOAM_STRIDE * k;
  surf[o] = sd;
  surf[o + 1u] = max(sd, 0.0);
}
`,

  /*
    One jump of the radius: the deepest value heard a step away, from a cell
    seen without leaving the bubble. Ping-ponged between two buffers (rIn,
    rOut), the first jump reading the radius the finish laid in the surface
    (mode bit 1) and the last writing it back there (mode bit 2). A first
    build did it in place, reasoning that a race only carries the deepest
    value further, which is true and is the trouble: how much further hung on
    the order the GPU ran the cells, so the same plate gave a different
    surface on one frame in four on the lab (the surface's hash moved), which
    on a real GPU is a cap that twitches with nothing moving.
  */
  radius: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read_write> surf: array<f32>;
@group(0) @binding(2) var<storage, read> rIn: array<f32>;
@group(0) @binding(3) var<storage, read_write> rOut: array<f32>;
fn rAt(k: u32) -> f32 {
  if ((A.mode & 1u) != 0u) { return surf[${FOAM_HEADER}u + FOAM_STRIDE * k + 1u]; }
  return rIn[k];
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  let kp = at(p);
  let o = cell(p);
  var r = rAt(kp);
  if (surf[o] > 0.0) {
    for (var j = -1; j <= 1; j++) {
      for (var i = -1; i <= 1; i++) {
        if (i == 0 && j == 0) { continue; }
        let q = p + vec2i(i, j) * A.step;
        if (!inGrid(q)) { continue; }
        let rq = rAt(at(q));
        if (surf[cell(q)] <= 0.0 || rq <= r) { continue; }
        // Seen without leaving the bubble: walk from here toward q, each step as long as the distance to the outline where it stands (a disc that size is all inside), and give up on a cell under half a cell from the outline.
        var seen = false;
        var at0 = centre(p);
        let to = centre(q);
        for (var k = 0; k < ${RADIUS_WALK}; k++) {
          let left = length(to - at0);
          let dm = surf[cell(clamp(vec2i(floor(at0)), vec2i(0), vec2i(i32(A.n) - 1)))];
          if (dm < 0.5) { break; }
          if (left <= dm) { seen = true; break; }
          at0 += (to - at0) / left * dm;
        }
        if (seen) { r = rq; }
      }
    }
  }
  if ((A.mode & 2u) != 0u) { surf[o + 1u] = r; } else { rOut[kp] = r; }
}
`,

  /* The solve's start on the finest level: the guess, the pressure, the mask. */
  capInit: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> surf: array<f32>;
@group(0) @binding(2) var<storage, read_write> x: array<f32>;
@group(0) @binding(3) var<storage, read_write> rhs: array<f32>;
@group(0) @binding(4) var<storage, read_write> mask: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  let o = cell(p);
  let sd = surf[o]; let r = surf[o + 1u];
  let inside = sd > 0.0 && r > 0.0;
  x[at(p)] = capGuess(sd, r);
  rhs[at(p)] = select(0.0, 4.0 * CAP_RISE / max(r, 1.0), inside);
  mask[at(p)] = select(0.0, 1.0, inside);
}
`,

  /*
    One red-black Gauss-Seidel sweep of lap x = -rhs on a level (args: n the
    level's size, step its spacing in finest cells, mode the colour): x is 0
    outside the mask. In place: a colour reads only the other.
  */
  capSmooth: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read_write> x: array<f32>;
@group(0) @binding(2) var<storage, read> rhs: array<f32>;
@group(0) @binding(3) var<storage, read> mask: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p) || u32((p.x + p.y) & 1) != A.mode) { return; }
  if (mask[at(p)] < 0.5) { x[at(p)] = 0.0; return; }
  var sum = 0.0;
  for (var k = 0; k < 4; k++) {
    let q = p + select(select(vec2i(0, -1), vec2i(0, 1), k == 2), select(vec2i(-1, 0), vec2i(1, 0), k == 0), k < 2);
    if (inGrid(q) && mask[at(q)] >= 0.5) { sum += x[at(q)]; }
  }
  let h = f32(A.step);
  x[at(p)] = 0.25 * (sum + h * h * rhs[at(p)]);
}
`,

  /* The residual of a level, taken down to the next (args: the fine level's n and step): its mean over the four children, a zero start, and the mask, inside only where all four children are (a coarse cell half outside put the boundary in the wrong place, and the cycle diverged: a numpy replica on the lab's foam, residual 38 to 230000 in four cycles, against 0.84 to 0.034 with this mask). */
  capDown: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> x: array<f32>;
@group(0) @binding(2) var<storage, read> rhs: array<f32>;
@group(0) @binding(3) var<storage, read> mask: array<f32>;
@group(0) @binding(4) var<storage, read_write> xc: array<f32>;
@group(0) @binding(5) var<storage, read_write> rhsc: array<f32>;
@group(0) @binding(6) var<storage, read_write> maskc: array<f32>;
fn res(p: vec2i) -> f32 {
  if (!inGrid(p) || mask[at(p)] < 0.5) { return 0.0; }
  var sum = 0.0;
  for (var k = 0; k < 4; k++) {
    let q = p + select(select(vec2i(0, -1), vec2i(0, 1), k == 2), select(vec2i(-1, 0), vec2i(1, 0), k == 0), k < 2);
    if (inGrid(q) && mask[at(q)] >= 0.5) { sum += x[at(q)]; }
  }
  let h = f32(A.step);
  return rhs[at(p)] + (sum - 4.0 * x[at(p)]) / (h * h);
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let nc = (i32(A.n) + 1) / 2;
  let c = vec2i(id.xy);
  if (any(c >= vec2i(nc))) { return; }
  var r = 0.0; var m = 0.0;
  for (var j = 0; j < 2; j++) {
    for (var i = 0; i < 2; i++) {
      let p = c * 2 + vec2i(i, j);
      r += res(p);
      m += select(0.0, mask[at(p)], inGrid(p));
    }
  }
  let k = u32(c.y * nc + c.x);
  rhsc[k] = r * 0.25;
  maskc[k] = select(0.0, 1.0, m >= 4.0);
  xc[k] = 0.0;
}
`,

  /* The coarser level's correction brought up bilinearly and added inside the mask (args: the fine level's n). */
  capUp: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read_write> x: array<f32>;
@group(0) @binding(2) var<storage, read> mask: array<f32>;
@group(0) @binding(3) var<storage, read> xc: array<f32>;
fn coarseAt(c: vec2i, nc: i32) -> f32 {
  let q = clamp(c, vec2i(0), vec2i(nc - 1));
  return xc[u32(q.y * nc + q.x)];
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p) || mask[at(p)] < 0.5) { return; }
  let nc = (i32(A.n) + 1) / 2;
  let u = (vec2f(p) + 0.5) * 0.5 - 0.5;
  let b = vec2i(floor(u));
  let t = u - floor(u);
  x[at(p)] += mix(mix(coarseAt(b, nc), coarseAt(b + vec2i(1, 0), nc), t.x), mix(coarseAt(b + vec2i(0, 1), nc), coarseAt(b + vec2i(1, 1), nc), t.x), t.y);
}
`,

  /* The cap into the surface: the solve, with the distance's guess kept within CAP_EDGE cells of the outline. */
  capOut: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> x: array<f32>;
@group(0) @binding(2) var<storage, read_write> surf: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  let o = cell(p);
  let sd = surf[o];
  if (sd <= 0.0) { surf[o + 2u] = 0.0; return; }
  let w = smoothstep(0.0, ${f(CAP_EDGE)}, sd);
  surf[o + 2u] = max(0.0, mix(capGuess(sd, surf[o + 1u]), x[at(p)], w));
}
`,

  /*
    The distance smoothed: a [1 2 1] kernel each way, once (args: n). The
    distance is to the nearest of the outline's crossing points, one on each
    grid edge it crosses, not to the line between them, so it scallops a
    little with a cell's period, and the slope of anything read off it
    (the cap near its foot, the meniscus) ripples across every outline. A
    distance is linear where it matters, and a symmetric kernel leaves a
    linear function as it was.
  */
  smoothDist: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> surf: array<f32>;
@group(0) @binding(2) var<storage, read_write> dist: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  var sum = 0.0;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let q = clamp(p + vec2i(i, j), vec2i(0), vec2i(i32(A.n) - 1));
      sum += f32((2 - abs(i)) * (2 - abs(j))) * surf[cell(q)];
    }
  }
  dist[at(p)] = sum / 16.0;
}
`,

  /* The smoothed distance back into the surface. */
  putDist: HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> dist: array<f32>;
@group(0) @binding(2) var<storage, read_write> surf: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (!inGrid(p)) { return; }
  surf[cell(p)] = dist[at(p)];
}
`,
} as const;
