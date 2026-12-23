/**
 * Continuity and still-hold state for remote hands (pad, pen, OSC) and
 * pointer-rate Finger smoothing (PLAN §15b-remote, §15e-7).
 */
import { BLOW_LEASH, blowStep, blowHeld, type BlowDir } from './blowAim';
import { REMOTE_BREATH_HOLD, strawFlow } from './breath';
import { showNow } from './showClock';
import { hypot } from './hypot';
import { createStirBar, holdStirBar, stepStirBar, type StirBar } from './stirBar';
import { GRID_SIZE } from '../sim/constants';
import { DISH_METRES } from './turntable';

export type FingerTarget = {
  fingerDrag(x: number, y: number, radius: number, strength: number, dx: number, dy: number, phase?: boolean, moved?: { x: number; y: number }): void;
};

export type StrawTarget = {
  blow(x: number, y: number, dtSeconds: number, flow: number): void;
};

type RemoteBlow = { layer: number; x: number; y: number; amt: number; lastAt: number; dir: BlowDir };
type RemoteFinger = { layer: number; x: number; y: number; vx: number; vy: number; strength: number; lastAt: number; holdUntil: number; stepsLeft: number; size: number };
type PointerFinger = { vx: number; vy: number; lastMoveAt: number; holdUntil: number; stepsLeft: number };

export type RemoteHandsState = {
  blows: Map<string, RemoteBlow>;
  fingers: Map<string, RemoteFinger>;
  pointer: WeakMap<object, PointerFinger>;
  /** Spinning stir bars (PLAN 47f), keyed by the hand that holds them: the
   * pointer's ref object for a desk hand, `layer:id` for a pad or pen. A Map,
   * not a WeakMap, because a released bar keeps spinning down after its hand
   * is gone and must still be stepped until it stops. */
  stirs: Map<string | object, { layer: number; bar: StirBar }>;
};

export function createRemoteHands(): RemoteHandsState {
  return { blows: new Map(), fingers: new Map(), pointer: new WeakMap(), stirs: new Map() };
}

const keyOf = (layer: number, id: number | undefined): string => `${layer}:${Number.isFinite(id) ? id : 0}`;

/** Record/refresh an undirected remote Blow hold so sustained holds blow a straw bubble (PLAN §15e-7). */
export function holdRemoteBlow(state: RemoteHandsState, layer: number, id: number | undefined, x: number, y: number, amt: number, leash: number): void {
  const now = showNow();
  const k = keyOf(layer, id);
  const prev = state.blows.get(k);
  if (prev && now - prev.lastAt <= REMOTE_BREATH_HOLD * 1000) {
    prev.dir = blowStep(prev.dir, x, y, x - prev.x, y - prev.y, now, true, leash);
    prev.x = x; prev.y = y; prev.amt = amt; prev.lastAt = now;
    return;
  }
  state.blows.set(k, { layer, x, y, amt, lastAt: now, dir: blowStep(undefined, x, y, 0, 0, now, true, leash) });
}

/** Clear an undirected remote Blow hold when a directed wind or non-blow arrives for that hand. */
export function clearRemoteBlow(state: RemoteHandsState, layer: number, id: number | undefined): void {
  state.blows.delete(keyOf(layer, id));
}

/**
 * Apply a remote Finger gesture at full strength (PLAN §15e-6) and carry its
 * per-step velocity across frames until its next event (PLAN §15b-remote).
 */
export function holdRemoteFinger(
  state: RemoteHandsState,
  af: FingerTarget,
  layer: number,
  id: number | undefined,
  x: number,
  y: number,
  size: number,
  dx: number,
  dy: number,
  amt: number,
  stepS: number,
): void {
  const now = showNow();
  const k = keyOf(layer, id);
  const prev = state.fingers.get(k);
  const stepMs = Math.max(4, stepS * 1000);
  const dtMs = prev && now - prev.lastAt > 0 && now - prev.lastAt <= 220 ? now - prev.lastAt : stepMs;
  const steps = Math.max(1, Math.min(8, Math.round(dtMs / stepMs)));
  const vx = (dx * size) / steps;
  const vy = (dy * size) / steps;
  const strength = Math.min(0.25, 0.09 * amt);
  af.fingerDrag(x, y, 7, strength, vx, vy, true, { x: vx, y: vy });
  state.fingers.set(k, {
    layer,
    x,
    y,
    vx,
    vy,
    strength,
    lastAt: now,
    holdUntil: now + 250,
    stepsLeft: steps - 1,
    size,
  });
}

