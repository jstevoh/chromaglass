/**
 * Stage hot-spot, satellite micro-droplets, air-pocket bubbles and clear / dyed
 * oil drops (PLAN 50e, moved verbatim from `DISPLAY_MAIN` in `../plate.ts`).
 */

import { STAGE_METRES } from '../lampField';
import { LAMP_BULB_W, LAMP_STRAY_FLOOR } from '../../../lib/bubbleOptics';
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, DISH_METRES } from '../../../lib/turntable';
import { BULB_SPREAD } from '../bubbleShade';
import { AUX_HEIGHT_MAX_MM } from '../../../lib/lens';

export const DISPLAY_BUBBLES_DROPS_WGSL = /* wgsl */ `
  // ── The lamp's hot-spot: the lamp off its mark, through the lens's aperture (lampField.ts, PLAN 38a) ──
  // On the stage, not the plate: the dish turns, the lamp does not. Metres from the axis, y up the frame.
  // Kept for the bubbles below, whose window is drawn afresh and wants the same lamp.
  var hotSpot = vec3f(1.0);
  if (U.lamp.w > 0.001) {
    let stage = ((uvScreen - 0.5) * U.resolution / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom) + U.camCenter - 0.5) * ${STAGE_METRES.toFixed(4)};
    hotSpot = lampField(stage, U.lamp.w, U.lamp2.w);
    outColor *= hotSpot;
  }

  // ── Satellite droplets ───────────────────────────────────────────
  if (U.droplets > 0.001 && plateOn) {
    let keep = U.droplets * (0.18 + 0.32 * fluid0.a);
    let pxCell = U.logicalGrid * 0.55 / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom);
    let dropped = microDropsFlow(outColor, grain0, fuvBase, U.logicalGrid, keep, dropCam, pxCell);
    outColor = mix(outColor, dropped, min(1.0, U.droplets * 1.5) * plateAmt);
  }

  // ── Bubbles ──────────────────────────────────────────────────────
  /*
    Bubbles, from the air field (H6 · A).

    This was forty uniforms and a metaball loop per pixel, and the cap of
    forty existed because that loop was as much as a compositor could afford.
    The field costs one sample and four more for its gradient, whatever the
    number of bubbles.

    The optics below are unchanged — they were tuned by eye against real
    references and there is no reason to disturb them. What changed is where
    their three inputs come from:

      edge     was a metaball sum, is now coverage on the same scale, so
               the membrane, inside and centre bands land where they did
      opac     was the largest per-bubble opacity, is now the coverage
               ramping in from the rim, which is the same quantity
      bestD    was the offset from the nearest bubble centre in units of its
               radius. The gradient of coverage points *into* a bubble, so
               its negative points out of one, and 1 - coverage is how far
               out — zero at the middle, one at the rim.

    The interior is already the lamp through clear glass, because the solver
    took the dye out of it before this ran. That is the whole point of H6,
    and it is why the lens mix below now has less to do than it did.
  */
  /*
    How much of this pixel a pocket of air covers, from its own drawn rim
    (PLAN 38h-19): the oil beads below are not drawn there. An oil drop
    cannot sit inside a pocket of air. Meeting one it enters the pocket's
    meniscus (oil on water against air: the entering coefficient
    sigma_aw + sigma_ow - sigma_oa is positive, which is why gas flotation
    lifts oil out of water) and stays a lens there, its liquid side out in
    the water (the spreading coefficient is negative, so it does not run
    round the rim). What is seen of it is that liquid side: the bead up to
    the pocket's rim and none of it past. The owner's Mac film of 38h-18 had
    beads drawn whole over the pocket's window in Foam Light, and on the
    lamp looks a bead's dark band laid across the bubble's rim.
  */
  var airCover = 0.0;
  /*
    And the pocket is read where it is, not through the bead's lens
    (38h-19, bubbleround line 6). A bead is a lens over the liquid under it
    (layer0: the point it reads moves by beadShift), but a pocket of air is
    not under a bead: both lie in the one liquid layer between the glasses,
    side by side, and an oil bead cannot sit in air. Looked up at the bent
    point, a bead on or by the rim bent the pocket's own outline and window:
    112 levels inside the rim between the same plate with beads and with
    none, where the bead's drawing was already held out of the pocket.
  */
  /*
    Nor where Crisp Edges moved it (38h-19b): that move places an oil
    body's rim, and a pocket beside the body has its own rim, round, where
    it is. Read at the moved point, a pixel just outside the pocket whose
    oil read was moved toward the air found itself in the pocket's dark
    band: the small dark spikes the owner's Metal film of 2026-12-11 showed
    where Classic's drops meet a bubble's rim, after the strip itself was
    gone. rim0 is the point before that move, the bead's bend taken back as
    above.
  */
  let fuvAir = rim0 - beadShift;
  /*
    The rim's light landed beside the bubble (PLAN 38h-16ap, plate/bubbleLit.ts):
    with the lens focused past the liquid, light the rim bent aside arrives
    here as well as the lamp's own, tinted by the wedge of dye it crossed. The
    dye is read at this point rather than at the rim it came from, a millimetre
    or two away. Added in light, over the lamp ground only: a dark ground has no
    lamp behind it to bend.

    And the bubble's shade with it (PLAN 38h-16cu, wgsl/bubbleShade.ts): at that
    focus the lamp's cone through a point beside a bubble is partly the
    bubble's, so the liquid here is lit by what is left of it, and what it
    lost is what fills the bubble's own dark (bubbleSpill, below).

    Both are the front projector's light alone. With two projectors B's beam
    never meets the front plate, so a bubble there can neither shade it nor
    tint it: B's share of the light (wallShare, wgsl/projectors.ts) is taken
    out first and put back whole. Shaded with the rest, B's picture had a dark
    ring where a bubble lay on a plate whose lamp was out: 41 levels at the
    crossfade's B end, against none before the shade (npm run projectors).
    The share is counted again at the end, because the focus pass splits the
    finished picture by it and the front's part of it has just changed.
  */
  let landed = landedShare() * select(0.0, 1.0, U.bubbleStrength > 0.001) * (1.0 - dropCam) * (1.0 - clamp(U.darkField, 0.0, 1.0)) * U.lampGround;
  if (landed > 0.0) {
    let lit = landedAt(fuvAir);
    let lampHere = max(lampBg * backFilt * hotSpot, vec3f(1e-4));
    let wallHere = lightOf(outColor);
    let backHere = wallHere * wallShare;
    let frontHere = wallHere - backHere;
    let dyeHere = clamp(displayOf(frontHere) / lampHere, vec3f(1e-4), vec3f(1.0));
    let kept = 1.0 - ${LAMP_BULB_W.toFixed(6)} * landed * (1.0 - unshadedAt(fuvAir));
    let wallNow = backHere + frontHere * kept + lightOf(lampHere * pow(dyeHere, vec3f(lit.y))) * ${LAMP_BULB_W.toFixed(6)} * lit.x * landed;
    wallShare = backHere / max(wallNow, vec3f(1e-6));
    outColor = displayOf(wallNow);
  }
  if (U.bubbleStrength > 0.001) {
    // A screen pixel in plate uv (uvToFluid, above).
    let spx = 1.0 / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom);
    // Each bubble from its own disc, its rim a screen pixel wide (bubbleShape.ts).
    let bub = airHere(fuvAir, textureGather(3, air0, samp, fuvAir), textureSampleLevel(air0, samp, fuvAir, 0.0), spx, dropCam);
    // A listed bubble's own disc, or the field's fit for air no list laid (rim 0).
    let centreB = select(bub.geo.xy, bub.centre, bub.rim > 0.0);
    let rimB = select(bub.geo.z, bub.rim, bub.rim > 0.0);
    let rB = length(fuvAir - centreB);
    // A pixel whose footprint reaches the rim is drawn, though its middle lies outside (the skirt, wgsl/air.ts).
    if (bub.opac > 0.0 || (bub.rim > 0.0 && rB < rimB + spx)) {
      /*
        Each bubble drawn as the one it is: its shape a dome lit from the
        lamp, its clarity, film colour and highlight its own (reported: "not
        varied enough ... either transparency differences, or light shining
        off them, or color").
      */
      // The pocket's share of the pixel, its edge a screen pixel wide as the rim's (bubbleShape.ts).
      airCover = select(bub.opac, clamp(0.5 + (rimB - rB) / spx, 0.0, 1.0), bub.rim > 0.0);
      let geo = bub.geo;
      let R = geo.z;
      let p = (fuvAir - geo.xy) / R;
      let rr = min(1.0, length(p));
      let h = sqrt(max(0.0, 1.0 - rr * rr));
      let outward = select(vec2f(1.0, 0.0), p / max(rr, 1e-4), rr > 1e-3);
      let film = bub.film;
      let id = bub.id;
      let k1 = fract(id * 7.13 + 0.17);
      let k2 = fract(id * 13.71 + 0.53);
      let k3 = fract(id * 23.37 + 0.91);
      let bestD = p;
      // Pressed between two plates it is a lens, flatter than a sphere.
      let n = normalize(vec3f(p * 0.85, h + 0.15));
      let opac = bub.opac;
      /*
        The liquid round it: its light and colour, averaged over a ring just
        outside the rim, so one bubble has one tint. It used to be read
        outward along the line through each point, and a bubble sitting
        between two colours came out in pie slices, each line tinted by what
        lay beyond it at that angle.
      */
      let centre = fuvAir - p * R;
      var rimCol = vec3f(0.0);
      var rimA = 0.0;
      var rimS = vec3f(0.0);
      /*
        The seventh read is the projector's (38h-18): the liquid on this
        pixel's own line out of the bubble, at its rim (38h-16cm: this read
        three texels past the rim to clear the grid's hole until 38h-16ck
        filled it in wgsl/airFill.ts; reading at the rim rather than inside
        it keeps finer grids clear of the unfilled cells further in), one gap
        of it, and the lamp's share through it. A meniscus is lit by the
        liquid beside it, so a bubble between two colours rims each side in
        its own. One call site in a loop: every call of decodeFluid is a copy
        of it in the compiled program, and software WebGPU's compiler has a
        size it falls over at (PLAN 47z-1f).
      */
      let outB = select(vec2f(1.0, 0.0), (fuvAir - centreB) / max(rB, 1e-6), rB > 1e-6);
      /*
        The camera's wall, traced (closeupDepth.ts), from the real gap: one
        half gap of meniscus, or a whole ball, as the projector's is
        (airHalfGap, PLAN 38h-18e; it was the old 6 mm gap's, 3.2 times too
        wide, so the closeup drew a pocket of up to 3 half gaps as a ball,
        all thick black ring). Worked out before the liquid is read, because
        its lens says where: a line through the wall comes down up to
        2ρ·tan(turn) further out than it went in, and the liquid there is
        what the wall shows. Never nearer than the rim (38h-16cm: the
        three-texel floor that cleared the old hole is gone since wgsl/airFill.ts
        filled it, and reading at or past the rim avoids the unfilled interior
        on finer grids), so the lens moves the read outward whenever the wall
        sends the ray past the rim (PLAN 38h-18j).
      */
      let rho = airHalfGap(fuvAir);
      let tB = dropBand(rr, R, rho);
      // Flat window strictly inside the meniscus and rim: all 8 radial taps in
      // the closeup wall average see t = 0 (and turn = 0 here).
      let flatAll = rB + 0.5 * spx < rimB && dropBand((rB + 0.5 * spx) / max(rimB, 1e-6), rimB, rho) <= 0.0;
      var wallW = 0.0;
      if (dropCam > 0.001 && !flatAll) { wallW = airWallAt(tB, outward).w; }
      let liqAt = centreB + outB * (rimB + max(rB + 2.0 * rho * wallW - rimB, 0.0) * dropCam);
      // Carry milk's scatter from the rim into the bubble block (PLAN 38h-16q); reset after it.
      let scB = max(0.0, tex2(vel0, liqAt).a);
      milkScatter = scB;
      milkGap = layerGap0;
      var liqB = vec4f(0.0);
      var liqThrough = vec3f(1.0);
      /*
        The eighth read, a ball's (38h-16b, the owner's report of 2026-12-21:
        "shouldn't they be bubbles and just warp what's under them?"). A
        pocket narrower than the gap is a ball with liquid above and below
        it, and that liquid is this pixel's own column, not the ring beside
        it: the solver took out only the ball's share of the column
        (voidShare, bubbles.ts), so the dye is still there, coloured, at
        1 - v of its depth. The pack has stood it back up to one full gap
        (wgsl/airFill.ts, 38h-16ck; until then it was done here, and done
        twice it drew the dye under a ball too deep), which is what
        bubbleLight's share (1 - ball·cos) of liquid on the line through
        the ball is made of. A pancake's middle is all
        air on a thin gap, emptied, so it keeps the rim's liquid (liqB).

        Read where the line lands, not at the pixel (38h-16c, the owner,
        2026-12-23: "why the bubbles don't show what's underneath through
        like a distorted lens"). A ball floats against the upper glass with
        the liquid beneath it, and bends every line outward on its way
        down (ballSeen, bubbleOptics.ts), so it shows the dye under and
        round it, upright and squeezed into it: read at the pixel, it showed
        one flat colour, the column it sits on. On the curved dish's 3 mm
        middle a ball of a cell lands its window's edge (s 0.35) about 0.7
        of a cell out, twice its own distance, and its band past the rim:
        the shift is a texel there, and with the dye's own patterns a few
        cells across it is what makes the ball a lens.
      */
      let ballSide = rimB < rho;
      bubbleOil = viewAt(liqAt).oil;
      let ballR = rB / max(rimB, 1e-6);
      let ballAt = select(fuvAir, centreB + outB * (rimB * ballSeen(ballR, bubbleIndex(bubbleOil).g, rimB / max(rho, 1e-6))), ballSide);
      var liqIn = vec4f(0.0);
      var inThrough = vec3f(1.0);
      var rimLog = vec3f(0.0);
      var rimShare = 0.0;
      // A ball looks through its own column; a pancake through the rim's. Eased over the last fifth so a growing ball does not jump.
      let ball = clamp(rimB / max(rho, 1e-6), 0.0, 1.0);
      let toRim = select(1.0, smoothstep(0.8, 1.0, ball), ballSide);
      let landedHere = landedShare();
      /*
        How far out the ring of reads round the bubble stands. For the film a
        pancake leaves it is 1.5 radii and 0.8 mm, well past the hole the
        solver cut. For a ball focused past the liquid the ring is what tints
        the light it bent and the light from round it, and that light crossed
        the liquid beside the ball, not 1.4 mm away: read out there, a ball
        half a millimetre wide on one dye took its colour from the next. What
        lands inside it set out within the lamp's own disc of its rim, and a
        quarter of that disc is where the traced colours fit best: over five
        balls 0.3 to 0.8 mm wide across two dyes the drawn colour misses the
        traced one by 4 to 8 levels of 255, where 1.4 mm out it missed by 21
        to 34 (PLAN 38h-16cw, npm run bubbledyes). A ball has no hole to
        clear: its column is stood back up before it is read.
      */
      let ringNear = R + 0.25 * abs(U.bubbleThrow) * ${(BULB_SPREAD / DISH_METRES).toFixed(6)};
      let nearer = landedHere > 0.0 && ballSide;
      let ringOut = select(ringOutOf(R), mix(ringNear, ringOutOf(R), toRim), nearer);
      let ringAt = min(rB / select(ringOutOf(rimB), ringOut, nearer), 0.95);
      /*
        Outward layer-light trace along outB (PLAN 38h-16o): seven more turns
        of this same loop (keeping decodeFluid at one call site) walk out from
        the rim through the solver's dye, starting half a step past the rim
        (38h-16cm: the three-texel hole floor is gone since wgsl/airFill.ts
        filled it). Straight out, because the mirror of the wall keeps a ray in
        the upright plane it came in on. Each step adds the scattered light
        from the dye there plus the rim's milk haze, weighted by what earlier
        steps let through; the final step takes all remaining transmittance
        so level dye or milk reproduces layerLight exactly. Clamped to [0, 1]
        so samples past the plate's edge stay finite.

        A step is one gap of liquid, not a count of cells. The guide loses e
        in GUIDE_GAPS gaps of clear liquid, a length in the dish. Two cells a
        step, as first built, is one gap on the 192 grid the lab draws, but a
        quarter of one on a show's 768, where seven steps ended under two gaps
        out with over half the light still to come, and the last step gave
        that half to whatever dye it stood on: the same dish had a different
        ring at every quality. Never under a cell, where the next read would
        be the same dye again.

        Only where there is wall to light: a pancake's flat middle (dropBand
        0, the test the draw below makes) turns nothing into the lens, and it is
        most of a big pocket's pixels.
      */
      let hazeG = max(0.0, scB * 2.0 * rho * ${(DISH_METRES * 1000).toFixed(1)});
      var metG = vec3f(0.0);
      var leftG = vec3f(1.0);
      // What each step of the trace takes a gap, kept for the light that crosses the same liquid from another pocket's wall (38h-16p, below).
      var lostAt: array<vec3f, 7>;
      let cellUv = 1.0 / f32(textureDimensions(air0).x);
      let stepUv = max(2.0 * rho, cellUv);
      let stepG = stepUv / max(2.0 * rho, 1e-6);
      let traces = dropCam < 0.999 && dropBand((rB + 0.5 * spx) / max(rimB, 1e-6), rimB, rho) > 0.0;
      /*
        Six more reads, half way between the first six, for the film alone
        and only where there is one (38h-16ck). Where two dyes part under a
        bubble they leave thin clear wedges, a tenth of the ring; six reads
        could put two in them, and the film came out paler than either side
        asked. bubbletint did not see it while the band it compares with was
        a copy of paler liquid further out; read in place, the film was off
        by 0.056 of the light with six reads and is off by 0.029 with twelve.

        Twelve were still points, and a thin thread of dye fell between them or
        counted five times over (38h-16cf). The film now reads the whole ring,
        walked once a bubble (wgsl/filmRing.ts), and these points are what is
        left for the first frames of a show, before that pass is built, and for
        steam, which no list laid.
      */
      let films = U.bubbleWet > 0.0 && rimB > 0.8 * rho;
      let ringed = films && ringLaid(bub.listed - 1);
      // The bubble looks through this liquid on either ground: at Lamp Ground 0 the decode would hand back clear water (shared.ts, 38h-16r).
      wantThrough = true;
      for (var ri = 0; ri < select(select(8, 15, traces), 21, films && !ringed); ri++) {
        if ((ri == 7 && !ballSide) || (ri > 7 && ri < 15 && !traces)) { continue; }
        let ang = (f32(ri) + select(0.0, 0.5, ri > 14)) * 1.0471976 + id * 6.2831853;
        let traceAt = clamp(centreB + outB * (rimB + (f32(ri - 8) + 0.5) * stepUv), vec2f(0.0), vec2f(1.0));
        let at = select(select(select(centre + vec2f(cos(ang), sin(ang)) * ringOut, liqAt, ri == 6), ballAt, ri == 7), traceAt, ri > 7 && ri < 15);
        let rf = decodeFluid(layer0, at, 0.0, false);
        if (ri > 7 && ri < 15) {
          let xG = max(-log(lightOf(max(dyeThrough, vec3f(1e-4)))), vec3f(0.0));
          let extG = xG + vec3f(hazeG);
          let lostG = extG + vec3f(1.0 / GUIDE_GAPS);
          let hereG = select(exp(-lostG * stepG), vec3f(0.0), ri == 14);
          let litG = select((vec3f(1.0) - exp(-extG)) / max(extG, vec3f(1e-6)), vec3f(1.0) - 0.5 * extG, extG < vec3f(1e-3));
          metG += (dyeScatter(xG) + vec3f(hazeG)) * litG * leftG * (vec3f(1.0) - hereG) / lostG;
          leftG *= hereG;
          lostAt[ri - 8] = lostG;
        } else if (ri == 7) {
          liqIn = rf;
          inThrough = dyeThrough;
        } else if (ri == 6) {
          liqB = rf;
          liqThrough = dyeThrough;
        } else {
          if (ri < 6) {
            rimCol += onGround(bgColor, rf, dyeThrough);
            rimA += rf.a;
            rimS += rf.rgb * rf.a;
          }
          let sees = ringShare(ringAt, dot(outB, vec2f(cos(ang), sin(ang))));
          rimLog += sees * log(max(dyeThrough, vec3f(1e-6)));
          rimShare += sees;
        }
      }
      wantThrough = false;
      /*
        The walked ring stands where the film's does. The light round a ball
        just short of both glasses still comes from the nearer reads above,
        and hands over to the walked ring as the ball reaches the glass, so a
        growing bubble's color does not jump when its film begins (38h-16cw).
      */
      var filmLog = rimLog / rimShare;
      var roundLog = filmLog;
      if (ringed) {
        filmLog = ringThroughLog(bub.listed - 1, min(rB / ringOutOf(rimB), 0.95), outB);
        roundLog = mix(select(filmLog, roundLog, nearer), filmLog, toRim);
      }
      rimCol /= 6.0;
      let wetTint = wetFilm(filmLog, rimB / max(rho, 1e-6));
      let liqUse = mix(liqIn, liqB, toRim);
      let thrUse = mix(inThrough, liqThrough, toRim);
      // The lamps round the dish on this wall (plateEdgeLight.ts, PLAN 62-4).
      if (U.edgeLamp > 0.001) { edgeAir = vec4f(edgeBubble(fuvAir, outB, rB, rimB, rho, ball, spx, thrUse), airCover); }
      let rimF = vec4f(rimCol, rimA / 6.0);
      let filmT = smoothstep(0.02, 0.28, rimF.a);
      let tint = mix(vec3f(1.0), rimCol / max(max(rimCol.r, max(rimCol.g, rimCol.b)), 1e-3), filmT);
      // On one lamp, bubble light has crossed the back dish (38h-16cg); rimCol above stays the front's own for tint.
      let lampFront = lampBg;
      lampBg *= backFilt;

      // The camera's light through the pocket is the pad itself, through
      // whatever liquid airColumn finds on the line (below), with at most a
      // tenth of the wetting film's hue, as the projector's (38h-7: it was a
      // mix, by eye, toward a dimmed tint that left a bubble's middle darker
      // than the liquid round it, which a pocket of air never is).
      var c = groundOf(bgColor) * mix(vec3f(1.0), tint, 0.1 * k1);

      // The film: interference colour, strongest at a glancing angle (the
      // rim), as thick as the pocket's own speed laid it (Bretherton,
      // bubbles.ts), so the variety follows the flow. A pocket between
      // glasses never thins to black and breaks: that was a soap bubble's.
      let F = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.2);
      // Radially, from the height, which is smooth at any size; the drainage
      // toward the bottom only as a gentle lean, since which way is "down"
      // across a bubble three cells wide is too coarse to draw colour from.
      let thick = mix(0.35, 1.0, film) * (0.75 + 0.25 * h + 0.08 * clamp(p.y, -1.0, 1.0));
      // No clock in it (PLAN 38u-3): the phase swayed by 0.08 on a sine of
      // the time, a shimmer on a pocket that was not moving. A film's
      // colours shift as it drains and as the pocket moves, and both are
      // already in the film's thickness (bubbles.ts).
      let filmP = thick * 2.6;
      let filmC = filmColourAt(filmP, filmP);
      let irid = (0.25 + 0.75 * U.iridescence) * (0.4 + 0.6 * k3);

      /*
        As the projector throws it now (PLAN 38h-18, wgsl/bubbleOptics.ts):
        the meniscus traced at every point, averaged over the pixel's
        footprint across the rim, and drawn whole. What it replaced, and why:
        lib/bubbleOptics.ts.

        - **Whole.** A pocket of air is there or it is not. The bubble was
          laid over the plate at the Bubbles dial's strength (0.51 at the
          looks' 0.2), so half of it was the solver's hole in the dye: cut
          cell by cell, a polygon, edged in the glow the plate draws where
          dye stops. The dial sets how many bubbles there are (lib/bubbles.ts),
          not how much of each one shows.
        - **Traced.** Each point's light from the meniscus's tilt there:
          the lamp back through the pocket by the bulb's overlap with the
          aperture, each channel at water's own index; what is trapped in
          the liquid layer seeing the liquid edge-on; the corners' thin dye.
          So the window is the lamp, on every ground (38h-19d: in black
          dye a real pocket is the lamp too), the band falls off as the bend walks the
          bulb off the lens, and on the dye-as-light ground the meniscus
          shines in the liquid's colour where it traps the light.
        - **Its own pixels.** The trace is analytic in the distance from the
          rim, so it is averaged over eight points across the pixel along the
          bubble's radius (the profile changes only that way): the rim's
          edge, the bright ring and the band's inner edge come out at their
          true width and place, a fraction of a pixel included, at any zoom.
          A point past the rim takes the plate there. Eight, not four, since
          the meniscus took the oil's index (38h-18b): at n 1.47 a ray
          across the wall is trapped by the dish's outer face from s 0.56
          rather than water's 0.70, and that cliff, a step of most of the
          ring's light, lies inside the ring itself; four points a quarter pixel apart caught it at a
          different place on each pixel round the circle, and the ring of a
          bubble in oil varied 9.6 levels round a circle past a round
          picture's (npm run bubbleround, bar 8) where its parent drew 5.4.
          Eight points an eighth apart drew 5.7 on a flat plate and 8.8 on
          the clock-glass dish, and 32 points only took that to 7.7: the rest
          was the light's own step at the dish's outer face, now a rise on
          Fresnel's curve (faceLeaves in bubbleOptics.ts), and eight draw 5.9
          (PLAN 19ak-59). Only pixels on a bubble's band pay it.
        - **The window, afresh.** Inside the rim nothing of the plate under it
          is used: that is the grid's hole, its facets, its lag behind a
          moving bubble and its glow. A pocket holds no dye, so the window is
          the ground the look draws on and the lamp through two faces of air,
          under the stage's hot-spot, and through the film of dyed liquid the
          bubble left on each glass: none at Bubble Tint 0, where the window
          is the bare lamp, and up to more than a real one's at 1 (wetTint).
        - **The wetting film's own colours.** A pocket has no soap film facing
          the lens, but a moving one slides on a film of the liquid left on
          each glass (Bretherton's film, h ~ 1.34 (gap/2) Ca^(2/3)): about two
          microns for a 1 mm gap at a centimetre a second. In transmission its
          fringes are a few per cent and, seventh order under white light,
          wash out, so at Iridescence's default the window carries none; turned
          past a quarter, projectorFilm lays the look's film colour over the
          light through the window as it did before (bubbleFilm.ts), a dial
          ramping past real.
      */
      var cp = vec3f(0.0);
      if (dropCam < 0.999) {
        bubbleHaze = scB * 2.0 * rho * ${(DISH_METRES * 1000).toFixed(1)};
        guideMet = select(vec3f(-1.0), metG, traces);
        /*
          Neighbouring pockets' meniscus walls (PLAN 38h-16p): one ray leaves
          past our rim straight along outB (where the mirror keeps a trapped
          ray in its upright plane), stepping in half-gaps max(rho, cellUv)
          for 16 steps (8 gaps, exp(-8/3) ~ 0.07 left) so the answer does not
          change with the grid. Unfiltered textureLoad reads air0's exact
          bubble index (never a blended skirt value), skips our own pocket,
          solves the exact ray-circle hit against airGeo[2 * j] for distance
          and horizontal incidence cosine cosB, and feeds wallGuideLight.
          Drop edges are omitted because oil-in-water refracts a vertical ray
          at most 46.5 deg (49.98 deg grazing limit), short of TIR (48.55 deg).

          What the light loses on its way is what the trace above met there,
          step by step: it crosses the same liquid along the same line. It was
          first the rim's dye taken over the whole way, so a wall seen across
          a dark pool lit the ring as if the pool were not there. Past the
          seventh step the last one's dye carries on, as the trace has it.
        */
        var wallsG = vec3f(0.0);
        if (traces) {
          let dimsW = vec2f(textureDimensions(air0));
          let capW = i32(arrayLength(&airGeo) / (3u + AIR_GEO_NBR_VEC4S));
          let startW = centreB + outB * rimB;
          let stepW = max(rho, cellUv);
          for (var wk = 1; wk <= 16; wk++) {
            let goneW = f32(wk) * stepW;
            let pW = startW + outB * goneW;
            if (any(pW < vec2f(0.0)) || any(pW > vec2f(1.0))) { break; }
            let texW = textureLoad(air0, vec2i(clamp(pW * dimsW, vec2f(0.0), dimsW - vec2f(1.0))), 0);
            // Match any neighbour air or its name in air0 so balls under 0.4 of the column are not dropped (38h-16p-3).
            let jW = airIndex(texW.a);
            if (texW.r > 0.0 || jW >= 0) {
              if (jW >= 0 && jW < capW) {
                let dj = airGeo[2 * jW];
                if (distance(dj.xy, centreB) <= 1e-6 || dj.z <= 0.0 || dj.w <= 0.0) { continue; }
                let vJ = dj.xy - startW;
                let proj = dot(vJ, outB);
                let perp2 = dot(vJ, vJ) - proj * proj;
                let inDisc = dj.z * dj.z > perp2 && proj > 0.0;
                // A ball's name reaches AIR_SKIRT texels past its rim, and a grazing edge texel holds
                // partial air while missing the disc: keep marching instead of lighting beside the ball.
                if (!inDisc && !(texW.r > 0.4 && dj.z > rho)) { continue; }
                let tRaw = proj - sqrt(max(0.0, dj.z * dj.z - perp2));
                if (inDisc && tRaw <= 0.0) { break; }
                let tHit = select(goneW, tRaw, inDisc);
                let pHit = startW + outB * tHit;
                let cosB = max(0.0, -dot(normalize(pHit - dj.xy), outB));
                let distG = tHit / max(2.0 * rho, 1e-6);
                var goneG = vec3f(0.0);
                for (var wi = 0; wi < 7; wi++) {
                  let into = max(distG - f32(wi) * stepG, 0.0);
                  goneG += lostAt[wi] * select(min(into, stepG), into, wi == 6);
                }
                wallsG = wallGuideLight(cosB, bubbleIndex(bubbleOil)) * min(1.0, dj.z / max(rho, 1e-6)) * exp(-goneG);
                break;
              }
              if (texW.r > 0.4) { break; }
            }
          }
        }
        guideWalls = wallsG;
        let iridP = clamp((U.iridescence - 0.25) / 0.75, 0.0, 1.0) * (0.4 + 0.6 * k3);
        /*
          What the light that missed the bubble came through (PLAN 38h-16cu):
          one gap of the liquid round it, the mean its film is tinted by, and
          not the liquid on this pixel's own line. That line can end in the
          hole of the bubble next door, which holds no dye, and there the
          lamp came through bare: a white sliver on the side two bubbles
          face. Nor did it cross the film the bubble left on the glass, so
          that comes off again.
        */
        let roundB = lightOf(exp(roundLog) / max(wetTint, vec3f(1e-3)));
        // The light a ball bent crossed the same liquid, though the ring is read so near the rim that this moves it by under a level (bubbledyes). A pancake's crossed its own wall's, which is the rim's on this line.
        landedThr = mix(max(exp(roundLog), vec3f(1e-4)), thrUse, toRim);
        for (var k = 0; k < 8; k++) {
          let rk = max(rB + (f32(k) - 3.5) * 0.125 * spx, 0.0);
          if (rk >= rimB) {
            cp += outColor;
          } else {
            if (landedHere > 0.0) {
              bubbleLanded = vec3f(landedAt(centreB + outB * rk), landedHere);
              bubbleSpill = unshadedAt(centreB + outB * rk) * roundB;
            }
            let sk = dropBand(rk / max(rimB, 1e-6), rimB, rho);
            cp += projectorFilm(bubbleLight(sk, ball, liqUse, thrUse, bgColor, lampBg * wetTint) * hotSpot, filmC, filmP, iridP);
          }
        }
        guideMet = vec3f(-1.0);
        guideWalls = vec3f(0.0);
        cp *= 0.125;
      }
      let fm = camFilm(filmC, filmP, irid, F);

      /*
        The camera's bubble, traced (38h-7, closeupDepth.ts): through the
        wall the ground, the liquid left above and below and the film, by
        reflection the liquid round it, and Light Play's softbox. The
        liquid left is the liquid the line lands on (liqUse: under a ball
        its own column, stood back up to one gap, by a pancake the liquid
        at its rim or where the wall's ray lands past it), on the bare ground,
        so no hole is read and filled back in (38h-18e).

        Combined in linear light and encoded once (PLAN 38h-12, matching
        ferroDrop.ts 29a-13): airWallAt's x (transmittance including the
        second wall and pad cone), y (Fresnel reflection), and z (softbox
        reflection, radiance in the pad's units as glint.ts already uses it)
        are linear factors. Multiplied straight into display values, a 2%
        reflection of white came out 5 of 255 instead of about 43 (2.2 curve);
        in linear light the dark band, the contact reflection, and the softbox
        add as light. SOFTBOX_GAIN stays 80 here until re-tuned against
        drops/references (not in the repo). Under the camera's dark field
        (47b-5) throughW and bouncedW are the wall's light past the stop,
        linear factors too, so they multiply light as well.

        Averaged over eight radial points across the pixel, in linear light,
        with no texture read in the loop (PLAN 38h-18i): the same rule as the
        projector's loop above. The dark line is ~0.2 mm wide, and the old
        three-tap airWallSeen covered only 0.7 px capped at 0.3 of the meniscus,
        so wider pixels stepped straight over it. wallB also faded the outer
        softB (up to 30% of the radius, nearly the whole meniscus at wide zoom)
        back into the bright flat window instead of letting the wall reach the
        contact rim; removing it keeps the wall's real shape at every pixel
        size. Pixels strictly inside the flat window or the outer 0.0625 px
        sliver past the innermost tap evaluate once.
      */
      let inside = smoothstep(0.0, 0.2, h);
      // A pocket of air is there or it is not, in the closeup as on the
      // projector (PLAN 38h-18h): the Bubbles dial sets how many and how
      // large, never how solid, on every ground and in clear liquid alike.
      let camMix = opac;
      var camOut = outColor;
      var sbLin = vec3f(0.0);
      if (dropCam > 0.001 && camMix > 0.0) {
        let baseC = c * wetTint;
        let liqOnG = onGround(bgColor, liqUse, thrUse);
        let liqRgb = liqUse.rgb * liqUse.a * 6.0;
        let liqA = liqUse.a * 6.0;
        let bncG = groundOf(bgColor);
        let bncRim = rimCol * backFilt;
        let sbRad = softboxRadiance();
        let hasDark = U.darkField > 0.001;
        // Flat window takes one tap at t = 0; the outer 0.0625 px sliver where
        // all 8 taps fall past rimB takes one tap at the contact wall (t = 1).
        let oneOnly = flatAll || rB - 0.4375 * spx >= rimB;
        let camTaps = select(8, 1, oneOnly);
        var camSum = vec3f(0.0);
        var sbSum = 0.0;
        var inN = 0;
        for (var k = 0; k < camTaps; k++) {
          let rk = select(max(rB + (f32(k) - 3.5) * 0.125 * spx, 0.0), min(rB, rimB), oneOnly);
          if (!oneOnly && rk >= rimB) { continue; }
          let tk = dropBand(rk / max(rimB, 1e-6), rimB, rho);
          let wk = airWallAt(tk, outward);
          var throughW = vec3f(wk.x);
          var bouncedW = vec3f(wk.y);
          if (hasDark) {
            let wallD = airWallDarkAt(tk, outward);
            throughW = mix(throughW, wallD.through, U.darkField);
            bouncedW = mix(bouncedW, wallD.bounced, U.darkField);
          }
          let throughCol = airColumn(baseC, liqOnG, liqRgb, liqA, tk, R, rho) * fm;
          let bounceCol = camBounce(bncG, bncRim, rimS, rimA, tk, R, rho);
          let sbK = wk.z * sbRad;
          let wallBase = lightOf(throughCol) * throughW + lightOf(bounceCol) * bouncedW;
          camSum += select(wallBase + vec3f(sbK), wallBase, SPEC_OUT > 0.5);
          sbSum += sbK;
          inN += 1;
        }
        let invN = 1.0 / f32(inN);
        sbLin = vec3f(sbSum * invN);
        // Inside the rim layer0 already thinned outColor through bubbleColumn,
        // so the (1 - camMix) share of a rim-straddling pixel outside a listed
        // bubble takes the surrounding liquid instead of that cleared hole.
        var outsideCol = outColor;
        if (bub.rim > 0.0 && rB < rimB && camMix < 1.0) {
          outsideCol = onWall(onGround(bgColor, liqB, liqThrough)) * hotSpot;
        }
        camOut = mixLight(outsideCol, displayOf(camSum * invN), camMix);
      }
      lampBg = lampFront;
      outColor = select(mix(cp, camOut, dropCam), camOut, dropCam >= 0.999);
      if (SPEC_OUT > 0.5) {
        let bubZ = 0.5 + 0.5 * min(R, rho) * sqrt(max(0.0, 1.0 - tB * tB)) / max(rho, 1e-6);
        specAdd(sbLin * camMix * dropCam, bubZ);
      }
      /*
        The camera pass (wgsl/camera.ts) bends the screen along this normal,
        which is the camera's dome: on the plate it would lens the window the
        projector sees as a flat slab of air, and push its band outward, in
        every look with the camera on. So it comes in with the camera's view.
      */
      auxN = mix(auxN, -bestD * 0.8, opac * inside * dropCam);
      auxB = max(auxB, opac * inside);
      if (U.cameraOn > 1) {
        let gapMmB = select(${(DISH_GAP_METRES * 1000).toFixed(1)}, view.gap * ${(DISH_GAP_FIELD_METRES * 1000).toPrecision(7)}, view.gap > 0.001);
        auxH = max(auxH, clamp(h * gapMmB * opac * inside / ${AUX_HEIGHT_MAX_MM.toFixed(1)}, 0.0, 1.0));
      }
      milkScatter = 0.0;
      bubbleHaze = 0.0;
    }
  }

  // ── Oil drops ────────────────────────────────────────────────────
  /*
    A drop of oil on the plate, lit from beneath: a lens, not a painted disc.
    Reshaded three times on the owner's word that the beads and drops "look
    very cartoon like": against macro photographs of oil on backlit water,
    then, once the research showed a camera and a projector see a drop
    differently, as each of them sees it (dropLens, above, and the owner's
    "both"). The closeup is the camera (dropCam); the plate is the
    projector; the zoom between fades one into the other.

    As the projector throws it:
    - **A black band from the aperture.** Light crossing the drop's curved
      part further out than DROP_CORE of the way leaves it too steeply for
      the projection lens, so the screen there is dark: the outer three
      tenths of a droplet, a hair round a pancake. Not quite black: 0.15 of
      the plate is left, as the photographs show, and since PLAN 38h-16j
      that is the lamp's own, the condenser's stray glow a ray bent off the
      bulb still finds (lib bubbleOptics LAMP_STRAY_FLOOR, the bubbles'
      band under the same law), on the screen's curve. With a pixel's
      softening at its inner edge and none of its own at the contact,
      where the mask's coverage fades it into the plate.
    - **The middle, upright and as bright as the plate.** Traced in focus,
      the core is neither brighter nor dimmer than the plate round it; the
      brightening a ball gives is the defocused picture, not the focused one.

    As the camera sees it:
    - **What is under it, through the lens** (dropLens): turned over and
      shrunk in a small drop, as it is in a big drop's flat middle.
    - **A thin, crisp dark line at the contact**, and nothing else drawn.
      The meniscus is steep, so light from beneath leaves it sideways, most
      of it past what a camera's wider lens takes in: the projector's band,
      narrowed to its outer edge. The first reshade dimmed the outer half
      of every drop's radius, which read as a shadow painted round it.
    - **A brighter middle only where the drop is round**: a ball gathers the
      light behind it toward a camera focused past it; a pancake does not.

    In both, **no highlight.** The white dot every bead carried is a lamp
    seen in reflection, and a plate lit from beneath shows transmitted light
    only. Not one of the photographs has it, and it was the loudest thing
    saying sticker.
  */
  if (U.beads > 0.001 && drop.z >= 0.0) {
    let bm = beadAt(fuvSurf);
    let inner = bm.r;
    let r = drop.z;
    let R = drop.w;
    // Full strength in clear water: the band is the oil's curve (38u-14).
    let k = clamp(U.beads * 2.0, 0.0, 1.0) * inner * (1.0 - airCover);
    if (U.edgeLamp > 0.001 && R > 0.0) {
      edgeBead = vec4f(edgeDrop(fuvSurf, dropIn, r, R, dropRho, px0), k);
    }
    let flat = dropFlat(R, dropRho);
    let t = dropBand(r, R, dropRho);
    // How much oil the light crosses: 1 over the flat top (or a small drop's
    // middle), falling as a quarter circle across the meniscus.
    let th = sqrt(max(0.0, 1.0 - t * t));
    let px = 1.0 / f32(textureDimensions(beadTex).y);
    /*
      The projector's band: black past DROP_CORE of the curved part. Its
      inner edge is softened over about a pixel of what the beads are read
      at (beadEdge: the mask's texel from a picture, a screen pixel from the
      list), as a fraction of the curved part's own width (the whole radius
      for a ball, gap/2 for a pancake). R is 0 where the lens could not tell
      (a drop's very centre), and there r is 0 too, well inside the core.

      It was the mask's texel everywhere. Under the real 1 mm half gap
      (PLAN 38r-2) a ball is at most 0.005 of the plate across its radius,
      two and a half texels, so the softening came out near its widest (0.3
      of the curved part) and smeared the band's inner edge over most of it,
      though the list draws the edge sharp at any zoom: with the lens's taps
      already fixed and only this left on the texel, npm run droplens read
      the small ball's band 40% of the plate from 0.75 to 0.85 of its radius
      and half as bright at 0.752 (the aperture says 15% and 0.712); on the
      screen pixel, 15% and 0.728.
    */
    let edge = beadEdge();
    let curved = max((1.0 - flat) * R, edge);
    let soft = clamp(0.7 * edge / curved, 0.02, 0.3);
    /*
      There is one lens in front of the plate (PLAN 38h-16au): when Bubble Glow
      opens U.bubbleNa past the real projector's DROP_NA, an oil drop's dark
      band pulls back under the same thin-lens law as DROP_CORE. Keeping
      DROP_CORE directly up to DROP_NA leaves every look at or below the dial's
      middle bit-for-bit unchanged.
    */
    let dropX = DROP_X * (U.bubbleNa / DROP_NA);
    let dropCore = select(DROP_CORE, dropX / sqrt(1.0 + dropX * dropX), U.bubbleNa > DROP_NA);
    let black = smoothstep(dropCore - soft, dropCore + soft, t);
    let projected = mix(1.0, ${Math.pow(LAMP_STRAY_FLOOR, 1 / 2.2).toFixed(4)}, black);
    /*
      The camera's line, about two and a half texels of the plate wide
      whatever the drop's size, as a fraction of this one's radius. Up
      sharply across the line's inner edge and held to the contact: the
      coverage in kDrop fades the drop, line and all, into the plate over
      the mask's own antialiasing, so the line never ends in a hard step.
      That fade takes the outer texel, so the line is a texel and a half
      inside it, or the fade eats it: at a texel and a half across it came
      out 62% of the plate at its darkest (npm run droplens).
    */
    let w = clamp(2.4 * px / max(R, 1e-4), 0.08, 0.5);
    let rim = smoothstep(1.0 - w, 1.0 - 0.5 * w, r);
    let focus = 1.0 + 0.3 * (1.0 - r) * (1.0 - r) * (1.0 - flat);
    let photographed = focus * (1.0 - 0.85 * rim);
    let shade = mix(projected, photographed, dropCam);
    /*
      Clear oil: nearly colourless, a breath warmer than the water round it.
      The rings' drawn rim added 15% of the plate (ring · 0.15): a glow at
      the contact, where the meniscus is steepest and bends the most light
      out of the lens. The band and the camera's line are that rim (38h-2).
    */
    // Beer-Lambert tint (38u-14).
    let oilTint = pow(vec3f(0.99, 0.97, 0.93), vec3f(th));
    var dropC = outColor * oilTint * shade;

    /*
      Drops (beadDrops, PLAN.md batch 3): the second reference frame, where
      each drop is oil carrying a dye of its own, which a projected show
      draws as a flat pool of colour outlined in a thin dark line:

      - **Beer and Lambert.** The dye absorbs in proportion to how much oil
        the light crosses, so a big drop is its colour right across its flat
        top and only the meniscus thins toward clear, and a small round one
        is deepest in its middle. The first version painted the colour at
        85% right to the edge.
      - **The dye's own light**, on the ground where dye is light (Lamp
        Ground 0: bare water is dark), so a dyed drop over bare water still
        glows its colour, as thick as the oil is. On the lamp (Lamp Ground
        1) the dye is a filter and makes none: the lamp through it is
        outColor times its transmission, as the plate's own dye is
        (onGround), so the glow goes as the ground turns to the lamp (38h-2).
      - **The same lens and line** as the clear drop above. None of it is a
        colour laid on top.

      The flattened walls and the compound drops are in the mask itself
      (rasterDrops in lib/beads.ts): the dome falls to zero along a wall, so
      the line follows the wall without knowing it is one.
    */
    var kDrop = k;
    if (U.beadDrops > 0.001 && beadWide()) {
      let dc = beadColour(fuvSurf);
      let absorb = -log(clamp(dc, vec3f(0.04), vec3f(1.0)));
      let trans = exp(-absorb * th * 1.0);
      let glowC = dc * (1.0 - dot(trans, vec3f(0.3333))) * 1.15 * (1.0 - U.lampGround);
      let body = (outColor * oilTint * trans + glowC) * shade;
      dropC = mix(dropC, body, U.beadDrops);
      kDrop = k;
    }
    outColor = mix(outColor, dropC, kDrop);
    auxB = max(auxB, inner * 0.4 * kDrop);
    if (U.cameraOn > 1) {
      let gapMmD = select(${(DISH_GAP_METRES * 1000).toFixed(1)}, view.gap * ${(DISH_GAP_FIELD_METRES * 1000).toPrecision(7)}, view.gap > 0.001);
      auxH = max(auxH, clamp(th * gapMmD * inner / ${AUX_HEIGHT_MAX_MM.toFixed(1)}, 0.0, 1.0));
    }
  }
`;
