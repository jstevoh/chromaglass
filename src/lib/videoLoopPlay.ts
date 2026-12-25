/**
 * Video feedback's live controls as pure math (PLAN 59-19c, docs/filters-plan.md E1):
 * Trap / Release and the camera tiller.
 *
 * The shader already cuts the live plate out when Loop Key reaches either end
 * (`step(abs(U.key), 0.999)` in `gpu/wgsl/videoLoop.ts`), leaving what is in the
 * loop to live on by itself. Trap simply moves Loop Key to 1 while remembering
 * the key it replaced so Release brings the plate back where it was. No new
 * setting is added: every surface (desk, phone, remote) sees the trapped state
 * through `feedbackKey` itself.
 *
 * The tiller maps a drag on a square pad directly to the camera's two rod axes:
 * horizontal is Loop Turn (around the camera's axis) and vertical is Loop Zoom
 * (in toward the screen above the middle, out away from it below). A signed
 * square curve around the still camera (zoom 1, turn 0°) keeps the middle fine
 * for the narrow zone where spirals and mazes live while the edges still reach
 * the full dial ranges. Unlike the Tip pad, the tiller stays where it is left,
 * as a camera on a rod does.
 */
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types.ts';

/** Loop Key's cutoff in `gpu/wgsl/videoLoop.ts`: past this, the live plate is cut out. */
export const LOOP_TRAP_THRESHOLD = 0.999;
/** The value Trap writes to cut the live plate out. */
export const LOOP_TRAP_KEY = 1;

/** Matches the slider bounds in VideoLoopSection.tsx and lib/midi.ts. */
export const TILLER_ZOOM_MIN = 0.6;
export const TILLER_ZOOM_MAX = 1.25;
export const TILLER_ZOOM_REST = 1;
export const TILLER_ZOOM_STEP = 0.005;

export const TILLER_TURN_MAX = 180;
export const TILLER_TURN_REST = 0;
export const TILLER_TURN_STEP = 0.5;

/** Share of each half-axis where the camera snaps to still (zoom 1, turn 0°). */
export const TILLER_DEAD = 0.05;

const fin = (v: number | undefined, d: number) => (Number.isFinite(v) ? (v as number) : d);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const roundTo = (v: number, step: number) => Math.round(Math.round(v / step) * step * 1000) / 1000;

/** True when Loop Key is at either end, so the loop feeds only on itself. */
export function isLoopTrapped(s: Partial<Pick<VisualizerSettings, 'feedbackKey'>>): boolean {
  return Math.abs(fin(s.feedbackKey, DEFAULT_SETTINGS.feedbackKey)) > LOOP_TRAP_THRESHOLD;
}

/**
 * Next `feedbackKey` patch for a Trap / Release press, and the key to remember
 * for the matching Release. If another surface already trapped the loop,
 * Release falls back to the default key.
 */
export function trapPatch(
  currentKey: number | undefined,
  savedKey: number | null,
): { patch: { feedbackKey: number }; nextSaved: number | null; trapped: boolean } {
  const key = clamp(fin(currentKey, DEFAULT_SETTINGS.feedbackKey), -1, 1);
  if (Math.abs(key) <= LOOP_TRAP_THRESHOLD) {
    return { patch: { feedbackKey: LOOP_TRAP_KEY }, nextSaved: key, trapped: true };
  }
  const restore = savedKey !== null && Number.isFinite(savedKey) && Math.abs(savedKey) <= LOOP_TRAP_THRESHOLD
    ? savedKey
    : DEFAULT_SETTINGS.feedbackKey;
  return { patch: { feedbackKey: restore }, nextSaved: null, trapped: false };
}

function deadband(n: number): number {
  const c = clamp(n, -1, 1);
  if (Math.abs(c) <= TILLER_DEAD) return 0;
  return Math.sign(c) * ((Math.abs(c) - TILLER_DEAD) / (1 - TILLER_DEAD));
}

function invDeadband(t: number): number {
  const c = clamp(t, -1, 1);
  if (c === 0) return 0;
  return Math.sign(c) * (TILLER_DEAD + Math.abs(c) * (1 - TILLER_DEAD));
}

/**
 * Pointer offset (`dx` right, `dy` down in CSS pixels from the pad's centre,
 * `half` half the pad's side length) as Loop Zoom and Loop Turn.
 */
