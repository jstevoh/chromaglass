/**
 * Layer 0 ferrofluid phase, razor meniscus, standing domes, closeup 3D drop,
 * sub-grid strands, oil rim, refraction pupil loss and shadowgraph, pH
 * indicator, BZ and Liesegang reactions, thin film, covers and front-plate
 * mixer grade (PLAN 50e, moved verbatim from `DISPLAY_MAIN` in `../plate.ts`).
 */

import { SPIKE_PITCH } from '../spikes';
import { FILM_H0 } from '../standing';

export const DISPLAY_PHASE_CHEM_WGSL = /* wgsl */ `
    /*
      The second phase, over the dye it is moving through (H7).

      Opacity from *thickness*, which is the whole difference between a slide
      of real ferrofluid and a black blob: thin edges are brown and let the
      lamp through, thick middles are black. A flat black domain is the thing
      that would read as CGI.

      And a bright rim where the light bends through the edge, taken from the
      dye just outside rather than invented, so a domain sitting in magenta
      liquid has a magenta rim. That is the same lesson the bubbles taught —
      the thing a hole or a body does to the picture has to be made of the
      picture.
    */
    var phaseCover = 0.0;
    if (U.phaseAmount > 0.002) {
      let ph = clamp(view.phase, 0.0, 1.0);
      if (ph > 0.004) {
        /*
          Where the ferrofluid ends, as a line rather than a ramp.

          The solver keeps the phase's boundary a few cells wide (Cahn–Hilliard
          needs a diffuse interface to stay stable), and this used to draw that
          width: opacity followed the phase itself, so every domain wore a
          brown smudge about three cells deep. Three cells is 8 px on a 640 px
          plate and over 20 px through the closeup, and the references (Chemical
          Bouillon's labyrinths, Czapiga's macro beads) have a razor edge at
          every magnification. A liquid either is at a point or is not; the
          width of the field's ramp is the solver's business, not the picture's.

          So the edge is the half-full line, found where it falls between the
          texels: the distance to it is (phase − ½) over the phase's slope, and
          the edge is one screen pixel of antialiasing across that line, however
          far the camera is in. Measured in the lab on seeded plates with
          Magnet Garden's settings, as the mean width of the band between 10%
          and 90% of the way from black to the water: a maze 26 px to 1.3 px,
          a pool over the magnet 34 px to 1.3 px at 1x and 29 px to 1.3 px at
          3x, on a 640 px render.

          Distances are in cells (dc) for everything the liquid itself sets
          (how thick it is, the meniscus), and in pixels only for the
          antialiasing.
        */
        let cell = 1.0 / f32(textureDimensions(view0).x);
        let pCross = viewPhaseCross(fuvBase);
        let pE = pCross.x; let pW = pCross.y;
        let pN = pCross.z; let pS = pCross.w;
        /*
          The line's slope from the phase clamped to full, as ph is: under a
          magnet's film a cell past full is a dome (PLAN §9t), and a full
          cell beside a dome's flank read the flank's steep rise as the
          line's slope, put the line under a cell away and drew the edge's
          amber and glint as a ring at the foot of every dome standing out
          of a covered pool. The dome's own slope (heightGrad) is for its
          light.
        */
        let grad = vec2f(clamp(pE, 0.0, 1.0) - clamp(pW, 0.0, 1.0), clamp(pN, 0.0, 1.0) - clamp(pS, 0.0, 1.0)) / (2.0 * cell);
        let heightGrad = vec2f(pE - pW, pN - pS) / (2.0 * cell);
        let slope = length(grad);
        // Signed distance to the half-full line in plate units, inside positive.
        // Where the field is flat there is no line near, and the sign alone
        // says which side: capped at eight cells either way.
        let d = clamp((ph - 0.5) / max(slope, 1e-4), -8.0 * cell, 8.0 * cell);
        let dc = d / cell;
        // A floor under the pixel, for where the screen's coordinates stop
        // changing (the kaleidoscope clamps them at its corners) and there is
        // no pixel to measure.
        let cover = clamp(0.5 + d / max(phasePx, 0.05 * cell), 0.0, 1.0);
        let outward = select(vec2f(0.0), -grad / slope, slope > 1e-4);
        let amt = clamp(U.phaseAmount, 0.0, 1.0);
        let key = normalize(vec3f(-0.55, 0.45, 0.7));   // upper left: uv's y is up
        let keyPlate = vec3f(c0 * key.x - s0 * key.y, s0 * key.x + c0 * key.y, key.z);

        var depth = 0.0;
        var pc = vec3f(0.0);
        if (cover > 0.0) {
          /*
            Opacity from thickness, still: thin at its edge, where the meniscus
            curves down to the glass, and black over the full gap.
          */
          let t = clamp(dc / 1.1, 0.0, 1.0);
          depth = (1.2 + 12.0 * pow(t, 1.3)) * (0.4 + 0.6 * amt);
          pc = outColor * exp(-depth * vec3f(0.45, 0.7, 1.0));

          /*
            The glint: the liquid's surface as a dome, steep at the meniscus and
            flat on top, catching one light where it faces it.
          */
          let tilt = 2.4 * exp(-max(dc, 0.0) / 0.9);
          let Nd = normalize(vec3f(outward * tilt, 1.0));
          let H = normalize(keyPlate + vec3f(0.0, 0.0, 1.0));
          let glint = pow(max(dot(Nd, H), 0.0), 220.0);
          pc += vec3f(1.0, 0.97, 0.92) * glint * 0.9 * amt;
          /*
            And each dome lit by the same key (PLAN §9t).
          */
          let rise = max(view.phase - 1.0, 0.0);
          if (rise > 0.01) {
            let lean = heightGrad * ${FILM_H0 * SPIKE_PITCH / (2 * Math.PI)} * smoothstep(1.0, 1.4, view.phase);
            let Ns = normalize(vec3f(-lean, 1.0));
            let face = max(dot(Ns, H), 0.0);
            let body = smoothstep(0.0, 0.5, rise);
            let fres = pow(max(1.0 - Ns.z, 0.0), 2.0);
            let room = mix(vec3f(0.16, 0.17, 0.2), vec3f(0.75, 0.72, 0.66), clamp(dot(Ns.xy, keyPlate.xy) * 1.4 + 0.3, 0.0, 1.0));
            let ang = atan2(Ns.y, Ns.x);
            let rays = 0.5 + 0.5 * cos(ang * 9.0 + rise * 3.0);
            pc += room * fres * body * amt * (0.25 + 0.95 * rays);
            pc += vec3f(1.0, 0.97, 0.92) * pow(face, 70.0) * 1.2 * body * amt;
            let lapView = (pE + pW + pN + pS - 4.0 * view.phase) / (cell * cell);
            let curv = -lapView * ${FILM_H0 * (SPIKE_PITCH / (2 * Math.PI)) ** 2};
            pc += vec3f(1.0, 0.98, 0.95) * ringTop(lean, curv, rise, max(phasePx, 0.05 * cell)) * 0.9 * amt;
          }
          /*
            In the closeup, the drop as a camera sees it (PLAN §29a,
            wgsl/ferroDrop.ts).
          */
          let drop3d = dropCam * smoothstep(0.0, 0.15, U.macroRelief) * dropSolved(fuvBase);
          if (drop3d > 0.001) {
            let edgeLit = outColor * exp(-depth * vec3f(0.45, 0.7, 1.0));
            let seen = ferroDropSeen(fuvBase, keyPlate, bgColor, max(view.gap, 0.005));
            pc = mix(pc, edgeLit + seen * (0.4 + 0.6 * amt), drop3d);
          }
        }

        /*
          The meniscus on the water's side: a thin bright line just outside,
          where the curved edge bends the lamp's light together. Made of the
          water's own colour (a domain in magenta liquid has a magenta line),
          and less than a cell wide, so it stays a line rather than the glow
          it used to be when it was sampled a few cells out.

          And a film too thin to reach half full anywhere (a short tap of the
          bottle adds a quarter a step; a patch dragged thin) has no line at
          all, and drawn only inside the line it vanished. So outside the
          line the old measure stands, a brown film as dark as it is full,
          but not read where the pixel is: within a few cells of a line the
          phase there is the line's own ramp, not liquid, and drawing it was
          the smudge. It is read four and a half cells out from the line
          instead (the ramp's tail is gone by then; at three, the distance
          estimate, which is only linear, ran out inside the tail and drew
          it as a dark ring two cells out), so
          it runs on continuously into whatever film lies beyond. Cutting it
          off near the line instead left a bright band round every domain
          wherever the maze left a trace of phase in the water.
        */
        var lit = outColor;
        if (cover < 1.0) {
          let lens = exp(-pow(max(-dc, 0.0) / 0.55, 2.0)) * (1.0 - cover);
          var phFar = ph;
          if (slope > 1e-4 && dc > -4.5) {
            phFar = viewPhaseAt(fuvBase + outward * (4.5 + dc) * cell);
            for (var k = 1.5; k < 4.0; k += 1.0) {
              phFar = min(phFar, viewPhaseAt(fuvBase + outward * (k + dc) * cell));
            }
          }
          // Less a trace: the first eighth is not drawn; a quarter-full film still is.
          var film = 9.0 * pow(clamp((phFar - 0.12) / 0.88, 0.0, 0.43), 1.5) * (0.4 + 0.6 * amt);
          // A strand thinner than the grid, drawn by Beer and Lambert (npm run fingers / Magnet Garden).
          if (ph > 0.12 && ph < 0.5) {
            var peak = ph;
            if (slope > 1e-4) {
              for (var k = 1.0; k < 4.5; k += 1.0) {
                peak = max(peak, viewPhaseAt(fuvBase - outward * k * cell));
              }
            }
            let strand = (1.0 - smoothstep(0.42, 0.5, peak)) * 13.2 * clamp((ph - 0.12) / 0.88, 0.0, 1.0) * (0.4 + 0.6 * amt);
            film = max(film, strand);
          }
          lit = outColor * exp(-film * vec3f(0.45, 0.7, 1.0)) * (1.0 + 0.6 * lens * amt);
        }
        phaseCover = cover;
        glowFilter *= mix(vec3f(1.0), exp(-depth * vec3f(0.45, 0.7, 1.0)), cover);
        outColor = mix(lit, pc, cover);
      }
    }

    /*
      The liquids' own chemistry, drawn over the dye (docs/physics-plan.md).
    */
    /*
      Oil in water: where the two meet the light bends away, so a real oil
      drop on a projector is ringed by a thin dark line (the meniscus); the
      camera's and the derive-less plate's is drawn here (the projector's
      comes from oplPupilLoss below, PLAN 18e-2). Its body is a weak lens,
      which brightens nothing in focus (PLAN 38h): out of focus it is the
      column's light traced to the wall with the dye's, the pour's and the
      gap's (wallLight0, caustic.ts, PLAN 31s-2).
    */
    if (view.oil > 0.004) {
      if (isCamera || U.derivedOn <= 0.5) {
        let e = 1.2 / U.logicalGrid;
        let og = vec2f(viewOilAt(fuvBase + vec2f(e, 0.0)) - viewOilAt(fuvBase - vec2f(e, 0.0)),
                       viewOilAt(fuvBase + vec2f(0.0, e)) - viewOilAt(fuvBase - vec2f(0.0, e)));
        let rim = clamp(length(og) * 2.2, 0.0, 1.0);
        outColor = outColor * (1.0 - 0.55 * rim);
      }
    }
    if (!isCamera && U.derivedOn > 0.5) {
      outColor *= pupilLight(near0, normal0, plateOn, plateAmt, phaseCover) * wallLight0(fuv0);
    }
    /*
      A pH indicator in the dye (red cabbage's anthocyanin). The indicator
      is the dye: acid and base do not lay a colour over it, they change
      which light it takes out. Red below pH 4 (the flavylium cation
      absorbs the green), purple near 7, blue at 8, green from 9 to 11 (the
      blue anion with the yellow chalcone, together taking out red and
      blue), yellow above 12.

      It was a tint multiplied over the dye's own colour: a purple dye takes
      out nearly all the green, so no tint of it could be green (the lab,
      a red-cabbage plate dosed +1 to -1: hue 264 to 273, one purple
      field). Now the dye keeps its optical depth (its
      strongest channel's absorbance, read back from what it lets through)
      and takes the form's spectrum at that depth, Beer and Lambert. The
      forms' spectra are three-band shortcuts of the measured ones, each
      normalised to its peak, on pH 1 to 13 as -1..1; the pH is solved from
      the acid and base poured (indicatorScale, lib/phIndicator.ts: it was
      the acidity itself, in pH units, so drops stacked to pH 1).
    */
    if (U.phIndicator > 0.001) {
      let a = indicatorScale(view.acid);
      let kPurple = vec3f(0.5, 1.0, 0.2);
      let kAcid = mix(mix(kPurple, vec3f(0.1, 0.8, 0.3), smoothstep(0.0, 0.25, a)), vec3f(0.08, 1.0, 0.55), smoothstep(0.4, 0.9, a));
      let b = -a;
      let kBase = mix(mix(mix(kPurple, vec3f(1.0, 0.75, 0.15), smoothstep(0.0, 0.12, b)), vec3f(1.0, 0.3, 0.85), smoothstep(0.12, 0.3, b)), vec3f(0.1, 0.3, 1.0), smoothstep(0.6, 0.95, b));
      let k = select(kBase, kAcid, a >= 0.0);
      let own = -log(max(throughScaled(through0, more0), vec3f(1e-3)));
      let depth = max(own.r, max(own.g, own.b));
      let w = U.phIndicator * clamp(abs(a) * 10.0, 0.0, 1.0);
      let tint = exp((own - depth * k) * w);
      glowFilter *= tint;
      outColor = chemOnGround(outColor, min(outColor * tint, vec3f(1.0)), tint, 1.0);
    }
    // The BZ reaction in ferroin: red where the catalyst is reduced, blue
    // where the wave has oxidised it. The catalyst is in the whole dish, so
    // the whole dish is red at rest (drawn only where a wave had been, it was
    // the showreel's "muddy red-green marble").
    if (U.bzShow > 0.001) {
      let ox = clamp(view.bz * 3.5, 0.0, 1.0);
      let col = mix(vec3f(0.92, 0.32, 0.22), vec3f(0.18, 0.42, 1.0), ox);
      outColor = chemOnGround(outColor, mix(outColor, col, U.bzShow * 0.85), col, U.bzShow * 0.85);
    }
    // Liesegang's precipitate: brick-red bands (silver chromate) in the gel.
    if (U.liesShow > 0.001) {
      let band = clamp(view.pr * 1.5, 0.0, 1.0);
      outColor = chemOnGround(outColor, mix(outColor, vec3f(0.62, 0.26, 0.14), U.liesShow * band * 0.9), vec3f(0.62, 0.26, 0.14), U.liesShow * band * 0.9);
    }
  }
  auxN = -normal0.xy * fluid0.a;
  auxH = fluid0.a;

  // Thin Film 1i, soap film 32d, shaken dish 48f, glow 48c: plateThinFilm.ts.
  if (U.thinFilm > 0.001 && film0 > 0.004 && film0 < 0.4) {
    outColor = thinFilmOver(outColor, film0, bare0, layer0, fuv0, blurFluid, useBlur, dof);
  }
  if (U.dishSpread > 0.001) { glowFilter *= dish0.x; }
  outColor = coversOver(outColor, fuv0, glowFilter);

  // ── The mixer: the front plate's grade and level ─────────────────
  // Its level fades the plate back to the bare lamp under it.
  outColor = mixLevelled(groundOf(bgColor), gradeMix(outColor, U.mixGrade[1]), U.mixLevel.y);
  // And takes its lens with it: the camera pass refracts through, and
  // focuses on, what these say is on the glass, and a plate faded out is not.
  auxN *= U.mixLevel.y;
  auxH *= U.mixLevel.y;
  // The moiré sheets, then what the operator put below the back plate (plateMoire.ts).
  outColor = mixBelowBack(outColor, uv, uvScreen, fluid0, normal0);
`;
