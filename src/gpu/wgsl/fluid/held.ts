/**
 * A cell gives out no more than it holds (PLAN 19ak-38d-2e, 2f, 2g): each
 * face's outflow held to its donor's share of what the donor has, for every
 * carry of an amount: the thin gap's planned carries (bodyAdvectSub,
 * bodyAdvectPairSub, bodyAdvectSharpSub, the split carries, their Air
 * kernels), the maze's sixths (bodyAdvectThin and its Air kernel) and the
 * old plate's (bodyAdvect, bodyAdvectSharp, bodyAdvectSplit).
 */
import { HEAD, PACKED, W } from './shared';

/*
  What was reported: on GitHub's Mac the kick bubbles' band made colour until
  the whole dish sat at the dye's cap (19ak-38d-2d), cells over 2 from none to
  28,000. #1288 took away the squeeze that drove the flow there; this is why a
  fast flow could make colour at all.

  The carries move an amount (h·C, colour per unit of plate) across each face,
  upwind and limited, each face's amount leaving one cell and entering the
  other, so the sum over the plate is kept, and then floor the cell at nothing
  (`max(src − d, 0)`), there for a half float's rounding. Kept only while no
  cell gives out more than it holds. The flux step holds each face to 0.45 of
  a cell (the clamp), and the substeps hold the fastest face to 0.4 (carryPlan),
  but nothing held a cell's faces together: one whose four faces all carry out,
  as at the middle of a pour or under a press, where the liquid leaves a cell
  every way at once, gives out up to 1.6 of itself in a substep, 1.8 at the
  clamp, and MUSCL's slope adds to the face that leads. The neighbours receive
  all of it, the cell goes below nothing and the floor lifts it back, so the
  excess is made from nothing, every substep, and the made colour feeds the
  next. Measured on made fields through the kernels (`npm run carryheld`): a
  checkerboard of sources and sinks at the clamp made 38.6% of the plate's
  colour in one substep, random faces up to four times the clamp 5.2%.

  The real liquid cannot do it: a cell's liquid leaves in the share each face
  takes, and all of it is all it has. So each face's flux is held to the
  donor's share of what the donor holds: the face's Courant number over the
  donor's outward Courant numbers summed (`outShare`), times what it holds.
  Its faces together then carry at most all it has, the floor is rounding
  again, and a capped step loses the colour's lead (it falls behind its
  liquid, as the clamp already makes it) instead of making colour. A flux is
  also never against its face's flow (the corner's transverse share can make
  a face's upwind value a hair under nothing where the colour is near none).
  Same made fields: 0.0000% made, every source empty, every sink exactly its
  own and its four quarters.

  Why the Courant share and not the exact limit, flux-corrected transport's
  r = min(1, held / Σ outflow), which clips only a cell actually overdrawn:
  that needs the donor's own four fluxes, and a cell's inflows come from its
  neighbours, so every cell would build its neighbours' other three faces'
  fluxes too, about two and a half times the carry's loads (the carries are
  four fifths of a Classic step on the Air, `npm run substeps`), or a second
  pass a substep. The Courant share needs only what the donor's faces carry
  out, and carryCourant, which builds every face once a step anyway, keeps
  that sum beside the faces (the fourth float of `faces`, which was empty):
  one load a donor. Reading the donor's four face numbers instead, three
  loads a donor and their clamps, doubled the colour's carry in the lab
  (`npm run thick` at 256² on SwiftShader, 97 to 182 ms); the kept sum costs
  97 to 102. It clips a face only where its flux is over the donor's held
  times its share: below a summed outflow of a half that is a face value
  over twice what the cell holds, past MUSCL's own most, so a stir's carry
  is as it was (`substeps`' MOVED 0.27273 to 0.27255, `dyeedge` and
  `gridiso` the same numbers); it binds where the faces together ask most
  of a cell, which is where the colour was being made.

  The sum is of the faces' velocities as asked, before the flux step's
  clamp; a face past the clamp is held to its share of what the faces
  carry instead (heldTo, and the note on PLAN 19ak-38d-2g below).

  The old plate's bodyAdvect, bodyAdvectSharp and bodyAdvectSplit and the
  maze's bodyAdvectThin hold theirs the same way (PLAN 19ak-38d-2f). They
  built each face from the cells' velocities, about a dozen loads a face,
  and had no kept sum. The maze on a thin gap runs after carryCourant, so
  it now reads the step's kept faces as the planned carries do (with k at
  its sixth's displacement, no plan). The old plate has no carryCourant:
  pressedFaces builds its faces once a step, as bodyAdvect built them, into
  a buffer of the same shape (`keptFaces`, which puts it in the pressure's
  slot), and every one of its carries reads them there. Both hold each
  face over what its donor's four faces carry, read each time (`exact`,
  below), since neither has a plan whose k is known ahead.

  `courant(a, e, n)` is each kernel's own face Courant number (the split and
  pair carries have one; `heldOutflow` makes it for bodyAdvect's shape from
  its flux), the same function with the same arguments from either side of
  a face, and the donor's sum one number both sides read, so both cells
  hold the face to the same amount and nothing is made or lost. `heldDonor`
  is true for every cell; in the air's room (airLiquid) it is a cell with no
  air, since a cell with air hands on what it holds and receives over its
  room, its own bound, and airGive counts a full neighbour at its held share.
*/
export const HELD_DONOR_ANY = 'fn heldDonor(q: vec2i, n: i32) -> bool { return true; }';
export const HELD_DONOR_LIQUID = 'fn heldDonor(q: vec2i, n: i32) -> bool { if (!airTileOn(q, n)) { return true; } return liquidAt(q, n) >= 1.0; }';

