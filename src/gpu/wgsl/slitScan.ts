/**
 * The slit-scan camera in WGSL (PLAN 59-20): one text, two passes. What the
 * camera is: gpu/slitScan.ts.
 *
 * `SLIT_EXPOSE_WGSL` prints the slit onto the rows of film that ran past it
 * since the last frame. `SLIT_VIEW_WGSL` shows the film: every pixel is a
 * place along the slit and a length of film ago, and the picture is only that
 * lookup. Nothing in it is drawn.
 *
 * (No backticks inside the WGSL: one ends the template literal holding it.)
 */
import { layOut, wgslStruct, type Field } from '../uniforms';

/** Places along the slit, and rows of film kept: 32 MB at half floats (2× sharper horizontal dye resolution on gate & tunnel walls). */
export const SLIT_WIDE = 2048, SLIT_ROWS = 2048;
/**
 * Rows printed ahead of the newest, off the picture as it is now, for the next
 * frame to print over by degrees: at Slit Speed 4 and thirty frames a second,
 * 26 rows run between two frames. Past the end of the film anything shows
 * (the longest run in view is 2,000 rows).
 */
export const SLIT_AHEAD = 40;
/** Rows of film to one tunnel half-width of depth. */
export const SLIT_DEEP = 400;
/** Rows of film to one swing of the slit out and back: three and a half seconds at Slit Speed 1. */
export const SLIT_SWING = 680;
/** A tunnel wall's distance from the eye, in the frame's units (the short side is 1): what is one half-width deep stands this far from the middle. */
export const SLIT_WALL = 0.2;

const SLIT_FIELDS: Field[] = [
  { name: 'hs', type: 'vec2f', note: 'half the frame, its short side 1' },
  { name: 'eye', type: 'vec2f', note: 'where the tunnel\'s far end stands' },
  { name: 'px', type: 'f32', note: 'one pixel in those units' },
  { name: 'shape', type: 'f32', note: 'an index into SLIT_SHAPES' },
  { name: 'amount', type: 'f32', note: 'how much of the wall is film' },
  { name: 'place', type: 'f32', note: 'where the slit stands, 0 to 1' },
  { name: 'sweep', type: 'f32', note: 'how far it is carried either side of there' },
  { name: 'phase', type: 'f32', note: 'and where in that swing the newest row was, radians' },
  { name: 'at', type: 'f32', note: 'the film\'s position, in rows, within the ring' },
  { name: 'reach', type: 'f32', note: 'rows in view' },
  { name: 'turn', type: 'f32', note: 'the camera\'s turn now, radians' },
  { name: 'turnRow', type: 'f32', note: 'and how much of it one row brought' },
  { name: 'last', type: 'f32', note: 'the newest row being exposed' },
  { name: 'gel', type: 'vec3f', note: 'what the gel in front of the lamp does to its light, 1 where there is none' },
  { name: 'lamp', type: 'f32', note: 'the lamp behind the slit' },
  { name: 'gelAt', type: 'f32', note: 'where along the slit the gel\'s flag begins, 0 to 1' },
  { name: 'gelSpan', type: 'f32', note: 'and how much of the slit it covers' },
  { name: 'shutRow', type: 'f32', note: 'the row of film the shutter last crossed on, far off when there is none' },
  { name: 'shut', type: 'f32', note: 'how much of the light it stopped there' },
  { name: 'shutRows', type: 'f32', note: 'and over how many rows' },
  { name: 'near', type: 'f32', note: 'rows of depth at the frame\'s furthest corner, where the newest film is shown' },
  { name: 'ran', type: 'f32', note: 'rows run since the last frame, each to be a moment between the two; 0 when there is none to go from' },
];
export const SLIT_LAYOUT = layOut(SLIT_FIELDS);

