/**
 * The dye layer's slope for the display and derive passes (PLAN 15g-15,
 * 31s-8): a derivative of a Gaussian at one-cell spacing, each tap the mean
 * of the whole cell it stands for, with a bubble's air read as missing dye.
 * Built into the plate shader after tex2 and decodeDensity, which it calls.
 * A stopgap until the light is traced through the liquid's own surface
 * (PLAN 31s-2). gradNormal and the 18e-5 note on dye boundaries moved here
 * from plate.ts (PLAN 52-4), which is over its size ceiling and does not grow.
 */
export const SLOPE_WGSL = /* wgsl */ `
// The dye layer's slope, which bends the lamp's light at every edge. Until
// 2026-11-22 this was a Sobel stencil whose nine taps sat three cells apart.
// A stencil that sparse cannot see anything narrower than its own spacing
// except when one of its taps happens to land on it: a small dark drop or a
// bubble's cut, two cells across, was "seen" by the stencil centred three
// cells to its left, three cells above, three cells diagonally away and so
// on, so its slope appeared at eight places round it (four at three cells,
// four at three times the square root of two) and the aperture loss in
// refractionOptics darkened each of them. That was the "flower" the owner
// kept seeing round moving bubbles and drops in the ambient films: eight
// grey discs, alternately 45 and 63 px from a dark core in a 1080p frame,
// the ratio of a square stencil's edge to its corner. Nothing in a real
// projector does that. The lens gathers light from a continuous patch of the
// plate, and the slope that bends it is the slope of a surface the solver
// already holds smooth at about two cells.
//
// So the slope is a derivative of a Gaussian with one tap per cell: every
// feature within reach of a pixel is weighted by its distance. SLOPE_SIGMA
// keeps the old stencil's reach (it spanned three cells either side), and
// the weights are scaled so a straight ramp of slope m a cell returns 3m,
// exactly what the old stencil returned. The 36 taps sit in a disc (r² up
// to 10 cells) because the Gaussian has fallen to a tenth past it.
//
// One tap per cell is not one tap per texel, and that was the flower's
// second life (PLAN 31s-8, 2026-11-22). A cell is 1/logicalGrid of the
// plate, always 192 across, while the dye texture is the solver's own grid:
// 768 at tier=local on a 2x screen, four texels a cell. A tap that reads one
// bilinear sample at the cell's middle sees one texel in four, so a rim
// a texel and a half wide (a sharp drop's, or the cut a bubble's air makes)
// was still seen only by the taps that happened to land on it: the same
// eight-fold copies, four texels apart, that 15g-15 had removed at 192. The
// owner saw them again at headed 2x Chrome on Galaxy, round every moving
// bubble and drop. A lens does not sample the plate at points; it gathers
// light from a continuous patch. So each tap is now the mean of its whole
// cell (cellDensity): nine bilinear reads laid out so their footprints tile
// the cell exactly, a box filter of the cell's width, and every texel under
// the kernel is counted once whatever the grid. At 192 (one texel a cell)
// it is the one read it always was.
const SLOPE_SIGMA: f32 = 1.5;
const SLOPE_REACH2: i32 = 10;

fn slopeWeight(r2: i32) -> f32 { return exp(-f32(r2) / (2.0 * SLOPE_SIGMA * SLOPE_SIGMA)); }

/*
  A bubble's air is missing dye, not dye at zero (PLAN 31s-8). Where the air
  has cut the dye the plate holds no column to bend light, so the relief
  there is undefined, and reading the cut as a fall to clear liquid lit a
  pool's edge round every hole (33b). Each read under the air is replaced by
  the pixel's own density (dC), which is what a hole tells the slope: nothing
  either way. Until 31s-8 the display flattened the normal instead, by the
  most air it found at eight points 4.5 cells round the pixel (airNear), and
  those eight points were a second flower round every bubble. AIR_HELD is
  the share held (of airShare's, below); scripts/holeline.mjs sets it to 0
  for its control, which must find the old glow round the holes again.
*/
const AIR_HELD: f32 = 1.0;

/*
  How much of a texel's air makes it the hole (PLAN 33b-5, found landing
  38u-10, 2026-11-28). The share held was the air itself, so a texel on the
  air's soft rim (a smoothstep a texel and a half wide, wgsl/air.ts) held
  only that share. But the solver does not take the dye out by that share:
  airExclude (fluid/gap.ts) multiplies the dye by 1 - air every step, so a
  texel at air 0.1 keeps 0.9^60, 0.2%, of its dye after a second. The dye's
  hole reaches the air's outer edge, and the held reads left the ramp across
  that rim half in: a pool's edge again, lit at every hole. Unseen while the
  dye's index was a stand-in, since holeline threw before its 33b lines
  (the stand-in's rim in focus widened the holes past RIM_SLACK); read with
  that step passed on main, the mask let 3.46 levels through within 3 cells
  of a 14-cell hole (bar 1), and 15.4 at the stronger index 38u-10's boost
  reaches. Held as a share of air times AIR_WALL, clamped, the leak was 2.56
  levels at 3, 0.83 at 6 and 0.30 at 12, the pool's own rim beside a hole
  kept the same at each (27.69 levels, the control's). 12 holds every texel
  whose dye the solver has emptied within a second (air from 1/12 up: a
  0.5% remainder). The bubble's wall itself is the bubble pass's to draw.

  Since 38h-16f the solver takes the dye out by the air's change, not its
  amount every step, so a texel a tenth air keeps nine tenths of its dye; and
  since 38h-16ck the pack gives that tenth back (wgsl/airFill.ts). A texel on
  the rim is liquid again and its slope is real: held, it hid the edge of a
  drop beside a bubble. What the fill cannot know is a texel mostly air, so
  the hold runs from half air to nine tenths. The oil's share is held by the
  same rule where the derive pass turns it into index (plate/derive.ts).
*/
const AIR_WALL: f32 = 2.5;
const AIR_WALL_FROM: f32 = 0.5;

fn airShare(a: f32) -> f32 { return clamp((a - AIR_WALL_FROM) * AIR_WALL, 0.0, 1.0) * AIR_HELD; }

fn heldAt(t: texture_2d<f32>, air: texture_2d<f32>, uv: vec2f, dC: f32, hasAir: bool) -> f32 {
  let d = decodeDensity(tex2(t, uv).a);
  if (!hasAir) { return d; }
  return mix(d, dC, airShare(tex2(air, uv).r));
}

/*
  The mean of the cell centred on uv, in dye density, air held as above.
  s texels a cell: a box of width s centred on a texel weighs the middle
  texel and the s/2 − 1 either side by 1 and the two at ±s/2 by a half. Per
  axis that is three bilinear reads, one at the middle and one each side at
  s/3 weighted (s − 1)/2: at s = 4 the side read at 4/3 texel blends the
  next two texels 2:1, which times 1.5 is exactly 1 and 0.5. Neighbouring
  cells' half-texels meet, so the taps tile the plate with no gap (a 4-texel
  lattice of single reads is what left three texels in four unseen). At
  s = 2 it is a tent over three texels, within a few per cent of the box;
  at 1024 (s ≈ 5.3) the side read spans the two outer texels, the third
  from the middle weighed a sixth too little. Below 1.5 texels a cell the
  one read already covers it.
*/
/*
  The side reads' weight for s texels a cell, 0 where the one read already
  covers it. One definition for both cell readers, this one and cellDye
  (dyeIndex.ts), which the projector's derive pass reads since 38u-10: the
  flower's point-read control (scripts/flower.mjs) cuts here, and while
  cellDye held its own copy the control cut only the camera's reader, drew
  the build again on the projector, and refused every film (PLAN 31s-14).
*/
fn cellSide(s: f32) -> f32 {
  if (s < 1.5) { return 0.0; }
  return (s - 1.0) * 0.5;
}

fn cellDensity(t: texture_2d<f32>, air: texture_2d<f32>, uv: vec2f, dC: f32, hasAir: bool) -> f32 {
  let dims = vec2f(textureDimensions(t));
  let s = dims.x / U.logicalGrid;
  let side = cellSide(s);
  if (side == 0.0) { return heldAt(t, air, uv, dC, hasAir); }
  let a = (s / 3.0) / dims;
  var acc = 0.0;
  for (var j = -1; j <= 1; j++) {
    let wj = select(side, 1.0, j == 0);
    for (var i = -1; i <= 1; i++) {
      let wi = select(side, 1.0, i == 0);
      acc += wi * wj * heldAt(t, air, uv + vec2f(f32(i), f32(j)) * a, dC, hasAir);
    }
  }
  let n = 1.0 + 2.0 * side;
  return acc / (n * n);
}

// The air the pixel itself stands in, 0 with no bubbles bound (the 1x1 blank).
fn airAt(air: texture_2d<f32>, uv: vec2f) -> f32 {
  if (textureDimensions(air).x <= 1u) { return 0.0; }
  return airShare(tex2(air, uv).r);
}

fn sobelGrad(t: texture_2d<f32>, air: texture_2d<f32>, fuv: vec2f) -> vec2f {
  let cell = 1.0 / U.logicalGrid;
  let hasAir = textureDimensions(air).x > 1u;
  let dC = cellDensity(t, air, fuv, 0.0, false);
  var gs = vec2f(0.0);
  var m2 = 0.0;
  for (var j = -3; j <= 3; j++) {
    for (var i = -3; i <= 3; i++) {
      let r2 = i * i + j * j;
      if (r2 == 0 || r2 > SLOPE_REACH2) { continue; }
      let w = slopeWeight(r2);
      let k = vec2f(f32(i), f32(j));
      gs += k * (w * cellDensity(t, air, fuv + k * cell, dC, hasAir));
      m2 += f32(i * i) * w;
    }
  }
  // Inside the air there is no dye to slope at all.
  return gs * (3.0 / m2) * (1.0 - airAt(air, fuv));
}

fn gradNormal(g: vec2f) -> vec3f { return normalize(vec3f(-g * 0.9, 1.0)); }

/*
  No line is drawn where two dyes meet, on the wall or in a photographed
  look (PLAN 18e-5).

  One was: Boundary Contrast, 0.35 in every look and up to 0.9 in some, read the lit colour on a cross of four taps 1.65 cells out
  and drew a line where it changed. It began as a bright seam. When the light
  was put under the glass (38h-2) the line became a deflection, the colour
  step bending the lamp's light out of the aperture: a dark band, 78% of the
  light gone at the dial's upper half, over the four or five cells the taps
  span. The owner, on Comet River (the dial at 0.6): "I don't really like the
  super thick black lines around things. Where does this even come from?"
  (2026-11-13).

  Two dyes in one liquid do not bend light where they meet. A dye at these
  strengths moves water's index in the fourth decimal place, the two liquids
  mix, and there is no surface between them to slope: no step in index and no
  meniscus, so nothing for the aperture to lose. What the boundary does is
  absorb with both dyes where they overlap (Beer-Lambert, which decodeFluid
  already draws: orange over violet is a dark red). A dark rim is real only
  where the index steps (oil in water, a clear pour, an air pocket's wall),
  drawn from the surface's slope (refractionOptics, meniscus) and, out of
  focus, from the optical path (defocusShadow); 18e-2 is the oil's own rim.
  A thinner or fainter line is not here either: at any width it is a line
  the liquid does not make. npm run holeline asks that the dial moves nothing
  in focus.

  The closeup's relief reads the optical path too (camLap, plateTransmit.ts,
  PLAN 18e-7), not this colour step: up close it had shaded every seam
  between two dyes darker, with the dial.
*/
`;
