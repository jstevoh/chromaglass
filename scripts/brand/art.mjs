/**
 * The ChromaGlass mark and wordmark, as SVG.
 *
 * The mark is a press on the glass: a hand, or a kick through Beat Squeeze,
 * thins the film and the dye fingers outward in blue and green — the Fillmore
 * sunburst the app draws with Fingering up. At its centre is a C, a bright
 * meniscus ring round a dark pool, which is the old paint-cell icon opened up
 * into a letter.
 *
 * Detail is a parameter. The same burst is drawn with a hundred and fifty
 * points per finger and a bright filament along each for a share card, and
 * with a fraction of that for a favicon, where a filament would be a tenth of
 * a pixel and every point is bytes on every page load.
 */

import { r1, rng, blob, spline, ribbon, radial, linear, blur } from './geometry.mjs';

/** Color palettes: default blue/teal/green, plus magenta/violet/rose for ChromaGlass Native. */
const PALETTES = {
  default: {
    dyes: [
      [['0', '#b8f4ff'], ['0.5', '#2a7dff'], ['1', '#1433c9']],   // blue
      [['0', '#cffff7'], ['0.5', '#15c9b4'], ['1', '#0a6f86']],   // teal
      [['0', '#dcffb0'], ['0.5', '#2fd67e'], ['1', '#0b7d4f']],   // green
    ],
    ink: '#011322',                     // the dark of the pool and the ground's deepest point
    ground: [['0%', '#062a47'], ['70%', '#020f1d'], ['100%', '#00060d']],
    hotSpot: [['0%', '#f6fffd', 0.95], ['28%', '#a8fff0', 0.55], ['100%', '#1de0c0', 0]],
    thread: '#e6fffb',
    cStops: [['0', '#ffffff'], ['0.45', '#d9fff7'], ['1', '#5ef0d8']],
    cGlow: '#7ff5e4',
    dish: '#7ff0e0',
  },
  magenta: {
    dyes: [
      [['0', '#ffd0f8'], ['0.5', '#e628b8'], ['1', '#880c74']],   // magenta
      [['0', '#e8d0ff'], ['0.5', '#9d38ff'], ['1', '#4810a8']],   // violet
      [['0', '#ffd6e8'], ['0.5', '#ff3d8a'], ['1', '#9c0e4e']],   // rose
    ],
    ink: '#1a021c',
    ground: [['0%', '#3b083c'], ['70%', '#160319'], ['100%', '#09010b']],
    hotSpot: [['0%', '#fff6fd', 0.95], ['28%', '#ffa8ea', 0.55], ['100%', '#e01db4', 0]],
    thread: '#ffe6fa',
    cStops: [['0', '#ffffff'], ['0.45', '#ffd9f5'], ['1', '#f56cd8']],
    cGlow: '#f57fe2',
    dish: '#f07fe0',
  },
};

const paletteOf = (name = 'default') => {
  const p = PALETTES[name];
  if (!p) throw new Error(`Unknown brand palette: ${name}`);
  return p;
};

const DETAIL = {
  low: { samples: 28, threads: false, glow: false },
  medium: { samples: 60, threads: false, glow: true },
  high: { samples: 150, threads: true, glow: true },
};

const ground = (id, pal = PALETTES.default) => radial(id, pal.ground, 'cx="50%" cy="50%" r="72%"');
const hotSpot = (id, pal = PALETTES.default) => radial(id, pal.hotSpot);

/**
 * The fingers of dye, about (cx, cy), `s` times the 512 design size. Each
 * finger's path is defined once and drawn twice through <use> — blurred for
 * the glow, then sharp — so the glow costs no bytes.
 */
