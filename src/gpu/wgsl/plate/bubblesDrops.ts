/**
 * Stage hot-spot, satellite micro-droplets, air-pocket bubbles and clear / dyed
 * oil drops (PLAN 50e, moved verbatim from `DISPLAY_MAIN` in `../plate.ts`).
 */

import { STAGE_METRES } from '../lampField';
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES } from '../../../lib/turntable';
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
  if (U.bubbleStrength > 0.001) {
    // A screen pixel in plate uv (uvToFluid, above).
    let spx = 1.0 / (max(U.resolution.x, U.resolution.y) * 1.5 * U.camZoom);
    // Each bubble from its own disc, its rim a screen pixel wide (bubbleShape.ts).
    let bub = airHere(fuvBase, textureGather(3, air0, samp, fuvBase), textureSampleLevel(air0, samp, fuvBase, 0.0), spx, dropCam);
    // A listed bubble's own disc, or the field's fit for air no list laid (rim 0).
    let centreB = select(bub.geo.xy, bub.centre, bub.rim > 0.0);
    let rimB = select(bub.geo.z, bub.rim, bub.rim > 0.0);
    let rB = length(fuvBase - centreB);
    // A pixel whose footprint reaches the rim is drawn, though its middle lies outside (the skirt, wgsl/air.ts).
    if (bub.opac > 0.0 || (bub.rim > 0.0 && rB < rimB + spx)) {
      /*
        Each bubble drawn as the one it is: its shape a dome lit from the
        lamp, its clarity, film colour and highlight its own (reported: "not
        varied enough ... either transparency differences, or light shining
        off them, or color").
      */
      let geo = bub.geo;
      let R = geo.z;
      let p = (fuvBase - geo.xy) / R;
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
      let centre = fuvBase - p * R;
      var rimCol = vec3f(0.0);
      var rimA = 0.0;
      var rimS = vec3f(0.0);
      /*
        The seventh read is the projector's (38h-18): the liquid on this
        pixel's own line out of the bubble, just past the grid's hole
        (COLUMN_HOLE, bubbleShape.ts), one gap of it, and the lamp's share
        through it. A meniscus is lit by the liquid beside it, so a bubble
        between two colours rims each side in its own. One call site in a
        loop: every call of decodeFluid is a copy of it in the compiled
        program, and software WebGPU's compiler has a size it falls over at
        (PLAN 47z-1f).
      */
      let outB = select(vec2f(1.0, 0.0), (fuvBase - centreB) / max(rB, 1e-6), rB > 1e-6);
      let liqAt = centreB + outB * (rimB + COLUMN_HOLE / f32(textureDimensions(air0).x));
      var liqB = vec4f(0.0);
      var liqThrough = vec3f(1.0);
      for (var ri = 0; ri < 7; ri++) {
        let ang = f32(ri) * 1.0471976 + id * 6.2831853;
        let at = select(centre + vec2f(cos(ang), sin(ang)) * (R * 1.5 + 0.004), liqAt, ri == 6);
        let rf = decodeFluid(layer0, at, 0.0, false);
        if (ri == 6) {
          liqB = rf;
          liqThrough = dyeThrough;
        } else {
          rimCol += onGround(bgColor, rf, dyeThrough);
          rimA += rf.a;
          rimS += rf.rgb * rf.a;
        }
      }
      rimCol /= 6.0;
      let rimF = vec4f(rimCol, rimA / 6.0);
      let filmT = smoothstep(0.02, 0.28, rimF.a);
      let tint = mix(vec3f(1.0), rimCol / max(max(rimCol.r, max(rimCol.g, rimCol.b)), 1e-3), filmT);

      // Its wall as the projector's band reads it, a half-round meniscus
      // half the gap wide: sin θ is how far across it a point is.
      let rho = dropHalfGap(fuvBase);
      let tB = dropBand(rr, R, rho);
      let curvedB = max((1.0 - dropFlat(R, rho)) * R, spx);
      let softB = clamp(0.7 * spx / curvedB, 0.02, 0.3);
      // To the camera, the liquid round it through a lens of air
      // (closeupDepth.ts); to the projector a slab of air is a window.
      var wall = vec4f(1.0, 0.0, 0.0, 0.0);
      if (dropCam > 0.001) { wall = airWallSeen(tB, softB, outward); }
      let lensUv = fuvBase + outward * (2.0 * rho) * wall.w * dropCam;
      // The light through the pocket is the pad through the liquid where the
      // ray lands, the bubble's own clear middle most of all, with at most a
      // tenth of the wetting film's hue, as the projector's (38h-7: it was a
      // mix, by eye, toward a dimmed tint that left a bubble's middle darker
      // than the liquid round it, which a pocket of air never is).
      var c = onGround(bgColor, airLiquid(lensUv, bub), dyeThrough) * mix(vec3f(1.0), tint, 0.1 * k1);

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
        As the projector throws it. Everything below this block is the
        camera's bubble, tuned by eye against macro photographs, and those
        photographs are lit from the front: their bright crescents are a
        room light reflected, their film colour a soap film facing the lens.
        A bubble between the glasses of a projector is neither (the research
        in the project's files, bubbles-and-drops.md, item 2). It is a pocket
        of air with the liquid pushed out: its walls are the meniscus and
        the glass, not a film; the 2% a water and air surface reflects goes
        back toward the lamp, never to the screen; and its curved edge bends
        the light three times as hard as an oil drop's, far past what the
        projection lens takes in. So on the plate:

        - **A dark band from the aperture**, past AIR_CORE (0.27) of the
          curved part: all but a pin-point of a small bubble, which is how
          air reads in every projected show, a pepper of dark dots; round a
          big one, which the glasses flatten into a pancake, a band 0.73 of
          half the gap wide, narrowing as the glasses are pressed together.
          Shaped by the gap exactly as a drop is (dropFlat, dropBand), the
          band's inner edge softened over 0.7 of a screen pixel: where in its
          bubble a point is comes from a linear field (wgsl/air.ts), good to
          well under a texel of the air, so a texel of the air would blur a
          small bubble's core away.
        - **A middle that is the plate there**, not a disc of its own. Light
          that crosses a slab of air is the light the plate would show with
          no bubble at all, so the middle is outColor (the plate under the
          bubble, the lamp where the ground is the lamp, black where it is
          black) with at most a tenth of the wetting film's hue, which is
          all the film on the glass can carry. It used to be the dye's own
          normalised hue at 41 to 77 per cent of full strength, which on the
          dark ground is a dim dye-coloured disc inside a black band: a
          donut, the owner's report of 2026-10-19, in every one of the eight
          clarities (k1 only moved its brightness). Measured in the lab
          before and after, scripts/bubblelook.mjs.
        - **No film colour unless asked for.** Iridescence at its default,
          a quarter, is what every look has always had, and the camera's
          bubble still wears it; the plate takes only what is asked above
          that, as a performer turning a soap film up (the looks that set
          0.6 and 0.9 get most of it; a look at 0.3, a trace), as the
          light through it, never more than the lamp (bubbleFilm.ts).
        - **No highlight**, the second lamp's included: its glint was a
          reflection toward the screen, which the lamp beneath never makes.

        The zoom crosses from this to the camera where the drops do
        (dropCam), so a bubble and a drop change view together.
      */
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
          So the window is the lamp (on the lamp) or the ground (on the
          dye-as-light ground), the band falls off as the bend walks the
          bulb off the lens, and on the dye-as-light ground the meniscus
          shines in the liquid's colour where it traps the light.
        - **Its own pixels.** The trace is analytic in the distance from the
          rim, so it is averaged over four points across the pixel along the
          bubble's radius (the profile changes only that way): the rim's
          edge, the bright ring and the band's inner edge come out at their
          true width and place, a fraction of a pixel included, at any zoom.
          A point past the rim takes the plate there.
        - **The window, afresh.** Inside the rim nothing of the plate under it
          is used: that is the grid's hole, its facets, its lag behind a
          moving bubble and its glow. A pocket holds no dye and the wetting
          film on the glass a breath of it, so the window is the ground the
          look draws on (the black ground, or the lamp through two faces of
          air), under the stage's hot-spot.
        - **No film colour.** A trapped pocket has no soap film facing the
          lens; its walls are the meniscus and the glass (the research in the
          project's files, bubbles-and-drops.md, item 2). Iridescence stays
          the camera's.
      */
      var cp = vec3f(0.0);
      if (dropCam < 0.999) {
        let rhoA = airHalfGap(fuvBase);
        let ball = clamp(rimB / max(rhoA, 1e-6), 0.0, 1.0);
        for (var k = 0; k < 4; k++) {
          let rk = max(rB + (f32(k) - 1.5) * 0.25 * spx, 0.0);
          if (rk >= rimB) {
            cp += outColor;
          } else {
            let sk = dropBand(rk / max(rimB, 1e-6), rimB, rhoA);
            cp += bubbleLight(sk, ball, liqB, liqThrough, bgColor, lampBg) * hotSpot;
          }
        }
        cp *= 0.25;
      }
      let fm = camFilm(filmC, filmP, irid, F);

      /*
        The camera's bubble, traced (38h-7, closeupDepth.ts): through the
        wall the ground, the liquid left above and below and the film, by
        reflection the liquid round it, and Light Play's softbox.
      */
      let wallB = 1.0 - smoothstep(1.0 - softB, 1.0, rr);
      c = mix(c * fm, airColumn(c, rimCol, rimS, rimA, tB, R, rho) * fm * wall.x + camBounce(groundOf(bgColor), rimCol, rimS, rimA) * wall.y + vec3f(wall.z * softboxRadiance()), wallB);
      let inside = smoothstep(0.0, 0.2, h);
      // The camera's bubble as it was (38h-7); the projector's whole (above).
      let camOut = mix(outColor, c, opac * U.bubbleStrength * mix(0.7, 1.0, filmT));
      outColor = select(mix(cp, camOut, dropCam), camOut, dropCam >= 0.999);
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
      tenths of a droplet, a hair round a pancake. Not quite black (0.15 of
      the plate is left, as the lamp's spread and the oil's scatter leave
      some in the photographs), with a pixel's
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
    let k = clamp(U.beads * 2.0, 0.0, 1.0) * inner;
    let flat = dropFlat(R, dropRho);
    let t = dropBand(r, R, dropRho);
    // How much oil the light crosses: 1 over the flat top (or a small drop's
    // middle), falling as a quarter circle across the meniscus.
    let th = sqrt(max(0.0, 1.0 - t * t));
    let px = 1.0 / f32(textureDimensions(beadTex).y);
    /*
      The projector's band: black past DROP_CORE of the curved part. Its
      inner edge is softened over about a texel of the plate, as a fraction
      of the curved part's own width (the whole radius for a ball, gap/2 for
      a pancake). R is 0 where the lens could not tell (a drop's very
      centre), and there r is 0 too, well inside the core.
    */
    let curved = max((1.0 - flat) * R, px);
    let soft = clamp(0.7 * px / curved, 0.02, 0.3);
    let black = smoothstep(DROP_CORE - soft, DROP_CORE + soft, t);
    let projected = 1.0 - 0.85 * black;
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
