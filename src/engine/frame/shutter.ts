/**
 * The shutter's frame (PLAN 52-9b): the exposure the camera's shutter pass is
 * given, read from the uniforms the plate was just drawn with, as the rays'
 * view is (./draw.ts, PLAN 52-13l), never worked out a second time. What the
 * plate drew is what moved, whoever moved it: a hand on the platter, the rock,
 * the closeup's wander and Auto Spin all arrive here as the same turn.
 */
import type { WebGPUPlate } from '../../gpu/plate';
import type { ShutterFrame } from '../../gpu/shutterPass';
import type { FrameView } from '../../sim/frameTypes';
import { rayView } from '../../lib/rays';
import { shutterSeconds } from '../../lib/shutter';

/** This frame's exposure, or null with the shutter closed. `light` above 0 is Physical, whose picture holds light. */
export function shutterFrame(plate: WebGPUPlate, view: FrameView, velocity: GPUTexture | undefined, light: number): ShutterFrame | null {
  const open = shutterSeconds(view.settings);
  if (!(open > 0) || !velocity) return null;
  const u = (name: string, index = 0) => plate.pack.scalar(name, index);
  const dishSpread = u('dishSpread'), folds = u('kaleido');
  // The mirrors' turn and zoom with the beat's sway in them, as wgsl/plate/layer0.ts lays them.
  const sway = Math.sin(u('beatPhase') * Math.PI) * u('beatSway');
  return {
    open, velocity, cellClock: view.cellClock, seconds: view.seconds, physical: light > 0, dish: dishSpread > 0.001,
    view: rayView({ width: u('resolution', 0), height: u('resolution', 1), cx: u('camCenter', 0), cy: u('camCenter', 1), zoom: u('camZoom'), rotation: u('rotation0'), dishSpread }),
    mirrors: folds >= 2
      ? { folds, turn: u('kaleidoPhase') + sway * (2 * Math.PI / folds) * 0.15, zoom: u('kaleidoZoom') * (1 - sway * 0.1) }
      : { folds: 0, turn: 0, zoom: 1 },
  };
}