function burst({ cx = 256, cy = 256, s = 1, id = 'f', detail = 'high', pal = PALETTES.default }) {
  const { samples, threads, glow } = DETAIL[detail];
  const R = rng(9);
  const N = 13;
  let defs = glow ? blur(`${id}glow`, r1(12 * s)) : '';
  let under = '', over = '', lines = '';
  for (let k = 0; k < N; k++) {
    const a0 = k / N * Math.PI * 2 + (R() - 0.5) * 0.18 - 1.2;
    const long = k % 2 === 0;
    const len = (long ? 200 : 135) + R() * 45;
    const curl = 0.32 + R() * 0.3;
    const wmax = (long ? 58 : 42) + R() * 10;
    const P = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const a = a0 + curl * t * t + 0.07 * Math.sin(3 * Math.PI * t + k);
      const r = 30 + len * t;
      P.push([cx + Math.cos(a) * r * s, cy + Math.sin(a) * r * s]);
    }
    const Q = spline(P, samples);
    const W = (u) => (wmax * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 0.8) * (1 - 0.5 * u) * (1 + 0.12 * Math.sin(11 * u + k)) + 2) * s;
    defs += linear(`${id}g${k}`, [...P[0], ...P[8]], pal.dyes[k % 3]) + `<path id="${id}${k}" d="${ribbon(Q, W)}"/>`;
    if (glow) under += `<use href="#${id}${k}" fill="url(#${id}g${k})" opacity="0.45" filter="url(#${id}glow)"/>`;
    over += `<use href="#${id}${k}" fill="url(#${id}g${k})"/>`;
    if (threads) lines += `<path d="${ribbon(Q, u => (3 * (1 - u) + 0.6) * s, u => W(u) * 0.42)}" fill="${pal.thread}" opacity="0.7"/>`;
  }
  return { defs, body: under + over + lines };
}

/** A C: an open ring with round ends, the opening toward +x, turned by `rot` degrees. */
function cRing(cx, cy, Ro, Ri, gapDeg = 42, rotDeg = 0) {
  const g = gapDeg * Math.PI / 180, rot = rotDeg * Math.PI / 180;
  const pt = (r, a) => `${r1(cx + r * Math.cos(a + rot))},${r1(cy + r * Math.sin(a + rot))}`;
  const cap = r1((Ro - Ri) / 2);
  return `M${pt(Ro, g)}A${Ro},${Ro} 0 1 1 ${pt(Ro, 2 * Math.PI - g)}A${cap},${cap} 0 0 1 ${pt(Ri, 2 * Math.PI - g)}`
    + `A${Ri},${Ri} 0 1 0 ${pt(Ri, g)}A${cap},${cap} 0 0 1 ${pt(Ro, g)}Z`;
}

/** The hot spot, the dark pool under the press, and the C in it. */
function hub({ cx = 256, cy = 256, s = 1, id = 'h', detail = 'high', pal = PALETTES.default }) {
  const C = cRing(cx, cy, r1(50 * s), r1(28 * s), 42, -8);
  const glow = DETAIL[detail].glow;
  const defs = hotSpot(`${id}hot`, pal)
    + linear(`${id}c`, [cx - 56 * s, cy - 56 * s, cx + 54 * s, cy + 54 * s], pal.cStops)
    + (glow ? blur(`${id}well`, r1(6 * s)) + blur(`${id}cglow`, r1(7 * s)) : '');
  const body = `<circle cx="${cx}" cy="${cy}" r="${r1(104 * s)}" fill="url(#${id}hot)"/>`
    + (glow ? `<circle cx="${cx}" cy="${cy}" r="${r1(62 * s)}" fill="${pal.ink}" opacity="0.85" filter="url(#${id}well)"/>` : '')
    + `<circle cx="${cx}" cy="${cy}" r="${r1(54 * s)}" fill="${pal.ink}"/>`
    + (glow ? `<path d="${C}" fill="${pal.cGlow}" opacity="0.8" filter="url(#${id}cglow)"/>` : '')
    + `<path d="${C}" fill="url(#${id}c)"/>`;
  return { defs, body };
}

