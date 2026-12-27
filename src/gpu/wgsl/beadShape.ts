/**
 * The oil beads read by the plate, at the screen's own resolution where it
 * can (PLAN 38h-17), kept beside `plate.ts` and built into it where its bead
 * helpers stood (`beadWide`, `beadAt`, `beadColour` moved here with it).
 *
 * ── What was reported ──
 *
 * The owner, 2026-11-11, after 38h-15 made the bubbles round: "Fix the small
 * bubbles as well." Filmed on the Mac in Macro Bead, the small round things
 * with a dark wall and a lens inside, 40 to 60 pixels across, had wavy,
 * scalloped outlines. They are the oil beads (`beads`, `lib/beads.ts`), not
 * bubbles: Macro Bead lays them at 0.7 and a closeup at 2.1x frames them.
 * The lab, with Macro Bead's settings on a plate of beads and bubbles at
 * 3.2x, shows the same thing: every bead's rim a saw edge, every bubble's
 * round (38h-15).
 *
 * ── Why ──
 *
 * The same disease as the bubbles had. Each bead is an exact disc the CPU
 * moves, with a centre and a radius, and the GPU draws its mask from that
 * list (`gpu/beadMask.ts`, 14ab-6): but into a 512² picture of eight-bit
 * channels, and the plate reads the picture back through bilinear
 * filtering. In the closeup a mask texel is six to ten screen pixels, so the
 * coverage's contour is a polygon of hyperbolic pieces, one per texel, and
 * the dome the lens reads its push from (`dropLens`: the gradient of an
 * eight-bit height over a texel either way) steps by a level of 255 per
 * texel. The radius it infers from that gradient (1/|∇h|) jumps where the
 * steps do, and the push with it, so the wall the camera sees through the
 * bead's edge swings in and out round the rim: the scallops.
 *
 * ── What changed ──
 *
 * For the rings (`beadDrops` 0, every shipped look but those that turn the
 * drops on), the mask is one function of a point: each bead's coverage and
 * dome over the ones before it, and the rims added (`beadRings` in
 * `wgsl/beadMask.ts`). So the plate now evaluates that same function at the
 * point it is drawing, from the same list and the same tiles the mask was
 * drawn from, at float precision, with the edge's antialiasing one screen
 * pixel wide instead of one mask texel. The dome is exact, its gradient is
 * the disc's, and the outline is round at any zoom. The picture is still
 * drawn and stays the fallback: for the drops, whose walls and filled holes
 * take three passes over neighbours a single point cannot see, and for a
 * picture handed in place of a list (the lab's canvas masks).
 *
 * Cost: one tile's beads twice over (coverage, then rims), at each of the
 * lens's five reads, only where `beads` is on. A tile is sixteen mask texels
 * and holds a handful of beads; perf §46 measures it on the Mac.
 *
 * ── Drops mode too (PLAN 38r-2c) ──
 *
 * Drops mode (`beadArgs.wide == 1u`) had stayed on the 1024 × 512 picture
 * (`beadTex`), whose texel is 0.00195 of the plate: under the real 2 mm gap
 * (`DROP_HALF_GAP` 0.005) a ball drop is only 2.5 texels across its radius,
 * so central differences a texel apart straddle apex and contact. On main,
 * `npm run dropslist` found the projected ball's dark ring on 12 to 21 of 96
 * rays (at 0.82 to 0.85 instead of 0.712), ragged by 0.106 of the radius in
 * the closeup, and found a pancake's thin band on only 28 of 96 rays.
 *
 * So `beadDropHit` now evaluates Drops mode from the same packed list too:
 * the merge oval (`b.q.z`, `b.u`), the straight and Laplace-curved walls
 * packed right after the tile entries inside `beadTiles` (no new storage
 * binding past the display pass's limit), the smooth-min pillowed dome, and
 * any carried passenger (`b.inn`, `b.icol`). Evaluating pressed drops from
 * the list as well keeps their walls and dark lines sharp at screen
 * resolution instead of kicking every touching pair in a crowd back to the
 * 512² picture. Only a clamped-wall hole pixel (inside some drop's circle but
 * past every clamped wall, which `beadHoles` fills from a neighbour) and a
 * canvas mask handed in place of a list (`beadArgs.S == 0u`) still read
 * `beadTex`. `beadColour` reads the winning drop's float colour (blended with
 * its passenger over a screen-pixel edge) from the same list so the dye
 * matches the crisp dark edge instead of lagging on the 512² grid.
 */
import { BEAD_STRUCT_WGSL } from './beadMask';
import { BEAD_TILE } from '../../lib/beadPack';

