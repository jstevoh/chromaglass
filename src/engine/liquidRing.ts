/**
 * The liquid kept in a ring, and laid back on a new device (PLAN 54r-4).
 *
 * The promise: never black for more than a second after a lost GPU, and
 * back as the same liquid. The second half is this file; the GPU side of
 * it (what is kept, at what grid, and why) is `gpu/fluid/keep.ts`.
 *
 * Every `RING_EVERY_MS` of a show each layer's solver hands over its fields
 * at `KEEP_GRID` and they are read back into plain memory, the newest
 * `RING_SIZE` kept per layer. A read is in flight at most once a layer, and
 * a frame that is not due pays one comparison: nothing here runs in the
 * frame beyond `keepLiquid`'s clock test and `ringFade`'s arithmetic, and
 * neither makes an object (`.claude/rules/gpu.md`).
 *
 * On a loss (`ringLost`, from the device's lost handler in start.ts), and
 * when the new device is up (`ringLay`, before any solver is built on it),
 * the newest kept moment that is all numbers is uploaded to the new device
 * and set as each layer's carry, which the layer's next solver takes over
 * exactly as it takes a governor's move (`FluidSimulation.attachGpu`). The
 * kept dye comes with it, so the frame-old dye the lost handler put back in
 * the CPU arrays is set aside by the same rule a move's carry already
 * follows (`clearCarriedArrays`), and nothing is laid twice.
 *
 * Three tries. A device that dies again within five seconds of a laid ring
 * may have died of what the ring carried (a field that drives the solver
 * somewhere the GPU cannot follow), so the next recovery lays the moment
 * before it, and the one before that; after `RING_TRIES` the look is laid
 * fresh, as every recovery did before this, and the stand-by card goes on the
 * live stream until a device has held for five seconds (the loop: the card
 * made for "while the plate is put right", PLAN 54r-0c). A device that holds
 * starts the count again (`ringHeld`).
 *
 * The fade. A new device's plate is held black until the GPU has finished
 * its first frame (`ringUp`, `ringDrawn`), then comes up over `FADE_MS`
 * (`ringFade`, a factor on the plate's dimmer in present.ts), so a recovery
 * reads as the plate coming back rather than a cut, whether it came back
 * with its liquid, with the dye alone or with the look laid fresh. The same
 * finished frame ends the clock on the dark (lossDark.ts, PLAN 54r-4b).
 */
import type { WebGPUFluid } from '../gpu/fluid';
import { KEEP_GRID, KEPT_FIELDS, keptFinite, readKept, uploadKept, type KeptLiquid } from '../gpu/fluid/keep';
import type { FluidSimulation } from '../sim/fluidSimulation';
import { darkDrawn, darkLost, darkReady, makeLossDark, type DarkReading, type LossDark } from './lossDark';

/** How often the liquid is kept: the plan's "every 2 to 5 s", at its middle. `?ring=<ms>` for the checks, `?ring=0` off (the control). */
export const RING_EVERY_MS = 3000;
/** How many kept moments a layer holds: the newest, and two to fall back on. */
export const RING_SIZE = 3;
/** Lays of the ring a run of short-lived devices may try before the look is laid fresh. */
export const RING_TRIES = 3;
/** The new device's first frames come up from black over this long. */
export const FADE_MS = 600;
/** How long the plate is held black for the GPU's word that a new device's first picture is done (`ringFade`). The recompile's own worst, 15.5 s cold, is inside a longer dark either way. */
export const HOLD_MS = 5000;
/** A device that lives this long after a lay held: the count of tries starts again (start.ts's own five seconds). */
const HELD_MS = 5000;

