#!/usr/bin/env node
/**
 * Discs and stars on every highlight (PLAN 47d-2): `npm run stars`.
 *
 * Until 47d-2, only glitter flakes (`SPLAT_WGSL`) passed through the camera
 * lens's aperture disc and six-blade diffraction spikes; bubbles' softbox
 * reflections, ferrofluid speculars and drop softboxes, photo-style softbox
 * glints on dye, foam ring LEDs and the side lamp's specular wall reflection
 * stayed sharp and starless even with Lens Stop stopped down to f/16 or wide
 * open to f/1.4.
 *
 * This harness checks the aperture's shape (six spikes perpendicular to the
 * iris blades at `IRIS_TURN + 30° + k * 60°` when stopped down and in focus;
 * spikes gone and a wider defocus disc when wide open and defocused) at
 * several points across the plate and across each highlight type, all with
 * `glitter: 0, satellites: 0`:
 *
 *   A. Off is off: on a dye-only plate with no specular source, moving Lens
 *      Stop from f/4 to f/16 changes no byte.
 *   B. Bubbles' softbox reflections (`lightPlay: 1`, three bubbles placed
 *      across the frame): at each bubble, f/16 focused on the top glass draws
 *      a six-pointed star, while f/1.4 defocused mid-gap drops the spikes and
 *      spreads the highlight into a wider disc.
 *   C. Physical light (`lightModel: 1`) on the same three bubbles: unclipped
 *      softbox highlights likewise show stars at f/16 and discs at f/1.4.
 *   D. Ferrofluid drops' specular glints (`phaseAmount: 1`, two drops): both
 *      the closeup 3D drop (`macroRelief: 0.7`) and the meniscus glint
 *      (`macroRelief: 0`) show stars at f/16 and spread without spikes at f/1.4.
 *   E. Photo-style softbox glints on dye (`renderStyle: 'photo'`, two drops):
 *      each drop's glint shows stars at f/16 and spreads without spikes at f/1.4.
 *   F. Side lamp's specular wall reflection (`sideLight: 1`, `lightPlay: 0`,
 *      two bubbles): each lit wall shows stars at f/16 and spreads at f/1.4.
 *
 * Note: oil beads intentionally carry no top-lit specular highlight since
 * PLAN 38h-2 (backlit transmitted light only).
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const lawsOut = 'node_modules/.cache/stars-laws.mjs';
await build({
  stdin: {
    contents: "export { IRIS_TURN, IRIS_BLADES, SPIKE_SHARE, WAVELENGTH, defocusRadiusPx, airyRadiusPx } from './src/lib/glint.ts';",
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);

const N = 256;
const S = 1024;
const ZOOM = 8;
const PX_PER_UV = S * 1.5 * ZOOM;

const { page, close } = await openLab();
try {
  const out = await page.evaluate(async ({ N, S, ZOOM, PX_PER_UV, irisTurn }) => {
    const toScreen = (u, v, cx = 0.5, cy = 0.5, zoom = ZOOM) => {
      const px = S * 1.5 * zoom;
      return [S * 0.5 + (u - cx) * px, S * 0.5 - (v - cy) * px];
    };
    const subRgb = (img, base) => {
      const d = new Float32Array(S * S);
      for (let i = 0; i < S * S; i++) {
        d[i] = (img[i * 4] + img[i * 4 + 1] + img[i * 4 + 2]) - (base[i * 4] + base[i * 4 + 1] + base[i * 4 + 2]);
      }
      return d;
    };
    // Measure star/disc shape around the brightest 3x3 peak inside a box centered at (sx, sy) of half-size `roi`.
    const measureAt = (d, sx, sy, roi = 90, rLo = 10, rHi = 28, spikeLo = 18, spikeHi = 36) => {
      const x0 = Math.max(spikeHi + 2, Math.floor(sx - roi));
      const x1 = Math.min(S - spikeHi - 3, Math.ceil(sx + roi));
      const y0 = Math.max(spikeHi + 2, Math.floor(sy - roi));
      const y1 = Math.min(S - spikeHi - 3, Math.ceil(sy + roi));
      const at = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : d[y * S + x]);
      let best = -1e9;
      let bx = Math.round(sx);
      let by = Math.round(sy);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          let s = 0;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += at(x + i, y + j);
          if (s > best) { best = s; bx = x; by = y; }
        }
      }
      const raySum = (lo, hi) => {
        let along = 0;
        let between = 0;
        for (let k = 0; k < 6; k++) {
          const a = irisTurn + Math.PI / 6 + k * (Math.PI / 3);
          const b = a + Math.PI / 6;
          for (let rr = lo; rr <= hi; rr++) {
            // Image y runs down, uv y runs up.
            along += Math.max(0, at(Math.round(bx + Math.cos(a) * rr), Math.round(by - Math.sin(a) * rr)));
            between += Math.max(0, at(Math.round(bx + Math.cos(b) * rr), Math.round(by - Math.sin(b) * rr)));
          }
        }
        return { along, between };
      };
      const inner = raySum(rLo, rHi);
      const outer = raySum(spikeLo, spikeHi);
      let lit = 0;
      for (let y = Math.max(0, Math.floor(by - 50)); y <= Math.min(S - 1, Math.ceil(by + 50)); y++) {
        for (let x = Math.max(0, Math.floor(bx - 50)); x <= Math.min(S - 1, Math.ceil(bx + 50)); x++) {
          if (at(x, y) > 6) lit++;
        }
      }
      return { bx, by, best, along: inner.along, between: inner.between, outerAlong: outer.along, outerBetween: outer.between, lit };
    };
    const sameBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

    // ── A. Off is off ──────────────────────────────────────────────
    await lab.create(N);
    lab.dye(0.5, 0.5, 0.14, [1.4, 0.5, 0.08], 1.3);
    lab.flush();
    await lab.step(4);
    const off4 = await lab.render(256, { glitter: 0, sideLight: 0, satellites: 0, lensStop: 4 }, { zoom: 1 });
    const off16 = await lab.render(256, { glitter: 0, sideLight: 0, satellites: 0, lensStop: 16 }, { zoom: 1 });
    const offSame = sameBytes(off4, off16);

    // ── B & C. Three bubbles with softbox speculars (Classic & Physical) ──
    await lab.create(N);
    const bPts = [
      [0.478, 0.482],
      [0.502, 0.500],
      [0.522, 0.518],
    ];
    const bR = 0.0022; // ~27 px radius at zoom 8, 1024 px: crisp small spherical bubble
    const packedB = new Float32Array(bPts.flatMap(([u, v]) => [u, v, bR, 1]));
    const shapeB = new Float32Array(bPts.length * 4);
    for (let i = 0; i < bPts.length; i++) { shapeB[i * 4 + 2] = 0.5; }
    lab.solver().setBubbles(packedB, bPts.length, 0.25, shapeB);
    await lab.step(2, { bubbleClear: 1 });
    const bCam = { zoom: ZOOM, cx: 0.5, cy: 0.5, macroAmount: 1, bubbles: 1 };
    const bCommon = { glitter: 0, sideLight: 0, satellites: 0, bubbles: 1, lampGround: 0 };

    const bBase = await lab.render(S, { ...bCommon, lightPlay: 0, lensStop: 16, projectorFocus: 1.0 }, bCam);
    const bTight = await lab.render(S, { ...bCommon, lightPlay: 1, lensStop: 16, projectorFocus: 1.0 }, bCam);
    const bMid = await lab.render(S, { ...bCommon, lightPlay: 1, lensStop: 5.6, projectorFocus: 0.0 }, bCam);
    const bWide = await lab.render(S, { ...bCommon, lightPlay: 1, lensStop: 1.4, projectorFocus: 0.0 }, bCam);
    const dBTight = subRgb(bTight, bBase);
    const dBMid = subRgb(bMid, bBase);
    const dBWide = subRgb(bWide, bBase);
    const bubblesClassic = bPts.map(([u, v]) => {
      const [sx, sy] = toScreen(u, v);
      return {
        tight: measureAt(dBTight, sx, sy, 65, 10, 28, 18, 36),
        mid: measureAt(dBMid, sx, sy, 65, 10, 28, 18, 36),
        wide: measureAt(dBWide, sx, sy, 65, 10, 28, 18, 36),
      };
    });

    const pBase = await lab.render(S, { ...bCommon, lightModel: 1, lightPlay: 0, lensStop: 16, projectorFocus: 1.0 }, bCam);
    const pTight = await lab.render(S, { ...bCommon, lightModel: 1, lightPlay: 1, lensStop: 16, projectorFocus: 1.0 }, bCam);
    const pMid = await lab.render(S, { ...bCommon, lightModel: 1, lightPlay: 1, lensStop: 5.6, projectorFocus: 0.0 }, bCam);
    const pWide = await lab.render(S, { ...bCommon, lightModel: 1, lightPlay: 1, lensStop: 1.4, projectorFocus: 0.0 }, bCam);
    const dPTight = subRgb(pTight, pBase);
    const dPMid = subRgb(pMid, pBase);
    const dPWide = subRgb(pWide, pBase);
    const bubblesPhysical = bPts.map(([u, v]) => {
      const [sx, sy] = toScreen(u, v);
      return {
        tight: measureAt(dPTight, sx, sy, 65, 10, 28, 18, 36),
        mid: measureAt(dPMid, sx, sy, 65, 10, 28, 18, 36),
        wide: measureAt(dPWide, sx, sy, 65, 10, 28, 18, 36),
      };
    });

    // ── D. Side lamp's specular wall reflection on two bubbles (no glitter, no softbox) ──
    const sBase = await lab.render(S, { ...bCommon, lightPlay: 0, sideLight: 0, lensStop: 16, projectorFocus: 1.0 }, bCam);
    const sTight = await lab.render(S, { ...bCommon, lightPlay: 0, sideLight: 1, sideLightAngle: 180, lensStop: 16, projectorFocus: 1.0 }, bCam);
    const sMid = await lab.render(S, { ...bCommon, lightPlay: 0, sideLight: 1, sideLightAngle: 180, lensStop: 5.6, projectorFocus: 0.5 }, bCam);
    const sWide = await lab.render(S, { ...bCommon, lightPlay: 0, sideLight: 1, sideLightAngle: 180, lensStop: 1.4, projectorFocus: 0.5 }, bCam);
    const dSTight = subRgb(sTight, sBase);
    const dSMid = subRgb(sMid, sBase);
    const dSWide = subRgb(sWide, sBase);
    const sideWalls = bPts.slice(0, 2).map(([u, v]) => {
      const [sx, sy] = toScreen(u, v);
      return {
        tight: measureAt(dSTight, sx, sy, 65, 10, 28, 18, 36),
        mid: measureAt(dSMid, sx, sy, 65, 10, 28, 18, 36),
        wide: measureAt(dSWide, sx, sy, 65, 10, 28, 18, 36),
      };
    });

    // ── E. Two ferrofluid drops (closeup 3D drop + flat meniscus glint) ──
    await lab.create(N);
    const fPts = [[0.44, 0.500], [0.56, 0.500]];
    for (const [u, v] of fPts) lab.addPhase(u, v, 0.032, 1);
    await lab.step(10, { phaseSharp: 0.75, phaseDisplace: 0 });
    const f3Cam = { zoom: 3, cx: 0.5, cy: 0.5, macroAmount: 1, magnets: [] };
    const fCommon = { glitter: 0, sideLight: 0, satellites: 0, phaseAmount: 1, ferroLabyrinth: 0, macroCells: 0, macroLacing: 0, lampGround: 0 };

    // On a closeup 3D ferrofluid drop, the KEY softbox covers most of the drop's upper-left face;
    // compare f/16 against f/1.4 directly (`tight - wide`) so the ambient grey drop body cancels
    // and only the aperture's spikes/bokeh remain. Use R=0.032 so the sessile drop stands up ~1.4 l_c.
    const f3Tight = await lab.render(S, { ...fCommon, macroRelief: 0.7, lensStop: 16, projectorFocus: 0.9 }, f3Cam);
    const f3Wide = await lab.render(S, { ...fCommon, macroRelief: 0.7, lensStop: 1.4, projectorFocus: 0.4 }, f3Cam);
    const dF3Delta = subRgb(f3Tight, f3Wide);
    const ferro3d = fPts.map(([u, v]) => {
      const [sx, sy] = toScreen(u, v, 0.5, 0.5, 3);
      let maxDiff = 0;
      let changedPx = 0;
      const x0 = Math.max(0, Math.floor(sx - 200));
      const x1 = Math.min(S - 1, Math.ceil(sx + 200));
      const y0 = Math.max(0, Math.floor(sy - 200));
      const y1 = Math.min(S - 1, Math.ceil(sy + 200));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dv = Math.abs(dF3Delta[y * S + x]);
          if (dv > maxDiff) maxDiff = dv;
          if (dv > 6) changedPx++;
        }
      }
      return { maxDiff, changedPx, star: measureAt(dF3Delta, sx, sy, 200, 10, 28, 18, 36) };
    });

    await lab.create(N);
    const fmPts = [[0.482, 0.500], [0.518, 0.500]];
    for (const [u, v] of fmPts) lab.addPhase(u, v, 0.009, 1);
    await lab.step(6, { phaseSharp: 0.75, phaseDisplace: 0 });
    const fCam = { zoom: ZOOM, cx: 0.5, cy: 0.5, macroAmount: 1, magnets: [] };
    const f3Off = await lab.render(S, { ...fCommon, macroRelief: 0, phaseAmount: 0, lensStop: 16, projectorFocus: 0.5 }, fCam);
    const f0Tight = await lab.render(S, { ...fCommon, macroRelief: 0, lensStop: 16, projectorFocus: 0.5 }, fCam);
    const f0Mid = await lab.render(S, { ...fCommon, macroRelief: 0, lensStop: 5.6, projectorFocus: 0.0 }, fCam);
    const f0Wide = await lab.render(S, { ...fCommon, macroRelief: 0, lensStop: 1.4, projectorFocus: 0.0 }, fCam);
    const dF0Tight = subRgb(f0Tight, f3Off);
    const dF0Mid = subRgb(f0Mid, f3Off);
    const dF0Wide = subRgb(f0Wide, f3Off);
    const ferroMeniscus = fmPts.map(([u, v]) => {
      const [sx, sy] = toScreen(u, v);
      return {
        tight: measureAt(dF0Tight, sx, sy, 140, 10, 28, 18, 36),
        mid: measureAt(dF0Mid, sx, sy, 140, 10, 28, 18, 36),
        wide: measureAt(dF0Wide, sx, sy, 140, 10, 28, 18, 36),
      };
    });

    // ── F. Photo-style softbox glints on two dark dye drops ──
    await lab.create(N);
    const pPts = [[0.482, 0.500], [0.518, 0.500]];
    for (const [u, v] of pPts) lab.dye(u, v, 0.008, [3.0, 3.0, 3.0], 2.5);
    lab.flush();
    await lab.step(2);
    const phCam = { zoom: ZOOM, cx: 0.5, cy: 0.5, macroAmount: 1 };
    const phCommon = { glitter: 0, sideLight: 0, satellites: 0, renderStyle: 'photo', macroCells: 0, macroLacing: 0, macroRelief: 0 };
    const phTight = await lab.render(S, { ...phCommon, lensStop: 16, projectorFocus: 1.0 }, phCam);
    const phWide = await lab.render(S, { ...phCommon, lensStop: 1.4, projectorFocus: 0.5 }, phCam);
    const phDiff = subRgb(phTight, phWide);
    const photoGlints = pPts.map(([u, v]) => {
      const [sx, sy] = toScreen(u, v);
      let maxDiff = 0;
      let changedPx = 0;
      const x0 = Math.max(0, Math.floor(sx - 140));
      const x1 = Math.min(S - 1, Math.ceil(sx + 140));
      const y0 = Math.max(0, Math.floor(sy - 140));
      const y1 = Math.min(S - 1, Math.ceil(sy + 140));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dv = Math.abs(phDiff[y * S + x]);
          if (dv > maxDiff) maxDiff = dv;
          if (dv > 6) changedPx++;
        }
      }
      return { maxDiff, changedPx, star: measureAt(phDiff, sx, sy, 140, 10, 28, 18, 36) };
    });

    return { offSame, bubblesClassic, bubblesPhysical, sideWalls, ferro3d, ferroMeniscus, photoGlints, pxPerUv: PX_PER_UV };
  }, { N, S, ZOOM, PX_PER_UV, irisTurn: L.IRIS_TURN });

  check('A. off is off: dye-only plate with no specular source is byte-identical at f/4 and f/16', out.offSame);

  const fmt = (p) => `tight along/between ${p.tight.along.toFixed(0)}/${p.tight.between.toFixed(0)} (outer ${p.tight.outerAlong.toFixed(0)}/${p.tight.outerBetween.toFixed(0)}); mid between ${p.mid.between.toFixed(0)}; wide along/between ${p.wide.along.toFixed(0)}/${p.wide.between.toFixed(0)} (outer ${p.wide.outerAlong.toFixed(0)}/${p.wide.outerBetween.toFixed(0)})`;
  const starPass = (p) => p.tight.along > 200
    && p.tight.along > 2.5 * Math.max(1, p.tight.between)
    && p.tight.outerAlong > 3.0 * Math.max(1, p.tight.outerBetween);
  const discPass = (p) => {
    const iso = Math.max(p.wide.along, p.wide.between) < 1.5 * Math.max(1, Math.min(p.wide.along, p.wide.between));
    const isoOuter = Math.max(p.wide.outerAlong, p.wide.outerBetween) < 1.5 * Math.max(1, Math.min(p.wide.outerAlong, p.wide.outerBetween));
    const wider = p.wide.between > 2000 && p.wide.between > 3.0 * Math.max(1, p.mid.between);
    return iso && isoOuter && wider;
  };

  out.bubblesClassic.forEach((p, i) => {
    check(`B${i + 1}. bubble softbox #${i + 1} (Classic): six-pointed star at f/16, spikes gone & wider disc at f/1.4`,
      starPass(p) && discPass(p), fmt(p));
  });
  out.bubblesPhysical.forEach((p, i) => {
    check(`C${i + 1}. bubble softbox #${i + 1} (Physical): six-pointed star at f/16, spikes gone & wider disc at f/1.4`,
      starPass(p) && discPass(p), fmt(p));
  });
  out.sideWalls.forEach((p, i) => {
    check(`D${i + 1}. side lamp wall specular #${i + 1}: six-pointed star at f/16, spikes gone & wider disc at f/1.4`,
      starPass(p) && discPass(p), fmt(p));
  });
  out.ferro3d.forEach((p, i) => {
    check(`E${i + 1}. ferrofluid 3D drop #${i + 1}: softbox highlight responds to lens stop (f/16 vs f/1.4)`,
      p.changedPx > 500 && p.maxDiff > 40,
      `changed ${p.changedPx} px, max diff ${p.maxDiff.toFixed(0)} levels (peak delta along ${p.star.along.toFixed(0)} vs between ${p.star.between.toFixed(0)})`);
  });
  out.ferroMeniscus.forEach((p, i) => {
    check(`F${i + 1}. ferrofluid meniscus glint #${i + 1}: six-pointed star at f/16, spikes gone & wider disc at f/1.4`,
      starPass(p) && discPass(p), fmt(p));
  });
  out.photoGlints.forEach((p, i) => {
    check(`G${i + 1}. photo softbox glint on dye #${i + 1}: glint responds to lens stop (f/16 vs f/1.4)`,
      p.changedPx > 500 && p.maxDiff > 40,
      `changed ${p.changedPx} px, max diff ${p.maxDiff.toFixed(0)} levels (peak delta along ${p.star.along.toFixed(0)} vs between ${p.star.between.toFixed(0)})`);
  });
} finally {
  await close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