export const BEAD_SHAPE_WGSL = /* wgsl */ `
${BEAD_STRUCT_WGSL}
/** What gpu/beadMask.ts was last handed (its Args); S 0 when the plate has no list to read, only a picture. */
struct BeadArgs {
  S: u32,
  tiles: u32,
  wide: u32,
  amount: f32,
}
@group(0) @binding(22) var<uniform> beadArgs: BeadArgs;
@group(0) @binding(23) var<storage, read> beadList: array<Bead>;
@group(0) @binding(24) var<storage, read> beadTiles: array<u32>;
const BEAD_TILE_PX: f32 = ${BEAD_TILE}.0;

fn beadWide() -> bool {
  let d = textureDimensions(beadTex);
  return d.x > d.y;
}

/*
  The rings' mask at uv, as beadRings draws a texel of it, at uv itself.
  Coverage ramps over w mask pixels: a screen pixel (uvToFluid's scale) in
  the mask's units, never wider than the texel the picture ramped over.
*/
fn beadRingsAt(uv: vec2f) -> vec4f {
  let S = f32(beadArgs.S);
  let T = beadArgs.tiles;
  let pos = uv * S;
  let tc = clamp(vec2i(floor(pos / BEAD_TILE_PX)), vec2i(0), vec2i(i32(T) - 1));
  let t = u32(tc.y) * T + u32(tc.x);
  let list = T * T + 1u;
  let w = clamp(S / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom), 1e-3, 1.0);
  var col = vec3f(0.0);
  var rim = 0.0;
  for (var k = beadTiles[t]; k < beadTiles[t + 1u]; k++) {
    let b = beadList[beadTiles[list + k]];
    let rr = b.p.z;
    let d = length(pos - b.p.xy);
    let lw = b.q.y;
    rim += b.q.x * clamp((lw * 0.5 - abs(d - (rr - lw * 0.5))) / w + 0.5, 0.0, 1.0);
    let cov = clamp((rr - d) / w + 0.5, 0.0, 1.0);
    if (cov <= 0.0) { continue; }
    let a = cov * b.p.w;
    col = vec3f(1.0, 0.0, 1.0 - min(d / rr, 1.0)) * a + col * (1.0 - a);
  }
  return vec4f(col.r, min(rim, 1.0), col.b, 1.0);
}

fn beadTexAt(uv: vec2f) -> vec4f {
  if (!beadWide()) { return tex2(beadTex, uv); }
  let w = f32(textureDimensions(beadTex).x);
  return tex2(beadTex, vec2f(clamp(uv.x * 0.5, 0.5 / w, 0.5 - 1.0 / w), uv.y));
}

fn beadColourTex(uv: vec2f) -> vec3f {
  let w = f32(textureDimensions(beadTex).x);
  return tex2(beadTex, vec2f(clamp(0.5 + uv.x * 0.5, 0.5 + 1.0 / w, 1.0 - 0.5 / w), uv.y)).rgb;
}

struct BeadHit { mask: vec4f, col: vec3f }

/*
  Drops mode evaluated at uv straight from the packed list and the walls
  packed at the tail of beadTiles (PLAN 38r-2c), antialiased over a screen
  pixel w rather than a mask texel. Matches rasterDrops' arithmetic for
  ovals, Laplace-curved and straight walls, smooth-min pillowed domes, and
  carried passengers, keeping coverage hard across shared walls so no plate
  gap opens between pressed drops. Falls back to beadTex only on the rare
  triangle pixel left past every clamped wall inside a drop's circle (filled
  by beadHoles), or when no list is bound (beadAt / beadColour).
*/
fn beadDropHit(uv: vec2f, wantCol: bool) -> BeadHit {
  let S = f32(beadArgs.S);
  let T = beadArgs.tiles;
  let pos = uv * S;
  let tc = clamp(vec2i(floor(pos / BEAD_TILE_PX)), vec2i(0), vec2i(i32(T) - 1));
  let t = u32(tc.y) * T + u32(tc.x);
  let list = T * T + 1u;
  let cutBase = list + beadTiles[T * T];
  let w = clamp(S / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom), 1e-3, 1.0);
  var own = 0.0;
  var best = -1;
  var hole = false;
  var out = vec4f(0.0, 0.0, 0.0, 1.0);
  for (var k = beadTiles[t]; k < beadTiles[t + 1u]; k++) {
    let idx = beadTiles[list + k];
    let b = beadList[idx];
    let R = b.p.z;
    let v = pos - b.p.xy;
    let A = b.q.z;
    var d: f32;
    if (A > 1.0) {
      let along = (v.x * b.u.x + v.y * b.u.y) / A;
      let across = (v.y * b.u.x - v.x * b.u.y) * A;
      d = sqrt(along * along + across * across);
    } else {
      d = length(v);
    }
    if (d > R + 0.5 * w) { continue; }
    var edge = R - d;
    var second = 1e9;
    var wall = 1e9;
    for (var q = b.cut0; q < b.cut0 + b.nCut; q++) {
      let co = cutBase + q * 4u;
      let c = vec4f(
        bitcast<f32>(beadTiles[co]),
        bitcast<f32>(beadTiles[co + 1u]),
        bitcast<f32>(beadTiles[co + 2u]),
        bitcast<f32>(beadTiles[co + 3u]),
      );
      var s: f32;
      if (c.w == 0.0) {
        s = c.z - (v.x * c.x + v.y * c.y);
      } else {
        let along = c.z - c.w;
        let ax = v.x - c.x * along;
        let ay = v.y - c.y * along;
        s = c.w - sign(c.w) * sqrt(ax * ax + ay * ay);
      }
      wall = min(wall, s);
      if (s < edge) { second = edge; edge = s; } else if (s < second) { second = s; }
    }
    let kS = 0.2 * R;
    let gap = second - edge;
    let hS = select(0.0, (kS - gap) / kS, gap < kS);
    let soft = edge - hS * hS * kS * 0.25;
    let cov = select(0.0, clamp((R - d) / w + 0.5, 0.0, 1.0), wall > 0.0);
    if (cov <= 0.0) {
      if (wall <= 0.0 && d < R) { hole = true; }
      continue;
    }
    let a = cov * b.p.w;
    if (a <= own) { continue; }
    own = a;
    best = i32(idx);
    let h = clamp(soft / R, 0.0, 1.0);
    let ring = clamp((b.q.y - edge) / w + 0.5, 0.0, 1.0) * cov * b.q.x;
    out = vec4f(a, ring, a * h, 1.0);
  }
  var col = vec3f(0.0);
  if (best >= 0) {
    let b = beadList[u32(best)];
    if (wantCol) { col = b.col.rgb; }
    if (b.col.w > 0.0) {
      let iR = b.inn.z;
      let iEdge = iR - length(pos - b.inn.xy);
      let iCov = clamp(iEdge / w + 0.5, 0.0, 1.0);
      if (iCov > 0.0) {
        let iH = min(1.0, iEdge / iR);
        let wt = iCov * beadArgs.amount;
        let iRing = clamp((b.inn.w - iEdge) / w + 0.5, 0.0, 1.0) * wt * b.q.x;
        out.g = max(out.g, iRing);
        let under = out.b / max(out.r, 1e-6);
        out.b = out.r * (under + (iH - under) * wt);
        if (wantCol) { col = mix(col, b.icol.rgb, wt); }
      }
    }
    return BeadHit(out, col);
  }
  if (hole) {
    return BeadHit(beadTexAt(uv), select(col, beadColourTex(uv), wantCol));
  }
  return BeadHit(out, col);
}

/*
  How fine the beads are resolved where they are read, in plate uv: the
  scale the drop lens takes its dome's gradient over and the projector's
  band is softened by (dropLens.ts, the Oil drops block in plate/bubblesDrops.ts).

  Read from a picture, that is the picture's texel: finer taps would only
  read the bilinear filter's ramp between two texels. Read from the list it
  was a texel too, until the real 1 mm half gap (PLAN 38r-2) made a round
  drop at most 0.005 of the plate across its radius, two and a half texels
  of the 512² mask. Central differences a texel either way then straddle
  the apex over the inner two fifths of the radius (the dome reads level, no
  size at all) and the contact over the outer two fifths (past it the dome
  reads 0 where the cone would go on falling, so the slope halves and the
  size it implies doubles, and a ball reads as a pancake whose dark band is
  a sliver): npm run droplens measured no dark ring round the small drop at
  all (its half point "Infinity"). The list is exact at any point, for both
  rings and drops (PLAN 38r-2c), so there the scale is the edge's own
  antialiasing, a screen pixel (beadRingsAt's w), never wider than the texel.
*/
fn beadEdge() -> f32 {
  let texel = 1.0 / f32(textureDimensions(beadTex).y);
  if (beadArgs.S > 0u && beadArgs.wide == 1u) {
    return min(texel, 1.0 / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom));
  }
  if (beadArgs.S > 0u && beadArgs.wide == 0u) {
    return min(texel, 1.0 / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom));
  }
  return texel;
}

/** Plate uv to the mask's own. Both rings and drops read the packed list when
    bound (falling back to beadTex for clamped-wall holes or a canvas mask). */
fn beadAt(uv: vec2f) -> vec4f {
  if (beadArgs.S > 0u && beadArgs.wide == 0u) { return beadRingsAt(uv); }
  if (beadArgs.S > 0u && beadArgs.wide == 1u) { return beadDropHit(uv, false).mask; }
  return beadTexAt(uv);
}
/** The drop's colour at uv, as seen lit; only a wide mask has one. */
fn beadColour(uv: vec2f) -> vec3f {
  if (beadArgs.S > 0u && beadArgs.wide == 1u) { return beadDropHit(uv, true).col; }
  return beadColourTex(uv);
}
`;
