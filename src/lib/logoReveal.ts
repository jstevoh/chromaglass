/**
 * The Logo Reveal (PLAN 37x-12): a client's logo poured into the liquid as
 * ink, held long enough to read, and then let go on the beat, when eddies
 * kicked into the liquid beside it tear it into streaks the way a stir tears
 * a drop of ink in a glass of water.
 *
 * What was asked (the owner, 2026-12-08): the client of the owner's first
 * show asked for their logo in the light show. The concept the owner
 * approved ("This is what I want. Build it!") was a film from the lab: the
 * logo laid into the dye at the solver's grid, the stir quiet for a few
 * seconds while it reads, then three counter-turning eddies, and from then
 * on nothing but the flow moves it. The Logo melt before it (37x-11) melted
 * the wordmark with the title's rinse, clear liquid fingering through a thick
 * pad (Saffman-Taylor), and the owner's first try of a logo that way "looked
 * like mush": fingering splits a letter into many thin tongues at once, so it
 * blurs before it breaks. An eddy does something else. It shears: it draws a
 * letter out into one long filament that folds round the eddy's core, and a
 * folded filament of ink is the picture everyone knows from a stirred glass.
 *
 * So the reveal has three parts, each a real thing a liquid does:
 *
 *  - The pour. The logo is rasterised once at the solver's grid and laid as
 *    ink through `pourInk`, the title's way in. A dye in this plate is an
 *    absorbance (lib/dye.ts), so a logo's colours cannot all be poured as
 *    they are drawn: a black letter is an ink that takes all the light, and
 *    on the dark glass a dark letter is no letter at all. A logo is split
 *    into its neutrals (black, grey and white: lettering, outlines) and its
 *    hues. The neutrals are poured as a pale ink, made up dense, which is
 *    what reads on any field; each hue is poured as an ink of its own colour.
 *    For the logo the owner sent, black letters and a red pick, that is pale
 *    letters and a red pick, the concept film's.
 *
 *  - The hold. On a thin gap (every look opens on one) the ink is made up
 *    thick, on a pad of gum-thickened liquid under its shape (37x-10g,
 *    `inkTitleCarrier`): the look's own flow has to go round a liquid a
 *    hundred times thicker than itself, so the logo holds still while the
 *    liquid moves round it. The film quieted the whole stir for the hold;
 *    the app does not reach into the look's forces for that, the thickness
 *    of the ink does it, as it would in a real tray.
 *
 *  - The release. After `beats` beats at the beat clock's period, on the
 *    next kick heard (or one beat later if none comes), three eddies are
 *    pushed into the liquid along the logo's middle, turning against each
 *    other, for a third of a second: momentum, laid as velocity a Lamb-Oseen
 *    vortex has (each a swirl with no source or sink in it, so nothing is
 *    pushed out of the plate or piled up), and then left to the solver.
 *    The dye is never faded: what was the logo stays as colour in the show.
 *
 * Plain functions over one state object the visualizer keeps inside the ink
 * title's run, so the frame loop makes the one call it already made for
 * everything poured as ink (CLAUDE.md, "No ceremony in the frame").
 */
import { dyeAbsorbances } from './dye';
import { inkBox, inkCanvas, inkTitleCarrier, inkTitlePad } from './inkTitle';
import { thicknessViscosity } from './turntable';
import type { LogoArt } from './logoMelt';

/** How wide the logo lands, as a fraction of the plate: the concept film's. The wall shows about 0.15 to 0.85 of the grid, so this keeps a margin. */
export const LOGO_REVEAL_WIDTH = 0.56;
/**
 * How much ink a cell under the logo gets, in dye units. The plate's colour
 * where two dyes meet is their absorbances summed over their depths, so an
 * ink poured onto a coloured field is a mixture: at one unit (a title's) the
 * pale letters over a look's three-quarter-unit blobs were a faint tint of
 * the blob, and at 14 in the concept film they read as cream with the blob's
 * hue showing through. Twelve keeps that read; the hues are poured as deep.
 */
