/**
 * The fire under the dish in the frame loop (PLAN 62-2; the fire itself is
 * lib/fireLamp.ts, its light on the plate gpu/wgsl/plateFireLight.ts).
 *
 * Two parts, and both do nothing at all while Firelight is at 0. Once a drawn
 * frame the fire is walked by that frame's real seconds, so it breathes at the
 * same rate at 30 frames a second and at 120, and it is told where the camera
 * is, since the flames stand in the frame and not on the plate. And once a
 * solver step each flame warms the liquid over it, which is what makes a dish
 * over a fire move: warm liquid is lighter and rises (Buoyancy), and warm oil
 * pulls less at its surface than cool, so the surface slides outward from the
 * warm place and carries the colour with it (gpu/fluid/heat.ts; on open water
 * too where a look has Soap Flow). So the light and the movement are one thing, and a song that feeds
 * the fire stirs the dish as well as lighting it.
 */
import { AREA_HEAT_RATE, type AreaSink } from '../../lib/areaCords';
import { discHeat, type Disc } from '../../lib/areaDisc';
import { FIRE_FLAMES, frameToPlate, stepFire, type FireLamp } from '../../lib/fireLamp';
import { levels01 } from '../../lib/soundLevels';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import { areaSink } from '../../sim/tools';
import type { VisualizerSettings } from '../../types';

/** How wide a flame warms the dish, as a share of the plate's side. */
const WARM_R = 0.10;

/** What the fire hears, filled in place: a frame hands nothing to the collector. */
const heard = { bass: 0, mid: 0, treble: 0, energy: 0 };

/** One drawn frame of the fire. Sound Drive is over it as over every hand the music has: at 0 the fire burns low by itself. */
export function walkFire(
  fire: FireLamp, s: VisualizerSettings, audio: { bass: number; mid: number; treble: number; energy: number } | null, dt: number,
  shot: { cx: number; cy: number; zoom: number }, turn: number, canvas: { width: number; height: number },
): void {
  const fuel = s.fireLamp ?? 0;
  if (!(fuel > 0.001)) return;
  const v = fire.view;
  v.cx = shot.cx; v.cy = shot.cy; v.zoom = shot.zoom; v.turn = turn; v.w = canvas.width; v.h = canvas.height;
  if (audio) {
    const drive = Math.max(0, Math.min(1, 2 * (s.audioImpact ?? 0)));
    levels01(audio, heard);
    heard.bass *= drive; heard.mid *= drive; heard.treble *= drive; heard.energy *= drive;
  }
  stepFire(fire, dt, audio ? heard : null, Math.max(1, fuel), s.fireFlicker ?? 1);
}

/** The heat each flame puts in the lead plate, a step at a time. */
export function makeFireHeat(fire: FireLamp) {
  let sinkOf: FluidSimulation | null = null, sink: AreaSink | null = null;
  const disc: Disc = { cx: 0, cy: 0, R: 0, size: 0, k: 0 }, at = new Float64Array(2);
  return (lead: FluidSimulation | undefined, dt: number, s: VisualizerSettings): void => {
    const fuel = s.fireLamp ?? 0;
    if (!lead || !(fuel > 0.001)) return;
    if (sinkOf !== lead) { sink = areaSink(lead); sinkOf = lead; }
    disc.size = lead.size; disc.R = WARM_R * lead.size;
    for (let i = 0; i < FIRE_FLAMES; i++) {
      frameToPlate(fire.view, fire.at[i * 4], fire.at[i * 4 + 1], at);
      disc.cx = at[0] * lead.size; disc.cy = at[1] * lead.size;
      disc.k = AREA_HEAT_RATE * fuel * fire.heat[i] * dt;
      discHeat(sink!, disc);
    }
    lead.markDirty();
  };
}