export function tillerRead(dx: number, dy: number, half: number): { feedbackZoom: number; feedbackTurn: number } {
  const h = Math.max(1, fin(half, 1));
  const nx = deadband(fin(dx, 0) / h);
  const ny = deadband(-fin(dy, 0) / h);
  const rawTurn = Math.sign(nx) * nx * nx * TILLER_TURN_MAX;
  const rawZoom = ny >= 0
    ? TILLER_ZOOM_REST + ny * ny * (TILLER_ZOOM_MAX - TILLER_ZOOM_REST)
    : TILLER_ZOOM_REST - ny * ny * (TILLER_ZOOM_REST - TILLER_ZOOM_MIN);
  return {
    feedbackZoom: clamp(roundTo(rawZoom, TILLER_ZOOM_STEP), TILLER_ZOOM_MIN, TILLER_ZOOM_MAX),
    feedbackTurn: clamp(roundTo(rawTurn, TILLER_TURN_STEP), -TILLER_TURN_MAX, TILLER_TURN_MAX),
  };
}

/**
 * Inverse of `tillerRead`: where the dot sits on a pad of half-width `half`
 * for the given Loop Zoom and Loop Turn (`x` right, `y` down).
 */
export function tillerDot(zoom: number | undefined, turn: number | undefined, half: number): { x: number; y: number } {
  const h = Math.max(1, fin(half, 1));
  const z = clamp(fin(zoom, TILLER_ZOOM_REST), TILLER_ZOOM_MIN, TILLER_ZOOM_MAX);
  const t = clamp(fin(turn, TILLER_TURN_REST), -TILLER_TURN_MAX, TILLER_TURN_MAX);
  const ux = t === 0 ? 0 : Math.sign(t) * Math.sqrt(Math.abs(t) / TILLER_TURN_MAX);
  const uy = z >= TILLER_ZOOM_REST
    ? Math.sqrt((z - TILLER_ZOOM_REST) / (TILLER_ZOOM_MAX - TILLER_ZOOM_REST))
    : -Math.sqrt((TILLER_ZOOM_REST - z) / (TILLER_ZOOM_REST - TILLER_ZOOM_MIN));
  return {
    x: invDeadband(ux) * h,
    y: -invDeadband(uy) * h,
  };
}

/** True when a new tiller reading differs by at least one dial step. */
export function tillerMoved(
  was: { feedbackZoom: number; feedbackTurn: number },
  now: { feedbackZoom: number; feedbackTurn: number },
): boolean {
  return Math.abs(now.feedbackZoom - was.feedbackZoom) >= TILLER_ZOOM_STEP - 1e-6
    || Math.abs(now.feedbackTurn - was.feedbackTurn) >= TILLER_TURN_STEP - 1e-6;
}

/** Neutral camera position (no zoom, no turn) for double-tap or Home. */
export const TILLER_NEUTRAL = { feedbackZoom: TILLER_ZOOM_REST, feedbackTurn: TILLER_TURN_REST } as const;

/** Keyboard nudge on the tiller pad: arrows step by one dial step (or 10× with Shift). */
export function tillerKeyPatch(
  key: string,
  big: boolean,
  zoom: number | undefined,
  turn: number | undefined,
): { feedbackZoom: number; feedbackTurn: number } | null {
  const z = clamp(fin(zoom, TILLER_ZOOM_REST), TILLER_ZOOM_MIN, TILLER_ZOOM_MAX);
  const t = clamp(fin(turn, TILLER_TURN_REST), -TILLER_TURN_MAX, TILLER_TURN_MAX);
  const dz = TILLER_ZOOM_STEP * (big ? 10 : 1);
  const dt = TILLER_TURN_STEP * (big ? 10 : 1);
  switch (key) {
    case 'ArrowUp': return { feedbackZoom: clamp(roundTo(z + dz, TILLER_ZOOM_STEP), TILLER_ZOOM_MIN, TILLER_ZOOM_MAX), feedbackTurn: t };
    case 'ArrowDown': return { feedbackZoom: clamp(roundTo(z - dz, TILLER_ZOOM_STEP), TILLER_ZOOM_MIN, TILLER_ZOOM_MAX), feedbackTurn: t };
    case 'ArrowRight': return { feedbackZoom: z, feedbackTurn: clamp(roundTo(t + dt, TILLER_TURN_STEP), -TILLER_TURN_MAX, TILLER_TURN_MAX) };
    case 'ArrowLeft': return { feedbackZoom: z, feedbackTurn: clamp(roundTo(t - dt, TILLER_TURN_STEP), -TILLER_TURN_MAX, TILLER_TURN_MAX) };
    case 'Home':
    case '0': return { ...TILLER_NEUTRAL };
    default: return null;
  }
}

/** Short readout shared by desk, phone and remote. */
export function tillerReadout(zoom: number | undefined, turn: number | undefined): string {
  const z = Math.round(clamp(fin(zoom, TILLER_ZOOM_REST), TILLER_ZOOM_MIN, TILLER_ZOOM_MAX) * 1000) / 10;
  const t = Math.round(clamp(fin(turn, TILLER_TURN_REST), -TILLER_TURN_MAX, TILLER_TURN_MAX) * 10) / 10;
  const sign = t > 0 ? '+' : '';
  return `${z}% · ${sign}${t}°`;
}