/*
  A step past the clamp (PLAN 19ak-38d-2g). carryCourant's sum is of the
  faces' velocities as asked; the flux step clamps each face to 0.45 of a
  cell. Wherever every face is under the clamp the two are the same, but
  where a face asks more than it carries, a share taken over what was asked
  holds each face tighter than it needs: a source whose four faces ask 0.9
  of a cell each carries 0.45 through each, 1.8 of itself, and held at
  0.45 / 3.6 a face it gave half of what it held where its liquid left it
  whole (`npm run carryheld` D: sources 0.5, sinks 1.5, where the liquid
  says 0 and 2). The share that is right is over what the faces carry,
  Σ min(|c|, 0.45).

  That needs each of the donor's four face numbers, its west and south
  neighbours' entries beside its own: two loads more a donor than the kept
  sum. Read for every face in the planned substeps (#1301) it doubled the
  lab's colour carry, 97 to 182 ms (`npm run thick`), and even only where a
  flux was past the share over what was asked, behind a test, it cost a
  fifth (median 110 ms on main against 136, five runs each way). So the
  planned substeps keep the sum's one load and carryClamped (below) makes
  the sum right instead: once a substep's share is known (carryPlan), on a
  step whose largest face inside the dish is past the clamp, and only then
  (an indirect dispatch carryPlan sizes, no workgroups otherwise), it
  writes each cell's carried sum over k in place of the asked one. In
  every other step every face inside the dish is under the clamp and the
  asked sum is the carried one. A face past the rim is not in carryPlan's
  largest (carryCourant, PLAN 27a-6) and keeps the tighter hold there,
  where nothing is seen.

  The carries with no plan, the maze's sixths and the old plate's one pass
  (`exact`), have no substep whose k a pass could know ahead (each sixth
  carries the step's sixth, each old-plate carry its own displacement), and
  they read their faces from memory now where they built them before, so
  they take the right share directly: outCarried for every donor.
*/
/** heldK, a carry's k, and outCarried, a donor's outflow as its four kept faces carry it (the comment above). */
function heldCarried(scale: string, kept: string): string {
  return /* wgsl */ `
// This carry's displacement in cells for a face velocity of 1.
fn heldK(n: i32) -> f32 { return A.b.y * ${scale} * f32(n); }
// The share of d's liquid its faces carry out, each clamped as the flux step clamps it (PLAN 19ak-38d-2g): its four kept faces, nothing through the grid's wall.
fn outCarried(d: vec2i, n: i32) -> f32 {
  let q = clamp(d, vec2i(0), vec2i(n - 1));
  let k = heldK(n);
  let f = ${kept}[q.x + q.y * n];
  var s = min(max(f.x * k, 0.0), 0.45) + min(max(f.y * k, 0.0), 0.45);
  if (q.x > 0) { s += min(max(-${kept}[q.x - 1 + q.y * n].x * k, 0.0), 0.45); }
  if (q.y > 0) { s += min(max(-${kept}[q.x + (q.y - 1) * n].y * k, 0.0), 0.45); }
  return s;
}
`;
}
/**
 * The held outflow's WGSL for a carry whose faces are kept in `kept`
 * (carryCourant's `flow` on a thin gap, the old plate's `kept`,
 * pressedFaces), each entry a cell's east and north face velocity and, for
 * the planned substeps, its summed outward one in .w, at the carry's k =
 * A.b.y · `scale` · n (`sub[0]` in the planned substeps, 1.0 in a carry
 * with none). `exact`: the share over the four faces as the flux step
 * clamps them, read every time, in place of the kept sum.
 */