export interface LiquidRing {
  /** Each layer's kept moments, newest first. */
  kept: KeptLiquid[][];
  /**
   * Each layer's plain memory let go by moments that fell off its end, for
   * the next keep to copy into (`readKept`'s `take`, PLAN 54r-1n-l): at most
   * one moment's worth, so the ring holds `RING_SIZE` + 1 moments' memory
   * and, once full, makes none.
   */
  spare: ArrayBuffer[][];
  /** Each layer's read in flight. */
  busy: boolean[];
  /** When the last keep was asked. */
  lastAt: number;
  /** How often (`RING_EVERY_MS`, or `?ring=`); 0 keeps nothing. */
  every: number;
  /** How far back the next lay reaches: 0 the newest, raised by each lay a device did not survive. */
  back: number;
  /** When the ring was last laid on a device (0: the device up now did not open on it). */
  laidAt: number;
  /** How long the plate has been dark after a loss, and the last dark (PLAN 54r-4b, lossDark.ts). */
  dark: LossDark;
  /** Whether the new device's first finished picture is still to come, the plate held black for it, and when the fade started (−1: none). */
  fadeArmed: boolean;
  fadeAt: number;
  /** When the first frame since `ringUp` asked for its dimmer (−1: none yet): the hold on the black is counted from here. */
  heldAt: number;
  /** Whether a frame above black was asked for on the hold's own clock, the word not yet in: the fade is then under way and is not begun again. */
  heldLit: boolean;
  /** Whether the lost device's plate was not to be kept (start.ts: rebuilt twice in a minute), so the look is laid fresh. */
  refused: boolean;
  /** The tries ran out on the last lay. */
  spent: boolean;
  /** Whether the stand-by card is on because the tries ran out (start.ts turns it on, and only then off again). */
  looping: boolean;
  /** For the debug report: lays made, and what the last one was. */
  lays: number;
  last: string;
  /** And the keeps that threw, with what the last of them said (PLAN 54r-1n-t). */
  failed: number;
  failedWith: string;
}

/** The ring's `every`, read once: `?ring=` in milliseconds, else the default. */
function ringEvery(): number {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('ring') : null;
  const v = q === null ? NaN : Number(q);
  return Number.isFinite(v) && v >= 0 ? v : RING_EVERY_MS;
}

export function makeLiquidRing(): LiquidRing {
  return { kept: [], spare: [], busy: [], lastAt: 0, every: ringEvery(), back: 0, laidAt: 0, dark: makeLossDark(), fadeArmed: false, fadeAt: -1, heldAt: -1, heldLit: false, refused: false, spent: false, looping: false, lays: 0, last: '', failed: 0, failedWith: '' };
}

/**
 * Once a frame, after the readback: when a keep is due, ask each layer's
 * solver for its fields at `KEEP_GRID` and read them back. Not in a song's
 * render (its frames are not a show's), and not while a layer's read is
 * still in flight.
 */
