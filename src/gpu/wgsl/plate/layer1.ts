/**
 * Layer 1 (back plate) decode, granulation, boundary contrast, lacing,
 * meniscus, closeup detail and single-lamp / Two Projectors composite
 * (PLAN 50e, moved verbatim from `DISPLAY_MAIN` in `../plate.ts`).
 */

import { AUX_HEIGHT_MAX_MM } from '../../../lib/lens';

export const DISPLAY_LAYER1_WGSL = /* wgsl */ `
  // ── Layer 1 (if present) ──────────────────────────────────────────
  if (U.layerCount > 1) {
    let c1 = cos(-U.rotation1);
    let s1 = sin(-U.rotation1);
    var fuv1 = uvToFluid(uv, c1, s1);
    if (U.dishSpread > 0.001) { fuv1 = dishToPlate(uvScreen, 1, aspect, c1, s1); }
    if (U.layerZoom1 > 1.001) { fuv1 = (fuv1 - 0.5) / U.layerZoom1 + 0.5 + U.layerDrift1; }
    fuv1 = backRay(fuv1);
    let phasePx1 = max(length(dpdx(fuv1)), length(dpdy(fuv1)));
    var flow1 = vec2f(0.0);
    if (closeup) {
      flow1 = fluidFlow(vel1, fuv1) * macroAmt;
    }
    // The back dish stands on the same table and tips with the front one (Rock Depth, leanDepth), so its pool deepens the same way.
    gapScale = leanDepth(vec2f(U.leanX1, U.leanY1), fuv1);
    var fluid1 = backFluid(fuv1, phasePx1, blurFluid, useBlur, dof);
    gapScale = 1.0;
    let through1 = dyeThrough;
    let tint1 = fluid1.rgb;
    let alpha1 = fluid1.a;
    var more1 = 1.0;   // throughScaled
    if (U.dishSpread > 0.001) {
      dish1 = layerDish(uvScreen, 1, U.resolution.x / U.resolution.y);
      fluid1.a *= dish1.x;
      more1 *= dish1.x;
    }
    if (U.benDay > 0.001) {
      benEdge = max(benEdge, benDayEdge(layer1, fuv1, phasePx1) * dish1.x * U.mixLevel.z);
    }

    let bare1 = fluid1.a;   // the opacity the dye alone gives, for the grain below
    if (useBlur && fluid1.a > 0.0) {
      let contrast = 1.2 + U.gooey * 4.0;
      fluid1.a = clamp((fluid1.a - 0.5) * contrast + 0.5, 0.0, 1.0);
    }

    // The grain after the edge, not before it, and the lamp's T^grain: see the front plate's.
    var lampGrain1 = 1.0;
    var grainScale1 = 1.0;
    if (U.granulation > 0.002 && fluid1.a > 0.004) {
      let preGrain1 = fluid1.a;
      let grain = grainAtLens(grain1, fuv1, bare1, vec2f(U.closeLens.y, U.closeLens.w));
      fluid1.a = min(1.0, fluid1.a * grainedDepth(bare1, grain));
      grainScale1 = fluid1.a / max(preGrain1, 1e-4);
      more1 *= grain;
      lampGrain1 = grain;
    }
    if (U.uvLamp > 0.001) { uvBehind = throughScaled(through1, dish1.x * lampGrain1 * U.mixLevel.z); }   // the back dish's inks (plateBlackLight.ts)

    if (darkBlend) { fluid1.a *= 0.6; }

    /*
      Each band's lights through the front surface (PLAN 52-4b): backFluid
      already decodes layer 1's dye at each band's own Cauchy ray when the
      bands separate by at least a tenth of a screen pixel (allBands). Without
      the same per-band sampling here, wallLight1, boundaryContrast's edge1,
      meniscus and backRingLight all land at the green ray fuv1, pulling the
      black-ground fringe down to 0.65 of Cauchy's and misplacing the ring
      light's colours. We keep one loop over the active bands (i = 1 alone when
      !allBands, preserving Classic and flat Physical bit for bit) and reuse
      surfRay from backRay(fuv1).
    */
    let sharp1 = dof < 0.55;
    let spread1 = length(surfRay.xy) * max(abs(surfRay.z - 1.0), abs(surfRay.w - 1.0));
    let allBands = surfOn() && spread1 >= 0.1 * phasePx1;
    let bandK = vec3f(surfRay.z - 1.0, 0.0, surfRay.w - 1.0);
    var near1 = vec4f(0.0);
    var normal1 = vec3f(0.0, 0.0, 1.0);
    // The dye's own normal, for the ring's light (dyeNormal0, layer0.ts, says why: PLAN 52-8e).
    var dyeNormal1 = vec3f(0.0, 0.0, 1.0);
    var lit1Rgb = fluid1.rgb;
    var ring1 = vec3f(0.0);
    var reliefVec = vec3f(1.0);
    /*
      The back plate's own light on the wall (PLAN 52-8c): where its surface
      gathers the lamp's beam and where it spreads it, at the plane this
      plate's head images (wallLight1: the traced caustics, as the front
      plate's are, or the first order where no trace was asked). It is the
      whole plate's and not its dye's: a drop of clear oil is a lens with no
      colour at all, and until this was read for every fragment it cast
      nothing (measured in the lab, a clear drop on the back plate under a
      lamp: 0.00% of the wall moved between Focus 0.5 and 0.8, against 5.55%
      for the same drop on the front plate). It used to multiply the dye
      alone, behind sharp1 and the dye's own coverage, and reached the lamp's
      beam only as the dye's relief, held between 0 and 2 and faded out where
      the dye thins. Now it is kept beside the dye, one value a band, and laid
      once where the plate's light is made: on the dye's light where the dye
      is the light, and on the plate's filter where a lamp shines through it.
      Kept out of the dye itself so reliefOf does not carry it into the filter
      a second time. 1 exactly in focus (wallDzB 0), for a camera, and outside
      this plate's own dish, so every picture in focus is bit for bit as it was.

      Not under the dark-field ring (U.backRing), which keeps the lines it
      had: wall1 stays 1 there and the dye takes wallLight1 behind its old
      gate, below. The ring draws the back plate as a deeper layer of the one
      beam, and its light out of focus is already the focus pass's: the bent
      light alone passes the stop, and the lens spreads it over the lamp's bar
      by the plate's depth (PLAN 47b-11, held by npm run backfoam as "one
      plate plus the back's light, boxed"). Tracing that light at the rack
      plus the depth as well (52-8d as it was written) was built and measured:
      Foam Light's back plate at 45 mm left the law by 0.316 where it stands
      at 0.029, four lines of that check red, the lens's blur counted once by
      the box and again by the trace. Which of the two the ring's back plate
      should be is the owner's to say (52-8d, parked 2026-12-25), so nothing under the
      ring moves here.
    */
    var wall1 = vec3f(1.0);
    let ringBack = U.backRing > 0.5;
    for (var i = select(1u, 0u, allBands); i < select(2u, 3u, allBands); i++) {
      let buv = fuv1 + surfRay.xy * bandK[i];
      var nearB = vec4f(0.0);
      if (sharp1 && U.derivedOn > 0.5) { nearB = bicubicSigned(derived1, buv); }
      var normalB = vec3f(0.0, 0.0, 1.0);
      if (sharp1) {
        // The back layer's own air (air1): the app cuts bubbles in the lead
        // layer's dye only and hands this one the 1x1 blank, so nothing is
        // held here, and the front plate's air, in coordinates a layer zoom or
        // drift moves, is never read against this layer's dye.
        if (U.derivedOn > 0.5) { normalB = gradNormal(nearB.xy); } else { normalB = sobelNormal(layer1, air1, buv); }
      }
      let dyeNormalB = reliefGain(normalB);
      normalB = reliefGain(surfaceNormal(1, buv, normalB));
      if (i == 1u) {
        near1 = nearB;
        normal1 = normalB;
        dyeNormal1 = dyeNormalB;
      }

      // Per-band raw and contrasted coverage so each channel keeps its own
      // gooey edge, wall light, boundary contrast and meniscus instead of
      // inheriting bare1 / fluid1.a = max(a_R, a_G, a_B).
      var rawA = bare1;
      var aB = fluid1.a;
      if (allBands) {
        rawA = decodeFluid(layer1, buv, blurFluid, useBlur).a * dish1.x;
        aB = rawA;
        if (useBlur && aB > 0.0) {
          aB = clamp((aB - 0.5) * (1.2 + U.gooey * 4.0) + 0.5, 0.0, 1.0);
        }
        aB *= grainScale1;
        if (darkBlend) { aB *= 0.6; }
        aB = min(aB, fluid1.a);
      }
      let bandShare = select(1.0, aB / max(fluid1.a, 1e-4), allBands);
      let bandDye = select(0.0, clamp(fluid1[i] * bare1 / rawA, 0.0, 1.0), rawA > 1e-4);

      var bandRgb = select(fluid1.rgb, vec3f(bandDye), allBands);
      var rBand = tint1;
      if (!isCamera && U.derivedOn > 0.5 && !ringBack) {
        // Each band's wall light at its own ray, as its dye is read (52-4b); the gate is retired (52-8c).
        let wl = mix(1.0, wallLight1(buv), dish1.x);
        if (allBands) { wall1[i] = wl; } else { wall1 = vec3f(wl); }
      }
      if (sharp1 && aB > 0.03) {
        if (!isCamera && U.derivedOn > 0.5) {
          if (ringBack) {
            // Under the ring, the lines as they were: the shadowgraph on the plate's own dye (see wall1's note).
            let wl = wallLight1(buv);
            bandRgb *= wl;
            if (allBands) { rBand *= wl; }
          }
          // Painted shortcut (see refractionOptics note 5, PLAN 18e-1 / 31a):
          // keeps the upper dish's boundary brightness until 31a separates the
          // two dishes' focal heights Δz in the projector cone.
          if (U.boundaryContrast > 0.005) {
            let edgeB = smoothstep(0.1, 0.6, length(nearB.xy));
            bandRgb = bandRgb + bandRgb * edgeB * U.boundaryContrast * 1.6 + vec3f(edgeB * U.boundaryContrast * 0.25);
            if (allBands) {
              rBand = rBand + rBand * edgeB * U.boundaryContrast * 1.6 + vec3f(edgeB * U.boundaryContrast * 0.25);
            }
          }
        }
      }
      if (plateOn && U.edgeRelief > 0.005 && sharp1) {
        if (isCamera || U.derivedOn <= 0.5) {
          bandRgb = mix(bandRgb, meniscus(bandRgb, normalB, aB, isCamera), plateAmt);
          if (allBands) { rBand = mix(rBand, meniscus(rBand, normalB, aB, isCamera), plateAmt); }
        }
      }
      if (allBands) {
        lit1Rgb[i] = bandRgb[i] * bandShare;
        reliefVec[i] = reliefOf(gradeMix(rBand, U.mixGrade[2]), tint1, aB);
        if (U.backRing > 0.5 && sharp1 && U.derivedOn > 0.5) {
          ring1[i] = backRingLight(nearB, dyeNormalB)[i];
        }
      } else {
        lit1Rgb = bandRgb;
      }
    }
    fluid1 = vec4f(lit1Rgb, fluid1.a);
    // The per-pixel tests mask the result instead of branching around the
    // call: lacing measures two widths with fwidth, and WGSL reads a
    // derivative across the whole quad or not at all.
    if (U.lacing > 0.005) {
      let laced1 = lacing(fluid1.rgb, layer1, grain1, fuv1, fluid1.a, U.lacing);
      if (fluid1.a > 0.02 && sharp1) { fluid1 = vec4f(laced1, fluid1.a); }
    }

    if (closeup) {
      let grad1 = clamp((1.0 - normal1.z) * 5.0, 0.0, 1.0);
      var camK1 = 0.0;
      if (sharp1 && U.derivedOn > 0.5 && U.macroRelief > 0.005) { camK1 = camLap(derived1, air1, fuv1, U.macroRelief * CAMERA_DEFOCUS); }
      fluid1 = mix(fluid1, macroDetail(fluid1.rgb, fluid1.a, grain1, fuv1, flow1, normal1, grad1, dof, camK1, vec2f(U.closeLens.y, U.closeLens.w)), macroAmt);
    }

    // The mixer's grade and level for the back plate, on its own picture.
    fluid1 = vec4f(gradeMix(fluid1.rgb, U.mixGrade[2]), fluid1.a * U.mixLevel.z);

    /*
      The back plate's blend: its own is the Blend Mode under Multi-Layer
      Mixer, and any other the mixer's row picked lays the plate's dye by
      that, with the dye's coverage as its alpha, as the Blend Mode does. On
      paper the plate is lit as a photograph whatever its blend: the dye's
      light through the drop is worked out first and it is that which is
      blended, and the drop's rim and its crescent of sky go on after, since
      they are the glass's and not the picture's. Blending the bare dye there
      instead drew every drop of the back plate flat and unlit (the pre-push
      review).
    */
    /*
      Filter (blendMode 5, 59-22) is the back plate as coloured glass in the
      front's light: Multiply's sum, with the ground left dark. Multiply as a
      look's Blend Mode also turns the whole ground white and thins both dyes
      (darkBlend), which is a different picture; the mixer's Multiply row does
      not, but a row is the room's and no look may set it. The gain and the
      saturation are the judged picture's: a filter only takes light away, so
      an ungained one dimmed the whole plate.
    */
    var bm = mixBlendOf(U.backBlend);
    if (bm == 0 && U.blendMode == 5) {
      fluid1 = vec4f(gradeMix(fluid1.rgb, vec4f(FILTER_GAIN, 1.0, FILTER_SAT, 0.0)), fluid1.a);
      bm = 3;
    }
    if (U.photo > 0.5) {
      let lit1 = pow(fluid1.rgb, vec3f(1.0 + 0.9 * fluid1.a)) * mix(outColor, vec3f(1.0), 0.22 * smoothstep(0.1, 0.6, fluid1.a)) * (1.0 + 0.2 * fluid1.a);
      if (bm != 0) { outColor = blendRow(outColor, lit1, fluid1.a, bm); } else { outColor = mix(outColor, lit1, fluid1.a); }
      let rim1 = clamp((1.0 - normal1.z) * 5.0, 0.0, 1.0);
      outColor *= 1.0 - rim1 * fluid1.a * 0.4;
      outColor += vec3f(0.95, 0.97, 1.0) * pow(1.0 - clamp(normal1.z, 0.0, 1.0), 3.0) * fluid1.a * 0.15;
    } else if (bm != 0) {
      outColor = blendRow(outColor, fluid1.rgb * wall1, fluid1.a, bm);
    } else {
      let blended = applyBlend(outColor, fluid1.rgb * wall1, U.blendMode);
      var painted1 = mix(outColor, blended, fluid1.a);
      let sc1 = max(0.0, tex2(vel1, fuv1).a);
      if (sc1 > 0.001) {
        let rKM1 = milkDiffuseReflectance(sc1, layerGap0);
        let effBg1 = mix(outColor, vec3f(1.0), rKM1);
        painted1 = mix(effBg1, blended, fluid1.a);
      }
      /*
        On a lamp ground with Two Projectors (PLAN 18b-10, 51a), two projectors,
        each through its own plate from its own lamp, added in linear light
        (projectors.ts); outside the back plate's disc its filter is 1 (18e), so
        B still lights the screen there. Otherwise stacked dishes on one lamp: a
        second filter in the beam, and under the ring a deeper layer whose bent
        light adds (backRingLight, 47b-11). A mixer row's blend, above: 18b-5.
        The grain is pigment, T^grain, as on the front (38h-4); the raw grain
        rides a var so grainedDepth keeps its one use (Metal folded it).
      */
      if (U.lampGround > 0.001) {
        let t1 = milkTransmission(through1, vel1, fuv1, layerGap0);
        let relief1 = select(vec3f(reliefOf(fluid1.rgb, tint1, alpha1)), reliefVec, allBands);
        // wall1: the plate's own caustics on everything its filter passes (52-8c); 1 under the ring.
        let filt1 = throughScaled(t1, dish1.x * lampGrain1 * U.mixLevel.z) * relief1 * wall1;
        // On one lamp the back dish filters the light entering the front dish's bubbles too (38h-16cg);
        // Two Projectors adds its own beam via wallB and leaves backFilt at 1.
        if (!(U.twoProjectors > 0.5 && U.layerCount > 1)) { backFilt = filt1; }
        var lit1 = outColor * filt1;
        if (U.twoProjectors > 0.5 && U.layerCount > 1) {
          wallB = lampScreen * filt1;
          lit1 = wallAdd(outColor, wallB);
        } else if (U.backRing > 0.5 && sharp1 && U.derivedOn > 0.5) {
          wallB = backRingLight(near1, dyeNormal1) * filt1;
          lit1 = wallAdd(lit1, wallB);
        }
        if (allBands && U.backRing > 0.5 && sharp1 && U.derivedOn > 0.5 && !(U.twoProjectors > 0.5 && U.layerCount > 1)) {
          wallB = ring1 * filt1;
          lit1 = wallAdd(outColor * filt1, wallB);
        }
        outColor = mix(painted1, lit1, U.lampGround);
      } else {
        outColor = painted1;
      }
    }
    auxN = mix(auxN, -normal1.xy, fluid1.a * 0.5);
    // The physical lens first, the classic lens and no camera in the else
    // (50e-6d). Written as "at most 1" the lean display could not fold the
    // test; written as "above 1" it folds to false in a look with no camera,
    // and the strip keeps the else, the camera-off branch, exactly as it ran.
    if (U.cameraOn > 1) {
      if (isCamera && U.derivedOn > 0.5) {
        let shMm1 = tex2(derived1, fuv1).z;
        if (shMm1 > 0.0) { auxH = max(auxH, clamp(shMm1 / ${AUX_HEIGHT_MAX_MM.toFixed(1)}, 0.0, 1.0)); }
      }
    } else {
      auxH = max(auxH, fluid1.a);
    }
  }
`;