export const LOGO_REVEAL_DENSITY = 12;
/** The pale ink a logo's neutrals are poured in: off-white, a little warm, so it has a band to absorb and is a dye and not clear liquid (lib/dye.ts `isClear`). */
export const LOGO_REVEAL_PALE: readonly [number, number, number] = [0.95, 0.93, 0.9];
/** The hold's default length, in beats: two bars of four. */
export const LOGO_REVEAL_BEATS = 8;
/** The setting's range, in beats. */
export const LOGO_REVEAL_BEATS_MIN = 1, LOGO_REVEAL_BEATS_MAX = 32;
/** A beat when the clock has none yet: 120 bpm. */
export const LOGO_REVEAL_FALLBACK_BEAT_S = 0.5;
/**
 * The eddies' stir: how long it pushes, how fast it comes in on the kick and
 * dies away, and its strength in the solver's velocity units a second (the
 * swirl's own peak is 0.43 of it; the title wash's stirring is 26). On a
 * thin gap a push does not coast: the glass drags the liquid to a stop in a
 * fraction of a second, so a stir is a force that goes on, like a rod drawn
 * through the tray, and stops when the hand stops. A third of a second of
 * push, the concept film's (whose lab plate had no gap), left the logo
 * reading 0.78 three seconds later, as the control held on did (0.79).
 */
export const LOGO_REVEAL_KICK_S = 2.5;
const KICK_IN = 0.15, KICK_OUT = 0.8;
export const LOGO_REVEAL_KICK = 60;
/** A colour is a hue when its saturation is over this; under it, or darker than LOGO_REVEAL_DARK, it is a neutral. */
const SAT = 0.35, DARK = 0.15;
/** A hue that covers less than this share of the logo is poured with the neutrals: a speck of colour is not worth an ink of its own. */
const SPECK = 0.02;

/** One ink of a logo: where it lies (coverage 0..1, n × n, row 0 the plate's bottom) and its absorbances a unit. */
export interface RevealInk { mask: Float32Array; rgb: [number, number, number]; share: number }

/**
 * The logo rasterised once and split into inks: its neutrals as the pale ink
 * and each hue that covers more than a speck as its own. `union` is every
 * ink's coverage together (the pad is laid under it), `box` the logo's
 * extent [x0, y0, x1, y1] in plate fractions. Six hue bins of sixty degrees:
 * a logo's colours are few and far apart, and a bin's ink is the mean of
 * what falls in it, so two reds of one logo pour as one red.
 */