const svg = (viewBox, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="ChromaGlass"><defs>${defs}</defs>${body}</svg>\n`;

/** |x/r|^n + |y/r|^n = 1 about (cx, cy), as a closed path of 512 points. */
function superellipse(cx, cy, r, n) {
  const pts = [];
  for (let i = 0; i < 512; i++) {
    const t = (i / 512) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    pts.push(`${r1(cx + r * Math.sign(c) * Math.abs(c) ** (2 / n))} ${r1(cy + r * Math.sign(s) * Math.abs(s) ** (2 / n))}`);
  }
  return `M${pts.join('L')}Z`;
}

/**
 * The icon on a 512 canvas.
 *
 *   tile    rounded square, transparent corners: favicon, "any" app icons
 *   square  full bleed, for anything that masks it itself (Android's maskable
 *           icons, iOS home screens, avatars cropped to a circle); `scale`
 *           pulls the burst in to sit inside the platform's safe zone
 *   circle  the dish on its own, for sitting beside the name
 *   mac     a Mac app's icon (PLAN 13-icon): the tile drawn on macOS's own icon
 *           grid, the body 824 of 1024 with clear margins, its corners the
 *           continuous curve macOS draws rather than a circular arc, and a
 *           shadow under it, so in the Dock it sits with the other apps
 *           instead of as a flat square edge to edge
 */
export function icon({ shape = 'tile', detail = 'high', scale = 1, palette = 'default' } = {}) {
  const pal = paletteOf(palette);
  const b = burst({ s: scale, detail, pal });
  const h = hub({ s: scale, detail, pal });
  let defs = ground('ground', pal) + b.defs + h.defs;
  let frame, open = '<g>', close = '</g>';
  if (shape === 'circle') {
    defs += `<clipPath id="clip"><circle cx="256" cy="256" r="236"/></clipPath>`;
    frame = `<circle cx="256" cy="256" r="236" fill="url(#ground)"/>`;
    open = '<g clip-path="url(#clip)">';
  } else if (shape === 'tile') {
    defs += `<clipPath id="clip"><rect width="512" height="512" rx="112"/></clipPath>`;
    frame = `<rect width="512" height="512" fill="url(#ground)"/>`;
    open = '<g clip-path="url(#clip)">' + frame; frame = '';
  } else if (shape === 'mac') {
    // Apple's grid on a 1024 canvas: a body of 824 inset 100 on each side,
    // which is 412 inset 50 here. The outline is a superellipse of exponent 5,
    // the usual stand-in for Apple's continuous corners (a rounded rect's arc
    // meets its straight edge with a kink in curvature that reads as a
    // different shape beside the other icons in the Dock).
    const body = superellipse(256, 256, 206, 5);
    defs += `<clipPath id="clip"><path d="${body}"/></clipPath>`
      + `<filter id="lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity="0.35"/></filter>`;
    frame = `<path d="${body}" fill="${pal.ink}" filter="url(#lift)"/>`;
    open = `<g clip-path="url(#clip)"><g transform="translate(50 50) scale(${412 / 512})"><rect width="512" height="512" fill="url(#ground)"/>`;
    close = '</g></g>';
  } else {
    frame = `<rect width="512" height="512" fill="url(#ground)"/>`;
  }
  const dish = detail === 'low' ? '' : `<circle cx="256" cy="256" r="${r1(232 * scale)}" fill="none" stroke="${pal.dish}" stroke-width="3" opacity="0.18"/>`;
  return svg('0 0 512 512', defs, frame + open + dish + b.body + h.body + close);
}

/**
 * The mark beside the name, and one finger of dye running out of the mark
 * and under both words.
 *
 * Laid out on a 260-high canvas: the dish is 170 across, the words are set at
 * 150 with the baseline at 186, and the viewBox is cropped to what is drawn so
 * the file can be sized by its height alone.
 */
