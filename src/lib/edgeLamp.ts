/**
 * Edge lamps: the dish lit from its sides instead of from below (PLAN 62-4).
 *
 * What was asked: "black drops and bubbles lit from the side, so only their
 * rims show; a drum sends one ring of light round one rim". This is the dark
 * room's own way to light glass: a photographer who wants a clear bottle to be
 * a bright outline on black hides the lamp from the lens and lets it reach the
 * glass from the side. Flat glass and level liquid pass the light straight on,
 * past the lens, and are black. Only where a surface is steep is the light bent
 * far enough to come into the lens, and the steep places are the rims.
 *
 * ## The lamps
 *
 * Three lamps stand low round the dish, just outside its wall, and they stand
 * in the room: the dish turns under them, so a drop carried round by the turn
 * is lit on one side and then on the other. Cyan, violet and amber, far enough
 * apart in hue that a rim with a lamp on each side reads as two colours and
 * not as a mix. gpu/wgsl/plateEdgeLight.ts works out what each one shows.
 *
 * ## The song
 *
 * Each lamp belongs to a part of the song: the bass, the voice, the treble. A
 * lamp walks round the dish slowly by itself, once in a minute and a half or
 * so, and faster while its part plays, so the lit side of every rim creeps
 * round with the music. And the three share one amount of light: a part that
 * comes forward takes it from the other two. So the colour of the rims follows
 * the song while the picture as a whole keeps its brightness, because in a
 * dark room a picture that brightens with the beat is a strobe.
 *
 * ## The drum
 *
 * A drum is a hand with a small torch: it picks one bubble or drop and swings
 * the torch once round it, in less than half a second. The torch is a lamp like
 * the others, close in and hooded so it lights that one rim and little else.
 * What is seen is a bright arc running once round one rim, and it is the
 * lamp's light and not a wave drawn in the liquid. The kick has one torch and
 * the snare the other, so one can still be going round as the next begins,
 * they swing opposite ways, and each goes to a new place every time.
 *
 * Everything is one plain object walked in place, with its own dice, so a
 * render of a song is the same twice. Nothing is made per frame.
 */
import { plateToFrame, type FireView } from './fireLamp.ts';

/** The lamps round the dish, and the torches a drum swings: the kick's and the snare's. */
export const EDGE_LAMPS = 3, EDGE_TORCHES = 2, EDGE_LIGHTS = EDGE_LAMPS + EDGE_TORCHES;
/** The dial's top: twice the light. */
export const EDGE_LAMP_MAX = 2;

/** How far from the dish's middle a lamp stands, and how high over the liquid, in plate widths. */
export const LAMP_OUT = 0.62, LAMP_UP = 0.42;
/**
 * Each lamp: its colour (linear, and all three about as bright to the eye as
 * the blue allows), where it starts, how fast it walks by itself and how much
 * its own part adds, radians a second. The voice's goes the other way round.
 */
const LAMPS = [
  { rgb: [0.06, 0.88, 1.00], from: 2.2, idle: 0.07, push: 0.42 },
  { rgb: [0.85, 0.08, 0.78], from: 4.5, idle: -0.05, push: -0.36 },
  { rgb: [1.00, 0.44, 0.06], from: 0.3, idle: 0.06, push: 0.30 },
] as const;
/**
 * How bright the lamps are, against ones that just light a steep wall to white.
 * Half, because at full a wall that sees a lamp squarely and one that sees it
 * at a slant both sat at the top of the shoulder and every rim was a flat band
 * of one tone. At half the band keeps its shape and its colour, a dish of drops
 * and bubbles reads 4.3% of white where it read 6.0%, and a torch going past
 * stands out from it. Edge Lamps at 2 is the full light.
 */
const LAMP_LIGHT = 0.5;
/** The kick's torch, a warm white, and the snare's, a cool one. */
const TORCHES = [[1.00, 0.80, 0.52], [0.66, 0.90, 1.00]] as const;

/** Seconds a part's own level is smoothed over, up and down: slower than a beat's edge, so no lamp blinks. */
const PART_UP_S = 0.5, PART_DOWN_S = 1.2;
/** What each lamp has with its part silent, against a part at full. */
const REST_SHARE = 0.4;
/** One turn of a torch, its catching and its going out, seconds. */
export const TURN_S = 0.42;
const CATCH_S = 0.05, OUT_S = 0.12;
/** How far off the rim a torch is held, and the least height it is held at, plate widths. */
const TORCH_OFF = 0.012, TORCH_UP = 0.03;
/** The smallest rim worth a torch (plate widths), the largest that counts for more, and how near the last place is the same place (over the zoom). */
const LEAST_R = 0.004, MOST_R = 0.03, NEW_PLACE = 0.07;
/** A torch goes only where the frame shows it, this far in from its edge (share of the frame). */
const IN_FRAME = 0.06;

