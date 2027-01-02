/**
 * The black-and-white stock's characteristic curve (PLAN 52-10b).
 *
 * Every stock in the finish is a lift, a gain, a gamma and a two-knee curve
 * chosen by eye (`stockOf` in wgsl/post.ts). The row asks for the other thing:
 * a stock as the response curve its maker published, with a check that reads it
 * back through the finish. The curve here is Kodak TRI-X Reversal Film 7266,
 * a black-and-white reversal stock, from its technical data sheet H-1-7266
 * (March 2022: daylight exposure 1/50 s, reversal process D-94A at 24 C,
 * diffuse visual density). The table was read off the sheet's graph; the graph
 * line is about 0.02 density thick, which is the reading error.
 *
 * Read back the way a densitometer reads a print: flat grey film through the
 * Physical chain with the Mono stock full up, at a ramp of brightnesses. The
 * exposure is the camera's own target (scene light, before the stock bends it)
 * and the density is -log10 of the screen light the finished frame carries. A
 * renderer is free in two things and in no others: the exposure index (where
 * on the log-exposure axis the plate's light sits, one shift for every patch)
 * and what its screen white stands for (anywhere between the open gate, density
 * 0, and the film's own clear base, 0.213). The shape - toe, straight line and
 * shoulder, about two density per decade in the middle - is fixed.
 *
 * Grain, weave, gate, bloom and the lens are off: they are not the curve.
 *
 *   npm run stockcurve
 *   npm run stockcurve -- --owed=curve   # what main runs while the stock is the eye's
 *
 * `--owed=curve` is strict both ways: an owed line that passes fails the run,
 * and once Mono's old numbers are gone a miss fails it too.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

// [log10 exposure in lux-seconds, diffuse visual density], H-1-7266.
const TRIX = [
  [-3.1, 2.586], [-2.9, 2.581], [-2.7, 2.576], [-2.5, 2.564], [-2.3, 2.507], [-2.1, 2.381],
  [-1.9, 2.109], [-1.7, 1.687], [-1.5, 1.245], [-1.3, 0.862], [-1.1, 0.573], [-0.9, 0.397],
  [-0.7, 0.302], [-0.5, 0.244], [-0.3, 0.224], [-0.1, 0.213],
];
const DMIN = 0.213;
// Rms and worst error in density. The graph reads to about 0.02 and an 8-bit
// frame to about 0.05 at the dense end, so this leaves room for a fitted curve
// and none for a curve of the wrong shape.
const BAR_RMS = 0.12;
const BAR_WORST = 0.25;

const G = 128;
const LEVELS = [52, 56, 60, 64, 68, 72, 76, 80, 88, 96, 112, 128, 160, 192, 224, 255];

const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => id !== 'curve');
if (unknown.length) { console.error(`unknown --owed id: ${unknown.join(', ')} (known: curve)`); process.exit(2); }

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
// Absent means Mono still carries the numbers it was given by eye. Once they
// are gone the line is no longer owed, and a miss is a failure like any other.
const absent = {
  curve: readFileSync(new URL('../src/gpu/wgsl/post.ts', import.meta.url), 'utf8')
    .includes('s.gamma = 1.18; s.sat = 0.0; s.toe = 0.12; s.shoulder = 0.82;'),
};
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

/** The published density at a log exposure, straight lines between the read points. */
function density(logH) {
  if (logH <= TRIX[0][0]) return TRIX[0][1];
  for (let i = 1; i < TRIX.length; i++) {
    const [x1, y1] = TRIX[i];
    if (logH <= x1) {
      const [x0, y0] = TRIX[i - 1];
      return y0 + (y1 - y0) * (logH - x0) / (x1 - x0);
    }
  }
  return TRIX[TRIX.length - 1][1];
}

/** The screen light an 8-bit frame carries: the finish encodes at 1/2.2 (physicalLight.ts). */
const light = (byte) => (byte / 255) ** 2.2;
const printDensity = (byte) => -Math.log10(Math.max(light(byte), 1e-6));

/** The one exposure shift and screen white that fit the patches to the published curve. */
function fit(patches) {
  let best = null;
  // One stop of exposure index is 0.3 decades, so a decade either way is more
  // than any meter would be out by. It has to be bounded: with three decades of
  // travel a frame with nothing on it slid onto the flat toe or shoulder, where
  // the published curve is a constant too, and read rms 0.004.
  for (let shift = -1; shift <= 1.0001; shift += 0.005) {
    for (let white = 0; white <= DMIN + 1e-9; white += DMIN / 20) {
      let sum = 0, worst = 0;
      for (const p of patches) {
        const e = p.d + white - density(Math.log10(p.h) + shift);
        sum += e * e;
        worst = Math.max(worst, Math.abs(e));
      }
      const rms = Math.sqrt(sum / patches.length);
      if (!best || rms < best.rms) best = { rms, worst, shift, white };
    }
  }
  return best;
}