export function heldWith(scale: string, kept = 'flow', exact = false): string {
  return /* wgsl */ `${heldCarried(scale, kept)}
// The share of d's liquid its faces carry out this substep, summed: ${exact ? 'outCarried' : 'what was kept of its outward faces (.w, carryCourant, or carryClamped past the clamp), at this carry\'s k'}.
fn outShare(d: vec2i, n: i32) -> f32 {
${exact ? '  return outCarried(d, n);' : `  let q = clamp(d, vec2i(0), vec2i(n - 1));
  return ${kept}[q.x + q.y * n].w * heldK(n);`}
}
// The outShare of the face a → a + e's donor at Courant number c.
fn donorOut(a: vec2i, e: vec2i, c: f32, n: i32) -> f32 { return outShare(select(a + e, a, c >= 0.0), n); }
// A face's flux f at Courant number c, held to its donor's share (|c| of out) of what it holds, q, and never against the flow.
fn heldTo(f: vec4f, q: vec4f, c: f32, out: f32) -> vec4f {
  let cap = max(q, vec4f(0.0)) * (abs(c) / max(max(out, abs(c)), 1e-20));
  return select(clamp(f, -cap, vec4f(0.0)), clamp(f, vec4f(0.0), cap), c >= 0.0);
}
${HELD_DONOR_ANY}
`;
}
export const HELD_WGSL = heldWith('sub[0]');

/*
  carryClamped: each cell's summed outflow as its faces carry it this
  substep, over k, in place of the asked sum (.w), on a step whose largest
  face inside the dish asks past the clamp (the comment above; carryPlan
  sizes the dispatch, so on any other step it runs no workgroups). After
  carryPlan, before the first carry; the faces themselves are unchanged.
  A.b.y is the step's displacement, as carryCourant takes it.
*/
export const CARRY_CLAMPED = `${HEAD}
@group(0) @binding(2) var<storage, read_write> flow: array<vec4f>;
@group(0) @binding(3) var<storage, read> sub: array<f32>;
${heldCarried('sub[0]', 'flow')}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let k = heldK(n);
  if (k > 0.0) { flow[p.x + p.y * n].w = outCarried(p, n) / k; }
}`;

/*
  bodyAdvect's shape (one flux(a, e, n) that finds its own Courant number,
  and a main that sums four of them), after every other transform it takes
  (substepped, thinFaced, cornered, prebuiltFaces), so the face number copied
  out of its flux is the one that flux uses: its Courant number as
  `courant`, the helpers, and the main's four fluxes held.
*/
export function heldOutflow(src: string, name: string, heldWgsl = HELD_WGSL): string {
  const head = 'fn flux(a: vec2i, e: vec2i, n: i32) -> vec4f {\n';
  const cLine = '  let c = clamp(ve * k, -0.45, 0.45);\n';
  const sum = `  let d = flux(p, vec2i(1, 0), n) - flux(p - vec2i(1, 0), vec2i(1, 0), n)
        + flux(p, vec2i(0, 1), n) - flux(p - vec2i(0, 1), vec2i(0, 1), n);`;
  const at = src.indexOf(head);
  const end = at < 0 ? -1 : src.indexOf(cLine, at);
  const wall = 'return vec4f(0.0);';
  if (at < 0 || end < 0 || src.split(head).length !== 2 || src.split(sum).length !== 2 || src.includes('fn courant(')) {
    throw new Error(`${name} cannot hold its outflow: its flux, its Courant number or its main moved`);
  }
  const body = src.slice(at + head.length, end + cLine.length);
  if (body.split(wall).length !== 2 || body.includes('return c')) throw new Error(`${name} cannot hold its outflow: its flux's wall moved`);
  const courant = `// The face a → a + e's Courant number, as flux finds it.
fn courant(a: vec2i, e: vec2i, n: i32) -> f32 {
${body.replace(wall, 'return 0.0;')}  return c;
}
// A face's flux held to its donor's share (HELD_WGSL in wgsl/fluid/held.ts, PLAN 19ak-38d-2e).
fn held(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let c = courant(a, e, n);
  let f = flux(a, e, n);
  let d = select(a + e, a, c >= 0.0);
  if (!heldDonor(d, n)) { return f; }
  return heldTo(f, mx(d, n), c, outShare(d, n));
}
${heldWgsl}`;
  return (src.slice(0, at) + courant + src.slice(at)).replace(sum, `  let d = held(p, vec2i(1, 0), n) - held(p - vec2i(1, 0), vec2i(1, 0), n)
        + held(p, vec2i(0, 1), n) - held(p - vec2i(0, 1), vec2i(0, 1), n);`);
}

