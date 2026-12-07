/**
 * A cell gives out no more than it holds (PLAN 19ak-38d-2e): each face's
 * outflow held to its donor's share of what the donor has, for the thin gap's
 * planned carries of an amount (bodyAdvectSub, bodyAdvectPairSub,
 * bodyAdvectSharpSub, the split carries, and their Air kernels).
 */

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
  clamp: the same as the clamped faces' wherever the plan's substeps hold
  every face under 0.45 of a cell, which is every step the plan is not
  capped (sub[3], 53-2). On a step past the cap a face asks more than it
  carries, the sum is over what the faces carry and each is held tighter
  than it needs: a source then gives 0.45 of its colour over what its faces
  asked, where its liquid leaves whole (the colour behind its liquid, as the
  clamp already leaves it; PLAN 19ak-38d-2g). Never more than it holds.

  Not taken here: the old plate's bodyAdvect, bodyAdvectSplit and the maze's
  bodyAdvectThin build each face from the cells' velocities (about a dozen
  loads a face) and have no kept sum; they run one step or six, not the
  plan's substeps, and PLAN 19ak-38d-2f holds them.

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
export const HELD_DONOR_LIQUID = 'fn heldDonor(q: vec2i, n: i32) -> bool { return liquidAt(q, n) >= 1.0; }';

export const HELD_WGSL = /* wgsl */ `
// The share of d's liquid its faces carry out this substep, summed: what carryCourant kept of its outward faces (.w), at this substep's k.
fn outShare(d: vec2i, n: i32) -> f32 {
  let q = clamp(d, vec2i(0), vec2i(n - 1));
  return flow[q.x + q.y * n].w * (A.b.y * sub[0] * f32(n));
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

/*
  bodyAdvect's shape (one flux(a, e, n) that finds its own Courant number,
  and a main that sums four of them), after every other transform it takes
  (substepped, thinFaced, cornered, prebuiltFaces), so the face number copied
  out of its flux is the one that flux uses: its Courant number as
  `courant`, the helpers, and the main's four fluxes held.
*/
export function heldOutflow(src: string, name: string): string {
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
${HELD_WGSL}`;
  return (src.slice(0, at) + courant + src.slice(at)).replace(sum, `  let d = held(p, vec2i(1, 0), n) - held(p - vec2i(1, 0), vec2i(1, 0), n)
        + held(p, vec2i(0, 1), n) - held(p - vec2i(0, 1), vec2i(0, 1), n);`);
}
