/**
 * Layer 0 ferrofluid phase, razor meniscus, standing domes, closeup 3D drop,
 * sub-grid strands, oil rim, refraction pupil loss and shadowgraph, pH
 * indicator, BZ and Liesegang reactions, thin film, covers and front-plate
 * mixer grade (PLAN 50e, moved verbatim from `DISPLAY_MAIN` in `../plate.ts`).
 */

import { SPIKE_PITCH, FERRO_LC_METRES } from '../spikes';
import { FILM_H0 } from '../standing';
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, DISH_METRES } from '../../../lib/turntable';
import { AUX_HEIGHT_MAX_MM } from '../../../lib/lens';

/*
  Effective Beer-Lambert absorption coefficients (1/m) for Ferrotec EFH1
  (7.9% by volume magnetite Fe3O4 in a hydrocarbon carrier, n = 1.45, matching
  wgsl/ferroDrop.ts), via Maxwell-Garnett effective medium theory:
    alpha(lambda) = 4 * pi * Im(sqrt(eps_eff)) / lambda.
  Bulk Fe3O4 optical constants from Querry (1985), CRDC-CR-85034 (anchored at
  587.6 nm: n = 2.3435, k = 0.12956), evaluated at R 650, G 550 and B 450 nm.
  At these values EFH1 transmits warm brown under ~50 um and is black by 100 um.
*/
const FERRO_VOLUME_FRAC = 0.079;
const FERRO_CARRIER_N = 1.45;
function maxwellGarnettAlpha(nP: number, kP: number, nM: number, phi: number, lambdaNm: number): number {
  const erM = nM * nM;
  const erP = nP * nP - kP * kP;
  const eiP = 2 * nP * kP;
  const ar = erP - erM;
  const ai = eiP;
  const br = erP + 2 * erM;
  const bi = eiP;
  const den = br * br + bi * bi;
  const xr = (ar * br + ai * bi) / den;
  const xi = (ai * br - ar * bi) / den;
  const nr = 1 + 2 * phi * xr;
  const ni = 2 * phi * xi;
  const dr = 1 - phi * xr;
  const di = -phi * xi;
  const d2 = dr * dr + di * di;
  const efr = erM * (nr * dr + ni * di) / d2;
  const efi = erM * (ni * dr - nr * di) / d2;
  const kEff = Math.sqrt(0.5 * (Math.sqrt(efr * efr + efi * efi) - efr));
  return (4 * Math.PI * kEff) / (lambdaNm * 1e-9);
}
const FERRO_ALPHA_M = [
  maxwellGarnettAlpha(2.35, 0.115, FERRO_CARRIER_N, FERRO_VOLUME_FRAC, 650),
  maxwellGarnettAlpha(2.34, 0.135, FERRO_CARRIER_N, FERRO_VOLUME_FRAC, 550),
  maxwellGarnettAlpha(2.28, 0.165, FERRO_CARRIER_N, FERRO_VOLUME_FRAC, 450),
] as const;
// A full resting cell is FILM_H0 * l_c (~382 um), matching standing.ts's pack.
const FERRO_CELL_METRES = FILM_H0 * FERRO_LC_METRES;
// outColor is display-encoded light^(1/2.2) (wgsl/plateLight.ts), so dividing
// alpha by 2.2 gives exact exp(-alpha * h) attenuation in linear light.
const FERRO_ALPHA_DISP_WGSL = `vec3f(${(FERRO_ALPHA_M[0] / 2.2).toFixed(1)}, ${(FERRO_ALPHA_M[1] / 2.2).toFixed(1)}, ${(FERRO_ALPHA_M[2] / 2.2).toFixed(1)})`;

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
        let pE = viewAt(fuvBase + vec2f(cell, 0.0)).phase; let pW = viewAt(fuvBase - vec2f(cell, 0.0)).phase;
        let pN = viewAt(fuvBase + vec2f(0.0, cell)).phase; let pS = viewAt(fuvBase - vec2f(0.0, cell)).phase;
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

        /*
          Beer-Lambert attenuation through the actual column thickness (PLAN 38j).

          Previously this used an invented optical depth (1.2 + 12·t^1.3) keyed
          to distance inside the half-full line in cells, through (0.45, 0.7, 1.0),
          which painted a brown band hundreds of microns inside every pool and
          dome. A magnetite colloid (EFH1, 7.9% vol Fe3O4 in hydrocarbon carrier)
          absorbs across tens of microns: a film under ~50 um transmits brown,
          a 100 um film or a full cell (382 um at rest gap) is black.

          The standing film's pack (view.phase) carries the column in units of
          FILM_H0 * gapRatio * l_c; where FerroDrop's surface is solved in the
          closeup, dropHeight (vel0.z) carries it in l_c below.
        */
        let ferroAlphaDisp = ${FERRO_ALPHA_DISP_WGSL};
        let hPhaseM = max(view.phase, 0.0) * gapRatio * ${FERRO_CELL_METRES.toPrecision(8)};
        let ferroT = exp(-hPhaseM * amt * ferroAlphaDisp);
        var insideT = ferroT;
        var pc = outColor * ferroT;

        /*
          The glint: the liquid's surface as a dome, steep at the meniscus and
          flat on top, catching one light where it faces it. On a bead that is
          the hard dot every macro frame has; on a finger it is a line along
          one side. The light is a fixed key from one corner, as a macro
          photographer's is, not the projector's lamp: that lamp is under the
          glass, so it reflects off nothing on top, and taken from the lamp's
          position (overhead, near vertical) every shoulder facing up matched
          it and each domain wore a grey bevel all the way round. From one
          corner, only the side facing it lights, and every bead's dot sits on
          the same side, as in the reference. The corner is the screen's, so
          it is turned into the plate's frame (c0, s0, as uvToFluid turns the
          plate): set in the plate's own, it went round with the motor and
          every dot circled its bead once a turn.
        */
        let tilt = 2.4 * exp(-max(dc, 0.0) / 0.9);
        let Nd = normalize(vec3f(outward * tilt, 1.0));
        // Drop Light turns this corner key around the screen's axis while
        // keeping its height, before rotating into the plate's frame. Leaving
        // the literal untouched at 0 keeps existing looks bit-identical on
        // every adapter regardless of how sin(0)/cos(0) are evaluated.
        var keyDir = vec3f(-0.55, 0.45, 0.7);   // upper left: uv's y is up
        if (U.dropLight != 0.0) {
          let kl = U.dropLight * ${Math.PI / 180};
          let ck = cos(kl);
          let sk = sin(kl);
          keyDir = vec3f(keyDir.x * ck - keyDir.y * sk, keyDir.x * sk + keyDir.y * ck, keyDir.z);
        }
        let key = normalize(keyDir);
        let keyPlate = vec3f(c0 * key.x - s0 * key.y, s0 * key.x + c0 * key.y, key.z);
        let H = normalize(keyPlate + vec3f(0.0, 0.0, 1.0));
        let glint = pow(max(dot(Nd, H), 0.0), 220.0);
        var ferroFlatG = vec3f(1.0, 0.97, 0.92) * glint * 0.9 * amt;
        if (SPEC_OUT <= 0.5) { pc += ferroFlatG; }
        /*
          And each dome lit by the same key (PLAN §9t). Where a magnet stands
          the layer up, a cell past full is a dome that much taller than the
          pool (the layer FILM_H0 l_c deep at full), so its surface is the
          layer's own: the normal from the slope of the thickness, in l_c
          over l_c (a plate unit is 1 / LC of them), and the light lands
          where the real top faces it. It used to be drawn on spikes.ts's
          ring lattice round each magnet, a cone at each point the lattice
          put there, whatever the liquid under it was doing. Only the
          part above full: below it, the edge and its meniscus above draw
          the pool's rim. The side facing the light catches it, a white
          point on every dome on the same side, and a dull sheen down that
          side, which is what shows a black dome against a black pool.
        */
        let rise = max(view.phase - 1.0, 0.0);
        if (rise > 0.01) {
          let lean = heightGrad * ${FILM_H0 * SPIKE_PITCH / (2 * Math.PI)} * smoothstep(1.0, 1.4, view.phase);
          let Ns = normalize(vec3f(-lean, 1.0));
          let face = max(dot(Ns, H), 0.0);
          let body = smoothstep(0.0, 0.5, rise);
          // A black gloss reflects the room, more of it the steeper it is
          // seen (Fresnel), warmer on the side facing the key: the peaks'
          // outlines in grey, which is how a black peak on a black pool shows.
          // Clamped: at a tip Ns is straight up, and a normalize that lands
          // a hair over 1 would make this pow NaN on every tip.
          let fres = pow(max(1.0 - Ns.z, 0.0), 2.0);
          let room = mix(vec3f(0.16, 0.17, 0.2), vec3f(0.75, 0.72, 0.66), clamp(dot(Ns.xy, keyPlate.xy) * 1.4 + 0.3, 0.0, 1.0));
          /*
            A peak's sides are not smooth: they are ridged from the point
            down, the finer spikes a big one carries, and from above the
            reflection breaks into rays round its point, the star in every
            dome of Colored I. Nine a turn, turned a little per peak so
            neighbours do not match.
          */
          let ang = atan2(Ns.y, Ns.x);
          let rays = 0.5 + 0.5 * cos(ang * 9.0 + rise * 3.0);
          pc += room * fres * body * amt * (0.25 + 0.95 * rays);
          let gDome = vec3f(1.0, 0.97, 0.92) * pow(face, 70.0) * 1.2 * body * amt;
          /*
            And the top itself: the ring light round the lens reflected in
            it, a point on a peak and a line along a crest (PLAN 9e-2; why
            only on a curved top, and from which height: ringLight.ts). The
            curvature is the layer's, in l_c: the Laplacian of the four
            samples the slope was taken from.
          */
          let lapView = (viewAt(fuvBase + vec2f(cell, 0.0)).phase + viewAt(fuvBase - vec2f(cell, 0.0)).phase
                       + viewAt(fuvBase + vec2f(0.0, cell)).phase + viewAt(fuvBase - vec2f(0.0, cell)).phase - 4.0 * view.phase) / (cell * cell);
          let curv = -lapView * ${FILM_H0 * (SPIKE_PITCH / (2 * Math.PI)) ** 2};
          let gRing = vec3f(1.0, 0.98, 0.95) * ringTop(lean, curv, rise, max(phasePx, 0.05 * cell)) * 0.9 * amt;
          ferroFlatG += gDome + gRing;
          if (SPEC_OUT <= 0.5) { pc += gDome + gRing; }
        }
        /*
          In the closeup, the drop as a camera sees it (PLAN §29a,
          wgsl/ferroDrop.ts): its own surface, stood up off the glass by
          surface tension and the magnet, reflecting the room, the key and
          the plate round it, through the dyed water above it. The glint and
          the domes' light above were drawn by the distance to the edge and
          the film's slope alone; this is the same light off the surface the
          liquid makes, so it takes their place where the camera looks. What
          the lamp gets through the drop's thin edge stays (the amber
          sliver). Relief / 3D at 0 is the flat drawing as it was, and so
          is any frame no surface was solved for (the kernels still building,
          a plate that is not the lead).
        */
        let drop3d = dropCam * smoothstep(0.0, 0.15, U.macroRelief) * dropSolved(fuvBase);
        if (drop3d > 0.001) {
          let hDropM = mix(hPhaseM, max(dropHeight(fuvBase), 0.0) * ${FERRO_LC_METRES.toPrecision(8)}, drop3d);
          insideT = exp(-hDropM * amt * ferroAlphaDisp);
          let edgeLit = outColor * insideT;
          let seen = ferroDropSeen(fuvBase, keyPlate, bgColor, max(view.gap, 0.005));
          pc = mix(pc, edgeLit + seen * (0.4 + 0.6 * amt), drop3d);
        }
        if (SPEC_OUT > 0.5) {
          let flatSpecLin = max(vec3f(0.0), lightOf(pc + ferroFlatG) - lightOf(pc));
          let dropGain = 0.4 + 0.6 * amt;
          let dropSpecLin = ferroDropSpec * pow(dropGain, 2.2);
          let flatZ = select(0.5, 0.5 + 0.5 * clamp(rise * 0.25, 0.0, 1.0), rise > 0.01);
          specAdd(mix(flatSpecLin, dropSpecLin, drop3d) * cover * U.mixLevel.y, mix(flatZ, ferroDropZ, drop3d));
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
        let lens = exp(-pow(max(-dc, 0.0) / 0.55, 2.0)) * (1.0 - cover);
        /*
          And the least of what lies on the way out, not only what is four
          and a half cells off. Where another domain is nearer than that, the
          read landed inside it and drew it as film just outside this one's
          line. A maze's domains are rarely that close; the domes a magnet
          stands up are (PLAN §9t: a capillary wavelength apart, eight cells
          on 384², with the bare glass between them a few cells wide), and
          every dome wore dark brown dashes on the sides facing its
          neighbours. Emulating this read on the plate's phase under the
          hand's magnet, 29% of the pixels within three cells outside a line
          were drawn as dark film, all of them where the read had crossed the
          gap into the next dome; taking the least of the reads at 1.5, 2.5,
          3.5 and 4.5 cells, 0.3%. Where the phase only falls away from the
          line, as round a lone domain, the least is the furthest read, so
          nothing else changes.
        */
        /*
          And of each of those reads, only what the lines themselves do not
          account for.

          What was reported: with the real absorption (PLAN 38j) Ferro Paint
          and Magnet Garden went nearly black, and once the solver's own
          leaks were stopped (PLAN 9aa: the grain filter, the pour's soft
          skirts) the paint between the fingers was still short of its
          light, 0.42 against 0.5 on npm run ferrofront. Measured by distance
          from the line: 3% of a gap within three cells, 1% within four, and
          that is the line's own ramp to the digit. The solver's edge is a
          logistic, 1 / (1 + e^(1.41 d)) with d in cells: 3% at two and a
          half, 0.7% at three and a half. In a gap six cells wide no read
          gets clear of both lines, and the least of them is the two tails
          added. Under the old brown that was nothing. In EFH1, where 1% of
          this gap is 4 µm and already takes a quarter of the light, it was a
          film drawn over glass that holds none.

          The ramp says for itself how much of a read is it. Where little
          liquid stands, the solver's chemical potential is 2W c − ∇²c, and
          it is nothing along an edge at rest: the tail is held up wholly by
          its own curvature, c = ∇²c / 2W. A real film lies flat and has no
          curvature. So c − ∇²c / 2W is the film with every tail that crosses
          it taken off, whichever line it comes from, and no trace floor: a
          flat film of any thickness reads as exactly what it is. W is 1 for
          every look between Phase Edge 0.3 and 0.75 (phaseWellOf). The
          curvature is taken along the way out from the reads already made,
          so it costs none; the end reads stand as they are, and a read is
          never made darker by it.

          The pixel's own phase is read the same way, from the four
          neighbours the line's slope was taken from, and it is what the
          middle of a gap goes by: past two cells the ramp is too shallow for
          the straight-line distance (dc) to find the line, the reads above
          are not made, and the raw 3% was drawn as liquid.

          Only while the read is thin enough to be a ramp. That sum is the
          chemical potential's straight-line part, good where c is small; a
          magnet pulls real liquid out to a tenth or a third of the gap in
          sheets a few cells wide, curved because they are being pulled, and
          taking their curvature off thinned them to brown. npm run
          ferroblack's two-magnet plate had 383 of its 14,814 ferrofluid
          pixels lifted that way, 2.6% against its 0.5%, and 37 without the
          correction. A line's own ramp has fallen to a tenth by a cell and a
          half out, where the nearest of these reads is made, so a read
          fuller than that is liquid: the correction is let go between 0.10
          and 0.15, and past it the read stands as it is.
        */
        var phFar = select(ph, clamp(ph - 0.5 * (1.0 - smoothstep(0.1, 0.15, ph)) * max(pE + pW + pN + pS - 4.0 * ph, 0.0), 0.0, ph), ph < 0.5);
        if (slope > 1e-4 && dc > -4.5) {
          let r1 = viewAt(fuvBase + outward * (1.5 + dc) * cell).phase;
          let r2 = viewAt(fuvBase + outward * (2.5 + dc) * cell).phase;
          let r3 = viewAt(fuvBase + outward * (3.5 + dc) * cell).phase;
          let r4 = viewAt(fuvBase + outward * (4.5 + dc) * cell).phase;
          let f2 = r2 - 0.5 * (1.0 - smoothstep(0.1, 0.15, r2)) * max(r1 + r3 - 2.0 * r2, 0.0);
          let f3 = r3 - 0.5 * (1.0 - smoothstep(0.1, 0.15, r3)) * max(r2 + r4 - 2.0 * r3, 0.0);
          phFar = min(phFar, min(min(r1, r4), min(f2, f3)));
        }
        /*
          Outside the half-full line, films (phFar, sampled beyond the
          diffuse Cahn-Hilliard boundary ramp) and sub-grid strands (peak < 0.5)
          attenuate by the same real Beer-Lambert law on their actual column
          thickness in metres, with no trace floor subtracted so columns under
          50 um transmit brown and columns above 50 um go black.
        */
        var hOutM = max(phFar, 0.0) * gapRatio * ${FERRO_CELL_METRES.toPrecision(8)};
        /*
          A strand thinner than the grid, drawn as what it is.

          What was reported: the deploy after #267 went red on npm run
          fingers, "and they reach out", 4 fingers 0.12 past the poured edge
          against 7. Measured in the lab on Magnet Garden under the hand's
          magnet: the ferrofluid's field held 13 fingers on that circle
          (phase over 0.2), and the half-full line this layer draws held 2.
          The rest had pulled out thinner than the solver's interface, their
          whole width under half full, so no line ran round them and the edge
          above drew nothing; the read that passed was the dye's own shade
          underneath. A finger the magnet has pulled out is ferrofluid all the
          same, only less of it, and less of it is thinner, not gone.

          The razor edge above is right next to a domain: there the ramp
          outside the line is the solver's diffuse interface, and the amount
          it holds is what the domain's inside lacks, so the line carries it.
          With no line near (nowhere up the slope within the interface's
          width reaches half full), there is nothing to carry it, and the
          strand is drawn by Beer and Lambert through the actual column
          thickness its phase represents (hPhaseM).
        */
        if (ph < 0.5) {
          var peak = ph;
          if (slope > 1e-4) {
            for (var k = 1.0; k < 4.5; k += 1.0) {
              peak = max(peak, viewAt(fuvBase - outward * k * cell).phase);
            }
          }
          let hStrandM = (1.0 - smoothstep(0.42, 0.5, peak)) * hPhaseM;
          hOutM = max(hOutM, hStrandM);
        }
        let filmT = exp(-hOutM * amt * ferroAlphaDisp);
        let lit = outColor * filmT * (1.0 + 0.6 * lens * amt);
        phaseCover = cover;
        glowFilter *= mix(filmT, insideT, cover);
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
    let cameraDark = isCamera && U.derivedOn > 0.5 && U.darkField > 0.001 && U.cameraOn <= 1;
    let waxGround = outColor;
    if (view.oil > 0.004) {
      if (isCamera || U.derivedOn <= 0.5) {
        let e = 1.2 / U.logicalGrid;
        let og = vec2f(viewAt(fuvBase + vec2f(e, 0.0)).oil - viewAt(fuvBase - vec2f(e, 0.0)).oil,
                       viewAt(fuvBase + vec2f(0.0, e)).oil - viewAt(fuvBase - vec2f(0.0, e)).oil);
        let rim = clamp(length(og) * 2.2, 0.0, 1.0);
        // Under Dark Field on the camera's derived path, the ring lights the
        // meniscus below instead of bright field's dark rim cutting it out.
        outColor = outColor * mix(1.0 - 0.55 * rim, 1.0, select(0.0, U.darkField, cameraDark));
      }
    }
    if (!isCamera && U.derivedOn > 0.5) {
      outColor *= pupilLight(near0, dyeNormal0, plateOn, plateAmt, phaseCover) * wallLight0(fuv0);
    } else if (cameraDark) {
      // The camera's bright-field edges belong to the oil rim, meniscus and macroDetail;
      // under Dark Field the ring lights the optical path's bend as on the plate (PLAN 47b-5).
      outColor *= mix(fieldLight(1.0, oplTheta(near0.z, near0.xy, dyeNormal0) / DROP_NA), vec3f(1.0), phaseCover);
    }
    // A lava lamp's own light (wax.ts, PLAN 59-37), over the ground as it was before the oil's dark edge, which is bright field's.
    if (U.waxGlow > 0.001) { outColor = mix(outColor, waxLamp(waxGround, bgColor, fuvBase, U.waxGlow), smoothstep(0.0, 0.2, U.waxGlow)); }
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
  // The physical lens's height in mm first, the classic lens and no camera in
  // the else (50e-6d). Written as "at most 1" the lean display could not fold
  // the test, so every look kept this branch, and its surfaceHere call held the
  // surface's sampling in shaders that never draw a camera; written as "above
  // 1" it folds to false there and the strip keeps only the else.
  if (U.cameraOn > 1) {
    let gapMm0 = select(${(DISH_GAP_METRES * 1000).toFixed(1)}, view.gap * ${(DISH_GAP_FIELD_METRES * 1000).toPrecision(7)}, view.gap > 0.001);
    var hMm0 = view.oil * gapMm0;
    if (surfOn()) {
      hMm0 = clamp(surfaceHere(0, fuvSurf).oil * 1000.0, 0.0, gapMm0);
    } else if (isCamera && U.derivedOn > 0.5) {
      let shMm0 = tex2(derived0, fuvBase).z;
      if (shMm0 >= 0.0) { hMm0 = clamp(shMm0, 0.0, gapMm0); }
    }
    hMm0 += max(view.phase - 1.0, 0.0) * ${(FILM_H0 * DISH_METRES * SPIKE_PITCH / (2 * Math.PI) * 1000).toPrecision(7)};
    auxH = clamp(hMm0 / ${AUX_HEIGHT_MAX_MM.toFixed(1)}, 0.0, 1.0);
  } else {
    auxH = fluid0.a;
  }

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
