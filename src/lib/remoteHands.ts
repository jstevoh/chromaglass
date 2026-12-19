/**
 * Continuity and still-hold state for remote hands (pad, pen, OSC) and
 * pointer-rate Finger smoothing (PLAN §15b-remote, §15e-7).
 */
import { BLOW_LEASH, blowStep, blowHeld, type BlowDir } from './blowAim';
import { REMOTE_BREATH_HOLD, strawFlow } from './breath';
import { showNow } from './showClock';
import { hypot } from './hypot';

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
};

export function createRemoteHands(): RemoteHandsState {
  return { blows: new Map(), fingers: new Map(), pointer: new WeakMap() };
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

/** Step active remote held Blows (straw bubbles on lead plate) and between-event Fingers on `layer`. */
export function stepRemoteHands(
  state: RemoteHandsState,
  layer: number,
  stepS: number,
  af: FingerTarget,
  bubbles: StrawTarget | null,
  firstStep: boolean,
  gridScale: number,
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
}
