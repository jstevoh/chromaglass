/**
 * The Logo Reveal (PLAN 37x-12): a client's logo poured into the liquid as
 * ink, held long enough to read, and then let go on the beat, when rods
 * drawn through it tear it into streaks the way a stir tears a drop of ink
 * in a glass of water.
 *
 * What was asked (the owner, 2026-12-08): the client of the owner's first
 * show asked for their logo in the light show. The concept the owner
 * approved ("This is what I want. Build it!") was a film from the lab: the
 * logo laid into the dye at the solver's grid, the stir quiet for a few
 * seconds while it reads, then three counter-turning eddies, and from then
 * on nothing but the flow moves it (the app's eddies are made by rods, see
 * the release below). The Logo melt before it (37x-11) melted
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
 *    next kick heard (or one beat later if none comes), three rods are
 *    drawn through the logo in loops, as a hand stirs a tray with a stick,
 *    and the solver carries what they tear (logoRevealRods). Not eddies
 *    pushed into the liquid, which is what the concept film did on a lab
 *    plate with no gap: between two glasses a thick liquid moves at its
 *    share of what any push would move water (Hele-Shaw: the speed is the
 *    force over the drag, and the drag is the viscosity over the gap
 *    squared), so the pad that holds the logo against the look's flow held
 *    it against every push tried for the release too. Measured with
 *    `npm run logoreveal`, three seconds after the release against a
 *    control held on: a third of a second of eddies, 0.93 against 0.93;
 *    a 2.5 s eased stir, 0.55 at best with the pad made thinner (3 to 5
 *    times the plate), and the thinner pad let the look's own flow smear the
 *    logo in the hold; a stronger stir broke it less. A rod is not a push.
 *    It is a solid across the layer, and the liquid it touches goes at its
 *    speed whatever that liquid's thickness (lib/handSolid.ts: the Finger's
 *    Brinkman solid, which is what a hand in the tray is). So the pad stays
 *    as thick as a title's and holds through the hold (0.94 at the end of
 *    it), and on the kick the rods pull its letters out into long folded
 *    streaks: 0.40 three seconds later, where the push left 0.85.
 *    The dye is never faded: what was the logo stays as colour in the show.
 *
 *  - Or held until the next look (Logo keep, `logoRevealKeep`). What the
 *    owner asked for the client's show (2026-12-23): "I actually only want
 *    the [client's] logo to pop up between songs when I press a button.
 *    It can stay in the current preset, then I hit the next visual when the
 *    next song starts and the logo is swept away in the transition." A
 *    changeover between songs has no length a beat count could know: the
 *    band may take forty seconds or four minutes to plug in. So with Logo
 *    keep on, a press holds the logo on its pad with no count at all, and
 *    the rods go through it the moment the next look starts: a Go's handoff
 *    (a new `handoffRef`, told apart by its start), or the sequencer's
 *    adopt (a new live preset). The pad is what makes the wait free: it
 *    holds the logo against the look's own flow for as long as the look
 *    plays (0.7 or better after a minute on the lab's lively flow, `npm run
 *    logoreveal`), so nothing has to quiet the look while it waits. The
 *    rods start on the transition and not on its next kick: the owner's
 *    words are that the transition sweeps it, and a Go's fade is often a
 *    second or two, shorter than waiting for a kick could promise. A cut
 *    (a preset laid fresh, which clears the plate) ends the reveal with no
 *    rods (`endLogoReveal`, engine/lay.ts): the logo went with the plate,
 *    and rods drawn through the new look would only stir it. A song show's
 *    reveal that names its beats keeps them: the score said how long.
 *
 * Plain functions over one state object the visualizer keeps inside the ink
 * title's run, so the frame loop makes the one call it already made for
 * everything poured as ink (CLAUDE.md, "No ceremony in the frame").
 */