export function keepLiquid(ring: LiquidRing, fluids: readonly FluidSimulation[], now: number, rendering: boolean): void {
  /*
    A render's frames are a film's, not the show's, and a device lost in one
    comes back to the render's own plate: the show's kept moments from before
    it are let go, so none is laid there, and the ring fills again after.
  */
  if (rendering) { if (ring.kept.length) ring.kept.length = ring.spare.length = 0; return; }
  if (ring.every <= 0 || now - ring.lastAt < ring.every) return;
  ring.lastAt = now;
  for (let i = 0; i < fluids.length; i++) {
    // Asked by what it can do, not instanceof: a value import of the solver would load the GPU kit with the engine's state, where WebGPU is not (`npm run enginestate`).
    const gpu = fluids[i].gpu as Partial<Pick<WebGPUFluid, 'handOver'>> | null;
    if (ring.busy[i] || typeof gpu?.handOver !== 'function') continue;
    const carry = gpu.handOver(KEEP_GRID);
    if (!carry) continue;
    ring.busy[i] = true;
    const spare = (ring.spare[i] ??= []);
    const take = (size: number) => { const j = spare.findIndex((b) => b.byteLength === size); return j < 0 ? undefined : spare.splice(j, 1)[0]; };
    void readKept(carry, now, take).then((k) => {
      if (!k) return;
      const list = (ring.kept[i] ??= []);
      list.unshift(k);
      /*
        What falls off the end is held by nothing else: a lay copies a
        moment's bytes to its device as it is laid (`uploadKept` writes them
        at once) and the debug report only counts them. So its memory is the
        next keep's to write into. A field set that changed with the look
        (Lava Lamp's fields come and go) finds no match and is made fresh;
        what is not taken is replaced by the next moment to fall off.
      */
      for (const old of list.splice(RING_SIZE)) {
        for (const f of Object.values(old.fields)) if (f) spare.push(f.bytes);
      }
      if (spare.length > KEPT_FIELDS.length) spare.splice(0, spare.length - KEPT_FIELDS.length);
    }).catch((e: unknown) => {
      /*
        A keep that threw (no memory for its copy is the one a long show could
        meet) is one moment missed, not the end of the ring: the moments held
        already stay good, and the next keep, `every` later, makes new scratch
        (`readKept` spoils the old on its way out). It is counted here and
        told in the debug report rather than left to reject: uncaught, it was
        a crash line in the log, and in the engine's worker a fault, over a
        plate that was drawing as it should.
      */
      ring.failed++;
      ring.failedWith = String(e);
    }).finally(() => {
      // However the read ended. This was cleared only when it came back, so one throw left the layer busy, and keeping nothing, for the rest of the show.
      ring.busy[i] = false;
    });
  }
  // Layers taken off the plate keep nothing.
  if (ring.kept.length > fluids.length) ring.kept.length = fluids.length;
  if (ring.spare.length > fluids.length) ring.spare.length = fluids.length;
}

/**
 * The device is gone. If the one going was opened on the ring and died
 * within five seconds of it, the next lay reaches one moment further back.
 * `keep` false: the lost handler will not keep this plate (the stage was
 * rebuilt twice in the last minute, so the plate may be what is broken),
 * and neither does the ring.
 */
export function ringLost(ring: LiquidRing, now: number, keep: boolean): void {
  if (ring.laidAt > 0 && now - ring.laidAt < HELD_MS) ring.back++;
  ring.refused = !keep;
  ring.laidAt = 0;
  ring.fadeArmed = false;
  ring.fadeAt = -1;
  ring.busy.fill(false);
  darkLost(ring.dark, now);
}

/** A device has held for five seconds: the next loss starts from the newest moment again. True when the stand-by card was the ring's, to go off. */
export function ringHeld(ring: LiquidRing): boolean {
  ring.back = 0;
  ring.spent = false;
  const wasLooping = ring.looping;
  ring.looping = false;
  return wasLooping;
}

/**
 * The new device is up: give each layer its kept moment as the carry its
 * next solver opens on. The moment is the `back`-th newest that is all
 * numbers, for every layer alike (layers kept together are laid together).
 * Returns how many layers were given one; 0 when the tries have run out,
 * the plate was refused or nothing was kept, and the caller lays the look as
 * before. `spent` says the tries ran out, for the stand-by card.
 */
export function ringLay(ring: LiquidRing, device: GPUDevice, fluids: readonly FluidSimulation[], now: number): number {
  ring.spent = ring.back >= RING_TRIES;
  if (ring.spent || ring.refused) {
    ring.last = ring.spent ? `tries ran out (${ring.back}): the look laid fresh` : 'the plate refused (rebuilt twice in a minute): the look laid fresh';
    return 0;
  }
  let laid = 0;
  for (let i = 0; i < fluids.length; i++) {
    const list = ring.kept[i];
    if (!list) continue;
    let k: KeptLiquid | null = null;
    for (let j = ring.back; j < list.length && !k; j++) if (keptFinite(list[j])) k = list[j];
    if (!k) continue;
    const fluid = fluids[i];
    fluid.carry?.destroy();
    fluid.carry = uploadKept(device, k);
    laid++;
    ring.last = `${laid} layer${laid > 1 ? 's' : ''}, ${Math.round(now - k.at)} ms old at ${k.n}², ${Object.keys(k.fields).length} fields`;
  }
  if (laid > 0) {
    ring.laidAt = now;
    ring.lays++;
  }
  return laid;
}

