/**
 * Edge Lamps on the plate: which places a lamp at the side of the dish lights
 * (PLAN 62-4). lib/edgeLamp.ts says where the lamps stand, how the song walks
 * them and what a drum's torch is; this works out what of their light the lens
 * takes in, a pixel at a time.
 *
 * The same optics as the black band a drop has under the ordinary lamp
 * (plateTransmit.ts, DROP_NA), asked the other way round. The projection lens
 * takes light that comes up through the plate within DROP_NA of straight. Under
 * the ordinary lamp that is what fills it, and a rim, which bends the light out
 * of it, is dark. A lamp at the side sends its light through at a slant, past
 * the lens, so a level place is dark; and a rim is lit where it bends that same
 * light the other way, back into the lens.
 *
 * In the lens's own plane, one unit being its radius, a lamp is a disc
 * LAMP_SPAN wide centred LAMP_SLANT out, on the side the lamp is: from just
 * outside the lens (1.1) to light skimming along the glass (4, sine 1). A
 * surface that bends the light by D moves the disc by D, and what comes through
 * is how much of the lens it then covers (pupilPass, lampField.ts), since a
 * lens keeps a lamp's own brightness and only its area can be lost. Level
 * liquid covers none, exactly, so the black is black and not a dark gray.
 *
 * Which way a place bends the light, and how far:
 *
 *   - **Liquid** bends it toward the longer optical path, by that path's slope,
 *     which the derive pass has (oplTheta). Oil in water is a longer path, so
 *     a drop of it shines on the side away from the lamp.
 *   - **A pocket of air** bends it outward from its middle, crossing the wall
 *     once on each side, or off the wall's face where that is a mirror. So a
 *     bubble shines on the side toward the lamp, and a room with both in it
 *     tells them apart as a real one does.
 *   - **A bead of oil** is a ball or a flattened one, bending inward.
 *
 * Then it crosses the dye like any light, so a rim behind a colour has it.
 *
 * Two things are held simpler than they are. A lamp's disc is the same size and
 * slant wherever the place is, where a real one looks smaller and lower from
 * across the dish (its brightness does fall with the distance). And the light
 * is asked for along the straight line down from the lens, one line a pixel,
 * with the lens's width kept in the disc's.
 */
import { EDGE_LIGHTS } from '../../lib/edgeLamp';

/** Where a lamp's disc is in the lens's plane, and its radius, in the lens's own radii. */
export const LAMP_SLANT = 2.55, LAMP_SPAN = 1.45;

