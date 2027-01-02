// A cartridge kept from 2027-01-02, the day this surface was written down (docs/cartridge-reference.md).
// It is written the short way, as `fn cartridge(uv)`, and it uses every number, texture, sampler,
// buffer and helper the list names at level 1. `npm run cartridgenames` holds that it still
// does, and `-- --compile` builds it with the real compiler. It is never edited: a change of ours
// that stops it compiling breaks cartridges already written, and the fix is to our lines, not to this file.
fn cartridge(uv: vec2f) -> vec4f {
  let fu = fluidUv(uv);
  let px = fluidPx();
  let plate = textureSample(plateTex, samp, uv);
  let vel = safe2(textureSample(fluidVel, samp, fu).xy);
  let dye = safe4(textureSample(fluidDye, samp, fu));
  let field = safe4(textureSample(fluidField, samp, fu + vec2f(px, 0.0)));
  let back = textureSample(prevFrame, samp, screenAdvect(uv, vel, 0.5 * U.speed));
  let spectrum = textureSample(audioTex, samp, vec2f(uv.x, 0.25)).r;
  let grain = textureSample(noiseTex, repeatSamp, uv * 4.0 + vec2f(U.time * 0.01, U.frame * 0.0)).r;
  let wave = sampleFaradayEta(fu);
  let oilDepth = sampleSurfaceH(fu);
  let oil = sampleOilPhase(fu);
  let order = sampleNematicQ(fu);
  // The four live fields can be read raw as well as through their helpers.
  let waveCells = f32(arrayLength(&faradayEta));
  let oilSize = vec2f(textureDimensions(surfaceHeightTex));
  let oilRaw = textureLoad(mixTex, vec2i(0), 0).r;
  let orderRaw = textureLoad(nematicQTex, vec2i(0), 0).z;

  let beat = fract(U.beatPos) * U.bpm / 120.0 + U.barPhase * 0.1;
  let sound = U.bass * 0.4 + U.mid * 0.3 + U.treble * 0.3 + U.energy * 0.1 + U.level * 0.1;
  let hand = max(U.onset, U.hit) * U.gain;
  let room = mix(1.0, 0.6, U.night) * U.lamp;
  let physical = step(0.5, U.flags);
  let dial = param(0u) + U.p[1].y;
  let shape = uv * U.res / max(U.res.x, U.res.y);

  var col = mix(U.col0.rgb, U.col1.rgb, clamp(dye.a + oil, 0.0, 1.0));
  col = mix(col, U.col2.rgb, clamp(spectrum * sound + hand * 0.2, 0.0, 1.0));
  col += vec3f(field.z + wave * 100.0 + oilDepth * 100.0 + order.z) * 0.1 * physical;
  col += safe3(vec3f(grain * 0.02 + beat * 0.0 + dial * 0.0 + safe1(length(shape)) * 0.0));
  col += vec3f(waveCells + oilSize.x + oilRaw + orderRaw) * 0.0;
  col = mix(back.rgb, col * room, 0.5);
  return vec4f(mix(plate.rgb, col, U.mixAmount), 1.0);
}