/** The show is laid on the new device, whatever it opened on: its first picture comes up from black. */
export function ringUp(ring: LiquidRing, now: number): void {
  ring.fadeArmed = true;
  ring.heldAt = -1;
  ring.heldLit = false;
  darkReady(ring.dark, now);
}

/**
 * The GPU has finished a frame with the plate in it: the fade starts here,
 * and the dark that led to it is read (null when this frame ended none).
 *
 * It started on the first frame *asked for* until PLAN 54r-4b, and the
 * six-tenths ran out before anyone saw them: a new device's first frame
 * waits in the GPU process on whatever is still to compile, and by the time
 * the second was drawn the clock was past the end of the fade. The plate
 * then came back in one step from black to full, which is the flash the fade
 * was put there to prevent, in a dark room, at the worst moment of the night.
 */
export function ringDrawn(ring: LiquidRing, now: number): DarkReading | null {
  if (!ring.fadeArmed) return null;
  ring.fadeArmed = false;
  ring.fadeAt = ring.heldLit ? ring.heldAt + HOLD_MS : now;
  return darkDrawn(ring.dark, now);
}

/**
 * The plate's dimmer factor for this frame: 1; or 0 while a new device's
 * first picture is still with the GPU; or the fade up from black after it.
 * Linear in the dimmer, which the plate applies in light.
 *
 * The black is held for `HOLD_MS` at the most. If a queue never says its work
 * is done, a plate waiting for the word would stay black for the rest of the
 * night over a show that is running, which is far worse than a cut. So past
 * the hold the frames come up without the word. A word that was only late then
 * finds the plate already rising, on the wall or in the queue behind the first
 * frame, and leaves that clock alone (`heldLit`): starting the fade again from
 * its own moment dropped a lit plate back to black, 99 % in one step for a word
 * seven seconds late (`npm run lossdark`). Where the queue was full and no such
 * frame was asked for, nothing has risen, and the word starts the fade as usual.
 */
export function ringFade(ring: LiquidRing, now: number): number {
  let from = ring.fadeAt;
  if (ring.fadeArmed) {
    if (ring.heldAt < 0) ring.heldAt = now;
    from = ring.heldAt + HOLD_MS;
    if (now <= from) return 0;
    ring.heldLit = true;
  }
  if (from < 0) return 1;
  const t = (now - from) / FADE_MS;
  if (t >= 1) { if (!ring.fadeArmed) ring.fadeAt = -1; return 1; }
  return Math.max(0, t);
}

/** What the ring holds, for `chromaglassDebug()` and the checks. */
export function ringReport(ring: LiquidRing, now: number) {
  return {
    every: ring.every,
    layers: ring.kept.map((l) => l.length),
    newestMs: ring.kept[0]?.[0] ? Math.round(now - ring.kept[0][0].at) : null,
    newestFields: ring.kept[0]?.[0] ? Object.keys(ring.kept[0][0].fields) : [],
    bytes: ring.kept.reduce((s, l) => s + l.reduce((t, k) => t + k.bytes, 0), 0),
    spareBytes: ring.spare.reduce((s, l) => s + l.reduce((t, b) => t + b.byteLength, 0), 0),
    back: ring.back, lays: ring.lays, last: ring.last, looping: ring.looping,
    failed: ring.failed, failedWith: ring.failedWith,
    fading: ring.fadeAt >= 0 || ring.fadeArmed,
    dark: ring.dark.last, darkNow: ring.dark.lostAt >= 0,
  };
}
