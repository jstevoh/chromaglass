/**
 * A fire under the dish: the plate lit by flames and embers instead of the
 * projector's bulb (PLAN 62-2).
 *
 * What was asked (the owner, 2026-12-27, about the Embers look): "imagine a
 * fireplace or candle. Let's add some low frequency lighting changes that
 * tracks the music". So the light has to do two things at two speeds. Over
 * seconds it rises and sinks with the song, as a fire does when it is fed or
 * left; and on top of that it flickers a little all the time, as a flame does
 * by itself. What it must never do is flash: a drum that brightened the whole
 * picture would be a strobe in a dark room.
 *
 * ## The fire
 *
 * Three flames stand under the glass, a hearth and two smaller ones, wandering
 * slowly. Each number below is a fire's own:
 *
 *   - **Puffing.** A flame is not steady: hot gas rolls up its sides in rings
 *     and it swells and pinches as each goes by, at 1.5 / sqrt(D) times a
 *     second for a base D metres wide (Cetegen and Ahmed 1993; it holds from a
 *     candle to a tank fire). Two metres is 1.06 a second, 1.3 of them 1.3, 0.85
 *     of one 1.6. All far under the ten a second where a flicker is worst to
 *     look at, and each fire at its own rate, so they never beat together.
 *   - **Wander.** The air it draws pushes it about with no rhythm at all: noise
 *     that forgets itself in 1.4 s, about one puff of the hearth, on the
 *     brightness, on the lean and on the puffing's own rate.
 *   - **Height.** A flame's height goes as its power to the 2/5 (Heskestad),
 *     so a fire fed ten times over is two and a half times as tall. A taller
 *     flame lights a wider patch.
 *   - **Colour.** What glows in a wood fire is soot and charcoal, near
 *     blackbodies: about 1650 K in the embers and 2200 K in a well fed flame.
 *     Wien's law gives each of red, green and blue its fall from one to the
 *     other, so a sinking fire goes from orange to deep red and loses its light
 *     as it cools, and nothing here picks a colour for it.
 *   - **Its light on the glass.** A small source at a height h under a flat
 *     sheet lights it by 1 / (1 + d^2/h^2)^2 at a distance d (the square law
 *     and the slant twice over). `h` is what is called the reach.
 *
 * ## The song
 *
 * How hard the song is playing is the loudness, the bass, the voice and the
 * treble together, smoothed over two seconds: longer than a beat, shorter than
 * a phrase. Records are mastered to one loudness and rooms are not, so the
 * number by itself says little; it is compared with this song's own usual and
 * how far it usually strays from that, both learned as it plays. A verse sits
 * near the middle, a chorus above it and a breakdown below, whatever the
 * record. The hearth takes a little of the bass itself, the second fire the
 * voice and the third the treble, each over half a second or so. A fire grows
 * in 2.4 s and dies back in 4.8: it catches faster than it burns down.
 *
 * ## Why these are big fires
 *
 * The first ones were a hearth's, half a metre and less, puffing 2.1 to 3.3
 * times a second, with coals that lit in a tenth of a second and were gone in
 * half a one. Seen on film in the dark the look was "very fast" (the owner,
 * 2027-01-02). A fire is slowed by making it bigger and by nothing else, since
 * its puffing goes as 1 / sqrt(D): four times the base is half the rate. So
 * the same law now runs for a bonfire seen from further off, as large in the
 * picture as the hearth was, and its coals are logs: a thing twice as thick
 * takes four times as long to warm or to cool.
 *
 * With nothing playing the fire does not go out. It burns low, as one left
 * alone does, with its own small flicker.
 *
 * ## The breath
 *
 * A drum is a puff of air on the embers (lib/areaBreath.ts blows it, and the
 * liquid slides away from it). Air on charcoal feeds it: the coal under the
 * puff brightens in a quarter of a second and has cooled in two or three. The
 * same air presses the flames near it down and leans them away. So a beat is
 * light at one place, somewhere else each time, while the fires dip a little.
 * A coal still glowing is left to cool where it is. With both of them alight a
 * puff falls on ash and wakes nothing, so a busy drummer gets a coal every
 * second or two and not one a beat, and no light is ever snatched from one
 * place to the next.
 *
 * Everything is one plain object walked in place, with its own dice, so a
 * render of a song is the same twice. Nothing is made per frame.
 */