const SLIT_HEAD = /* wgsl */ `
${wgslStruct('Slit', SLIT_LAYOUT)}
@group(0) @binding(0) var<uniform> S: Slit;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var live: texture_2d<f32>;
const TAU: f32 = 6.28318530718;
const ROWS: f32 = ${SLIT_ROWS}.0;
const WIDE: f32 = ${SLIT_WIDE}.0;
const SWING: f32 = ${SLIT_SWING}.0;
const AHEAD: f32 = ${SLIT_AHEAD}.0;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const SLIT_EXPOSE_WGSL = `${SLIT_HEAD}
/** The picture's own light at a place in the frame's units, mirrored at the edge. */
fn seen(p: vec2f) -> vec3f {
  let uv = (p / S.hs + 1.0) * 0.5;
  let m = abs(fract(uv * 0.5 + 0.5) * 2.0 - 1.0);
  return max(textureSampleLevel(live, samp, m, 0.0).rgb, vec3f(0.0));
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let u = pos.x / WIDE;
  // Rows older than the newest one, round the ring; the ones ahead of it are below 0.
  let round = (S.last - floor(pos.y) + ROWS) % ROWS;
  let behind = select(round, round - ROWS, round >= ROWS - AHEAD);
  // The swing is by the row and not the frame, so a fast film is a smooth one.
  let place = clamp(S.place + 0.5 * S.sweep * sin(S.phase - behind * TAU / SWING), 0.0, 1.0);
  var p = vec2f(0.0);
  var across = vec2f(0.0);
  if (S.shape < 0.5) {
    let a = u * TAU + S.turn - behind * S.turnRow;
    across = vec2f(cos(a), sin(a));
    p = across * mix(0.08, 0.49, place);
  } else if (S.shape < 1.5) {
    let up = select(-1.0, 1.0, u >= 0.5);
    p = vec2f((fract(u * 2.0) * 2.0 - 1.0) * S.hs.x, up * mix(0.02, 0.96, place) * S.hs.y);
    across = vec2f(0.0, 1.0);
  } else {
    p = vec2f((place * 2.0 - 1.0) * 0.96 * S.hs.x, (u * 2.0 - 1.0) * S.hs.y);
    across = vec2f(1.0, 0.0);
  }
  /*
    A slit has a width, and takes in all the light across it (2D supersampled
    both across and softly along the slit tangent so the 512² fluid cells
    never project saw-toothed or blocky texels onto magnified near walls).
  */
  let w = across * 0.0028;
  let tang = vec2f(-across.y, across.x) * 0.0026;
  let c0 = 0.5 * seen(p) + 0.25 * (seen(p - tang) + seen(p + tang));
  let c = 0.34 * c0
    + 0.23 * (seen(p - w) + seen(p + w))
    + 0.10 * (seen(p - 2.0 * w) + seen(p + 2.0 * w));
  /*
    Film does not stop for a frame. The rows that ran since the last one saw
    every moment between the two pictures, so each is a mix of them: the last
    picture is what these rows already hold, printed ahead, and this one is
    laid over by how far along the row came. All of them off this picture, the
    liquid jumped once a frame, and a film (the Mac app's, 2026-12-23) showed
    the near walls as a staircase, a tread for every frame.
  */
  let mine = select(1.0, 1.0 - behind / S.ran, S.ran > 0.0 && behind >= 0.0);
  // The shutter's hairline: rows of film, the nearer way round the ring.
  let off = abs(floor(pos.y) - S.shutRow);
  let dark = S.shut * (1.0 - smoothstep(0.5 * S.shutRows, 0.5 * S.shutRows + 1.0, min(off, ROWS - off)));
  // The gel is a flag over part of the slit, soft at its two ends.
  let along = fract(u - S.gelAt);
  let flag = smoothstep(0.0, 0.015, along) * (1.0 - smoothstep(S.gelSpan - 0.015, S.gelSpan, along));
  return vec4f(c * S.lamp * mix(vec3f(1.0), S.gel, flag) * (1.0 - dark), mine);
}
`;

export const SLIT_VIEW_WGSL = `${SLIT_HEAD}
@group(0) @binding(3) var film: texture_2d<f32>;

/**
 * Smooth cubic B-spline interpolation along the slit axis u
 * (eliminates magnified bilinear texel stair-stepping on near walls) combined
 * with 8-tap row averaging along the perspective depth axis.
 */
fn sampleFilmCubicU(u: f32, v: f32) -> vec3f {
  let x = u * WIDE - 0.5;
  let f = fract(x);
  let i = floor(x);
  let f2 = f * f;
  let f3 = f2 * f;
  // Cubic B-spline weights (non-ringing, C² smooth across magnified slit walls)
  let w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  let w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  let w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  let w3 = f3 / 6.0;
  let s0 = w0 + w1;
  let s1 = w2 + w3;
  let u0 = (i - 0.5 + w1 / s0) / WIDE;
  let u1 = (i + 1.5 + w3 / s1) / WIDE;
  return s0 * textureSampleLevel(film, samp, vec2f(u0, v), 0.0).rgb
       + s1 * textureSampleLevel(film, samp, vec2f(u1, v), 0.0).rgb;
}

fn printed(u: f32, ago: f32, span: f32) -> vec3f {
  var c = vec3f(0.0);
  // Span at least one frame-step of rows so 30fps temporal blends stay smooth without saw-tooth notches.
  let w = clamp(span, max(4.0, S.ran * 1.15), 48.0);
  for (var i = 0; i < 8; i++) {
    let row = S.at - clamp(ago + ((f32(i) + 0.5) / 8.0 - 0.5) * w, 1.0, ROWS - AHEAD - 3.0);
    c += sampleFilmCubicU(u, (row + 0.5) / ROWS);
  }
  return c / 8.0;
}
fn mirrored(v: f32) -> f32 { return abs(fract(v * 0.5 + 0.5) * 2.0 - 1.0); }

@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let was = max(textureLoad(live, vec2i(pos.xy), 0).rgb, vec3f(0.0));
  let p = (pos.xy / vec2f(textureDimensions(live)) * 2.0 - 1.0) * S.hs;
  let co = cos(S.turn);
  let si = sin(S.turn);
  let q = vec2f(co * p.x + si * p.y, co * p.y - si * p.x);
  // Half a place in from each end of a line, so the filter does not reach round to the other.
  let inset = 1.0 / WIDE;
  var c = vec3f(0.0);
  if (S.shape < 1.5) {
    let d = p - S.eye;
    let round = S.shape < 0.5;
    // How far from the middle, or from the line the two walls meet at.
    let r = max(select(abs(q.y), length(d), round), 0.25 * S.px);
    // One half-width of depth stands SLIT_WALL out, two at half of that: a wall seen in perspective.
    let z = ${SLIT_WALL} / r;
    let rows = z * ${SLIT_DEEP}.0;
    var u = atan2(d.y, d.x) / TAU;
    if (!round) {
      let along = mirrored(0.5 + 0.5 * q.x * z * 0.9 / S.hs.x);
      u = mix(inset, 0.5 - inset, along) + select(0.0, 0.5, q.y > 0.0);
    }
    c = printed(u, rows - S.near, rows / r * S.px);
    // The light thins with the length of the run, and the end of it is the dark the camera started in.
    c *= exp(-0.16 * z) * (1.0 - smoothstep(0.8, 1.0, rows / S.reach));
  } else {
    let u = mix(inset, 1.0 - inset, mirrored(0.5 + 0.5 * q.y / S.hs.y));
    let long = length(S.hs);
    c = printed(u, abs(q.x) / long * 0.6 * S.reach, 0.6 * S.reach / long * S.px);
  }
  return vec4f(mix(was, c, S.amount), 1.0);
}
`;
