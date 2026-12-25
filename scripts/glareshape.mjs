/*
 * The shape of the camera lens's glare (PLAN 38q-1c), section 7 of
 * `npm run lenstypes`, kept beside it so that file stays one reading long.
 *
 * Section 6 asks how much light the bloom moves. It cannot say where the light
 * goes: a glare that lit eight spots round a lamp, or a box, or one side of it,
 * keeps the light just as well. This asks where.
 *
 * A lens scatters a share of every point's light over the whole picture, by a
 * point-spread function measured on real lenses (ISO 9358's veiling glare;
 * the power law is the one the eye's and the camera's share, Vos & van den
 * Berg, CIE 135/1; McCann & Rizzi, The Art and Science of HDR Imaging):
 *
 *   g(r) = (p/2 − 1) / (π r0²) · (1 + (r/r0)²)^(−p/2),   p = 2.25, r0 = 0.006
 *
 * with r in picture heights. The numbers are typed here and not read from the
 * shader, so a change there has to be meant. Of an untruncated law,
 * (1 + (R/r0)²)^(1 − p/2) lies beyond R: 30% past the corner. The pass keeps
 * that light inside the frame, so its halo stands about 1.44 times over g
 * everywhere and the shape is asked about its own middle; that the light is
 * all there is asked beside it.
 *
 * How it is read. The film in the gate is a slide, black but for a small lit
 * square. The film's key passes nothing under 0.18, which is no matter here:
 * what the lens was given is read off the bloom-0 picture, not off the slide,
 * and the black round the square reads 0 there exactly. The camera's own
 * picture is read as floats (`readScene`), before the finish's shoulder bends
 * it, and with the sensor's noise and the lens's fall-off out of the chain:
 * at 0.6 of grain the noise is several times the veil past a tenth of the
 * height. The bloom at 1 scatters S = 0.35 of the light, so the halo is
 * (bloom 1) − (1 − S)·(bloom 0), in linear light.
 */

const P = 2.25, R0 = 0.006, S = 0.35;
/** Side of the pictures, px. The law's core is 3 px here. */
export const GLARE_SIZE = 512;

/**
 * The shots, run in the lab's page: each film with the bloom off and on, green
 * only (the glare is one curve for the three colours), as Float32 base64.
 *   dot   an 8 px square on the centre, Light Physical: the shape
 *   sq, grey   a 128 px square, white and mid-grey, under Light Classic
 */
export const glareShots = async (H) => {
  const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const lit = (w, g) => {
    const c = new OffscreenCanvas(H, H), k = c.getContext('2d');
    k.fillStyle = '#000'; k.fillRect(0, 0, H, H);
    k.fillStyle = `rgb(${g},${g},${g})`; k.fillRect((H - w) / 2, (H - w) / 2, w, w);
    return c;
  };
  const films = [['dot', lit(8, 255), 1], ['sq', lit(128, 255), 0], ['grey', lit(128, 128), 0]];
  const o = {};
  for (const [name, film, lightModel] of films) for (const bloom of [0, 1]) {
    await lab.render(H, {
      filmMix: 1, markMix: 0, lightModel, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0,
      stockGrain: 0, stockWeave: 0, stockGate: 0, bloom,
    }, { film, cameraLens: 'standard', chain: { sensor: false, grain: false, falloff: false }, readScene: true });
    const s = lab.scene();
    if (s.n !== H) throw new Error(`the camera's picture is ${s.n} px, not ${H}`);
    const g = new Float32Array(H * H);
    for (let i = 0; i < g.length; i++) g[i] = s.rgba[i * 4 + 1];
    o[name + bloom] = b64(new Uint8Array(g.buffer));
  }
  return o;
};

const H = GLARE_SIZE;
const law = (r) => ((P / 2 - 1) / (Math.PI * R0 * R0)) * Math.pow(1 + (r / R0) ** 2, -P / 2);

/** What the lens scattered (`halo`), the light it was given (`given`), and the share of S that came back. */
function haloOf(shots, name, display) {
  const read = (k) => {
    const b = Buffer.from(shots[k], 'base64');
    const f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    // Under Light Classic the camera's picture holds display values: back to light.
    return display ? f.map((v) => Math.pow(Math.max(0, v), 2.2)) : f;
  };
  const off = read(`${name}0`), on = read(`${name}1`);
  const halo = new Float64Array(H * H);
  let given = 0, scattered = 0;
  for (let i = 0; i < halo.length; i++) { halo[i] = on[i] - (1 - S) * off[i]; given += off[i]; scattered += halo[i]; }
  return { halo, given, kept: scattered / (S * given) };
}