/** What the lamps hear, each 0 to 1 as `levels01` (lib/soundLevels.ts) gives them. */
export interface EdgeSound { bass: number; mid: number; treble: number }
/** Something with a rim: a bubble or a drop, its place and radius in the solver's cells. */
export interface Rim { x: number; y: number; r: number }

export interface EdgeLamp {
  /** For the shader, four numbers a light: where it stands (plate widths, 0 to 1 over the dish), how high, and 1 for a hooded torch. */
  at: Float32Array;
  /** And its light, linear rgb, and nothing. */
  light: Float32Array;
  /** Where each lamp is round the dish, radians in the room. */
  angle: Float32Array;
  parts: Float32Array;
  /** Each torch: seconds since its drum (below 0 with none), how hard the drum was, which way it goes and from where. */
  since: Float32Array; hard: Float32Array; way: Float32Array; from: Float32Array;
  /** The rim each is on, followed as it drifts, and where it last was in plate widths. */
  on: (Rim | null)[];
  rim: Float32Array;
  dice: number;
  view: FireView;
}

export function edgeLamp(): EdgeLamp {
  const e: EdgeLamp = {
    at: new Float32Array(EDGE_LIGHTS * 4), light: new Float32Array(EDGE_LIGHTS * 4),
    angle: new Float32Array(EDGE_LAMPS), parts: new Float32Array(EDGE_LAMPS),
    since: new Float32Array(EDGE_TORCHES), hard: new Float32Array(EDGE_TORCHES), way: new Float32Array(EDGE_TORCHES), from: new Float32Array(EDGE_TORCHES),
    on: [null, null], rim: new Float32Array(EDGE_TORCHES * 3),
    dice: 1, view: { cx: 0.5, cy: 0.5, zoom: 1, turn: 0, w: 16, h: 9 },
  };
  layEdge(e);
  return e;
}

/** The lamps as they are first set out, no torch lit and the dice at their start. What a render of a song begins from. */
export function layEdge(e: EdgeLamp): void {
  e.dice = 48271;
  e.parts.fill(0); e.light.fill(0); e.at.fill(0); e.hard.fill(0); e.rim.fill(-1); e.since.fill(-1); e.from.fill(0);
  e.on[0] = e.on[1] = null;
  for (let i = 0; i < EDGE_LAMPS; i++) e.angle[i] = LAMPS[i].from;
  for (let j = 0; j < EDGE_TORCHES; j++) e.way[j] = j ? -1 : 1;
  stepEdge(e, 0, null, 192);
}

const ease = (now: number, to: number, dt: number, s: number): number => now + (to - now) * (1 - Math.exp(-dt / s));
const roll = (e: EdgeLamp): number => { e.dice = (e.dice * 16807) % 2147483647; return e.dice / 2147483647; };

const spot = new Float64Array(2);
/**
 * The best rim for torch `j` among `rims`, against the best so far: a wide one
 * more often than a small, where a torch last was only with nowhere else to go,
 * and the one the other torch is on last of all. Refusing those places outright
 * left a dish of one bubble dark from its second drum on, and a closeup, whose
 * whole frame is a few of them wide, from its third.
 */
function consider(e: EdgeLamp, rims: readonly Rim[], size: number, best: number, j: number): number {
  const near = NEW_PLACE / Math.max(1, e.view.zoom);
  for (let i = 0; i < rims.length; i++) {
    const b = rims[i], r = b.r / size, x = b.x / size, y = b.y / size;
    if (!(r > LEAST_R)) continue;
    plateToFrame(e.view, x, y, spot);
    if (spot[0] < IN_FRAME || spot[0] > 1 - IN_FRAME || spot[1] < IN_FRAME || spot[1] > 1 - IN_FRAME) continue;
    let stale = false;
    for (let k = 0; k < EDGE_TORCHES; k++) {
      const dx = x - e.rim[k * 3], dy = y - e.rim[k * 3 + 1];
      if (dx * dx + dy * dy < near * near) stale = true;
    }
    // By the root of its width: by the width itself the few widest rims took nearly every drum, 7 of 24 in a verse.
    const score = Math.sqrt(Math.min(r, MOST_R)) * (0.2 + roll(e)) * (e.on[1 - j] === b ? 1e-6 : stale ? 1e-3 : 1);
    if (score > best) { best = score; e.on[j] = b; }
  }
  return best;
}