import { hypot } from './hypot.ts';

/** Flames, then the coals a puff can wake: two, so a snare's is still dying while the kick's catches. */
export const FIRE_FLAMES = 3, FIRE_COALS = 2, FIRE_LIGHTS = FIRE_FLAMES + FIRE_COALS;
/** The dials' tops: twice the fuel, and twice a real fire's flicker. */
export const FIRE_LAMP_MAX = 2, FIRE_FLICKER_MAX = 2;
/** Black Water's: twice the ink that already lets one part in a hundred through. */
export const INK_WATER_MAX = 2;

/** Embers and a well fed flame, kelvin. */
export const COAL_K = 1650, FLAME_K = 2200;
/** A full flame's light on the glass over it, linear sRGB, the plate's white lamp being 1. */
export const FLAME_LIGHT = [3, 0.876, 0.075] as const;
/** hc/k over the three primaries' wavelengths (610, 550, 465 nm), kelvin. */
const WIEN = [14388 / 0.61, 14388 / 0.55, 14388 / 0.465] as const;

/** How low the fire burns with nothing playing, as a share of its range. */
export const RESTING_BURN = 0.3;
/** Seconds the song's force is smoothed over, and a fire's rise and fall. */
const FORCE_S = 2, RISE_S = 2.4, FALL_S = 4.8, PART_UP_S = 0.9, PART_DOWN_S = 1.8;
/** The longest the song's usual is averaged over, and the least. */
const USUAL_S = 40, USUAL_MIN_S = 0.5;
/** The room's air on a flame forgets itself in this long. */
const WANDER_S = 1.4;
/** A coal's rise under a puff, and its fall after. */
const COAL_UP_S = 0.22, COAL_DOWN_S = 0.9;
/** A coal still glowing harder than this is not taken to another place. */
const COAL_SPENT = 0.12;
/** A puff's own fall on the flames near it, and how quickly they answer. */
const GUST_S = 0.22, BENT_S = 0.08;
/** A puff this far (short sides of the frame) from the last is another place, and wakes the other coal. */
const NEW_PLACE = 0.08;

/** Each flame: its base in metres, its height over the glass (short sides of the frame), and its slow walk: middle, travel (shares of the frame) and rates (rad/s). */
const FLAMES = [
  { base: 2.0, reach: 0.34, x: -0.06, y: -0.04, wx: 0.22, wy: 0.16, rx: 0.043, ry: 0.057, ph: 0.6 },
  { base: 1.3, reach: 0.21, x: 0.20, y: 0.12, wx: 0.17, wy: 0.17, rx: -0.061, ry: 0.049, ph: 2.9 },
  { base: 0.85, reach: 0.17, x: -0.24, y: 0.14, wx: 0.13, wy: 0.20, rx: 0.071, ry: -0.053, ph: 4.4 },
] as const;
/** A flame's puffs a second (Cetegen and Ahmed 1993). */
export const puffRate = (metres: number): number => 1.5 / Math.sqrt(metres);

/** What the fire hears: each 0 to 1, as `levels01` (lib/soundLevels.ts) gives them. */
export interface FireSound { bass: number; mid: number; treble: number; energy: number }
/** How the frame sees the plate: the camera, the dish's turn and the canvas. */
export interface FireView { cx: number; cy: number; zoom: number; turn: number; w: number; h: number }