/*
  The old plate's faces, kept once a step (PLAN 19ak-38d-2f). bodyAdvect off
  a thin gap builds each face from the cells' velocities on both sides and
  the packed pressure's Rhie–Chow term (the part of the pressure's gradient
  the projection cannot see at the grid's scale): six velocity loads and six
  of the pressure a face, each face built by both its cells, in every carry
  of the step (the colour, the oil's share, the reaction, the liquids, the
  maze's sixths). None of what it reads changes between them. pressedFaces
  builds each cell's east and north face once, by bodyAdvect's own text
  (copied out of its flux, so it cannot drift from it), in the shape
  carryCourant keeps them on a thin gap; the carries read the faces from
  there (`keptFaces`), one entry a face where each built it twice before,
  and hold each to its donor's share of what its four faces carry
  (`heldWith('1.0', 'kept', true)`, the right share on every face, since
  these carries have no plan: the comment on 19ak-38d-2g above).
*/
const FACE_BLOCK = /  let t = vec2i\(e\.y, e\.x\);\n[^]*?  let ve = [^\n]*\n/;
const PRESSURE = 'var<storage, read> pr: array<f32>;';

/** Each cell's east and north face velocity, as the old plate's bodyAdvect builds them (z and w unused). */
export function pressedFaces(bodyAdvect: string): string {
  const block = bodyAdvect.match(FACE_BLOCK);
  if (!block) throw new Error('pressedFaces cannot copy bodyAdvect\'s face: its face velocity moved');
  return `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) ${PRESSURE}
@group(0) @binding(4) var<storage, read_write> kept: array<vec4f>;
${PACKED}
// The velocity through the face a → a + e, both cells inside the grid, as bodyAdvect's flux builds it.
fn faceVel(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
${block[0]}  return ve;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  // Nothing through the grid's wall, as the flux carries nothing there.
  var east = 0.0;
  var north = 0.0;
  if (p.x + 1 < n) { east = faceVel(p, x, n); }
  if (p.y + 1 < n) { north = faceVel(p, y, n); }
  kept[p.x + p.y * n] = vec4f(east, north, 0.0, 0.0);
}`;
}

/**
 * A face read from pressedFaces' buffer: the stored east or north one, or its
 * neighbour's negated. Exported for the old plate's give kernel
 * (airGiveKept.ts), which must size a cell's room by the very faces its carry
 * moves the liquid through.
 */
export const KEPT_FACE = /* wgsl */ `
// The velocity through the face a → a + e, both cells inside the grid, as pressedFaces built it this step.
fn keptVel(a: vec2i, e: vec2i, n: i32) -> f32 {
  let s = e.x + e.y;
  let w = select(a, a + e, s < 0);
  let f = kept[w.x + w.y * n];
  return f32(s) * select(f.y, f.x, e.x != 0);
}
`;

/**
 * An old-plate carry (bodyAdvect's face, built where its flux or courant
 * builds it) reading pressedFaces' kept faces from the pressure's slot.
 */
export function keptFaces(src: string, name: string): string {
  const at = Math.min(...['fn flux(', 'fn courant('].map((f) => src.indexOf(f)).filter((i) => i >= 0));
  if (!FACE_BLOCK.test(src) || !Number.isFinite(at) || src.split(PRESSURE).length !== 2 || src.split(PACKED).length !== 2) {
    throw new Error(`${name} cannot read the old plate's kept faces: its face velocity, its pressure or its flux moved`);
  }
  const out = (src.slice(0, at) + KEPT_FACE + src.slice(at))
    .replace(PRESSURE, 'var<storage, read> kept: array<vec4f>;')
    .replace(PACKED, '')
    .replace(FACE_BLOCK, '  let ve = keptVel(a, e, n);\n');
  if (out.includes('packedAt(') || FACE_BLOCK.test(out)) throw new Error(`${name} still reads the pressure or builds a face after taking the kept faces`);
  return out;
}

/** The held outflow for the old plate's carries, one pass each (no plan): k = A.b.y · n, the faces kept by pressedFaces, the share over what they carry. */
export const HELD_KEPT = heldWith('1.0', 'kept', true);
