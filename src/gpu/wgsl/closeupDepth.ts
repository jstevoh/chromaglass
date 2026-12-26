/**
 * Depth in the closeup (PLAN 38h-7): what an air pocket between the glasses
 * does to the light a camera above it collects, traced through Snell's law
 * and Fresnel's equations instead of a single small-angle bend, and the one
 * light in front of the glass a macro photographer adds (Light Play).
 *
 * The owner asked to "see some aspect of 3D when we zoom in", judged against
 * macro photographs of bubbles and drops. Set beside the closeup, the photos
 * have three things ours did not, every one of them optics rather than paint:
 *
 * - a thin bright line at the very rim of each bubble, outside its dark band;
 * - the liquid round a bubble seen through its wall, squeezed toward the rim,
 *   so the band shades into the window instead of stepping;
 * - a small, soft reflection of the photographer's light on the dome, on the
 *   side that faces it.
 *
 * The first two follow from the trace below with nothing tuned; the third is
 * Fresnel's reflectance times a softbox. Built into the display shader after
 * EDGE_LIGHT_WGSL (plateTransmit.ts), whose indices and aperture it reads.
 */

/** The softbox: how far off the lens's axis its centre sits, and its half-width, in radians of the air above the glass. */
export const SOFTBOX_TILT = 0.61;
export const SOFTBOX_HALF = 0.35;
/**
 * The softbox's radiance against the light pad's at Light Play 1 (it rises as the square, so the dial's low half is gentle).
 * Combined in linear light in plate/bubblesDrops.ts (PLAN 38h-12) and already in linear light in glint.ts.
 * Kept at 80 pending re-tuning against the macro reference photos (drops/references, outside the repo).
 */
export const SOFTBOX_GAIN = 80;

