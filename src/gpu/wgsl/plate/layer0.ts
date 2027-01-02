/**
 * Display fragment entry, kaleidoscope, closeup depth of field, lamp / paper
 * ground, and Layer 0 (front plate) dye decode, granulation, relief, lacing,
 * cells, closeup detail and base composite (PLAN 50e, moved verbatim from
 * `DISPLAY_MAIN` in `../plate.ts`).
 */

import { DISH_GAP_METRES } from '../../../lib/turntable';

export const DISPLAY_LAYER0_WGSL = /* wgsl */ `
@fragment fn fs(in: VsOut) -> FsOut {
  var uv = in.uv;
  let darkBlend = U.darkBlend != 0;
  // GL counts fragment rows up from the bottom; the dither hashes that.
  let fragGl = vec2f(in.pos.x, U.resolution.y - in.pos.y);

  let macroAmt = clamp(U.macroOn, 0.0, 1.0);
  let closeup = macroAmt > 0.001;   // not 'macro': that is a reserved word in WGSL
  let isCamera = U.photo > 0.5 || closeup;
  /*
    How much of the plate-wide view is left: the plate's own dressing (the
    meniscus relief, the cells, the droplets) fades out over the same travel
    the closeup's fades in, rather than all going at once at 1.1x, which was
    the step reported in the first notches of the zoom. The dish spread and
    layer 1's throw are eased toward the whole plate on the CPU side
    (plateUniforms.ts), so they are none at all once the closeup is in.
  */
  let plateAmt = 1.0 - macroAmt;
  let plateOn = plateAmt > 0.001;
  let aspect = U.resolution.x / max(1.0, U.resolution.y);
  let uvScreen = uv;

  // ── Kaleidoscope ─────────────────────────────────────────────────
  if (U.kaleido >= 2.0) {
    // BPM-Synced LFOs: pulse the kaleidoscope's rotation and zoom with the
    // beat phase, as far as Frame Sway lets them. At 0, the default, the
    // rig turns on its own clock (kaleidoPhase) and holds its zoom: a whole
    // frame turning a seventh of a wedge and pulling in a tenth on every
    // beat is the frame moving with the music, which the owner asked to be
    // rid of (2026-10-11; lib/plateRock.ts).
    let beatPulse = sin(U.beatPhase * 3.14159265) * U.beatSway;
    let turn = U.kaleidoPhase + beatPulse * (6.28318530718 / U.kaleido) * 0.15; // Slight rhythmic rotation
    let breathingZoom = U.kaleidoZoom * (1.0 - beatPulse * 0.1); // Rhythmic zoom
    uv = kaleidoUv(uv, aspect, U.kaleido, turn, breathingZoom); // mirrors.ts
  }

  var dof = 0.0;
  if (closeup) {
    let rad = length((uv - 0.5) * vec2f(aspect, 1.0));
    dof = clamp((rad - 0.30) * 1.6, 0.0, 1.0) * U.macroDepth * macroAmt;
  }

  // ── LED platform, the photograph's paper, the gel wheel, the lumia ──
  var bgColor = select(vec3f(0.0), vec3f(1.0), darkBlend);
  if (U.photo > 0.5) {
    let pp = uv * vec2f(aspect, 1.0);
    let g = smoothstep(-0.15, 1.15, uv.x * 0.55 + uv.y * 0.65 + (fbm3(pp * 2.2 + 3.1) - 0.5) * 0.5 - 0.1);
    bgColor = mix(U.paperA, U.paperB, g) * (0.82 + 0.08 * fbm3(pp * 60.0));
  }
  var auxN = vec2f(0.0);
  var auxH = 0.0;
  var auxB = 0.0;
  // The lamp: whichever of the LED ring, the gel and the lumia the mixer's
  // stack has under the front plate, bottom up. Anything of the three that is
  // higher is laid over the glass (mixSourcesAt), and the glass is lit without it.
  bgColor = mixLamp(bgColor, uv);

  // ── Gooey blur parameters ─────────────────────────────────────────
  let fluidScale = max(U.resolution.x, U.resolution.y) * 1.5 / 128.0;
  let blurFluid = U.gooey * U.postBlur * 10.0 / (fluidScale * 128.0);
  let useBlur = U.gooey * U.postBlur > 0.01;

  // ── Layer 0 ──────────────────────────────────────────────────────
  let c0 = cos(-U.rotation0);
  let s0 = sin(-U.rotation0);
  var fuv0 = uvToFluid(uv, c0, s0);
  if (U.dishSpread > 0.001) { fuv0 = dishToPlate(uvScreen, 0, aspect, c0, s0); }
  // Where the eye meets the plate's surface: the drops sit here, and what is
  // under a drop is read through it (dropLens), before anything is sampled,
  // so the dye, the ferrofluid, the oil and the chemistry are all seen through it.
  let fuvSurf = fuv0;
  fuv0 += surfaceRays(fuvSurf);
  var drop = vec4f(0.0, 0.0, -1.0, 0.0);
  /*
    Who is looking at the drops (dropLens): a camera in the closeup, the
    projector everywhere else. Not the zoom's own fade: the lens blends
    where it reads, and between the projector's slight pull toward the
    centre and the camera's push past it there is a blend that reads every
    point of a drop from its centre, a disc of one colour, then one that
    blows it up eight times. On the zoom's fade that sat at 1.1x to 1.3x, a
    zoom a performer parks on (the pre-push review). Changed over the middle
    fifth of the fade instead, the whole of it passes in a few hundredths
    of the zoom, near 1.45x.
  */
  let dropCam = smoothstep(0.4, 0.6, macroAmt);
  // The bead's own bend of the point, kept so a pocket of air beside it can be read without it (bubblesDrops: fuvAir).
  var beadShift = vec2f(0.0);
  if (U.beads > 0.001) {
    drop = dropLens(fuvSurf, dropCam);
    if (drop.z >= 0.0 && !surfOn()) { beadShift = drop.xy * clamp(U.beads * 3.0, 0.0, 1.0); fuv0 += beadShift; }
  }
  // A screen pixel in plate units, for the ferrofluid's and oil's edges
  // (crispInterface), outside any branch: a derivative reads across the
  // quad. Not fwidth: √2 px on a turn. Relief reads rim0 unmoved.
  let px0 = max(length(dpdx(fuv0)), length(dpdy(fuv0)));
  let rim0 = fuv0;
  fuv0 = crispInterface(fuv0, px0);
  /*
    Not into a pocket of air (PLAN 38h-19b). Crisp Edges draws an oil
    body's rim a pixel wide by reading each pixel of the solver's tanh band
    at the band's edge on its own side: a pixel on the water's side is read
    a cell or two further out, where the water is pure. Beside a pocket
    there is no pure water out there: the body is pressed against the air,
    the water between them is a lens a cell or two wide, and past it is the
    grid's hole, with no dye at all. The owner's "jagged notches where drops
    touch the rim" were that: in the lab (Classic, a body of radius 0.06
    with a straw pocket grown into its side) the lens's pixels read the hole
    and drew lamp-white, 249/236/240, where its liquid is the pool's magenta
    at two thirds strength (193/104/130 a cell further on), and with Crisp
    Edges off the same plate drew the lens its colour and the rim whole. So
    the move stops short of the air: by the air the field has at the moved
    point beyond what it has at the pixel itself, so inside a pocket, where
    both are air, nothing changes, and away from any pocket the field is 0.
    Whole by a quarter of air: the grid has emptied a cell of its dye well
    before the field calls it all air (the stamp's edge is a quarter wide),
    and pulled back only by the share, the lens's ends drew pale pink wings.
  */
  let crispAir = textureSampleLevel(air0, samp, fuv0, 0.0).r - textureSampleLevel(air0, samp, rim0, 0.0).r;
  fuv0 = mix(fuv0, rim0, clamp(crispAir * 4.0, 0.0, 1.0));
  let fuvBase = fuv0;

  var flow0 = vec2f(0.0);
  if (closeup) {
    flow0 = fluidFlow(vel0, fuv0) * macroAmt;
  }
  // Black Water is pushed aside by the dye, so it asks what gets through it on every ground (plateFireLight.ts).
  // And Edge Lamps' light crosses it on the way up (plateEdgeLight.ts).
  if (U.inkWater > 0.001 || U.edgeLamp > 0.001) { wantThrough = true; }
  // The front plate's own physics, once, where it sits on the plate.
  let view = viewAt(fuvBase);
  let phasePx = px0;
  /*
    A view nothing has packed yet (a fresh view texture, before the solver's
    first packView) holds a gap of 0. That is no gap written, not a gap of
    nothing: read as one, the depth law (18l-8a) drew the front plate's dye at
    a ten-thousandth of itself, and the lab's Classic with Lacing up drew no
    lacing at all (leandisplay's control, 0 bytes; 463 before 18l-8a and with
    this). Read as the rest gap, as the surface's own gapOf does (plateSurface.ts).
  */
  let gapRatio = select(max(view.gap / 0.03, 1e-4), 1.0, view.gap <= 0.001);
  var depthRatio = gapRatio;
  if (U.layerDepthM > 0.0) {
    if (surfOn()) {
      depthRatio = max(surfaceHere(0, fuvSurf).top.liquid / U.layerDepthM, 1e-4);
    } else if (U.derivedOn > 0.5) {
      let nLayer = 1.333 + view.oil * 0.137 + view.film * 0.087;
      let h0Rest = U.layerDepthM / ${DISH_GAP_METRES};
      depthRatio = max(tex2(derived0, fuvBase).w / max(h0Rest * (nLayer - 1.0), 1e-6), 1e-4);
    }
  }
  /*
    The pool under a tipped top glass (Rock Depth, lib/coverLean.ts, PLAN
    57-30f): deeper toward the low rim and shallower toward the high one, in
    the plate's own frame, so it turns and zooms with the dish. A straight
    slope across the plate and no other: nothing in the picture is moved by
    it. The floor is the film both glasses keep where they touch, met only
    past the rim, in the corners. Exactly 1 at a level glass.
  */
  depthRatio *= leanDepth(vec2f(U.leanX, U.leanY), fuvBase);
  gapScale = select(pow(depthRatio, clamp(U.thickOptics, 1.0, 3.0)), depthRatio, U.thickOptics <= 1.001);
  /*
    The clear film (§20b, 18b-6): the water's dye has the gap less the film,
    and the film's own dye (20b-13) the film's path. 1 with no film.
  */
  let ft0 = filmDyeThrough(view.film, gapScale);
  gapScale *= 1.0 - view.film;
  let layerGap0 = gapScale;
  // Inside a bubble's rim the column is air and the meniscus's wedge, not the grid's hole (bubbleShape.ts, 38h-16).
  let col0 = bubbleColumn(fuv0, px0, dropCam);
  gapScale *= col0.z;
  var fluid0 = decodeFluidParts(layer0, parts0, col0.xy, blurFluid, useBlur, dof, 0);
  gapScale = 1.0;
  // What the lamp gets through, and the decode it came with (onGround).
  let through0 = dyeThrough;
  let tint0 = fluid0.rgb;
  let alpha0 = fluid0.a;
  var more0 = 1.0;   // throughScaled
  var dish0 = vec2f(1.0, 0.0);
  var dish1 = vec2f(1.0, 0.0);
  if (U.dishSpread > 0.001) {
    dish0 = layerDish(uvScreen, 0, U.resolution.x / U.resolution.y);
    fluid0.a *= dish0.x;
    more0 *= dish0.x;
  }
  // The print's pen line round each plate's shapes (benDayEdge, plateBenDay.ts).
  var benEdge = 0.0;
  if (U.benDay > 0.001) {
    benEdge = benDayEdge(layer0, fuv0, phasePx) * dish0.x * U.mixLevel.y;
  }

  let bare0 = fluid0.a;   // the opacity the dye alone gives, for the grain below
  if (useBlur && fluid0.a > 0.0) {
    let contrast = 1.2 + U.gooey * 4.0;
    fluid0.a = clamp((fluid0.a - 0.5) * contrast + 0.5, 0.0, 1.0);
  }

  /*
    The pigment's grain, after the edge and not before it.

    What was reported: on the laptop, quite a few looks "very pixelated, like
    a computer with poor graphics, less like liquids". Photographed on CI's
    Mac at a laptop's size (npm run pixels), the mark common to them was the
    dye's edges: every boundary between colour and clear dissolved into a
    sandpaper fringe of flecks a few cells across, on Oil and Water, Oil
    Wheel, Poster 1969, Red Cabbage, Colorful Cosmos and most of the rest,
    at the top rung as at the bottom. So it was not the grid's size.

    It was this block's order. Granulation (0.5 in every look by default)
    scaled the opacity by the pigment's noise, about 0.6 to 1.4, and the
    gooey edge's contrast curve came after it, with a slope of 1.2 + 4 x
    Gooey (3.6 at Colorful Cosmos's 0.6). Inside a body the opacity is near
    1 and the curve clamps, so the grain did little; at the edge, where the
    opacity passes 0.5, the curve multiplied the grain's ±40% three to five
    times and thresholded it, and the edge went wherever the noise said. The
    grain's coordinates ride the flow (seedGrain), so they are sheared
    hardest exactly at the edges, into flecks.

    Neither half of that is the liquid. The curve is the meniscus: surface
    tension pulling a body's rim crisp, set by how much dye is there. The
    grain is pigment settling within the wash, which changes how deep the
    colour is at a point, not where the body ends. So the edge is made from
    the dye first and the grain then varies the depth of what is inside it,
    as much as it always did in the body's interior. Measured in the lab with
    the solver's own grain field (npm run pixels describes the fringe): the
    ragged ring at every edge is gone and the bodies' insides are as they
    were.

    How much the grain varies the depth is Beer and Lambert's, not a
    multiple of the opacity (grainedDepth). Before, the opacity times the
    grain could pass 1 on a look with no Gooey, and mix() then drew past
    the dye's own colour; and on an opaque body the grain is the most it
    can be, so its opacity should move least, which a multiple got backwards.
  */
  /*
    The liquid's own thickness, kept from before the grain for the soap
    film below (thinFilm). The film's colour is interference, set by how
    thick the liquid is, and it cycles every few hundredths of opacity: read
    after the grain, every grain was a jump round the rainbow, and Sunny Side
    Up and Soap Film threw single pixels of another colour along every thin
    edge (7.1% and 3.0% of the edges' pixels flecks, as grainedge reads them).
    Pigment settling deeper in a place does not make the liquid thicker there.
    It takes every later change to the opacity but the grain's (the dark
    blend's 0.6 and the closeup's, below), so with no grain the film is
    drawn exactly as it was.
  */
  var film0 = fluid0.a;
  /*
    What turns the grain's share of the opacity (fluid0.a / film0, below)
    into its share of the dye, for the lamp ground. There the grain is more
    or less pigment, so Beer and Lambert put it in the exponent, T^grain,
    as this file's own note on throughScaled says; the lamp read the
    opacity's factor instead, grainedDepth, which is 1 on any body near
    opaque. So on a lamp look the pigment's grain was 0.04 of a level in the
    bodies (Chemical Clock, Lava Lamp in npm run grainedge), and passed only
    because the plate's own film grain, louder where the picture was
    brighter, moved with it (PLAN 38h took that grain off).
  */
  var lampGrain0 = 1.0;
  if (U.granulation > 0.002 && fluid0.a > 0.004) {
    let grain = grainAtLens(grain0, fuv0, bare0, vec2f(U.closeLens.x, U.closeLens.z));
    let gd0 = grainedDepth(bare0, grain);
    fluid0.a = min(1.0, fluid0.a * gd0);
    more0 *= grain;
    lampGrain0 = grain * film0 / max(fluid0.a, 1e-4);
  }

  let sharp0 = dof < 0.55;
  var near0 = vec4f(0.0);
  // By a bubble the relief is the liquid's past the grid's hole, not the hole's facets (bubbleShape.ts, 38h-16b).
  let relief0 = bubbleRelief(rim0, px0, dropCam);
  if (sharp0 && U.derivedOn > 0.5) { near0 = bicubicSigned(derived0, relief0.xy); near0 = vec4f(near0.xyz * relief0.z, near0.w); }
  var normal0 = vec3f(0.0, 0.0, 1.0);
  if (sharp0) {
    // A hole the air cut is the bubble's edge, not the dye's (33b): the slope
    // reads the air as missing dye (plateSlope.ts, 31s-8).
    if (U.derivedOn > 0.5) { normal0 = gradNormal(near0.xy); } else { normal0 = mix(vec3f(0.0, 0.0, 1.0), sobelNormal(layer0, air0, relief0.xy), relief0.z); }
  }
  /*
    The dye's own normal, kept for the pupil loss and Dark Field (oplTheta,
    plateTransmit.ts). They take the bend from the derive pass's gradient of
    the whole path, the liquid's depth included, and from this normal only
    the share of the dye's slope a bubble's hole leaves: the normal's slope
    over the dye's (PLAN 18e-13c), 1 wherever there is no hole. Under
    Physical normal0 below becomes the water surface's (surfaceNormal), and
    that slope over the dye's is not a share of anything. Beside a disc of
    dye on a sloping surface it was a few hundredths, so within the derive
    stencil's three cells of any dye the lamp's light came back whole: green
    222 of 255 in a ring round the disc where the slope had dimmed the plate
    to 156, Classic 156 right up to the dye (PLAN 52-8e). And where the dye
    slopes less than the water the same ratio passes 1 and darkens instead.
  */
  let dyeNormal0 = reliefGain(normal0);
  normal0 = reliefGain(surfaceNormal(0, fuvSurf, normal0));
  if (darkBlend) { fluid0.a *= 0.6; film0 *= 0.6; }

  // The per-pixel tests mask the result instead of branching around the
  // call: lacing measures two widths with fwidth, and WGSL reads a
  // derivative across the whole quad or not at all.
  if (U.lacing > 0.005) {
    let laced0 = lacing(fluid0.rgb, layer0, grain0, fuv0, fluid0.a, U.lacing);
    if (fluid0.a > 0.02 && sharp0) { fluid0 = vec4f(laced0, fluid0.a); }
  }
  if (plateOn && U.edgeRelief > 0.005 && sharp0) {
    if (isCamera || U.derivedOn <= 0.5) {
      fluid0 = vec4f(mix(fluid0.rgb, meniscus(fluid0.rgb, normal0, fluid0.a, isCamera), plateAmt), fluid0.a);
    }
  }

  // ── Plate cells (carried on grain0, PLAN 38u-9) ───────────────
  if (plateOn && U.cells > 0.005 && fluid0.a > 0.03) {
    let cfreq = U.logicalGrid / 3.2;
    var ca = fuv0; var cb = fuv0;
    if (textureDimensions(grain0).x > 1u) { let g = tex2(grain0, fuv0); ca = g.rg; cb = g.ba; }
    let cg0 = cellField(ca * cfreq, vec2f(0.0), 0.0, 1.0, 0.5, 0.13, U.grainOn);
    let cg1 = cellField(cb * cfreq, vec2f(0.0), 17.0, 1.0, 0.5, 0.13, U.grainOn);
    let ccore = max(cg0.core * (1.0 - U.grainMix), cg1.core * U.grainMix);
    let crim = mix(cg0.rim, cg1.rim, U.grainMix);
    var centreW = 1.0;
    if (U.dishSpread > 0.001) {
      let casp = U.resolution.x / U.resolution.y;
      let cc = vec2f(0.5 + 0.144 * U.dishSpread / casp, 0.5 - 0.02 * U.dishSpread);
      centreW = 1.0 - smoothstep(0.25, 0.7, length((uvScreen - cc) * vec2f(casp, 1.0)) / (0.5 * mix(0.98, 0.66, U.dishSpread)));
    }
    let kc = U.cells * smoothstep(0.03, 0.35, fluid0.a) * centreW * plateAmt;
    var rgb = fluid0.rgb * (1.0 - max(0.0, -crim) * 0.7 * kc);
    rgb *= 1.0 + max(0.0, crim) * 0.35 * kc;
    rgb = mix(rgb, rgb * 1.1 + vec3f(0.02), ccore * kc * 0.4);
    fluid0 = vec4f(rgb, fluid0.a);
  }

  if (closeup) {
    let grad0 = clamp((1.0 - normal0.z) * 5.0, 0.0, 1.0);
    var camK0 = 0.0;
    if (sharp0 && U.derivedOn > 0.5 && U.macroRelief > 0.005) { camK0 = camLap(derived0, air0, fuv0, U.macroRelief * CAMERA_DEFOCUS); }
    let detail0 = macroDetail(fluid0.rgb, fluid0.a, grain0, fuv0, flow0, normal0, grad0, dof, camK0, vec2f(U.closeLens.x, U.closeLens.z));
    // The film follows what the closeup does to the opacity, as it did when
    // it read fluid0.a here; only the grain is kept out of it.
    film0 = mix(film0, detail0.a * film0 / max(fluid0.a, 1e-4), macroAmt);
    fluid0 = mix(fluid0, detail0, macroAmt);
  }

  // The lamp ground (lampBg): the same rows over the lamp at full, here once
  // the surface is known, since a video in the lamp is seen through it
  // (lampBend, plateLamp.ts). The hot-spot (lampField.ts) never lifts a point above it.
  // One line each, as scripts/lampcontrol.mjs finds them (a video in the lamp
  // always has a lamp ground, plateUniforms.ts, so its bend needs no test of it).
  if (videoInLamp() && sharp0 && !isCamera && U.derivedOn > 0.5 && U.dishSpread <= 0.001) { lampBend = lampBendAt(fuv0, c0, s0); }
  var hasLampBg = false;
  if (U.lampGround > 0.001) { lampBg = mixLamp(vec3f(1.0), uv); hasLampBg = true; }
  /*
    No substrate grain and no contact shadow (PLAN 38u-2). Until 2026-11-13
    the closeup laid a paper's fibre over the ground (value noise at 230
    cycles a frame, fixed to the screen, so it stayed put while the plate
    turned under it) and threw the dye's shadow down and to the right onto
    it, twice, darkening the ground to 0.18 at full Depth / Focus. That is
    the picture of paint on paper under a lamp at the upper left. The
    closeup's camera looks down at two glasses on a light pad (38h-2): the
    light comes from beneath, there is no surface behind the liquid for a
    shadow to fall on, and the pad is centimetres out of focus, which leaves
    it featureless. Measured in the lab on a round pool on the lamp
    (npm run stillcloseup, line 3): the ground just outside the pool's edge
    was 20% darker on one side than on the other; it is the same all round
    now (0.004%).
    Depth up close is the camera's own: its depth of field (Depth / Focus,
    still) and the shadowgraph of the liquid's curvature (Relief / 3D).
    The screen's lamp is kept apart for the second projector's beam, which
    meets the screen and never the front plate (PLAN 18b-10); each lamp has
    its projector's gain (PLAN 51a, projectors.ts).
  */
  let lampScreen = projectorLamps();

  var outColor = bgColor;
  var glowFilter = vec3f(1.0);
  if (U.photo > 0.5) {
    glowFilter = throughScaled(through0, more0) * ft0;
    if (U.uvLamp > 0.001) { uvFront = glowFilter; }
    if (U.inkWater > 0.001) { inkFront = glowFilter; }
    let a = fluid0.a;
    var tr = pow(fluid0.rgb, vec3f(1.0 + 0.9 * a));
    let trl = dot(tr, vec3f(0.299, 0.587, 0.114));
    tr = clamp(mix(vec3f(trl), tr, 1.3), vec3f(0.0), vec3f(1.0));
    let lit = tr * mix(outColor, vec3f(1.0), 0.22 * smoothstep(0.1, 0.6, a)) * (1.0 + 0.2 * a);
    outColor = mix(outColor, lit, a);
    let n = normal0;
    let S = lampDir(fuv0, U.lamp);
    let R = 2.0 * n.z * n.xy;
    let sb = smoothstep(0.42, 0.12, abs(R.x - S.x * 0.6)) * smoothstep(0.26, 0.06, abs(R.y - S.y * 0.6));
    let fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0);
    let rimDark = clamp((1.0 - n.z) * 5.0, 0.0, 1.0);
    let facing = clamp(dot(n.xy, S.xy) * 3.0, -1.0, 1.0);
    outColor *= 1.0 - rimDark * a * (0.35 + 0.3 * max(0.0, -facing));
    outColor *= 1.0 - a * a * 0.22;
    let sbGlint = vec3f(1.0, 0.98, 0.95) * sb * a * (0.35 + 0.6 * fres);
    if (SPEC_OUT > 0.5) {
      specAdd(max(vec3f(0.0), lightOf(outColor + sbGlint) - lightOf(outColor)) * U.mixLevel.y, clamp(0.5 + 0.5 * a, 0.5, 1.0));
    } else {
      outColor += sbGlint;
    }
    outColor += vec3f(0.95, 0.97, 1.0) * fres * a * 0.18;
  } else {
    let sc0 = max(0.0, tex2(vel0, fuv0).a);
    var t0 = through0;
    if (hasLampBg) { t0 = milkTransmission(through0, vel0, fuv0, layerGap0); }
    let glowT0 = select(more0, dish0.x * select(1.0, fluid0.a / max(film0, 1e-4) * lampGrain0, film0 > 0.004), U.lampGround > 0.001);
    glowFilter = throughScaled(through0, glowT0) * ft0 * milkDirect(sc0, layerGap0);
    outColor = onMilkyGround(filmDyePaint(outColor, ft0, 1.0), vec4f(filmDyePaint(fluid0.rgb, ft0, 0.0), fluid0.a),
      throughScaled(t0, glowT0) * reliefOf(fluid0.rgb, tint0, alpha0) * ft0, sc0, layerGap0);
    // Faint scattered veil from the dye itself under the lamp (PLAN 38h-16s), skipped on clear liquid so pixels stay identical.
    let dyeThr0 = throughScaled(through0, glowT0) * ft0;
    if (U.uvLamp > 0.001) { uvFront = dyeThr0; }   // the black light's inks (plateBlackLight.ts)
    if (U.inkWater > 0.001) { inkFront = dyeThr0; }   // what was poured, for the black water it pushed aside (plateFireLight.ts)
    if (U.lampGround > 0.001 && any(dyeThr0 < vec3f(0.9999))) {
      let milkExt0 = milkDirect(sc0, layerGap0);
      let veil0 = dyeVeil(-log(lightOf(max(dyeThr0, vec3f(1e-4)))), bubbleIndex(view.oil)) * milkExt0;
      outColor = displayOf(lightOf(outColor) + lightOf(lampBg) * veil0 * U.lampGround);
    }
`;