export interface FireLamp {
  /** For the shader, four numbers a light: where it is in the frame (0 to 1, as the plate's `uv`), its reach in short sides, and nothing. */
  at: Float32Array;
  /** And its light, linear rgb, and nothing. */
  light: Float32Array;
  /** How hard each flame burns now, flicker and all, 0 to about 1.2. */
  heat: Float32Array;
  t: number;
  force: number; usual: number; stray: number; heard: number;
  /** The song's own height of fire, 0 to 1. */
  burn: number;
  parts: Float32Array;
  slow: Float32Array; wander: Float32Array; puff: Float32Array;
  /** The puff blowing on the flames: how hard, how far they are pressed, from where and which way (the frame's). */
  gust: number; bent: number; gx: number; gy: number; gdx: number; gdy: number;
  coal: Float32Array; coalAsk: Float32Array; next: number;
  /** Whether the puff blowing now has a coal under it. */
  feeds: boolean;
  dice: number;
  view: FireView;
}

export function fireLamp(): FireLamp {
  const f: FireLamp = {
    at: new Float32Array(FIRE_LIGHTS * 4), light: new Float32Array(FIRE_LIGHTS * 4), heat: new Float32Array(FIRE_FLAMES),
    t: 0, force: 0, usual: 0, stray: 0, heard: 0, burn: RESTING_BURN,
    parts: new Float32Array(FIRE_FLAMES), slow: new Float32Array(FIRE_FLAMES), wander: new Float32Array(FIRE_FLAMES), puff: new Float32Array(FIRE_FLAMES),
    gust: 0, bent: 0, gx: 0.5, gy: 0.5, gdx: 1, gdy: 0,
    coal: new Float32Array(FIRE_COALS), coalAsk: new Float32Array(FIRE_COALS), next: 0, feeds: false,
    dice: 1, view: { cx: 0.5, cy: 0.5, zoom: 1, turn: 0, w: 16, h: 9 },
  };
  layFire(f);
  return f;
}

/** The fire as it is made: burning low, its dice at their start. What a render of a song begins from. */
export function layFire(f: FireLamp): void {
  f.t = f.force = f.usual = f.stray = f.heard = f.gust = f.bent = f.next = 0;
  f.burn = RESTING_BURN; f.dice = 48271; f.feeds = false;
  f.parts.fill(0); f.wander.fill(0); f.coal.fill(0); f.coalAsk.fill(0); f.at.fill(0); f.light.fill(0);
  for (let i = 0; i < FIRE_FLAMES; i++) { f.slow[i] = askOf(i, f.burn, 0); f.puff[i] = i * 2.1; }
  stepFire(f, 0, null, 1, 1);
}

/** The small fires stand a little lower than the hearth; each is part the song's and part its own voice's. */
function askOf(i: number, burn: number, part: number): number {
  return i === 0 ? 0.06 + 0.66 * burn + 0.14 * part : 0.10 + 0.38 * burn + 0.34 * part;
}

const ease = (now: number, to: number, dt: number, s: number): number => now + (to - now) * (1 - Math.exp(-dt / s));
const roll = (f: FireLamp): number => { f.dice = (f.dice * 16807) % 2147483647; return f.dice / 2147483647; };
/** A roll with no preferred side and a spread of 1 (three dice are near enough to a bell). */
const bell = (f: FireLamp): number => 2 * (roll(f) + roll(f) + roll(f) - 1.5);

/** What a blackbody at a share of the way from embers to flame gives of a full flame's light, into `out` at `o`. */
export function fireLightAt(share: number, gain: number, out: Float32Array, o: number): void {
  const k = 1 / (COAL_K + (FLAME_K - COAL_K) * Math.max(0, share)) - 1 / FLAME_K;
  for (let c = 0; c < 3; c++) out[o + c] = gain * FLAME_LIGHT[c] * Math.exp(-WIEN[c] * k);
}

/**
 * One frame of the fire: `dt` its real seconds, the sound (null with none),
 * the Firelight dial's fuel over 1 and the Flicker dial.
 */
