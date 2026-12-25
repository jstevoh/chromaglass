/**
 * Wax Glow: the oil drawn as a lava lamp's wax (PLAN 59-37).
 *
 * The owner on the rating round of 2026-12-23: "Lava lamp honestly needs a big
 * improvement. It's pretty terrible." Beside films of real lamps the reason is
 * the light, not the liquid: the wax already rose, necked and sank, but the
 * plate drew it as every plate draws oil, a clear body on a bright ground, so
 * the lamp was dark smears on flat yellow. A real one is the other way round.
 * Its liquid is dyed and dim, and its wax is the brightest thing in the room.
 *
 * What makes it so is that paraffin is cloudy. Light from the bulb under the
 * bottle goes into a body, is turned about inside it many times and comes out
 * on all sides, so the body shines by itself. Three things follow, and they
 * are all this draws:
 *
 *   - **Nearer the bulb is brighter**, as one over the distance squared, eased
 *     by the bulb's own size: the pool on the floor burns and a body at the top
 *     is embers.
 *   - **The side that faces the bulb is brighter.** The light that has not yet
 *     been turned falls off through the wax by WAX_EXTINCTION; what has been
 *     turned (WAX_TURNED of it) is everywhere in the body. So a body is lit
 *     from below, and one over another stands in its shade.
 *   - **Deeper wax is deeper in colour.** The dye takes its share of every
 *     path, and light that has come through more wax has met more dye: pale at
 *     the edge that faces the bulb, the dye's own colour at the far side.
 *
 * The depth of wax between a place and the bulb is walked, WAX_STEPS steps over
 * the last WAX_REACH of the way: past that the light is all turned and the rest
 * of the way changes nothing. Two rays a little apart are walked, because the
 * bulb is not a point, and one ray laid the edge of every body below as a hard
 * streak across the body above. Only wax walks; the water pays for its edge.
 *
 * The edge is the half-full line of the oil under a cubic spline, sixteen
 * cells. The oil's own edge is a few cells wide and the line through it as the
 * grid holds it is a stair, which filmed as a speckle round the small drops.
 *
 * Wax Glow is the bulb's own dimmer, and the first fifth of it also brings the
 * wax in over the oil as the plate draws it, so 0 is every look as it was.
 *
 * The wax's own dye is taken out of the water. A lamp's wax dye does not
 * dissolve in its liquid, but the solver's dye creeps from a moving body, and
 * two minutes in, every body trailed a near-black smoke of it (red dye over a
 * plum lamp lets nothing through). What the water has taken from the lamp is
 * read as absorbance, and as much of it as could be the wax's dye, the same in
 * all three channels' terms, is put back. A colour poured by a hand is another
 * dye and stays, but for the share of it that is the same as the wax's.
 *
 * The bulb sits at (0.5, WAX_BULB_Y) of the plate, just under the lowest wax a
 * wide picture shows, and down is the plate's own y = 0, as the lamp's gravity
 * has it. Not modelled: the light the wax throws on the water, and a body's
 * thickness between the glasses, which here is the gap's everywhere.
 */
export const WAX_STEPS = 10;
/** How far toward the bulb the wax is walked, in plate widths. */
export const WAX_REACH = 0.22;
/** The unturned light lost to a plate's width of wax: a third is left behind a body a tenth across. */
export const WAX_EXTINCTION = 10;
/** The light a body has all through it, and what the side facing the bulb has on top. */
export const WAX_TURNED = 0.6;
export const WAX_FACING = 0.85;
export const WAX_BULB_Y = 0.1;
/**
 * How fast the bulb's light falls with height. 3 until the lamp's wax was let go of its pool (PLAN 59-37b): with
 * bodies all the way up the bottle, most of the wax in a film was the dark red of embers (its mean 29 to 46 of 255,
 * the Mac app, 2026-12-24) and the picture went dim whenever the wax rose. At 1.5, and with 0.6 of the light turned
 * where 0.45 was, a body half way up has 1.7 times the light it had and the pool is still the brightest.
 */
export const WAX_FALL = 1.5;

