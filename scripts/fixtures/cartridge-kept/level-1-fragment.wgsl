// A cartridge kept from 2027-01-02 (docs/cartridge-reference.md), written the long way: its own
// `@fragment fn fs`, which the app uses as it stands and adds nothing after. Never edited.
fn glow(c: vec3f, k: f32) -> vec3f { return c * (1.0 + k); }

@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f {
  let plate = textureSample(plateTex, samp, uv);
  let last = textureSample(prevFrame, samp, uv);
  return vec4f(mix(last.rgb * 0.9, glow(plate.rgb, U.bass * param(3u)), U.mixAmount), 1.0);
}