export function stepFire(f: FireLamp, dt: number, sound: FireSound | null, fuel: number, flicker: number): void {
  dt = Math.min(0.25, Math.max(0, dt));
  f.t += dt;
  const bass = sound?.bass ?? 0, mid = sound?.mid ?? 0, treble = sound?.treble ?? 0;
  f.force = ease(f.force, sound ? 0.3 * sound.energy + 0.35 * bass + 0.2 * mid + 0.15 * treble : 0, dt, FORCE_S);
  /*
    The song's usual, a mean that starts short and lengthens to forty seconds,
    so the first bar is judged by itself and the second chorus by the whole
    song so far. A gap between songs is not a quiet passage: with the force
    gone the count starts again, and the next song is learned from nothing.
  */
  if (f.force < 0.01) f.heard = 0;
  else {
    if (f.heard === 0) { f.usual = f.force; f.stray = 0; }
    f.heard += dt;
    const k = 1 - Math.exp(-dt / Math.max(USUAL_MIN_S, Math.min(USUAL_S, f.heard)));
    f.usual += (f.force - f.usual) * k;
    f.stray += (Math.abs(f.force - f.usual) - f.stray) * k;
  }
  const song = Math.max(0.08, Math.min(1, 0.48 + 0.3 * (f.force - f.usual) / (f.stray + 0.012)));
  const ask = RESTING_BURN + (song - RESTING_BURN) * Math.min(1, f.force / 0.05);
  f.burn = ease(f.burn, ask, dt, ask > f.burn ? RISE_S : FALL_S);

  f.gust *= Math.exp(-dt / GUST_S);
  f.bent = ease(f.bent, Math.min(1, f.gust), dt, BENT_S);
  const { w, h } = f.view, short = Math.min(w, h) || 1, sx = w / short, sy = h / short;
  for (let i = 0; i < FIRE_FLAMES; i++) {
    const F = FLAMES[i], o = i * 4, own = i === 0 ? bass : i === 1 ? mid : treble;
    f.parts[i] = ease(f.parts[i], own, dt, own > f.parts[i] ? PART_UP_S : PART_DOWN_S);
    f.slow[i] = askOf(i, f.burn, f.parts[i]);
    const keep = Math.exp(-dt / WANDER_S);
    if (dt > 0) f.wander[i] = f.wander[i] * keep + Math.sqrt(1 - keep * keep) * bell(f);
    const air = Math.max(-2, Math.min(2, f.wander[i]));
    f.puff[i] = (f.puff[i] + 2 * Math.PI * puffRate(F.base) * (1 + 0.22 * air) * dt) % (2 * Math.PI);
    const roll1 = Math.sin(f.puff[i]), swell = roll1 + 0.35 * Math.sin(2 * f.puff[i]);
    // Livelier the harder its own part plays; an ember with nothing playing barely moves.
    const lively = flicker * (0.4 + 0.6 * f.parts[i]);

    // Where it stands: a slow walk round its own part of the frame, and its lean in the room's air.
    let x = 0.5 + F.x + F.wx * Math.sin(F.rx * f.t + F.ph), y = 0.5 + F.y + F.wy * Math.sin(F.ry * f.t + 1.31 * F.ph);
    const slow = f.slow[i], reach = F.reach * (0.70 + 0.45 * Math.pow(slow, 0.4));
    x += reach * lively * (0.16 * air * 0.5 + 0.05 * roll1) / sx;
    // The puff: pressed down and leaned away, less the further off it lands.
    const px = (x - f.gx) * sx, py = (y - f.gy) * sy;
    const near = f.bent / (1 + (px * px + py * py) / (0.35 * 0.35));
    x += 0.12 * near * f.gdx / sx; y += 0.12 * near * f.gdy / sy;
    f.heat[i] = Math.max(0, slow * (1 - 0.22 * near) + slow * lively * (0.06 * swell + 0.05 * air));
    f.at[o] = x; f.at[o + 1] = y; f.at[o + 2] = reach;
    fireLightAt(f.heat[i], fuel, f.light, o);
  }
  for (let j = 0; j < FIRE_COALS; j++) {
    const o = (FIRE_FLAMES + j) * 4;
    // Fed while the air is on it, and cooling after: the ask falls away and the coal follows it up quickly, down slowly.
    f.coal[j] = f.coalAsk[j] > f.coal[j] ? ease(f.coal[j], f.coalAsk[j], dt, COAL_UP_S) : f.coal[j] * Math.exp(-dt / COAL_DOWN_S);
    f.coalAsk[j] *= Math.exp(-dt / GUST_S);
    if (f.coal[j] < 0.004) { f.coal[j] = 0; f.light[o] = f.light[o + 1] = f.light[o + 2] = 0; continue; }
    fireLightAt(f.coal[j], fuel * Math.min(1, f.coal[j] * 4), f.light, o);
  }
}