export const SIDE_LAMPS_WGSL = /* wgsl */ `
/* A pocket's own side light at this pixel, linear and through its liquid, and how much of the pixel is the pocket. */
var<private> edgeAir: vec4f = vec4f(0.0);
/* The same for a bead of oil, over the liquid and under no pocket. */
var<private> edgeBead: vec4f = vec4f(0.0);

/* The side lamps' light where the plate at p bends light along d by 1, in the lens's radii, times bend. */
fn edgeLit(p: vec2f, d: vec2f, bend: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  for (var i = 0; i < ${EDGE_LIGHTS}; i++) {
    let L = U.edgeLight[i].rgb;
    if (max(L.r, max(L.g, L.b)) <= 1e-4) { continue; }
    let at = U.edgeAt[i];
    let to = at.xy - p;
    let far2 = dot(to, to);
    let toward = select(vec2f(1.0, 0.0), to * inverseSqrt(max(far2, 1e-12)), far2 > 1e-10);
    // The square law from a lamp at.z over the liquid; a torch's hood takes it down once more (at.w).
    let s = 1.0 + far2 / max(at.z * at.z, 1e-6);
    // |S·slant - D|, a channel at a time, since each colour is bent by its own index.
    let along = dot(toward, d);
    let off2 = vec3f(${(LAMP_SLANT * LAMP_SLANT).toFixed(4)}) - ${(2 * LAMP_SLANT).toFixed(3)} * along * bend + bend * bend;
    sum += L * pupilPass(sqrt(max(off2, vec3f(0.0))), vec3f(${LAMP_SPAN.toFixed(3)})) / (s * mix(1.0, s, at.w));
  }
  return sum * ${(LAMP_SPAN * LAMP_SPAN).toFixed(4)};
}

/*
  A pocket of air's wall, eight points across the pixel along the radius: the
  wall is a pixel or two wide on the whole plate, and one point of it drew the
  ring in beads. out: straight out from its middle; rB, rimB, rho: this pixel's
  distance, the pocket's radius and half the gap, plate widths; spx: a pixel.
  The lines and the wall's face are bubbleLight's (bubbleOptics.ts), which has
  the reasons: twice bent the same way through the pocket, or once turned back
  at the wall past the critical angle, and what the dish's own face lets out.
*/
fn edgeBubble(p: vec2f, out: vec2f, rB: f32, rimB: f32, rho: f32, ball: f32, spx: f32, through: vec3f) -> vec3f {
  let n = bubbleIndex(bubbleOil);
  let thr = max(lightOf(clamp(through, vec3f(0.0), vec3f(1.0))), vec3f(1e-5));
  var sum = vec3f(0.0);
  for (var k = 0; k < 8; k++) {
    let rk = max(rB + (f32(k) - 3.5) * 0.125 * spx, 0.0);
    if (rk >= rimB) { continue; }
    let s = dropBand(rk / max(rimB, 1e-6), rimB, rho);
    if (s <= 0.0) { continue; }
    let c = sqrt(max(0.0, 1.0 - s * s));
    let st = n * s;
    let ct = sqrt(max(vec3f(0.0), vec3f(1.0) - st * st));
    let rs = (n * c - ct) / (n * c + ct);
    let rp = (vec3f(c) - n * ct) / (vec3f(c) + n * ct);
    let turned = st < vec3f(1.0);
    let Rf = select(vec3f(1.0), 0.5 * (rs * rs + rp * rp), turned);
    let sinIn = n * sin(2.0 * (asin(min(st, vec3f(1.0))) - asin(s)));
    let sinOff = n * (2.0 * s * c);
    let T = select(vec3f(0.0), (vec3f(1.0) - Rf) * (vec3f(1.0) - Rf) * faceLeaves(sinIn, n), turned);
    var lit = T * edgeLit(p, out, sinIn / DROP_NA);
    if (s > c) { lit += Rf * faceLeaves(sinOff, n) * edgeLit(p, out, sinOff / DROP_NA); }
    sum += lit * pow(thr, vec3f(clamp(1.0 - min(ball, 1.0) * c, 0.0, 1.0)));
  }
  return sum * 0.125;
}

/* A bead of oil in the water: a ball or a flattened one, bent inward at both faces, four points across the pixel. */
fn edgeDrop(p: vec2f, inward: vec2f, r: f32, R: f32, rho: f32, spx: f32) -> vec3f {
  var sum = vec3f(0.0);
  for (var k = 0; k < 4; k++) {
    let s = dropBand(clamp(r + (f32(k) - 1.5) * 0.25 * spx / max(R, 1e-5), 0.0, 1.0), R, rho);
    let sinOut = N_WATER * sin(2.0 * (asin(s) - asin(s * N_WATER / N_OIL)));
    if (sinOut < 1.0) { sum += edgeLit(p, inward, vec3f(sinOut / DROP_NA)); }
  }
  return sum * 0.25;
}

/*
  Which way the liquid's optical path climbs at uv: the path is in the derive
  pass's w, a cell at a time. Two rings of eight taps, the reach of that pass's
  own slope (derive.ts): the pass keeps how steep a rim is and not which way it
  faces, and a difference across a cell and a half read the solver's 8-bit oil
  a step at a time, so a round rim's lit side ended in cell-sized patches.
*/
fn edgeClimb(uv: vec2f) -> vec2f {
  let cell = 1.0 / U.logicalGrid;
  var g = vec2f(0.0);
  for (var k = 0; k < 8; k++) {
    let a = 0.7853982 * f32(k);
    let d = vec2f(cos(a), sin(a));
    g += d * (tex2(derived0, uv + d * (1.2 * cell)).w + tex2(derived0, uv + d * (2.4 * cell)).w);
  }
  let m = dot(g, g);
  return select(vec2f(0.0), g * inverseSqrt(max(m, 1e-20)), m > 1e-14);
}

/* The side light a slope of the liquid bends in at uv, theta the sine it bends by. Nothing under a tenth of the lens reaches it. */
fn edgeLiquid(uv: vec2f, theta: f32) -> vec3f {
  let bend = theta / DROP_NA;
  if (bend <= ${(LAMP_SLANT - LAMP_SPAN - 1).toFixed(3)}) { return vec3f(0.0); }
  return edgeLit(uv, edgeClimb(uv), vec3f(bend));
}

/*
  c is the picture under the lamp below; liquid the side light the liquid's own
  slopes bend in; through the dish's transmission. The dial crosses from one to
  the other to 1 and is more light past it. Held to white by the brightest
  channel on a soft shoulder, as the fires are, so a bright rim keeps its hue.
  The shoulder is the side light's alone, in the room the lamp below leaves:
  over both, it took clear water under that lamp from white to 242 at the
  dial's first hair, the whole picture 13 of 255 darker in one step.
*/
fn edgeLightOver(c: vec3f, liquid: vec3f, through: vec3f) -> vec3f {
  let clear = lightOf(clamp(through, vec3f(0.0), vec3f(1.0)));
  var side = mix(liquid * clear, edgeBead.rgb * clear, edgeBead.a);
  side = mix(side, edgeAir.rgb, edgeAir.a);
  let below = soapDecode(clamp(c, vec3f(0.0), vec3f(1.0))) * (1.0 - min(U.edgeLamp, 1.0));
  side *= U.edgeLamp;
  let room = max(1.0 - max(below.r, max(below.g, below.b)), 1e-4);
  let top = max(side.r, max(side.g, side.b)) / room;
  let held = select(top, 0.7 + 0.3 * (1.0 - exp(-(top - 0.7) / 0.3)), top > 0.7);
  return soapEncode(below + side * (held / max(top, 1e-5)));
}
`;