export const CLOSEUP_DEPTH_WGSL = /* wgsl */ `
/*
  Fresnel's reflectance for unpolarised light going from index n1 into n2,
  ci the cosine of the angle it meets the surface at: 1 past the critical
  angle, where the light cannot leave and is all reflected (total internal
  reflection). The light pad's light is unpolarised, so the mean of s and p.
*/
fn fresnelR(ci: f32, n1: f32, n2: f32) -> f32 {
  let st2 = (n1 / n2) * (n1 / n2) * max(0.0, 1.0 - ci * ci);
  if (st2 >= 1.0) { return 1.0; }
  let ct = sqrt(1.0 - st2);
  let rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct);
  let rp = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci);
  return 0.5 * (rs * rs + rp * rp);
}

/*
  The light pad as seen from the water along a ray d radians off the axis.
  The pad is a diffuser, the same radiance every way, under the bottom glass;
  its light crosses the air below the glass, the glass and into the water, so
  in the water it arrives only inside the critical cone (asin 1/1.333, 48.6
  degrees: a ray steeper than that, traced back, never left the pad, it is
  trapped in the glass), and the air-to-glass face passes less of it the more
  obliquely it came (Fresnel). So a ray the liquid turns past about 40 degrees
  sees less of the pad, and past 48.6 none of it: the dark band. The lens's
  own aperture (DROP_NA) takes in rays across a cone, so the pad is averaged
  over four rays across it: the band's edges are as soft as the lens makes
  them, not a step.
*/
fn padOne(d: f32) -> f32 {
  let s = N_WATER * sin(clamp(d, 0.0, 1.5707963));
  if (s >= 1.0 || d >= 1.5707963) { return 0.0; }
  // Transmission into the glass at the angle the ray had in the air below it.
  let t = 1.0 - fresnelR(sqrt(1.0 - s * s), N_AIR, 1.52);
  return t / 0.957;
}
fn padLight(d: f32) -> f32 {
  let a = asin(DROP_NA);
  return 0.25 * (padOne(abs(d - 0.75 * a)) + padOne(abs(d - 0.25 * a)) + padOne(d + 0.25 * a) + padOne(d + 0.75 * a));
}

/*
  The photographer's softbox (Light Play), above the glass and off to one
  side as macro photographs light a drop, so the flat glass's own mirror
  image of it misses the lens (that reflection is a level sheen with no shape
  in it, which a photographer moves the light to avoid). What reaches the lens
  is its image in a curved surface: a ray leaving the camera, turned back up
  by a tilted wall, crosses the water, the glass and the air and lands on the
  softbox or does not. up is that ray's direction in the water, unit length,
  z up. The softbox's edge is soft over a fifth of its half-width.
*/
fn softboxSeen(up: vec3f) -> f32 {
  if (up.z <= 0.0) { return 0.0; }
  // Out through the glass into the air: the sine off the axis grows by the water's index.
  let sa = N_WATER * length(up.xy);
  if (sa >= 1.0) { return 0.0; }
  let air = vec3f(select(vec2f(0.0), normalize(up.xy) * sa, sa > 1e-5), sqrt(1.0 - sa * sa));
  let toBox = vec3f(vec2f(-0.70710678, 0.70710678) * sin(${SOFTBOX_TILT}), cos(${SOFTBOX_TILT}));
  let off = acos(clamp(dot(air, toBox), -1.0, 1.0));
  return 1.0 - smoothstep(${SOFTBOX_HALF} * 0.8, ${SOFTBOX_HALF} * 1.2, off);
}

/*
  An air pocket's wall seen from above, a dome of slope s (rise over run)
  whose downhill points along out. A camera ray comes down through the water
  over the wall and meets the air at the angle the slope makes, θ:

  - It refracts into the air, turned outward by asin(1.333 sin θ) - θ, and
    out through the wall on the far side by as much again (the wall is the
    same meniscus top and bottom), with what Fresnel lets through each time.
    Turned outward is what a lens of air in water is: a diverging lens, so the
    liquid round the pocket is seen through its wall, small and upright,
    squeezed toward the rim. The w of the result is the tangent of the first
    turn, for the caller to read the liquid that far away.
  - It reflects. Past 45 degrees the reflected ray goes on downward, and past
    the critical angle (48.6) all of it does: grazing the rim, the ray is
    turned by little and sees the pad, so the very edge of a bubble is a thin
    bright line outside its dark band, as every backlit bubble photographs.
    Short of 45 degrees it goes back up, toward the softbox.

  Returns the pad's light through the wall (x), the pad's light by
  reflection (y), the softbox's (z, at its own radiance 1) and the tangent.

  Which light a ray finds depends on the ground. On the lamp ground the
  light comes from the pad beneath, from one direction, so a ray turned
  past the pad's cone finds none: the dark band. On the black ground the
  look draws the liquid as its own light on a black dish (onGround, at
  Lamp Ground 0: the dye lit from the front and scattering back, as milk
  does), and that light leaves the liquid every way at once, so a ray
  turned by the wall still finds the liquid it lands in. Nor does the
  second wall lose it: what that one reflects goes back across the air to
  the meniscus opposite and into the liquid there, which is the same light.
  So on black the ray through the wall keeps all but the first wall's
  reflection, and that reflection is the y term: the two add to one, and a
  wall in a liquid that glows the same every way is seen only by how much
  of the liquid the ray crosses (airColumn) and the black behind a clear
  window. padLight's cone and the second wall's loss are weighed by the
  Lamp Ground (38h-7: on the Mac every bubble on a black-ground look drew
  a black band round a black window).
*/
fn airWall(s: f32, dn: vec2f) -> vec4f {
  let ci = inverseSqrt(1.0 + s * s);
  let th = acos(ci);
  let R = fresnelR(ci, N_WATER, N_AIR);
  var through = 0.0;
  var turn = 0.0;
  if (R < 1.0) {
    turn = asin(min(1.0, N_WATER * sin(th))) - th;
    let lamp = (1.0 - fresnelR(cos(th + turn), N_AIR, N_WATER)) * padLight(2.0 * turn);
    through = (1.0 - R) * mix(1.0, lamp, U.lampGround);
  }
  // The reflected ray's angle from straight down: pi - 2θ.
  let back = 3.14159265 - 2.0 * th;
  let bounced = R * mix(1.0, padLight(back), U.lampGround);
  let up = vec3f(dn * sin(2.0 * th), cos(2.0 * th));
  let front = R * softboxSeen(up);
  return vec4f(through, bounced, front, tan(min(turn, 1.4)));
}
/*
  The wall at a point t across its half-round meniscus (dropBand: 0 where
  the flat window ends, 1 at the contact), where sin θ = t, averaged over
  the pixel's width there (soft, in the same units) so the bright line at
  the contact, a tenth of the meniscus wide, does not sparkle on a small
  bubble. dn is the way out of the bubble.
*/
fn airWallAt(t: f32, dn: vec2f) -> vec4f {
  let st = clamp(t, 0.0, 0.9995);
  return airWall(st * inverseSqrt(1.0 - st * st), dn);
}
fn airWallSeen(t: f32, soft: f32, dn: vec2f) -> vec4f {
  let mid = airWallAt(t, dn);
  let side = 0.5 * (airWallAt(t - 0.5 * soft, dn) + airWallAt(t + 0.5 * soft, dn));
  return vec4f(0.5 * (mid.xyz + side.xyz), mid.w);
}
/*
  The same wall under Dark Field (PLAN 47b-5): Snell, Fresnel and total
  internal reflection, but the light beneath arrives from the dark-field ring
  (darkLight, plateDarkField.ts) rather than the bright-field diffuser pad.
  Returns RGB for the refracted light (through) and the reflected light
  (bounced), plus the softbox share and refraction tangent as airWall does.
*/
struct WallDark { through: vec3f, bounced: vec3f, front: f32, turn: f32 };
fn airWallDark(s: f32, dn: vec2f) -> WallDark {
  let ci = inverseSqrt(1.0 + s * s);
  let th = acos(ci);
  let R = fresnelR(ci, N_WATER, N_AIR);
  var through = vec3f(0.0);
  var turn = 0.0;
  if (R < 1.0) {
    turn = asin(min(1.0, N_WATER * sin(th))) - th;
    let lamp = (1.0 - fresnelR(cos(th + turn), N_AIR, N_WATER)) * darkLight(N_WATER * sin(2.0 * turn) / DROP_NA);
    through = (1.0 - R) * mix(vec3f(1.0), lamp, U.lampGround);
  }
  let back = 3.14159265 - 2.0 * th;
  let backLamp = select(vec3f(0.0), darkLight(N_WATER * sin(back) / DROP_NA), back < 1.5707963);
  let bounced = R * mix(vec3f(1.0), backLamp, U.lampGround);
  let up = vec3f(dn * sin(2.0 * th), cos(2.0 * th));
  let front = R * softboxSeen(up);
  return WallDark(through, bounced, front, tan(min(turn, 1.4)));
}
fn airWallDarkAt(t: f32, dn: vec2f) -> WallDark {
  let st = clamp(t, 0.0, 0.9995);
  return airWallDark(st * inverseSqrt(1.0 - st * st), dn);
}
fn airWallDarkSeen(t: f32, soft: f32, dn: vec2f) -> WallDark {
  let mid = airWallDarkAt(t, dn);
  let lo = airWallDarkAt(t - 0.5 * soft, dn);
  let hi = airWallDarkAt(t + 0.5 * soft, dn);
  return WallDark(
    0.5 * (mid.through + 0.5 * (lo.through + hi.through)),
    0.5 * (mid.bounced + 0.5 * (lo.bounced + hi.bounced)),
    0.5 * (mid.front + 0.5 * (lo.front + hi.front)),
    mid.turn,
  );
}
/*
  The liquid above and below the pocket. A bubble wider than the gap is a
  pancake: its middle is air from glass to glass and the camera sees the
  ground through it, clear. One narrower than the gap is a ball, and the
  liquid it did not displace lies above and below it: at its middle a
  column of 2(rho - R) of the gap's 2 rho, toward its rim more. So
  the line holds a share frac of a whole gap of that liquid, over c, the
  bare ground under it (PLAN 38h-18e: c was the light off the grid's own
  thinned dye, and the share was put back on top of it). The bubble says
  which liquid (bubblesDrops.ts): under a ball its own column where the line
  lands, stood back up to one gap; by a pancake, whose middle is emptied,
  the liquid past the rim. tB is where on its meniscus (dropBand), the air's half-thickness
  there min(R, rho) sqrt(1 - tB^2).

  How a part of the depth looks depends on the ground, as onGround does:
  - On the lamp ground the liquid filters the light from beneath, so by
    Beer-Lambert a share of the depth passes its transmission to that
    power: c (rimCol / c)^frac, rimCol being that liquid lit, a whole gap of it.
  - On the black ground the liquid is its own light (the dye at opacity a
    over the ground), and a layer that both gives light and hides what is
    behind it gives S (1 - e^-tau) over the ground's e^-tau: so a share of
    the depth is the same dye at opacity 1 - (1 - a)^frac over c. That is
    what was missing: the lamp's law can only take light away, and on
    black c is black, so a small ball's middle was black where every macro
    photograph shows the liquid's colour, lighter (the Mac, 2026-11-01).
  A milky liquid's white body thins with the depth the same way (onGround,
  milkGap). rimS is the dye's colour times its opacity and rimA the
  opacity, both as a sum of six readings: camBounce's six round the ring, or
  one reading counted six times.
*/
fn liquidPart(c: vec3f, rimCol: vec3f, rimS: vec3f, rimA: f32, frac: f32, fracBlack: f32) -> vec3f {
  let T = clamp(rimCol / max(c, vec3f(1e-3)), vec3f(1e-4), vec3f(1.0));
  let lit = c * pow(T, vec3f(frac));
  if (U.lampGround >= 0.999) { return lit; }
  let a = clamp(rimA / 6.0, 0.0, 1.0);
  var aL = 0.0;
  if (fracBlack > 0.0) { aL = select(1.0 - pow(1.0 - a, fracBlack), 1.0, a >= 1.0); }
  var base = c;
  if (milkScatter > 0.001) { base = mix(c, vec3f(1.0), milkDiffuseReflectance(milkScatter, milkGap * fracBlack)); }
  let painted = mix(base, rimS / max(rimA, 1e-4), aL);
  return mixLight(painted, lit, U.lampGround);
}
fn airColumn(c: vec3f, rimCol: vec3f, rimS: vec3f, rimA: f32, tB: f32, R: f32, rho: f32) -> vec3f {
  let left = clamp(1.0 - min(R, rho) * sqrt(max(0.0, 1.0 - tB * tB)) / max(rho, 1e-6), 0.0, 1.0);
  return liquidPart(c, rimCol, rimS, rimA, left, left);
}
/*
  The ground by reflection in the wall (airWall's y), traced per point on
  both grounds (PLAN 38h-11). A ray coming straight down from the top glass
  meets the upper meniscus (vertical half-height min(R, rho) at sin θ = tB)
  after crossing rho - min(R, rho) cos θ of liquid above it, then leaves at
  2θ from the vertical:

  - Past 45 degrees (cos 2θ < 0) it heads down to the bottom glass, crossing
    (rho + min(R, rho) cos θ) / |cos 2θ| of liquid below. Past the critical
    angle that is more than the whole gap: 1.36 gaps at the pad cone's edge
    (65.7 degrees), easing to exactly 1.0 at the contact (90 degrees).
  - Short of 45 degrees (cos 2θ > 0) it heads back up to the top glass,
    crossing (rho - min(R, rho) cos θ) / cos 2θ. (On the lamp ground padLight
    is already 0 there; on black the liquid is its own light.)

  Near 45 degrees the oblique leg grows without bound as the ray runs
  nearly flat along the gap, so the path is capped at 64 full gaps (roughly
  a dish radius at a 2 mm gap, past which both laws have already settled:
  pow(T, frac) toward 0 on the lamp ground, full dye opacity on black).

  Before 38h-11 the lamp ground used a fixed half-gap (0.5, tuned by eye),
  so the contact line came out brighter than the liquid round it; black
  used a fixed whole gap (1.0). Both now take the same traced path length.
*/
fn camBounce(ground: vec3f, rimCol: vec3f, rimS: vec3f, rimA: f32, tB: f32, R: f32, rho: f32) -> vec3f {
  let a = min(R, rho) / max(rho, 1e-6);
  let ct = sqrt(max(0.0, 1.0 - tB * tB));
  let c2 = 2.0 * ct * ct - 1.0;
  let above = 0.5 * (1.0 - a * ct);
  let below = 0.5 * (1.0 + a * ct);
  let leg = select(above, below, c2 < 0.0);
  let frac = min(above + leg / max(abs(c2), 1e-3), 64.0);
  return liquidPart(ground, rimCol, rimS, rimA, frac, frac);
}
/*
  The film on the glass over a pocket (the one its own speed laid,
  Bretherton), as the camera sees it: a multiplier on the light that crosses
  it. A pocket of air between the glasses, lit from beneath, shows its
  wetting film only by the light through it, 1 - R: 92 to 100 per cent of
  the pad in pale complements of the reflected colours, the projector's tint
  at Film Physics 1 (plate.ts, cp), at every Film Physics (PLAN 38h-6).

  It used to multiply by 0.45 + 1.25 × the reflected film colour at Film
  Physics 0, up to 1.7, from when its bubble was painted as if lit from the
  front. Traced, a reflected film colour needs a light on the far side of
  the mirror from the lens, and there is none: the film lies flat on the
  glass, so it mirrors the lens axis, and the softbox spans 15 to 55 degrees
  off it (SOFTBOX_TILT and SOFTBOX_HALF). Its glint lands where the meniscus
  is 8 to 28 degrees steep, and there the liquid between the air and the
  glass is rho (1 - cos θ) deep, 5 to 56 microns at half a millimetre: four
  times and more past the 1.2 microns where a film's colours wash out
  (lib/filmTable.ts). So the glint stays white.
  Measured by npm run nolight (line 15) and npm run filmlook, the camera's
  film adds a faint complement, never over 1.
*/
fn camFilm(filmC: vec3f, filmP: f32, irid: f32, F: f32) -> vec3f {
  return mix(vec3f(1.0), filmTableAt(filmP, true), clamp(irid, 0.0, 1.0));
}
/* The softbox's radiance, the pad's being 1: none at Light Play 0. */
fn softboxRadiance() -> f32 { return ${SOFTBOX_GAIN.toFixed(1)} * U.lightPlay * U.lightPlay; }
`;