import { dyeAbsorbances } from './dye';
import { inkBox, inkTitleCarrier, inkTitlePad } from './inkTitle';
import { thicknessViscosity } from './turntable';
import { logoRaster, type LogoArt } from './logoMelt';
import { fitLogoBox } from './pourMapBridge';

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
 * The release's rods (logoRevealRods). They move for LOGO_REVEAL_KICK_S,
 * coming up to speed over KICK_IN on the kick and easing off over the last
 * KICK_OUT, and in that time each goes LOGO_REVEAL_TURNS times round a
 * circle of LOGO_REVEAL_LOOP of the logo's height, centred LOGO_REVEAL_ACROSS
 * of the height above or below its middle; each is LOGO_REVEAL_ROD of the
 * height across its radius. Found on the lab's thin gap (`npm run
 * logoreveal`, a test logo whose red disc is half of it), the logo's read
 * three seconds after the kick, the control held on at 0.93:
 *
 *   loops of 0.3 round the middle, 1.25 turns, rods 0.08:   0.85
 *   loops of 0.45, 2 turns, rods 0.15:                       0.67
 *   loops of 0.5 to 0.6 centred 0.4 to 0.5 off the middle:   0.66 to 0.67
 *   loops of 0.8 centred 0.5 off, 2 to 2.5 turns, rods 0.2:  0.46
 *   the same, 3 turns, rods 0.25:                            0.40
 *
 * A loop round the logo's middle only turned its letters round in place
 * (a disc spun about its centre is still a disc); a loop that crosses the
 * logo's edge drags ink out of the logo's shape and back across it, which
 * is the tearing. Four rods did no better than three (0.46 at 2 turns).
 * The red disc of the test logo was the last of it to go: the letters were
 * streaks by 0.6. `strength` is fingerDrag's (the Finger tool's Amount),
 * which mixes the chemistry under the rod and does not change how fast the
 * liquid it touches goes, which is the rod's own speed.
 */
export const LOGO_REVEAL_KICK_S = 2.5;
const KICK_IN = 0.15, KICK_OUT = 0.8;
export const LOGO_REVEAL_TURNS = 3;
export const LOGO_REVEAL_LOOP = 0.8, LOGO_REVEAL_ACROSS = 0.5, LOGO_REVEAL_ROD = 0.25;
const ROD_MIX = 0.05;
/**
 * The wall shows about 0.15 to 0.85 of the plate (PLAN 37x-12b). Keep every
 * rod's loop path strictly inside [VIEW_MIN, VIEW_MAX] (a tiny margin keeps
 * IEEE-754 division/multiplication from stepping past 0.85 by an ULP) and
 * bound the reach height against the laid logo's width (`SPAN_MAX` of bw)
 * so the three rods laid across a square or tall logo stay clear of the rim
 * and of each other.
 */
const VIEW_MIN = 0.15, VIEW_MAX = 0.85, VIEW_PAD = 1e-5, SPAN_MAX = 0.41;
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
  // Fit inside the clamped width and LOGO_BOX_MAX_H via the same box helper `seedPourLogo` calls (PLAN 37x-12e-l),
  // so the dye pad/inks and the sharp mark agree on every shape; wide wordmarks hit the width limit first and land unchanged.
  const { boxSize } = fitLogoBox(art.aspect, width);
  const w = boxSize[0] * n, h = boxSize[1] * n;
  // Drawn by a canvas where there is one, sampled from the logo's pixels where there is not (the Mac app's helper, PLAN 37x-12e).
  const px = logoRaster(art, w, h, n, angle);
  if (!px) return { inks: [], union, box: [0, 0, 0, 0] };
  // Bin 0 the neutrals, 1..6 the hues; each with its mask and its colour summed by coverage.
  const masks: Float32Array[] = [], sums: number[][] = [];
  for (let b = 0; b < 7; b++) { masks.push(new Float32Array(n * n)); sums.push([0, 0, 0, 0]); }
  for (let j = 0; j < n; j++) {
    // A canvas counts its rows down and the plate up: turned over, so the logo reads upright on the wall.
    const src = (n - 1 - j) * n * 4, dst = j * n;
    for (let i = 0; i < n; i++) {
      const o = src + i * 4, a = px[o + 3] / 255;
      if (a < 0.02) continue;
      // The picture's colour is not multiplied by its alpha; 0..1.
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

/** One rod this step: where it is (cells of the L-cell plate), its radius in cells, and how far it moved this step. */
export interface RevealRod { x: number; y: number; r: number; mx: number; my: number }

/**
 * The rods over a step of `seconds`, `since` seconds after the release
 * began: three, across the logo, each drawn round a circle of
 * LOGO_REVEAL_LOOP of the logo's bounded reach, the outer two centred above
 * its middle and the middle one below it and turning against them, so that
 * between two neighbours the liquid is sheared in one direction on both
 * sides and a letter caught there is pulled out into a filament. Their
 * speed comes up hard on the kick and eases off at the end (smoothsteps of
 * the angle's rate), so there is no jolt but the first.
 *
 * Why `reach` is bounded (PLAN 37x-12b): a square or tall logo is laid at
 * the same width as a 2:1 one, so its height `bh` is much larger and
 * un-clamped loops of 1.3 * bh reach past the wall's 0.15..0.85 view and
 * off the plate (for 1:1 in the lab, [-0.03..1.03, -0.09..1.13], flushing
 * 99.9% of the poured dye off the rim). Bounding `reach` against the wall's
 * view alone still let the outer two rods (`k=0, 2`) on a 1:1 logo
 * overlap within two cells (`minGap = -0.0905`) and spike the Courant
 * number to 1e30, losing 99.8% of the dye. Bounding `reach` by the view in
 * both axes and `SPAN_MAX` (0.41) of `bw` leaves the 2:1 test logo unchanged
 * (0.41 * 0.496 = 0.203 > 0.195) and holds 1:1 inside [0.20..0.80,
 * 0.28..0.76], reading 0.984 -> 0.952 -> 0.390 (control 0.928) with 0.954
 * of the dye kept. Empty once they have stopped.
 */
export function logoRevealRods(seconds: number, since: number, box: readonly number[], L: number): RevealRod[] {
  if (!(seconds > 0) || since >= LOGO_REVEAL_KICK_S || box.length < 4 || !(box[2] > box[0])) return [];
  const ease = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
  // The angle's rate, shaped; its integral by the midpoint over a few slices of the step, normalised so the whole release turns LOGO_REVEAL_TURNS.
  const rate = (t: number) => ease(t / KICK_IN) * ease((LOGO_REVEAL_KICK_S - t) / KICK_OUT);
  const integral = (a: number, b: number) => { let s = 0; const k = 8, h = (b - a) / k; for (let i = 0; i < k; i++) s += rate(a + (i + 0.5) * h) * h; return s; };
  const whole = integral(0, LOGO_REVEAL_KICK_S);
  const t1 = Math.min(LOGO_REVEAL_KICK_S, since + seconds);
  const a0 = 2 * Math.PI * LOGO_REVEAL_TURNS * integral(0, Math.max(0, since)) / whole;
  const a1 = 2 * Math.PI * LOGO_REVEAL_TURNS * integral(0, t1) / whole;
  const bw = (box[2] - box[0]) * L, bh = (box[3] - box[1]) * L;
  const mx = (box[0] + box[2]) / 2 * L, my = (box[1] + box[3]) / 2 * L;
  const lo = (VIEW_MIN + VIEW_PAD) * L, hi = (VIEW_MAX - VIEW_PAD) * L;
  const maxReachY = Math.max(0, Math.min(my - lo, hi - my)) / (LOGO_REVEAL_ACROSS + LOGO_REVEAL_LOOP);
  const maxReachX = Math.max(0, Math.min(mx - bw / 3 - lo, hi - (mx + bw / 3))) / LOGO_REVEAL_LOOP;
  const reach = Math.min(bh, maxReachY, maxReachX, SPAN_MAX * bw);
  const rho = LOGO_REVEAL_LOOP * reach, r = Math.max(2, LOGO_REVEAL_ROD * reach);
  const rods: RevealRod[] = [];
  for (let k = 0; k < 3; k++) {
    const f = (k + 0.5) / 3 - 0.5, sign = k % 2 ? -1 : 1;
    // Each starts at its own angle, a third of a turn round from the last, so they are not in step.
    const th0 = (2 * Math.PI * k) / 3;
    const cx = mx + f * bw, cy = my + sign * LOGO_REVEAL_ACROSS * reach;
    const p0 = [cx + rho * Math.cos(th0 + sign * a0), cy + rho * Math.sin(th0 + sign * a0)];
    const p1 = [cx + rho * Math.cos(th0 + sign * a1), cy + rho * Math.sin(th0 + sign * a1)];
    rods.push({ x: p1[0], y: p1[1], r, mx: p1[0] - p0[0], my: p1[1] - p0[1] });
  }
  return rods;
}

/** What of a plate the reveal needs: the ink title's face (InkTitleTarget), the parts it uses. */
export interface RevealTarget {
  size: number;
  gpu: {
    readonly N: number;
    readonly thinGapLive?: boolean;
    pourInk?(mask: Float32Array, n: number, rgb: readonly number[], density: number, carrier?: { share: number; lnNu: number; index: number; mask?: Float32Array; shearIndex?: number }): boolean;
  } | null;
  addDensity(x: number, y: number, amount: number, r?: number, g?: number, b?: number): void;
  addVelocity(x: number, y: number, vx: number, vy: number): void;
  /** A solid drawn through the layer (sim/fluidSimulation.ts): `radius` in the 128-cell units the tools take, `moved` its stroke this step in cells. */
  fingerDrag?(x: number, y: number, radius: number, strength: number, dx: number, dy: number, phase?: boolean, moved?: { x: number; y: number }): void;
}

/** The beat as the frame loop has it: the clock's period (ms, 0 while unknown) and whether a kick lands this step. */
export interface RevealBeat { periodMs: number; kick: boolean }

/**
 * Which look is playing, as the frame loop has it, for a reveal kept until
 * the next one: the live preset's id, and the start (show clock, ms) of the
 * handoff running, null when none is. A Go hands over with a new handoff, so
 * its start is what changes even when the next look shares the preset id
 * (a user's looks often do); the sequencer's adopt changes the id. A handoff
 * that was already running at the pour, or that ends while the logo is
 * held, is not a new look (see `nextLook`).
 */
export interface RevealLook { id: string; turn: number | null }

/** Whether `now` is a look begun after `then`, the look at the pour. */
export const nextLook = (then: RevealLook, now: RevealLook): boolean =>
  now.id !== then.id || (now.turn !== null && now.turn !== then.turn);

export interface LogoRevealRun {
  /** A reveal asked for and not yet poured: the picture, the hold in beats, and whether it is kept until the next look instead. */
  pending: { art: LogoArt; beats: number; keep: boolean } | null;
  /** Where it lies on the plate while it is held or let go; null when no reveal is on. */
  box: number[] | null;
  /** 'hold' until the beats have passed and a kick comes, then 'kick' for the push. */
  phase: 'hold' | 'kick' | null;
  /** The hold's length in seconds (set at the pour, from the clock then), and seconds into the current phase. */
  hold: number;
  since: number;
  /** The look playing at the pour, for a reveal kept until the next one; null for a hold of beats. */
  kept: RevealLook | null;
}

export const newLogoRevealRun = (): LogoRevealRun => ({ pending: null, box: null, phase: null, hold: 0, since: 0, kept: null });

/**
 * Ask for a reveal of `art`, held `beats` beats, or with `keep` until the
 * next look starts: poured at the plate's next step. A new one replaces one
 * being held.
 */
export function queueLogoReveal(run: LogoRevealRun, art: LogoArt, beats = LOGO_REVEAL_BEATS, keep = false): void {
  const b = Number.isFinite(beats) ? Math.min(LOGO_REVEAL_BEATS_MAX, Math.max(LOGO_REVEAL_BEATS_MIN, Math.round(beats))) : LOGO_REVEAL_BEATS;
  run.pending = { art, beats: b, keep };
}

/**
 * The plate was laid fresh (a cut, engine/lay.ts), which clears it: a logo
 * held or being let go went with it, so the reveal ends here, with no rods
 * drawn through the new look. One asked for and not yet poured is left: it
 * pours onto the new look at the next step, as asked.
 */
export function endLogoReveal(run: LogoRevealRun | undefined): void {
  if (!run) return;
  run.phase = null;
  run.box = null;
  run.kept = null;
}

/**
 * One step of the plate (`seconds` long). A reveal waiting is poured; a
 * reveal held counts its beats and waits for a kick; a reveal let go gets
 * the rods' stroke for this step. Nothing at all when none is asked for or
 * on the plate. `gapThickness` is the plate's Thickness (the pad's ink is
 * made up thicker than it), `angle` the plate's own turn, `look` the look
 * playing (a kept reveal lets go when it changes; none, and a kept reveal
 * waits).
 */
export function stepLogoReveal(run: LogoRevealRun, fluid: RevealTarget | null | undefined, gapThickness: number, seconds: number, angle: number, beat: RevealBeat, look?: RevealLook): void {
  if (!fluid || (!run.pending && !run.phase)) return;
  const L = fluid.size;
  if (run.pending) {
    const { art, beats, keep } = run.pending;
    run.pending = null;
    const gpu = fluid.gpu;
    const n = gpu?.pourInk ? gpu.N : L;
    const { inks, union, box } = logoRevealInks(art, LOGO_REVEAL_WIDTH, n, angle);
    if (!inks.length || box[2] <= box[0]) return;
    // The pad goes in with the first ink only, under the whole logo: one thick liquid, every colour in it.
    const carrier = gpu?.pourInk && gpu.thinGapLive ? inkTitleCarrier(thicknessViscosity(gapThickness), inkTitlePad(union, n, box)) : undefined;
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
    run.kept = keep ? { id: look?.id ?? '', turn: look?.turn ?? null } : null;
    run.hold = beats * (beat.periodMs > 0 ? beat.periodMs / 1000 : LOGO_REVEAL_FALLBACK_BEAT_S);
    // The pour's own step counts as held: a hold of two seconds lets go on the kick at two seconds, not the one after.
    run.since = seconds;
    return;
  }
  run.since += seconds;
  if (run.phase === 'hold' && run.kept) {
    // Kept: no count, no kick. The next look's start is the release, at once, so the rods sweep it in the transition.
    if (look && nextLook(run.kept, look)) { run.phase = 'kick'; run.since = 0; run.kept = null; }
    return;
  }
  if (run.phase === 'hold') {
    // Let go on the first kick after the beats have passed, or a beat later without one: the release lands on the music.
    const late = run.since >= run.hold + (beat.periodMs > 0 ? beat.periodMs / 1000 : LOGO_REVEAL_FALLBACK_BEAT_S);
    if (run.since >= run.hold && (beat.kick || late)) { run.phase = 'kick'; run.since = 0; }
    return;
  }
  const rods = logoRevealRods(seconds, run.since - seconds, run.box!, L);
  if (!rods.length) { run.phase = null; run.box = null; return; }
  // The tools' radii are in cells of a 128-cell plate (GRID_SCALE, sim/constants.ts).
  for (const rod of rods) if (rod.mx || rod.my) fluid.fingerDrag?.(rod.x, rod.y, rod.r * 128 / L, ROD_MIX, rod.mx, rod.my, true, { x: rod.mx, y: rod.my });
}

/*
  The ask, from any of the ways in: the desk's Reveal button, the phone's, a
  MIDI pad taught it, the remote's, or a song show's action. A press is a
  moment, not a setting (as Fire Rings, lib/ringsFire.ts): never saved with a
  look, a take or a song. `beats` is the song show's when it names one; a
  press holds for the Logo hold setting.
*/
let asked: { beats?: number } | null = null;

/*
  Where a press goes when the plate is not in this realm (PLAN 37x-12e). The
  ask above is module state, and module state stops at a realm's edge: with
  the engine in a web worker, or in the Mac app's helper (another process),
  the page's `asked` was set by every one of the five ways in and read by
  nobody, because the frame that takes it (`takeLogoReveal`, engine/frame/
  step.ts) ran against the worker's own copy of this module, where nothing
  had been asked. That was the first of the three reasons Reveal logo did
  nothing in the native app (the owner, 2026-12-23): the press never left
  the page.

  So the page's half of a plate that runs elsewhere (components/
  plateWorker.ts) registers a carrier while its thread is open, and a press
  made while one is registered is handed to it instead of being kept here:
  the carrier sends the engine's `logoReveal` command, whose one case
  (engine/workerHost.ts) calls this same `askLogoReveal` in the engine's
  realm, where no carrier is registered and the ask lands in the `asked`
  its frame reads. One door for every caller, as before: the desk, the
  phone, the remote, a pad and a song show are not touched and need not know
  where the plate runs.

  Carried and not kept as well, on purpose. A press kept here with no engine
  on the page to take it would wait, and reveal the logo unasked the moment
  a plate came back to the page (an engine swapped in place, 13-native-6b-14i),
  minutes after the press. Every registered carrier gets the press: a show
  plate and a draft plate that both run elsewhere both hold the logo, and
  the one with none loaded lets the ask go, as its frame always has.
*/
const carriers = new Set<(beats?: number) => void>();

/** Hand every press from now on to a plate that runs in another realm; gives back what ends that. */
export function carryLogoReveal(carry: (beats?: number) => void): () => void {
  carriers.add(carry);
  return () => { carriers.delete(carry); };
}

/** Reveal the loaded logo at the next frame, held `beats` beats (the setting's when left out). */
export function askLogoReveal(beats?: number): void {
  if (carriers.size) { for (const carry of carriers) carry(beats); return; }
  asked = beats === undefined ? {} : { beats };
}

/** The reveal asked since the last frame took one; taking it clears it. */
export function takeLogoReveal(): { beats?: number } | null {
  const was = asked;
  asked = null;
  return was;
}
