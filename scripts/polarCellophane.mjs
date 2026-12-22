/**
 * Cellophane lab checks (section F4) for `npm run polar` (PLAN 31p-3b).
 *
 * Moved verbatim out of `scripts/polar.mjs` (PLAN 31p-3b-size) so that file
 * stays under the 40 KB warning (`npm run sizes`), and future cellophane lab
 * additions sit in their own small module.
 */
export function checkPolarCellophane(out, L, check, enc) {
  /*
    F4. Cellophane in the lab (PLAN 31p-3b), the shader against the laws
    lib/polarDish.ts keeps. The expected pixel is the law's colour, encoded,
    times the open plate's own pixel; the saturation grade is left out.
    The bars are set from measured numbers, each against the shader as it is
    and against mutants made in platePolar.ts and put back (2026-12-18, cloud
    lab, software WebGPU). Shader: one retarder alone worst 1.1 levels; dish
    and layer on the ring worst 2.0; laid flow with the dish, mean 3.17 and
    95th percentile 8.4; laid flow with no dish, 2.46 and 6.1. Mutants: the
    cellophane angle mirrored (the alone line 18.3, the two flow lines mean
    24.0 and 16.3); layers capped at one (alone 28.8, and 1 against 2 layers
    apart by 0 levels); the layer's 400 nm at 300 (alone 64.6, ring 20.2,
    flows mean 11.0 and 9.2, p95 22.4 and 20.4); dish and liquid swapped in
    the three-retarder series (mean 10.8, p95 24.3); the layer dropped under
    the dish (ring 40.0, flow mean 15.4, and the controls that a layer moves
    the picture fail); 20 nm of stray retardation at 0 layers (alone 17.2,
    ring 7.0, and the 0-byte line, which no other line sees, fails with
    every angle moving bytes); the liquid and the cellophane swapped in the
    series (flow with the dish mean 24.1, p95 47.3; with no dish 31.1 and
    42.5). The ring line's four points are two cases, since the dish axis
    and the layer angles (0 and 90) are unchanged by a mirror: it tells
    add from cancel, and the flow lines carry the sign of the angle; the
    cancelled pixel is also held within 4 levels of the plate with neither
    layer (2 on the shader, 5 with the stray 20 nm). One mutant is equivalent and not caught: the
    branch taken at 0 layers instead of skipped gives the same bytes, since
    zero retardation is the series law without the sheet, so only the
    shader's cost (not its picture) can tell the two, and no line here claims
    it. The bars sit between: 4 levels for one retarder, 4 on the ring, a
    mean of 6 and a 95th percentile of 14 for a laid flow.
  */
  {
    const deg = (v) => (v * Math.PI) / 180;
    const lvl = (want, p) => Math.max(...want.map((w, c) => Math.abs(w * p.off[c] - p.got[c])));
    // (a) One and two layers alone are the one-retarder law at N * CELLOPHANE_NM, at the cellophane's own angle.
    let worstA = 0, atA = '';
    for (const r of out.cell.alone) {
      const want = L.polarColour(r.N * L.CELLOPHANE_NM, deg(r.ang), deg(r.al), r.q).map(enc);
      for (const p of r.pts) {
        const e = lvl(want, p);
        if (!(e <= worstA)) { worstA = e; atA = `${r.N} layer, quarter wave ${r.q}, analyser ${r.al}, angle ${r.ang}: [${p.got.join(' ')}] against [${want.map((v, c) => (v * p.off[c]).toFixed(0)).join(' ')}]`; }
      }
    }
    const spread = (a, b) => Math.max(...a.pts.map((p, i) => Math.max(...p.got.map((v, c) => Math.abs(v - b.pts[i].got[c])))));
    const one = out.cell.alone.filter((r) => r.N === 1), two = out.cell.alone.filter((r) => r.N === 2);
    const apart = Math.min(...one.map((r, i) => spread(r, two[i])));
    check('cellophane alone, 1 and 2 layers, plane sheets crossed and the quarter wave half in: each pixel is the one-retarder law at N times CELLOPHANE_NM',
      worstA <= 4 && apart > 10, `worst ${worstA.toFixed(1)} levels (${atA}); 1 layer and 2 differ by at least ${apart} levels`);
    // (b) The dish and one layer on one axis add; crossed, they cancel.
    const oneAxis = (Ga, tha, Gb, thb, alpha, q, crossed) => {
      if (!crossed) return L.polarColour(Ga + Gb, tha, alpha, q);
      return Ga >= Gb ? L.polarColour(Ga - Gb, tha, alpha, q) : L.polarColour(Gb - Ga, thb, alpha, q);
    };
    let worstB = 0, atB = '', cancelled = 0, added = 0, apartB = 1e9, nearNone = 0;
    for (const p of out.cell.ring) {
      const [G1, thUv] = L.dishRetardation(p.fx, p.fy, out.cellS1);
      const th1 = -thUv, G3 = L.CELLOPHANE_NM;
      // The dish's hoop is vertical on the horizontal axis and horizontal on the vertical one.
      const addsAt90 = p.horizontal;
      for (const [ang, got] of [[90, p.c90], [0, p.c0]]) {
        const crossed = (ang === 90) !== addsAt90;
        const want = oneAxis(G1, th1, G3, deg(ang), deg(60), 0.5, crossed).map(enc);
        const e = Math.max(...want.map((w, c) => Math.abs(w * p.off[c] - got[c])));
        if (!(e <= worstB)) { worstB = e; atB = `${crossed ? 'crossed' : 'one axis'}: dish ${G1.toFixed(0)} nm + layer 400 nm, [${got.join(' ')}] against [${want.map((v, c) => (v * p.off[c]).toFixed(0)).join(' ')}]`; }
      }
      const sum = addsAt90 ? p.c90 : p.c0, cancel = addsAt90 ? p.c0 : p.c90;
      apartB = Math.min(apartB, Math.max(...sum.map((v, c) => Math.abs(v - cancel[c]))));
      nearNone = Math.max(nearNone, Math.max(...cancel.map((v, c) => Math.abs(v - p.none[c]))));
    }
    check('the dish and a layer on one axis add, crossed they cancel: at the ring where the dish retards one layer, the four axis points match the law and the two differ',
      out.cell.ring.length === 4 && worstB <= 4 && apartB > 10 && nearNone <= 4, `worst ${worstB.toFixed(1)} levels (${atB}); added and cancelled differ by at least ${apartB} levels; the cancelled pixel is ${nearNone} levels from the plate with neither`);
    // (c) Dish, flow and cellophane in series, pixel by pixel, against the three-retarder law; and the liquid with cellophane and no dish.
    const e3 = [], eL = [];
    for (const p of out.series) {
      const [G1, thUv] = L.dishRetardation(p.fx, p.fy, 0.3);
      const G2 = 0.75 * L.BIREF_NM_PER_STRAIN * p.e;
      const w3 = L.series3Colour(G1, -thUv, G2, -p.tf, L.CELLOPHANE_NM, deg(30), deg(60), 0.5).map(enc);
      e3.push(Math.max(...w3.map((w, c) => Math.abs(w * p.off[c] - p.cell[c]))));
      const wL = L.seriesColour(G2, -p.tf, L.CELLOPHANE_NM, deg(30), deg(60), 0.5).map(enc);
      eL.push(Math.max(...wL.map((w, c) => Math.abs(w * p.off[c] - p.cellL[c]))));
    }
    const mean3 = e3.reduce((s, e) => s + e, 0) / e3.length, p953 = [...e3].sort((a, b) => a - b)[Math.floor(0.95 * e3.length)];
    const meanL = eL.reduce((s, e) => s + e, 0) / eL.length, p95L = [...eL].sort((a, b) => a - b)[Math.floor(0.95 * eL.length)];
    check('a flow with the dish and a layer: each pixel is the three retarders in series, dish, liquid, cellophane, all axes on the wall',
      e3.length > 500 && mean3 <= 6 && p953 <= 14, `mean ${mean3.toFixed(2)}, 95th percentile ${p953.toFixed(1)} levels over ${e3.length} pixels`);
    check('and a flow with a layer and no dish is the liquid then the cellophane, two retarders in series',
      eL.length > 500 && meanL <= 6 && p95L <= 14, `mean ${meanL.toFixed(2)}, 95th percentile ${p95L.toFixed(1)} levels over ${eL.length} pixels`);
    // (d), (e) The branch stays shut at 0 layers and at Polarisers 0, to the byte, and each control moves the picture.
    const z = out.cellZero;
    check('Cellophane Layers at 0 leaves Cellophane Angle changing 0 bytes, with the dish in and out of the picture',
      z.angleDish.every(Boolean) && z.angleOpen.every(Boolean) && z.layersMove && z.layersMoveNoDish && z.angleMoves,
      `angle 0, 90, 135: dish in ${z.angleDish.join(' ')}, out ${z.angleOpen.join(' ')}; controls: one layer moves the picture ${z.layersMove} (no dish ${z.layersMoveNoDish}), the angle moves it at one layer ${z.angleMoves}`);
    check('Polarisers at 0 leaves Cellophane Layers (and the angle) changing 0 bytes, with the dish in and out; the layers move it at 1',
      z.polDish && z.polOpen && z.twoMove, `dish in ${z.polDish}, out ${z.polOpen}; two layers against one moves the picture at Polarisers 1: ${z.twoMove}`);
  }
}