const lab = await openLab();
let shots;
try {
  shots = await lab.page.evaluate(async ([G, LEVELS]) => {
    await lab.create(128); lab.flush(); await lab.step(1);
    const grey = (v) => {
      const c = new OffscreenCanvas(G, G), g = c.getContext('2d');
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, G, G);
      return c;
    };
    // The middle half of the frame, one channel: the lens and the film's edge stay out of it.
    const mid = (a, c = 1) => {
      let s = 0, n = 0;
      for (let y = G / 4; y < (3 * G) / 4; y++) {
        for (let x = G / 4; x < (3 * G) / 4; x++) { s += a[(y * G + x) * 4 + c]; n++; }
      }
      return s / n;
    };
    const settings = { filmMix: 1, markMix: 0, lightModel: 1, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0,
      bloom: 0, stockGrain: 0, stockWeave: 0, stockGate: 0, stock: 1, stockType: 4 };
    const out = [];
    for (const v of LEVELS) {
      const px = await lab.render(G, settings, { film: grey(v), time: 0.137, chain: { sensor: false, grain: false }, readScene: true });
      const sc = lab.scene();
      if (sc.n !== G) throw new Error(`the camera's target is ${sc.n} across, not ${G}`);
      out.push({ v, byte: mid(px), red: mid(px, 0), blue: mid(px, 2), h: mid(sc.rgba) });
    }
    return out;
  }, [G, LEVELS]);
} finally {
  await lab.close();
}

// Patches the film key blacks out carry no light and have no log exposure.
const lit = shots.filter((s) => s.h > 1e-4).map((s) => ({ ...s, d: printDensity(s.byte) }));
console.log('   film  scene light  print byte  density');
for (const s of lit) console.log(`   ${String(s.v).padStart(4)}  ${s.h.toFixed(5).padStart(11)}  ${s.byte.toFixed(1).padStart(10)}  ${s.d.toFixed(2).padStart(7)}`);

const decades = lit.length ? Math.log10(Math.max(...lit.map((s) => s.h)) / Math.min(...lit.map((s) => s.h))) : 0;
const climbs = lit.every((s, i) => i === 0 || s.h > lit[i - 1].h);
check('the patches put at least two decades of scene light in front of the stock, each brighter than the last',
  lit.length >= 10 && decades >= 2 && climbs, `${lit.length} lit patches over ${decades.toFixed(2)} decades`);

// The control that the bar can be met at all: a print made from the published
// curve, over the same exposures, rounded to 8 bits, read by the same fit.
const standIn = lit.map((s) => {
  const d = density(Math.log10(s.h) - 0.4) - DMIN;
  return { h: s.h, d: printDensity(Math.round(255 * 10 ** (-d / 2.2))) };
});
const ideal = fit(standIn);
check('a print made from the published curve reads back through the same fit, at half the bar',
  ideal.rms <= BAR_RMS / 2 && ideal.worst <= BAR_WORST / 2, `rms ${ideal.rms.toFixed(3)} D, worst ${ideal.worst.toFixed(3)} D`);

// The other half of the control: a frame with nothing on it is one density at
// every exposure, and the fit must not be able to call that the curve.
const blank = [255, 20].map((byte) => ({ byte, ...fit(lit.map((s) => ({ h: s.h, d: printDensity(byte) }))) }));
check('a flat white frame and a flat black one both miss the bar',
  blank.every((b) => b.rms > BAR_RMS), blank.map((b) => `byte ${b.byte}: rms ${b.rms.toFixed(3)} D`).join(', '));

// Black-and-white film holds one silver image, so its print has no colour. The
// curve is read in green; without this a print could carry the curve in green
// and anything at all in red and blue.
const tint = Math.max(...lit.map((s) => Math.max(Math.abs(s.red - s.byte), Math.abs(s.blue - s.byte))));
check('the Mono print is neutral: red and blue within 6 levels of green on every patch',
  tint <= 6, `worst ${tint.toFixed(1)} levels`);

const got = fit(lit);
owedCheck('curve', `the Mono stock prints TRI-X 7266's published characteristic curve (rms ${BAR_RMS} D, worst ${BAR_WORST} D)`,
  got.rms <= BAR_RMS && got.worst <= BAR_WORST,
  `rms ${got.rms.toFixed(3)} D, worst ${got.worst.toFixed(3)} D at exposure shift ${got.shift.toFixed(2)}, white at density ${got.white.toFixed(3)}`);

const failed = checks.filter((ok) => !ok).length;
console.log(`${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