export const WAX_WGSL = /* wgsl */ `
/** One cell's oil, from the packed view (viewTexel, view.ts: the second of its first two shares). */
fn waxCell(p: vec2i) -> f32 {
  let d = vec2i(textureDimensions(view0)) - 1;
  return unpack2x16unorm(textureLoad(view0, clamp(p, vec2i(0), d), 0).x).y;
}
fn waxOil(p: vec2f) -> f32 {
  let q = p * vec2f(textureDimensions(view0)) - 0.5;
  let i = vec2i(floor(q));
  let f = q - floor(q);
  return mix(mix(waxCell(i), waxCell(i + vec2i(1, 0)), f.x), mix(waxCell(i + vec2i(0, 1)), waxCell(i + vec2i(1, 1)), f.x), f.y);
}
/** The oil under a cubic spline, for the edge. */
fn waxEdge(p: vec2f) -> f32 {
  let q = p * vec2f(textureDimensions(view0)) - 0.5;
  let i = vec2i(floor(q));
  let f = q - floor(q);
  let g = 1.0 - f;
  let w = array<vec2f, 4>(g * g * g / 6.0, (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, (4.0 - 6.0 * g * g + 3.0 * g * g * g) / 6.0, f * f * f / 6.0);
  var sum = 0.0;
  for (var y = 0; y < 4; y++) {
    var row = 0.0;
    for (var x = 0; x < 4; x++) { row += waxCell(i + vec2i(x - 1, y - 1)) * w[x].x; }
    sum += row * w[y].y;
  }
  return sum;
}
/*
  The wax along one ray toward the bulb, as a share of the reach. The oil's edge is a cell or two wide and the walk's
  steps are eleven cells apart on the app's plate, so summed at the steps alone the depth stood still while a step
  lay inside a body and jumped a whole step as the body's edge crossed it: filmed (2026-12-24), every body wore
  bands of lighter and darker red 0.022 of the plate apart, each at a fixed distance from its lit edge. So between
  two steps whose oil differs, which is where an edge lies, the way is walked again in eighths, a cell and a half
  apart, as fine as the edge is wide, and the depth moves evenly as a body does.

  Tried first and filmed: finding the edge by halving and counting each place as wax or not at the half-full line.
  It took the bands out as well, and drew hard straight rays through the wax wherever the way to the bulb grazed an
  edge or a gap, and a grid of dents over one body whose oil dipped under half: a place's share of oil is what
  keeps a shade soft, so it is still what is summed. More steps everywhere would cost eight times the reads for the
  same; a jitter would have traded the bands for grain.
*/
fn waxAlong(fuv: vec2f, dir: vec2f, side: vec2f, reach: f32) -> f32 {
  let step = 1.0 / ${WAX_STEPS}.0;
  var depth = 0.0;
  var a = waxOil(fuv + side * 0.4);
  for (var i = 1; i <= ${WAX_STEPS}; i++) {
    let s = f32(i) * step;
    let b = waxOil(fuv + dir * (reach * s) + side * (0.4 + s));
    var part = 0.5 * (a + b);
    if (abs(b - a) > 0.02) {
      for (var k = 1; k < 8; k++) {
        let m = s - step + step * f32(k) / 8.0;
        part += waxOil(fuv + dir * (reach * m) + side * (0.4 + m));
      }
      part /= 8.0;
    }
    depth += part;
    a = b;
  }
  return depth * step;
}
/** How much wax lies between a place and the bulb, plate widths, over the last WAX_REACH of the way. */
fn waxDepth(fuv: vec2f, dir: vec2f, far: f32) -> f32 {
  let reach = min(far, ${WAX_REACH});
  let side = vec2f(-dir.y, dir.x) * 0.012;
  return 0.5 * reach * (waxAlong(fuv, dir, side, reach) + waxAlong(fuv, dir, -side, reach));
}
/** The light through the water with the wax's dye out of it: lamp is the lamp's own light there, ink the wax's absorbance. */
fn waxWater(ground: vec3f, lamp: vec3f, ink: vec3f) -> vec3f {
  let held = max(-log(clamp(ground / max(lamp, vec3f(1e-4)), vec3f(1e-7), vec3f(1.0))), vec3f(0.0));
  let share = held / max(ink, vec3f(0.05));
  return ground * exp(ink * min(share.x, min(share.y, share.z)));
}
/** The plate at fuv with its oil lit as wax: ground is the light through the water there, with whatever a hand has poured in it, lamp the light with nothing in the way, and bulb how far it is turned up (Wax Glow). */
fn waxLamp(ground: vec3f, lamp: vec3f, fuv: vec2f, bulb: f32) -> vec3f {
  // One wax, the look's first dye, as absorbance. The dye found there was read first, and wherever a droplet of
  // water too small to draw was caught in a body it thinned, a rash of rings through the wax.
  let strength = -log(clamp(U.lumiaA, vec3f(0.02), vec3f(1.0)));
  let to = vec2f(0.5, ${WAX_BULB_Y}) - fuv;
  let far = length(to);
  let liquid = waxWater(ground, lamp, strength) * (0.25 + 1.1 * bulb * exp(-far * far * 5.0));
  let oil = waxEdge(fuv);
  let cover = smoothstep(0.42, 0.58, oil);
  if (cover <= 0.0) { return liquid; }
  let depth = waxDepth(fuv, to / max(far, 1e-4), far);
  let lit = bulb * (${WAX_TURNED} + ${WAX_FACING} * exp(-depth * ${WAX_EXTINCTION}.0)) / (1.0 + far * far * ${WAX_FALL.toFixed(2)});
  let wax = vec3f(1.6, 1.3, 0.85) * exp(-strength * (0.12 + depth * 2.2 + far * 0.35)) * lit;
  return mix(liquid, wax, cover);
}
`;
