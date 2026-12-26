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
 * that light inside the frame, so its halo stands 1.47 times over g. The shape
 * is asked about its own middle, and the middle against that number: a law of
 * the right shape and half the strength is a cleaner lens, not this one.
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
/** The halo's stand over g, from the pyramid's own kernel summed in floats outside the shader (1.469). */
const STAND = 1.47;
/** Side of the pictures, px. The law's core is 3 px here. */
export const GLARE_SIZE = 512;

/**
 * The shots, run in the lab's page: each film with the bloom off and on, green
 * only (the glare is one curve for the three colours), as Float32 base64.
 *   dot   an 8 px square on the centre, Light Physical: the shape
 *   side  the same square up and to the left of it, at 0.4 and 0.3 of the frame
 *   sq, grey   a 128 px square, white and mid-grey, under Light Classic
 *   full  the whole frame at one grey: what a glare must leave alone, everywhere
 *         (pushed in to twice the size, because at 1 the film's own softened
 *         edge dims the last pixel by a third, and that is not an even frame)
 *   hole  the same with a small black square in its middle: the veil has to be
 *         seen where the film gives nothing, or no glare at all passes for an
 *         even one
 *   edge  the 8 px square 10 px in from the left edge, wholly in the picture
 *   blob  a 64 px square standing on the left edge
 */
