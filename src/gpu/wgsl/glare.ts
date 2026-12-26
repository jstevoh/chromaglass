/**
 * The far half of the camera's veiling glare (PLAN 38q-1d), the three shaders
 * `glarePass.ts` runs after the near mips of `GLARE_BLUR_WGSL`.
 *
 * What was wrong. Every level of the glare used to be a mip of the frame, each
 * blurred from the one before it, and a blur has to be told what lies past the
 * edge of its picture. It was told "more of the edge pixel" (the taps clamp).
 * At the first level that is the honest guess: the camera cannot see past its
 * own frame, and a lit edge most likely goes on being lit. But every level
 * after that is handed a picture that is already blurred, whose edge pixel
 * holds light that has only just arrived from a lamp in the middle, and
 * clamping there says the whole world outside is lit by that lamp too. Its
 * light folded back in, once a level, and what a lamp in the middle threw read
 * 1.44 times the law at half the picture's height, 1.68 at 0.6 and 2.03 in the
 * corner; a lamp off the middle read 1.8 to 2.4 times it.
 *
 * What a lens does. The light a lamp scatters past the edge of the frame lands
 * past the edge of the sensor and does not come back. So the coarse levels are
 * drawn on a grid that is wider than the frame, where that light has somewhere
 * to go, and it is only left out when the picture is read back. There are
 * GLARE_FAR_LEVELS of them, all the same few texels across, each one's pitch
 * twice the last about the frame's middle: the first has GLARE_GUARD texels of
 * dark (its source's own edge colour, by the first-level guess above) round the
 * frame, and by the last the frame is a speck in the middle of a field sixty
 * times wider, so what still clamps out there is too far off to matter. Mips
 * cannot do this, because a mip always covers exactly what its parent covers.
 */
import { CAMERA_STRUCT } from './cameraFields';
import { GLARE_SIGMA_STEP, GLARE_WEIGHT_WGSL } from './camera';

/**
 * How many far levels. The strength of a centred lamp's glare at half the
 * height, over its strength in the middle of the picture, in a model of this
 * pass at 512 pixels: 0.93 of it with five, dropping faster to the corner; the
 * mix of Gaussians simply ends too soon. With seven it stays within 5% of it out
 * to the corner.
 */
export const GLARE_FAR_LEVELS = 7;
/** Texels of room round the frame on the first far level. The blur reaches three of them. */
export const GLARE_GUARD = 8;
/**
 * The far levels start where the frame is no more than this many rows high. Low
 * enough that seven grids of it cost less than one of the near mips' passes,
 * high enough that the frame's edge is still sharp in it.
 */
export const GLARE_FAR_ROWS = 72;

/** One triangle over the target. Every pass here works from the pixel's own place, so no uv and no flip. */
const COVER_WGSL = /* wgsl */ `
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0);
}
`;

/**
 * One axis of one far level: the same thirteen-tap Gaussian as the near mips,
 * but measured from the MIDDLE of its source and not from its corner, so the
 * frame stays centred while the grid stays the same size and covers twice as
 * much each time. The sources hold linear light already, so nothing is decoded.
 */
export const GLARE_FAR_WGSL = /* wgsl */ `
${CAMERA_STRUCT}
@group(0) @binding(0) var<uniform> U: Camera;
@group(0) @binding(1) var src: texture_2d<f32>;

override AXIS: u32 = 0u;
${COVER_WGSL}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let srcSize = vec2i(textureDimensions(src));
  let across = AXIS == 0u;
  let place = select(pos.y, pos.x, across);
  let size = select(U.glareFar.y, U.glareFar.x, across);
  let limit = select(srcSize.y, srcSize.x, across);
  // The other axis is not blurred here: its rows (or columns) are the source's own.
  let same = i32(floor(select(pos.x, pos.y, across)));
  let c = 2.0 * (place - 0.5 * size) + 0.5 * f32(limit) - 0.5;
  let mid = i32(floor(c + 0.5));
  let inv2s2 = 0.5 / (${GLARE_SIGMA_STEP.toFixed(1)} * ${GLARE_SIGMA_STEP.toFixed(1)});
  var sum = vec3f(0.0);
  var wSum = 0.0;
  for (var k = -6; k <= 6; k++) {
    let d = f32(mid + k) - c;
    let w = exp(-(d * d) * inv2s2);
    let coord = clamp(mid + k, 0, limit - 1);
    sum += textureLoad(src, select(vec2i(same, coord), vec2i(coord, same), across), 0).rgb * w;
    wSum += w;
  }
  return vec4f(sum / wSum, 1.0);
}
`;

/**
 * The far levels added up, once, on the first one's grid, so the camera reads
 * one small picture per pixel instead of seven. They are smooth over many of
 * these texels, so reading the sum back is the sum of the readings.
 */
export const GLARE_VEIL_WGSL = /* wgsl */ `
${CAMERA_STRUCT}
@group(0) @binding(0) var<uniform> U: Camera;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var layers: texture_2d_array<f32>;
${GLARE_WEIGHT_WGSL}
${COVER_WGSL}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let size = U.glareFar.xy;
  let near = i32(U.glareLevels);
  var q = pos.xy - 0.5 * size;
  var sum = vec3f(0.0);
  for (var j = 0; j < ${GLARE_FAR_LEVELS}; j++) {
    sum += textureSampleLevel(layers, samp, (q + 0.5 * size) / size, j, 0.0).rgb * glareWeight(near + j);
    q *= 0.5;
  }
  return vec4f(sum, 1.0);
}
`;

/**
 * The exposure that goes with it, one pixel, a colour at a time. Light that
 * lands off the sensor is gone, and a camera metered on this frame opens up to
 * make good what it lost; without that, a slide would dim toward its corners
 * and as a whole every time the glare was turned up, which the folding used to
 * hide. So the glare as a whole is raised by the light the frame had over the
 * light the glare left in it. It multiplies every level alike, so the shape of
 * the glare is still the law's, and an even frame, which loses nothing, gets 1.
 *
 * The near levels keep their light in the frame (that is what clamping them
 * does), so their share is their weight times the frame's own mean. Both means
 * are taken over the frame alone, at every second texel, each reading the
 * average of the four round it.
 */
export const GLARE_GAIN_WGSL = /* wgsl */ `
${CAMERA_STRUCT}
@group(0) @binding(0) var<uniform> U: Camera;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var first: texture_2d<f32>;
@group(0) @binding(3) var veil: texture_2d<f32>;
${GLARE_WEIGHT_WGSL}
${COVER_WGSL}
@fragment fn fs() -> @location(0) vec4f {
  let size = U.glareFar.xy;
  let frame = U.glareFar.zw;
  let n = vec2i(ceil(frame * 0.5));
  var light = vec3f(0.0);
  var kept = vec3f(0.0);
  for (var y = 0; y < n.y; y++) {
    for (var x = 0; x < n.x; x++) {
      let at = ((vec2f(f32(x), f32(y)) + 0.5) / vec2f(n) - 0.5) * frame / size + 0.5;
      light += textureSampleLevel(first, samp, at, 0.0).rgb;
      kept += textureSampleLevel(veil, samp, at, 0.0).rgb;
    }
  }
  var share = U.glareCore;
  for (var m = 0; m < i32(U.glareLevels); m++) { share += glareWeight(m); }
  let left = share * light + kept;
  return vec4f(select(vec3f(1.0), light / max(left, vec3f(1e-12)), left > vec3f(1e-12)), 1.0);
}
`;