/** A place in the frame as a place on the plate (both 0 to 1), into `out`: what `uvToFluid` does in the shader. */
export function frameToPlate(v: FireView, x: number, y: number, out: Float64Array): void {
  const c = Math.cos(-v.turn), s = Math.sin(-v.turn), k = Math.max(v.w, v.h) * 1.5 * v.zoom;
  const px = (x - 0.5) * v.w, py = (y - 0.5) * v.h;
  out[0] = (c * px - s * py) / k + v.cx; out[1] = (s * px + c * py) / k + v.cy;
}

/** And back again. */
export function plateToFrame(v: FireView, x: number, y: number, out: Float64Array): void {
  const c = Math.cos(-v.turn), s = Math.sin(-v.turn), k = Math.max(v.w, v.h) * 1.5 * v.zoom;
  const px = (x - v.cx) * k, py = (y - v.cy) * k;
  out[0] = (c * px + s * py) / v.w + 0.5; out[1] = (-s * px + c * py) / v.h + 0.5;
}

const place = new Float64Array(2);

/**
 * A puff of air on the plate at (x, y), blowing (dx, dy) (the plate's own 0 to
 * 1), `share` of a firm breath's drag: called every step it blows. The coal
 * under it wakes, and the flames near it bend.
 */
export function windOnFire(f: FireLamp, x: number, y: number, dx: number, dy: number, share: number): void {
  if (!(share > 0)) return;
  const v = f.view, short = Math.min(v.w, v.h) || 1;
  plateToFrame(v, x, y, place);
  const u = place[0], w = place[1];
  if (hypot((u - f.gx) * v.w, (w - f.gy) * v.h) / short > NEW_PLACE || f.gust < 0.02) {
    const next = (f.next + 1) % FIRE_COALS;
    f.feeds = f.coal[next] < COAL_SPENT;
    if (f.feeds) {
      const o = (FIRE_FLAMES + next) * 4;
      f.next = next;
      f.at[o] = u; f.at[o + 1] = w; f.at[o + 2] = 0.11;
      f.coal[next] = 0; f.coalAsk[next] = 0;
    }
  }
  const c = Math.cos(-v.turn), s = Math.sin(-v.turn);
  f.gx = u; f.gy = w; f.gdx = c * dx + s * dy; f.gdy = -s * dx + c * dy;
  // The air's speed is what feeds a coal, and the drag is its square.
  const air = Math.min(1.5, Math.sqrt(share));
  f.gust = Math.max(f.gust, air);
  if (f.feeds) f.coalAsk[f.next] = Math.max(f.coalAsk[f.next], 0.30 + 0.5 * Math.min(1, air));
}

let resting: FireLamp | null = null;
/** A low fire with nothing playing, for a picture drawn with no show behind it (a still, the lab). */
export function restingFire(): FireLamp {
  if (!resting) { resting = fireLamp(); for (let i = 0; i < 60; i++) stepFire(resting, 1 / 30, null, 1, 1); }
  return resting;
}