export function logoRevealInks(art: LogoArt, width: number, n: number, angle = 0): { inks: RevealInk[]; union: Float32Array; box: [number, number, number, number] } {
  const union = new Float32Array(n * n);
  const g = inkCanvas(n);
  const w = Math.min(0.88, Math.max(0.1, width)) * n, h = w / Math.max(0.05, art.aspect);
  if (!g || !(w > 0) || !(h > 0)) return { inks: [], union, box: [0, 0, 0, 0] };
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, n, n);
  g.translate(n / 2, n / 2);
  if (angle) g.rotate(angle);
  g.drawImage(art.source, -w / 2, -h / 2, w, h);
  const px = g.getImageData(0, 0, n, n).data;
  // Bin 0 the neutrals, 1..6 the hues; each with its mask and its colour summed by coverage.
  const masks: Float32Array[] = [], sums: number[][] = [];
  for (let b = 0; b < 7; b++) { masks.push(new Float32Array(n * n)); sums.push([0, 0, 0, 0]); }
  for (let j = 0; j < n; j++) {
    // A canvas counts its rows down and the plate up: turned over, so the logo reads upright on the wall.
    const src = (n - 1 - j) * n * 4, dst = j * n;
    for (let i = 0; i < n; i++) {
      const o = src + i * 4, a = px[o + 3] / 255;
      if (a < 0.02) continue;
      // The canvas hands back colour not premultiplied; 0..1.
      const r = px[o] / 255, gg = px[o + 1] / 255, b = px[o + 2] / 255;
      const hi = Math.max(r, gg, b), lo = Math.min(r, gg, b);
      let bin = 0;
      if (hi >= DARK && (hi - lo) / hi >= SAT) {
        const d = hi - lo;
        let hue = hi === r ? ((gg - b) / d) % 6 : hi === gg ? (b - r) / d + 2 : (r - gg) / d + 4;
        if (hue < 0) hue += 6;
        bin = 1 + Math.min(5, Math.floor(hue));
      }
      masks[bin][dst + i] = a;
      union[dst + i] = a;
      const s = sums[bin]; s[0] += r * a; s[1] += gg * a; s[2] += b * a; s[3] += a;
    }
  }
  let total = 0;
  for (const s of sums) total += s[3];
  if (!(total > 0)) return { inks: [], union, box: [0, 0, 0, 0] };
  // A speck of a hue goes in with the neutrals.
  for (let b = 1; b < 7; b++) {
    if (sums[b][3] > 0 && sums[b][3] / total < SPECK) {
      const m = masks[b], z = masks[0];
      for (let k = 0; k < n * n; k++) z[k] += m[k];
      sums[0][3] += sums[b][3];
      sums[b][3] = 0;
    }
  }
  const inks: RevealInk[] = [];
  if (sums[0][3] > 0) inks.push({ mask: masks[0], rgb: dyeAbsorbances(...LOGO_REVEAL_PALE), share: sums[0][3] / total });
  for (let b = 1; b < 7; b++) {
    const s = sums[b];
    if (!(s[3] > 0)) continue;
    // The bin's mean colour, brought up to full value: a dye is named by the colour one unit of it lets through.
    const c = [s[0] / s[3], s[1] / s[3], s[2] / s[3]], hi = Math.max(...c, 1e-3);
    inks.push({ mask: masks[b], rgb: dyeAbsorbances(c[0] / hi, c[1] / hi, c[2] / hi), share: s[3] / total });
  }
  const cells = inkBox(union, n);
  return { inks, union, box: cells ? [cells[0] / n, cells[1] / n, (cells[2] + 1) / n, (cells[3] + 1) / n] : [0, 0, 0, 0] };
}

/**
 * The release's stir over a step of `seconds`, `since` seconds after it
 * began, added to `velAdd` (L × L × 4, vx, vy as the solver's deltas take
 * them): three Lamb-Oseen eddies along the logo's middle, turning against
 * each other, each u = S (−dy, dx)/r · e^(−ρ²/r²), a swirl whose speed
 * peaks at 0.7 r and dies off outside, with no divergence. Writes only the
 * cells within 2.5 r of an eddy and gives back the rows written ([first,
 * last]), or null once the stir is over.
 */
