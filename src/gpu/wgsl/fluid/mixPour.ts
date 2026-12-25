import { HEAD, W } from './shared';

export const MIX_POUR_KERNELS: Record<string, string> = {
  /*
    A pour's volume given the oil of the cells it goes into, and the hole a
    pour of anything else opens in oil (src/gpu/fluid/mixPour.ts says why).
    Every pour since the last step in one pass, in the order they landed,
    A.a.x of them, two vectors each: (x, y, radius, the share of the column at
    its middle), as pourVolume's, then (the hole's radius, the share of the
    oil in it cut), 0 and 0 for a pour of oil. The hole's edge is a cell and a
    half, as the oil a pour lays has (mixSplat). Past full for the moment: the
    carry that runs next takes the pour's share out.
  */
  mixPour: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var<storage, read> pours: array<vec4f>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  var m = textureLoad(src, p, 0);
  // One source for the step, as pourVolume sums them; and the holes.
  var given = 0.0;
  var kept = 1.0;
  for (var k = 0; k < i32(A.a.x); k++) {
    let a = pours[2 * k];
    let b = pours[2 * k + 1];
    let far = length(uvOf(id) - a.xy);
    let d = far / max(a.z, 1e-6);
    if (d < 1.0) { given += clamp((1.0 - d * d) * a.w, 0.0, 1.0); }
    if (b.y > 0.0) { kept *= 1.0 - b.y * clamp((b.x - far) * S.n / 1.5 + 0.5, 0.0, 1.0); }
  }
  m.r *= exp(given) * kept;
  textureStore(dst, p, m);
}`,
};