export function lockup(words, { detail = 'medium' } = {}) {
  const S = 0.36;                                    // the 512 dish drawn 184 across
  const b = burst({ s: 1, id: 'lf', detail });
  const h = hub({ s: 1, id: 'lh', detail });
  const textX = 236, baseline = 186, gap = 8;
  const glassX = textX + words.chroma.width + gap;
  const end = glassX + words.glass.width;
  const flow = spline([[190, 175], [330, 212.8], [560, 220], [860, 209], [end + 30, 193]], DETAIL[detail].samples + 60);
  const under = ribbon(flow, u => 14.4 * Math.pow(1 - u, 1.3) + 1.1);
  const glow = DETAIL[detail].glow;
  const defs = ground('lground') + b.defs + h.defs
    + `<clipPath id="ldish"><circle cx="256" cy="256" r="236"/></clipPath>`
    + linear('chroma', [textX, 0, textX + words.chroma.width, 0], [['0', '#8fe8ff'], ['0.5', '#4fe6cf'], ['1', '#a8ff8c']])
    + linear('glass', [0, baseline - words.capHeight, 0, baseline], [['0', '#ffffff'], ['0.6', '#e4fbff'], ['1', '#9fdcf0']])
    + linear('flow', [190, 0, end + 30, 0], [['0', '#5ef0d8'], ['0.45', '#2fd67e'], ['1', '#a8ff8c', 0]])
    + (glow ? blur('flowGlow', 6) : '');
  const mark = `<g transform="translate(40 40) scale(${S})"><circle cx="256" cy="256" r="236" fill="url(#lground)"/>`
    + `<g clip-path="url(#ldish)">${b.body}${h.body}</g></g>`;
  const body = (glow ? `<path d="${under}" fill="url(#flow)" opacity="0.6" filter="url(#flowGlow)"/>` : '')
    + `<path d="${under}" fill="url(#flow)"/>` + mark
    + `<path transform="translate(${textX} ${baseline})" d="${words.chroma.d}" fill="url(#chroma)"/>`
    + `<path transform="translate(${r1(glassX)} ${baseline})" d="${words.glass.d}" fill="url(#glass)"/>`;
  const pad = 8;
  return svg(`${40 - pad} ${40 - pad} ${r1(end + 40 - 40 + 2 * pad)} ${184 + 2 * pad}`, defs, body);
}

/** The picture a link unfurls into: the lockup on the ground, a big faint burst behind, the line beneath. */
export function shareCard(words) {
  const W = 1200, H = 630;
  const back = burst({ cx: 980, cy: 330, s: 1.5, id: 'bk', detail: 'high' });
  // Lockup units to card pixels, and where its origin lands: the block of
  // mark, name and two lines of text is centred top to bottom.
  const scale = 0.7, lx = 96, ly = 170;
  const inner = lockup(words, { detail: 'high' }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\n$/, '');
  const [line1, line2] = words.tagline;
  const textX = r1(lx + 236 * scale);
  const defs = radial('card', [['0%', '#0a3a5c'], ['60%', '#031627'], ['100%', '#00070f']], 'cx="30%" cy="35%" r="90%"') + back.defs;
  const body = `<rect width="${W}" height="${H}" fill="url(#card)"/>`
    + `<g opacity="0.28">${back.body}</g>`
    + `<g transform="translate(${lx} ${ly}) scale(${scale})">${inner}</g>`
    + `<g fill="#d9f3f7" opacity="0.72">`
    + `<path transform="translate(${textX} ${ly + 205})" d="${line1.d}"/>`
    + `<path transform="translate(${textX} ${ly + 257})" d="${line2.d}"/></g>`;
  return svg(`0 0 ${W} ${H}`, defs, body);
}

/**
 * Google Play's feature graphic (PLAN.md 12.6): the share card's drawing at the
 * 1024 × 500 the Play listing asks for, the block of mark, name and line moved
 * up to sit in the middle of the shorter card and the burst pulled in from an
 * edge that Play may crop behind its own buttons. Drawn here and not cropped
 * from the share card, because a crop of 1200 × 630 to Play's wider shape cuts
 * the tagline's second line in half.
 */