export function logoRevealKick(seconds: number, since: number, box: readonly number[], velAdd: Float32Array, L: number, strength = LOGO_REVEAL_KICK): [number, number] | null {
  if (!(seconds > 0) || since >= LOGO_REVEAL_KICK_S || box.length < 4 || !(box[2] > box[0])) return null;
  // In hard on the kick, out over the last KICK_OUT: smoothsteps, so the stir has no jolt but its first one.
  const ease = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
  const dt = Math.min(seconds, LOGO_REVEAL_KICK_S - since) * ease((since + seconds) / KICK_IN) * ease((LOGO_REVEAL_KICK_S - since) / KICK_OUT);
  const bw = (box[2] - box[0]) * L, bh = (box[3] - box[1]) * L;
  const r = Math.max(4, 0.42 * Math.max(bh, bw / 4));
  const mx = (box[0] + box[2]) / 2 * L, my = (box[1] + box[3]) / 2 * L;
  // Two beside the middle and one a little below it, turning +, −, +: they hand the letters between them.
  const eddies = [[mx - bw / 4, my, 1], [mx + bw / 4, my - 0.1 * bh, -1], [mx, my - 0.5 * bh, 1]];
  const reach = 2.5 * r, k = strength * dt / r;
  let y0 = L, y1 = -1;
  for (const [ex, ey, sign] of eddies) {
    const j0 = Math.max(0, Math.floor(ey - reach)), j1 = Math.min(L - 1, Math.ceil(ey + reach));
    const i0 = Math.max(0, Math.floor(ex - reach)), i1 = Math.min(L - 1, Math.ceil(ex + reach));
    for (let j = j0; j <= j1; j++) {
      const dy = j + 0.5 - ey;
      for (let i = i0; i <= i1; i++) {
        const dx = i + 0.5 - ex, q = Math.exp(-(dx * dx + dy * dy) / (r * r)) * k * sign, o = (j * L + i) * 4;
        velAdd[o] -= dy * q;
        velAdd[o + 1] += dx * q;
      }
    }
    y0 = Math.min(y0, j0); y1 = Math.max(y1, j1);
  }
  return y1 >= y0 ? [y0, y1] : null;
}

/** What of a plate the reveal needs: the ink title's face (InkTitleTarget), the parts it uses. */
export interface RevealTarget {
  size: number;
  gpu: {
    readonly N: number;
    readonly thinGapLive?: boolean;
    pourInk?(mask: Float32Array, n: number, rgb: readonly number[], density: number, carrier?: { share: number; lnNu: number; index: number; mask?: Float32Array }): boolean;
  } | null;
  addDensity(x: number, y: number, amount: number, r?: number, g?: number, b?: number): void;
  addVelocity(x: number, y: number, vx: number, vy: number): void;
}

/** The beat as the frame loop has it: the clock's period (ms, 0 while unknown) and whether a kick lands this step. */
export interface RevealBeat { periodMs: number; kick: boolean }

export interface LogoRevealRun {
  /** A reveal asked for and not yet poured: the picture and the hold in beats. */
  pending: { art: LogoArt; beats: number } | null;
  /** Where it lies on the plate while it is held or let go; null when no reveal is on. */
  box: number[] | null;
  /** 'hold' until the beats have passed and a kick comes, then 'kick' for the push. */
  phase: 'hold' | 'kick' | null;
  /** The hold's length in seconds (set at the pour, from the clock then), and seconds into the current phase. */
  hold: number;
  since: number;
  /** The push's deltas, L × L × 4, reused step to step. */
  vel: Float32Array;
}

export const newLogoRevealRun = (): LogoRevealRun => ({ pending: null, box: null, phase: null, hold: 0, since: 0, vel: new Float32Array(0) });

/** Ask for a reveal of `art`, held `beats` beats: poured at the plate's next step. A new one replaces one being held. */
export function queueLogoReveal(run: LogoRevealRun, art: LogoArt, beats = LOGO_REVEAL_BEATS): void {
  const b = Number.isFinite(beats) ? Math.min(LOGO_REVEAL_BEATS_MAX, Math.max(LOGO_REVEAL_BEATS_MIN, Math.round(beats))) : LOGO_REVEAL_BEATS;
  run.pending = { art, beats: b };
}

/**
 * One step of the plate (`seconds` long). A reveal waiting is poured; a
 * reveal held counts its beats and waits for a kick; a reveal let go gets
 * the eddies' push for this step. Nothing at all when none is asked for or
 * on the plate. `gapThickness` is the plate's Thickness (the pad's ink is
 * made up thicker than it), `angle` the plate's own turn.
 */