/** Smooth pointer-rate Finger moves evenly across solver steps between events (PLAN §15b-remote). */
export function smoothPointerFinger(
  state: RemoteHandsState,
  af: FingerTarget,
  hand: object,
  x: number,
  y: number,
  k: number,
  dx: number,
  dy: number,
  stepS: number,
): void {
  const now = showNow();
  const prev = state.pointer.get(hand);
  const stepMs = Math.max(4, stepS * 1000);
  let mx = 0, my = 0;
  if (hypot(dx, dy) > 1e-4) {
    const dtMs = prev && now - prev.lastMoveAt > 0 && now - prev.lastMoveAt <= 160 ? now - prev.lastMoveAt : stepMs;
    const steps = Math.max(1, Math.min(6, Math.round(dtMs / stepMs)));
    mx = dx / steps;
    my = dy / steps;
    state.pointer.set(hand, { vx: mx, vy: my, lastMoveAt: now, holdUntil: now + Math.min(120, dtMs * 1.5), stepsLeft: steps - 1 });
  } else if (prev && prev.stepsLeft > 0 && now <= prev.holdUntil) {
    prev.stepsLeft--;
    mx = prev.vx;
    my = prev.vy;
  }
  af.fingerDrag(x, y, 7, Math.min(0.25, 0.09 * k), mx, my);
}

/**
 * Hold (or start) a stir bar under a hand (PLAN 47f, 53-15 S step). Called
 * every step the hand is down: the bar spins up toward `revS` turns a second
 * and its centre trails the hand; once the calls stop it spins down on its
 * own (see stirBar.ts). `key` is the pointer's ref object for a desk hand or
 * `remoteStirKey(layer, id)` for a pad, pen or OSC hand. A held bar moved to
 * another layer starts a fresh bar there, as lifting the stirrer out of one
 * dish and into another would.
 */
export function holdRemoteStirBar(state: RemoteHandsState, layer: number, key: string | object, x: number, y: number, revS: number): void {
  let held = state.stirs.get(key);
  if (!held || held.layer !== layer) {
    held = { layer, bar: createStirBar(x, y) };
    state.stirs.set(key, held);
  }
  holdStirBar(held.bar, x, y, revS);
}

/** The key a pad, pen or OSC hand's stir bar is filed under. */
export const remoteStirKey = keyOf;

/* One scratch `moved` vector reused for every disc the stir bars lay, so the
 * solver step makes no objects (.claude/rules/gpu.md): fingerDrag reads it
 * before the next disc overwrites it. */
const STIR_MOVED = { x: 0, y: 0 };
let stirTarget: FingerTarget | null = null;
let stirGridScale = 1;
const layStir = (x: number, y: number, r: number, mx: number, my: number): void => {
  STIR_MOVED.x = mx;
  STIR_MOVED.y = my;
  stirTarget?.fingerDrag(x, y, r / stirGridScale, 0, 0, 1, true, STIR_MOVED);
};

/** Step active remote held Blows (straw bubbles on lead plate) and between-event Fingers on `layer`. */
export function stepRemoteHands(
  state: RemoteHandsState,
  layer: number,
  stepS: number,
  af: FingerTarget,
  bubbles: StrawTarget | null,
  firstStep: boolean,
  gridScale: number,
  dishMetres = DISH_METRES,
): void {
  const now = showNow();
  for (const [k, b] of state.blows) {
    if (b.layer !== layer) continue;
    if (now - b.lastAt > REMOTE_BREATH_HOLD * 1000) { state.blows.delete(k); continue; }
    b.dir = blowStep(b.dir, b.x, b.y, 0, 0, now, firstStep, BLOW_LEASH * gridScale);
    if (layer === 0 && bubbles && blowHeld(b.dir, now)) bubbles.blow(b.x, b.y, stepS, strawFlow(b.amt));
  }
  for (const [k, f] of state.fingers) {
    if (f.layer !== layer) continue;
    if (now > f.holdUntil) { state.fingers.delete(k); continue; }
    if (f.stepsLeft <= 0) continue;
    f.stepsLeft--;
    f.x = Math.max(1, Math.min(f.size - 2, f.x + f.vx));
    f.y = Math.max(1, Math.min(f.size - 2, f.y + f.vy));
    af.fingerDrag(f.x, f.y, 7, f.strength, f.vx, f.vy, true, { x: f.vx, y: f.vy });
  }
  if (state.stirs.size === 0) return;
  // The bar is sized in metres on the real dish, so its cells per metre come
  // from the solver's grid (GRID_SIZE across the solver's dish, `dishMetres`:
  // 0.2 m by default, and whatever the solver was made for otherwise, PLAN
  // 58-2b, so the 25 mm bar stays 25 mm long in Macro's ~25 mm field and
  // spans it, as the real bar would under a macro lens), and the radius
  // handed to fingerDrag goes back through gridScale because fingerDrag scales
  // a radius given on the legacy 128 grid. Strength 0 and a drag of (0, 1)
  // make fingerDrag lay only the hand solid (its stir is a no-op at strength
  // 0, and the drag only has to pass its "did the hand move" test); `phase`
  // keeps the bar out of the ferrofluid's pour path.
  const cellsPerMetre = GRID_SIZE / dishMetres;
  stirTarget = af;
  stirGridScale = gridScale;
  for (const [k, held] of state.stirs) {
    if (held.layer !== layer) continue;
    const live = stepStirBar(held.bar, stepS, cellsPerMetre, layStir);
    if (!live) state.stirs.delete(k);
  }
  stirTarget = null;
}