/**
 * A drum: torch `j` (0 the kick's, 1 the snare's) goes once round one of the
 * rims in the frame, `hard` 0 to 1. With nothing on the dish that has a rim it
 * stays dark. True when it was lit.
 */
export function swingTorch(e: EdgeLamp, j: number, hard: number, bubbles: readonly Rim[], beads: readonly Rim[], size: number): boolean {
  if (!(hard > 0.02)) return false;
  const was = e.on[j];
  e.on[j] = null;
  if (consider(e, beads, size, consider(e, bubbles, size, 0, j), j) <= 0) { e.on[j] = was; return false; }
  e.since[j] = 0;
  e.hard[j] = 0.45 + 0.55 * Math.min(1, hard);
  e.from[j] = 2 * Math.PI * roll(e);
  return true;
}

/** Both torches put down where they are, for a dial at 0: one left half round its rim would finish the turn when the dial came back, with no drum. */
export function dropTorches(e: EdgeLamp): void {
  e.since.fill(-1); e.on[0] = e.on[1] = null;
}

/** One frame of the lamps: `dt` its real seconds, the sound (null with none), and the solver's cells a side, which a rim's place is in. */
export function stepEdge(e: EdgeLamp, dt: number, sound: EdgeSound | null, size: number): void {
  dt = Math.min(0.25, Math.max(0, dt));
  let all = 0;
  for (let i = 0; i < EDGE_LAMPS; i++) {
    const own = sound ? (i === 0 ? sound.bass : i === 1 ? sound.mid : sound.treble) : 0;
    e.parts[i] = ease(e.parts[i], own, dt, own > e.parts[i] ? PART_UP_S : PART_DOWN_S);
    all += REST_SHARE + e.parts[i];
  }
  const c = Math.cos(-e.view.turn), s = Math.sin(-e.view.turn);
  // What a lamp must give for the middle of the dish to be lit at 1 between the three of them.
  const reach = 1 + (LAMP_OUT * LAMP_OUT) / (LAMP_UP * LAMP_UP);
  for (let i = 0; i < EDGE_LAMPS; i++) {
    const L = LAMPS[i], o = i * 4;
    e.angle[i] = (e.angle[i] + (L.idle + L.push * e.parts[i]) * dt) % (2 * Math.PI);
    const x = LAMP_OUT * Math.cos(e.angle[i]), y = LAMP_OUT * Math.sin(e.angle[i]);
    e.at[o] = 0.5 + c * x - s * y; e.at[o + 1] = 0.5 + s * x + c * y; e.at[o + 2] = LAMP_UP; e.at[o + 3] = 0;
    const share = EDGE_LAMPS * (REST_SHARE + e.parts[i]) / all;
    for (let k = 0; k < 3; k++) e.light[o + k] = LAMP_LIGHT * L.rgb[k] * share * reach;
  }
  for (let j = 0; j < EDGE_TORCHES; j++) {
    const o = (EDGE_LAMPS + j) * 4, on = e.on[j];
    if (e.since[j] < 0 || !on) { e.light[o] = e.light[o + 1] = e.light[o + 2] = 0; continue; }
    e.since[j] += dt;
    const t = e.since[j];
    const lit = e.hard[j] * (1 - Math.exp(-t / CATCH_S)) * (t > TURN_S ? Math.exp(-(t - TURN_S) / OUT_S) : 1);
    if (t > TURN_S && lit < 0.01) { e.since[j] = -1; e.on[j] = null; e.light[o] = e.light[o + 1] = e.light[o + 2] = 0; continue; }
    // A bubble that burst under the torch leaves it on the place it was.
    if (on.r > 0) { e.rim[j * 3] = on.x / size; e.rim[j * 3 + 1] = on.y / size; e.rim[j * 3 + 2] = on.r / size; }
    const R = e.rim[j * 3 + 2], a = e.from[j] + e.way[j] * 2 * Math.PI * Math.min(1.25, t / TURN_S);
    e.at[o] = e.rim[j * 3] + (R + TORCH_OFF) * Math.cos(a);
    e.at[o + 1] = e.rim[j * 3 + 1] + (R + TORCH_OFF) * Math.sin(a);
    e.at[o + 2] = Math.max(TORCH_UP, R); e.at[o + 3] = 1;
    for (let k = 0; k < 3; k++) e.light[o + k] = 1.6 * TORCHES[j][k] * lit;
  }
}

let resting: EdgeLamp | null = null;
/** The lamps where they are first set out, for a picture drawn with no show behind it (a still, the lab). */
export function restingEdge(): EdgeLamp { return (resting ??= edgeLamp()); }