/** Every pixel on the circle r (in heights) round the centre, over the law there; `sector` cuts it in eight. */
function ring({ halo, given }, r) {
  const per = (S * given) / (H * H), half = 0.6 / H + r * 0.02;
  let sum = 0, n = 0, lo = Infinity, hi = -Infinity;
  const sec = Array.from({ length: 8 }, () => [0, 0]);
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
    const dx = x + 0.5 - H / 2, dy = y + 0.5 - H / 2, d = Math.hypot(dx, dy) / H;
    if (Math.abs(d - r) > half) continue;
    const v = halo[y * H + x] / law(d) / per;
    sum += v; n++; lo = Math.min(lo, v); hi = Math.max(hi, v);
    const k = Math.floor((Math.atan2(dy, dx) / Math.PI + 1) * 4) % 8;
    sec[k][0] += v; sec[k][1]++;
  }
  const mean = sum / n;
  const eighths = sec.map(([s, k]) => s / k / mean);
  return { r, mean, lo: lo / mean, hi: hi / mean, eLo: Math.min(...eighths), eHi: Math.max(...eighths) };
}

/** Section 7's four lines, from `glareShots`' pictures. */
export function glareChecks(shots, check) {
  const f3 = (v) => v.toFixed(3);
  const dot = haloOf(shots, 'dot', false);
  /*
    Out to 0.4 of the height. Past that the pyramid's clamp at the frame's edge
    folds the light that has left the picture back in and the veil climbs over
    the law (1.5 times at 0.5, twice at the corner): real light the lens would
    have lost, kept because an even field has to come out even (section 6).
    It is on the plan's list, so it is printed and not held.
  */
  const rings = [0.02, 0.03, 0.045, 0.07, 0.1, 0.15, 0.2, 0.3, 0.4].map((r) => ring(dot, r));
  const mid = rings.map((q) => q.mean).sort((a, b) => a - b)[rings.length >> 1];
  const out = [0.5, 0.6, 0.66].map((r) => ring(dot, r));
  const worst = Math.max(...rings.map((q) => Math.abs(q.mean / mid - 1)));
  check('38q-1c: the glare round a small lamp falls as ISO 9358\'s power law (p 2.25, core 0.006 of the height), within 15% from 0.02 to 0.4 of the height, over 700 to 1 in light',
    worst < 0.15,
    `halo over the law, about its middle: ${rings.map((q) => `${q.r} ${f3(q.mean / mid)}`).join(', ')}; not held, where the edge folds light back: ${out.map((q) => `${q.r} ${f3(q.mean / mid)}`).join(', ')}`);
  /*
    A ring's mean is blind to gaps: a sum of a few taps at each radius lights
    dots with black between them and averages right. So every pixel round each
    circle is asked, not its mean. The band is 4% of the radius wide and the
    law's own slope is divided out pixel by pixel.
  */
  const lo = Math.min(...rings.map((q) => q.lo)), hi = Math.max(...rings.map((q) => q.hi));
  check('38q-1c: with no gaps: round every one of those circles the darkest pixel is over 0.85 of the mean and the brightest under 1.15',
    lo > 0.85 && hi < 1.15, `darkest ${f3(lo)}, brightest ${f3(hi)} of their circle's mean`);
  /*
    All the way to the corner here, since the folding is the same on every side.
    Eighths and not halves: a kernel read off by half a texel at each level, or
    one that forgot its negative taps, leans one way or along one diagonal.
  */
  const all = [...rings, ...out];
  const eLo = Math.min(...all.map((q) => q.eLo)), eHi = Math.max(...all.map((q) => q.eHi));
  check('38q-1c: and the same on every side: each eighth of every circle, out to the corner, within 3% of the whole, and the scattered light all there (within 6%)',
    eLo > 0.97 && eHi < 1.03 && Math.abs(dot.kept - 1) < 0.06,
    `eighths ${f3(eLo)} to ${f3(eHi)} of their circle; ${f3(dot.kept)} of the scattered light in the frame`);
  /*
    Light adds; display values do not. A veil is a share of the light, so per
    unit of light a grey square throws just what a white one does. Summed on
    display values (v^(1/2.2)) the grey, a fifth of the light at half the
    value, throws over twice its share. Asked under Light Classic, where the
    camera's picture holds display values and the glare has to decode them;
    under Light Physical the picture is light already and there is nothing to
    get wrong.
  */
  const veil = (n) => { const q = haloOf(shots, n, true); return { given: q.given, at: [0.3, 0.4, 0.45].map((r) => ring(q, r).mean) }; };
  const white = veil('sq'), grey = veil('grey');
  const ratio = grey.at.map((v, i) => v / white.at[i]), share = grey.given / white.given;
  check('38q-1c: it adds light, not display values: per unit of light a grey square\'s veil is a white one\'s within 3%, at 0.3, 0.4 and 0.45 of the height (Light Classic)',
    ratio.every((v) => Math.abs(v - 1) < 0.03) && share > 0.1 && share < 0.4 && white.at.every((v) => v > 0.5),
    `grey over white ${ratio.map(f3).join(', ')}, the grey holding ${f3(share)} of the white's light`);
}