export function stepLogoReveal(run: LogoRevealRun, fluid: RevealTarget | null | undefined, gapThickness: number, seconds: number, angle: number, beat: RevealBeat): void {
  if (!fluid || (!run.pending && !run.phase)) return;
  const L = fluid.size;
  if (run.pending) {
    const { art, beats } = run.pending;
    run.pending = null;
    const gpu = fluid.gpu;
    const n = gpu?.pourInk ? gpu.N : L;
    const { inks, union, box } = logoRevealInks(art, LOGO_REVEAL_WIDTH, n, angle);
    if (!inks.length || box[2] <= box[0]) return;
    // The pad goes in with the first ink only, under the whole logo: one thick liquid, every colour in it.
    const carrier = gpu?.pourInk && gpu.thinGapLive ? inkTitleCarrier(thicknessViscosity(gapThickness), inkTitlePad(union, n, box)) : undefined;
    const TUNE = (globalThis as unknown as { __tune?: { thick: number } }).__tune; if (carrier && TUNE) carrier.lnNu = Math.log(Math.max(1e-7, thicknessViscosity(gapThickness)) * TUNE.thick / 1e-6);
    inks.forEach((ink, k) => {
      if (gpu?.pourInk?.(ink.mask, n, ink.rgb, LOGO_REVEAL_DENSITY, k === 0 ? carrier : undefined)) return;
      // A plate without the WebGPU solver: the CPU's arrays take a colour, at the logical grid.
      const m = n === L ? ink.mask : logoRevealInks(art, LOGO_REVEAL_WIDTH, L, angle).inks[k]?.mask;
      if (!m) return;
      const c = ink.rgb.map((a) => Math.exp(-a));
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
        const v = m[i + j * L];
        if (v > 0.004) fluid.addDensity(i, j, v * LOGO_REVEAL_DENSITY, c[0], c[1], c[2]);
      }
    });
    run.box = box;
    run.phase = 'hold';
    run.hold = beats * (beat.periodMs > 0 ? beat.periodMs / 1000 : LOGO_REVEAL_FALLBACK_BEAT_S);
    // The pour's own step counts as held: a hold of two seconds lets go on the kick at two seconds, not the one after.
    run.since = seconds;
    return;
  }
  run.since += seconds;
  if (run.phase === 'hold') {
    // Let go on the first kick after the beats have passed, or a beat later without one: the release lands on the music.
    const late = run.since >= run.hold + (beat.periodMs > 0 ? beat.periodMs / 1000 : LOGO_REVEAL_FALLBACK_BEAT_S);
    if (run.since >= run.hold && (beat.kick || late)) { run.phase = 'kick'; run.since = 0; }
    return;
  }
  if (run.vel.length !== L * L * 4) run.vel = new Float32Array(L * L * 4);
  const vel = run.vel;
  const rows = logoRevealKick(seconds, run.since - seconds, run.box!, vel, L, (globalThis as unknown as { __tune?: { kick: number } }).__tune?.kick ?? LOGO_REVEAL_KICK);
  if (!rows) { run.phase = null; run.box = null; return; }
  for (let j = rows[0]; j <= rows[1]; j++) {
    for (let i = 0; i < L; i++) {
      const o = (i + j * L) * 4;
      if (vel[o] !== 0 || vel[o + 1] !== 0) fluid.addVelocity(i, j, vel[o], vel[o + 1]);
      vel[o] = 0; vel[o + 1] = 0;
    }
  }
}

/*
  The ask, from any of the ways in: the desk's Reveal button, the phone's, a
  MIDI pad taught it, the remote's, or a song show's action. A press is a
  moment, not a setting (as Fire Rings, lib/ringsFire.ts): never saved with a
  look, a take or a song. `beats` is the song show's when it names one; a
  press holds for the Logo hold setting.
*/
let asked: { beats?: number } | null = null;

/** Reveal the loaded logo at the next frame, held `beats` beats (the setting's when left out). */
export function askLogoReveal(beats?: number): void {
  asked = beats === undefined ? {} : { beats };
}

/** The reveal asked since the last frame took one; taking it clears it. */
export function takeLogoReveal(): { beats?: number } | null {
  const was = asked;
  asked = null;
  return was;
}
