/**
 * When the page is told where the camera is (PLAN.md 13-native-1h-2c).
 *
 * The page lands the mouse, a finger's first touch, a pinch and the phone
 * remote's pad on the plate through its own copy of the camera (`shot`:
 * centre, zoom, each dish's turn and how far apart the dishes are drawn). In a browser's worker the engine posts
 * that copy on every frame the camera moves, and a post there costs next to
 * nothing. Under the Mac app each line the page hears is a script run in its
 * web view from the app's main thread, so the helper kept the camera to
 * itself, and the page aimed through a camera that never moved: right on a
 * plate at rest, wrong on a dish that had turned or a closeup.
 *
 * So the line goes when it changes where a hand would land, and no oftener
 * than some thirty times a second. "Changes" is measured in the thing that
 * matters: the same nine points of a 16:9 picture put through the pointer's
 * own arithmetic (`pointerOnPlate`) by both cameras, on both dishes, and the
 * furthest any of them moved, in the solver's cells. A quarter of a cell is
 * finer than any tool's smallest mark. A camera that stands sends nothing.
 *
 * The rule is asked at the end of every frame, not only when the engine
 * posts a shot, so a camera that stops inside the gap still has its last
 * place told on a later frame. What is left is the lag while it moves: up to
 * the gap's worth of motion, read by `npm run enginehop` at 0.6 cells for a
 * dish turning three times a minute and 11.5 for one spun once a second.
 * Moves of a finger that Swift reads do not go through this copy at all: the
 * helper's own lane maps them with the live camera (src/engine/fingerLane.ts).
 */
import type { ShotMsg } from '../src/engine/messages';
import { pointerOnPlate } from '../src/lib/pointerPlate';
import { GRID_SIZE } from '../src/sim/constants';

/** How far a hand may land from its place before the page is told again, in cells. */
export const SHOT_CELLS = 0.25;
/** The least time between two camera lines, ms: every fourth frame at 120 a second, every second at 60, with room for a frame that comes a little early. */
export const SHOT_GAP_MS = 32;

type Shot = Pick<ShotMsg, 'cx' | 'cy' | 'zoom' | 'dishSpread' | 'turns' | 'layer1View'>;
const W = 16, H = 9, POINTS = [0, 0.5, 1];

/** The furthest one touch lands from itself through two cameras, in the solver's cells. */
export function cellsApart(a: Shot, b: Shot): number {
  let far = 0;
  for (let layer = 0; layer < 2; layer++) for (const u of POINTS) for (const v of POINTS) {
    const p = pointerOnPlate(u * W, v * H, W, H, layer, a.turns[layer] || 0, a.cx, a.cy, a.zoom, a.dishSpread ?? 0, a.layer1View, GRID_SIZE);
    const q = pointerOnPlate(u * W, v * H, W, H, layer, b.turns[layer] || 0, b.cx, b.cy, b.zoom, b.dishSpread ?? 0, b.layer1View, GRID_SIZE);
    far = Math.max(far, Math.hypot(p.x - q.x, p.y - q.y));
  }
  return far;
}

/** Asked each frame with the engine's latest camera: whether the page should be told it now. A yes is taken as told. */
export function makeShotRule(): (shot: Shot, nowMs: number) => boolean {
  let told: Shot | null = null, last = -Infinity;
  return (shot, nowMs) => {
    if (shot === told || nowMs - last < SHOT_GAP_MS) return false;
    if (told && cellsApart(told, shot) <= SHOT_CELLS) return false;
    told = shot; last = nowMs;
    return true;
  };
}