export function featureGraphic(words) {
  const W = 1024, H = 500;
  const back = burst({ cx: 820, cy: 250, s: 1.3, id: 'fk', detail: 'high' });
  const scale = 0.7, lx = 72, ly = 105;
  const inner = lockup(words, { detail: 'high' }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\n$/, '');
  const [line1, line2] = words.tagline;
  const textX = r1(lx + 236 * scale);
  const defs = radial('feature', [['0%', '#0a3a5c'], ['60%', '#031627'], ['100%', '#00070f']], 'cx="30%" cy="35%" r="90%"') + back.defs;
  const body = `<rect width="${W}" height="${H}" fill="url(#feature)"/>`
    + `<g opacity="0.28">${back.body}</g>`
    + `<g transform="translate(${lx} ${ly}) scale(${scale})">${inner}</g>`
    + `<g fill="#d9f3f7" opacity="0.72">`
    + `<path transform="translate(${textX} ${ly + 205})" d="${line1.d}"/>`
    + `<path transform="translate(${textX} ${ly + 257})" d="${line2.d}"/></g>`;
  return svg(`0 0 ${W} ${H}`, defs, body);
}

/**
 * The Android TV banner (PLAN 12-tv-2b), drawn once at 16:9 for both places
 * that ask for it: the 320 × 180 launcher banner the TV's home screen shows
 * (androidtv/…/drawable-xhdpi/banner.png) and the 1280 × 720 TV banner of the
 * Play listing. Google's rule for both is the app's name, legible at the small
 * size, on an opaque ground, with no other words; so the share card's ground
 * and burst, the lockup alone, centred and as wide as the margins allow.
 */
export function tvBanner(words) {
  const W = 1280, H = 720;
  const back = burst({ cx: 1060, cy: 360, s: 1.6, id: 'tk', detail: 'high' });
  const full = lockup(words, { detail: 'high' });
  const [, , lw, lh] = full.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const scale = (W * 0.8) / lw;
  const lx = r1((W - lw * scale) / 2), ly = r1((H - lh * scale) / 2);
  const inner = full.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\n$/, '');
  const defs = radial('tvb', [['0%', '#0a3a5c'], ['60%', '#031627'], ['100%', '#00070f']], 'cx="35%" cy="40%" r="90%"') + back.defs;
  const body = `<rect width="${W}" height="${H}" fill="url(#tvb)"/>`
    + `<g opacity="0.28">${back.body}</g>`
    + `<g transform="translate(${lx} ${ly}) scale(${r1(scale * 1000) / 1000})">${inner}</g>`;
  return svg(`0 0 ${W} ${H}`, defs, body);
}

/**
 * The intro's three layers (src/lib/intro.ts), apart, because they move
 * apart: the burst turns, the hub with its C stays upright over it, and the
 * name sits under both. Drawn on no ground: the intro's own liquid is the
 * ground, and a dish's dark circle turning would read as a disc, not dye.
 * Detail as for the headers, since the intro is shown as large as they are.
 */
export function introLayers(words, { detail = 'medium' } = {}) {
  const b = burst({ id: 'if', detail });
  const h = hub({ id: 'ih', detail });
  // The C drawn alone, a 512 canvas cropped to the hub's hot spot.
  const hubSvg = svg('152 152 208 208', h.defs, h.body);
  // A finger can reach past the 512 square; the viewBox takes them all.
  const burstSvg = svg('-24 -24 560 560', b.defs, b.body);
  const glassX = words.chroma.width + 8;
  const end = glassX + words.glass.width;
  const top = -words.capHeight - 40;
  const defs = linear('ichroma', [0, 0, words.chroma.width, 0], [['0', '#8fe8ff'], ['0.5', '#4fe6cf'], ['1', '#a8ff8c']])
    + linear('iglass', [0, -words.capHeight, 0, 0], [['0', '#ffffff'], ['0.6', '#e4fbff'], ['1', '#9fdcf0']]);
  const nameSvg = svg(`-8 ${r1(top)} ${r1(end + 16)} ${r1(-top + 50)}`, defs,
    `<path d="${words.chroma.d}" fill="url(#ichroma)"/><path transform="translate(${r1(glassX)} 0)" d="${words.glass.d}" fill="url(#iglass)"/>`);
  return { burst: burstSvg, hub: hubSvg, name: nameSvg };
}