export const glareShots = async (H) => {
  const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const lit = (w, g, x = 0.5, y = 0.5, on = 0) => {
    const c = new OffscreenCanvas(H, H), k = c.getContext('2d');
    k.fillStyle = `rgb(${on},${on},${on})`; k.fillRect(0, 0, H, H);
    k.fillStyle = `rgb(${g},${g},${g})`; k.fillRect(Math.round(x * H - w / 2), Math.round(y * H - w / 2), w, w);
    return c;
  };
  const films = [['dot', lit(8, 255), 1], ['side', lit(8, 255, 0.4, 0.3), 1], ['sq', lit(128, 255), 0], ['grey', lit(128, 128), 0], ['full', lit(H, 128), 1, 2],
    ['hole', lit(8, 0, 0.5, 0.5, 128), 1, 2], ['edge', lit(8, 255, 0.02, 0.3), 1], ['blob', lit(64, 255, 0.0625, 0.3), 1]];
  const o = {};
  for (const [name, film, lightModel, filmZoom = 1] of films) for (const bloom of [0, 1]) {
    await lab.render(H, {
      filmMix: 1, markMix: 0, lightModel, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0,
      stockGrain: 0, stockWeave: 0, stockGate: 0, bloom, filmZoom,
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

/** One shot's green, as floats. */
const read0 = (shots, k) => {
  const b = Buffer.from(shots[k], 'base64');
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};

/** What the lens scattered (`halo`), the light it was given (`given`), and the share of S that came back. */
function haloOf(shots, name, display) {
  const read = (k) => {
    const f = read0(shots, k);
    // Under Light Classic the camera's picture holds display values: back to light.
    return display ? f.map((v) => Math.pow(Math.max(0, v), 2.2)) : f;
  };
  const off = read(`${name}0`), on = read(`${name}1`);
  const halo = new Float64Array(H * H);
  let given = 0, scattered = 0, cx = 0, cy = 0;
  for (let i = 0; i < halo.length; i++) {
    halo[i] = on[i] - (1 - S) * off[i]; given += off[i]; scattered += halo[i];
    cx += off[i] * ((i % H) + 0.5); cy += off[i] * (Math.floor(i / H) + 0.5);
  }
  // Where the lamp stands is read off the picture without the glare, so a veil drawn somewhere else shows.
  return { halo, given, kept: scattered / (S * given), at: [cx / given, cy / given] };
}

/** Every pixel on the circle r (in heights) round the lamp, over the law there; `sector` cuts it in eight. */
function ring({ halo, given, at }, r) {
  const per = (S * given) / (H * H), half = 0.6 / H + r * 0.02;
  let sum = 0, n = 0, lo = Infinity, hi = -Infinity;
  const sec = Array.from({ length: 8 }, () => [0, 0]);
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
    const dx = x + 0.5 - at[0], dy = y + 0.5 - at[1], d = Math.hypot(dx, dy) / H;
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

/** Section 7's lines, from `glareShots`' pictures. */
export function glareChecks(shots, check) {
  const f3 = (v) => v.toFixed(3);
  const dot = haloOf(shots, 'dot', false);
  /*
    Out to 0.4 of the height here; the rest of the way to the corner is the
    line after next's (38q-1d), which this one used to print and not hold.
  */
  const rings = [0.02, 0.03, 0.045, 0.07, 0.1, 0.15, 0.2, 0.3, 0.4].map((r) => ring(dot, r));
  const mid = rings.map((q) => q.mean).sort((a, b) => a - b)[rings.length >> 1];
  const out = [0.5, 0.6, 0.66].map((r) => ring(dot, r));
  const worst = Math.max(...rings.map((q) => Math.abs(q.mean / mid - 1)));
  check('38q-1c: the glare round a small lamp falls as ISO 9358\'s power law (p 2.25, core 0.006 of the height), within 15% from 0.02 to 0.4 of the height, over 700 to 1 in light, at the strength the bloom asks (within 6%)',
    worst < 0.15 && Math.abs(mid / STAND - 1) < 0.06,
    `the middle ${f3(mid)} times the law (${STAND} asked); halo over the law, about that: ${rings.map((q) => `${q.r} ${f3(q.mean / mid)}`).join(', ')}`);
  /*
    And out to the corner. This is where the pyramid's clamp at the frame's edge
    used to fold the light that had left the picture back in: the veil stood 1.4
    times the law at half the height and 2 at the corner, so a lamp in the middle
    of the plate hung a fog in all four corners that no lens puts there. The bar
    is the first line's own, 15% about the same middle, so the law is one law
    from the lamp to the corner.
  */
  const corner = [...out, ring(dot, 0.69)];
  check('38q-1d: and on out to the corner: the same law at the same strength, within 15%, at 0.5, 0.6, 0.66 and 0.69 of the height (the corner is at 0.71)',
    corner.every((q) => Math.abs(q.mean / mid - 1) < 0.15),
    `halo over the law, about the same middle: ${corner.map((q) => `${q.r} ${f3(q.mean / mid)}`).join(', ')}`);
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
    Round its own lamp. With the lamp on the centre a pyramid read upside down
    or mirrored draws the same picture, and on a show it would hang every
    lamp's veil on the far side of the frame. So: a lamp off the centre both
    ways, by different amounts, and its veil against the law round where the
    picture without the glare has it.
  */
  const side = haloOf(shots, 'side', false);
  const near = [0.02, 0.045, 0.1, 0.15].map((r) => ring(side, r));
  check('38q-1c: and round its own lamp: with the lamp up and to the left of the centre the veil round it is the law\'s at the same strength, within 15% from 0.02 to 0.15 of the height',
    near.every((q) => Math.abs(q.mean / STAND - 1) < 0.15) && Math.abs(side.at[0] / H - 0.4) < 0.01 && Math.abs(Math.abs(side.at[1] / H - 0.5) - 0.2) < 0.01,
    `${near.map((q) => `${q.r} ${f3(q.mean)}`).join(', ')} times the law (${STAND} asked), the lamp at ${side.at.map((v) => f3(v / H)).join(', ')} of the frame`);
  /*
    The same lamp, whose circles leave the frame on the near sides while the far
    corner is still 0.92 of the height away. A fix that only bent the veil near
    the edge by some curve fitted to a lamp in the middle passes the line above
    it and fails here. Every pixel of what is left of each circle, and not only
    its mean: a veil too bright by the near edge and too dim in the far corner
    can average right.
  */
  const far = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88].map((r) => ring(side, r));
  check('38q-1d: and round that lamp too, past the near edges and on to the far corner: within 15% of the law at the same strength from 0.3 to 0.88 of the height (the corner is at 0.92), at every pixel',
    far.every((q) => (q.mean * q.lo) / STAND > 0.85 && (q.mean * q.hi) / STAND < 1.15),
    `${far.map((q) => `${q.r} ${f3(q.mean)} (${f3(q.mean * q.lo)} to ${f3(q.mean * q.hi)})`).join(', ')} times the law (${STAND} asked)`);
  /*
    A lamp by the edge itself, where the picture's last pixels are lit and the
    glare has to say what lies past them. "More of the same" turns a small lamp
    into an endless bar of light outside the frame, whose veil comes back over
    all of it. The lamp may stand a little over the centre one's: more of what it
    scatters leaves the picture, and the exposure, one number for the frame,
    makes that up (a gain of 1.33 for this one, 1.13 on the centre). Never under,
    and never more than a quarter over. The blob is there for how far in the
    glare looks before it takes the light to go on: an eighth of the height is
    enough for the small lamp and not for a lamp an eighth wide.
  */
  const edge = haloOf(shots, 'edge', false), blob = haloOf(shots, 'blob', false);
  const lamp = [0.1, 0.2, 0.3, 0.5, 0.7].map((r) => ring(edge, r)), wide = [0.3, 0.5, 0.7].map((r) => ring(blob, r));
  const said = (a) => a.map((q) => `${q.r} ${f3(q.mean / STAND)}`).join(', ');
  check('38q-1d: and round a lamp at the frame\'s edge: a small one 10 px in from it from 0.1 to 0.7 of the height, and one an eighth of the height wide standing on it from 0.3, both between 1 and 1.25 times a lamp\'s on the centre',
    [...lamp, ...wide].every((q) => q.mean / STAND > 1 && q.mean / STAND < 1.25) && edge.at[0] < 14 && edge.at[0] > 6 && blob.at[0] < 40,
    `over the law at the centre lamp's strength: the small one ${said(lamp)}; the wide one ${said(wide)}`);
  /*
    What the clamp was there for. Drop it, and let the light past the edge be
    gone, and both lines above go green while every even wash darkens toward its
    corners, a tenth and more, for no reason anyone in the room could see. So an
    even frame has to come out even at every pixel, and not only on the whole
    (section 6 asks that of its sum).
  */
  const flat = haloOf(shots, 'full', false), want = (S * flat.given) / (H * H);
  let fLo = Infinity, fHi = -Infinity;
  for (const v of flat.halo) { fLo = Math.min(fLo, v / want); fHi = Math.max(fHi, v / want); }
  /*
    And that this is a glare at all: with none, on = off, and the light it "puts
    back" is what it never took. So the same frame with a small black square,
    where the only light there can be is the veil's. A tenth or so short is right:
    the square's own middle is the nearest part of what would have lit it.
  */
  const hole = haloOf(shots, 'hole', false), midPx = (H / 2) * H + H / 2;
  const inHole = hole.halo[midPx] / want, bare = read0(shots, 'hole0')[midPx];
  check('38q-1d: and an even frame stays even to its corners: what the glare puts back is what it took, within 1%, at every pixel, and it is the veil that does it: a small black square in the middle fills to over half of it',
    want > 0.01 && fLo > 0.99 && fHi < 1.01 && inHole > 0.5 && inHole < 1 && bare < 0.01 * want,
    `${f3(fLo)} to ${f3(fHi)} of the light scattered, over the whole frame; ${f3(inHole)} of it in the black square, which holds ${f3(bare / want)} without the glare`);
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
