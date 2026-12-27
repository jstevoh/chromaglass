/**
 * The lamps round the dish in the frame loop (PLAN 62-4; the lamps themselves
 * are lib/edgeLamp.ts, what they show gpu/wgsl/plateEdgeLight.ts).
 *
 * Once a drawn frame they are walked by that frame's real seconds and told how
 * far the dish has turned under them. A drum is read off the ear's own onsets,
 * by the time each last landed, so a frame that comes late still sees it once
 * and a held reading is not taken twice. Nothing is done while Edge Lamps is 0.
 */
import { dropTorches, stepEdge, swingTorch, type EdgeLamp, type Rim } from '../../lib/edgeLamp';
import type { AudioReading } from '../../lib/audioFeatures';
import { levels01 } from '../../lib/soundLevels';
import type { VisualizerSettings } from '../../types';

/** What the lamps hear, filled in place: a frame hands nothing to the collector. */
const heard = { bass: 0, mid: 0, treble: 0, energy: 0 };

export function makeEdgeWalk(edge: EdgeLamp) {
  let kickAt: number | null = null, snareAt: number | null = null;
  return (
    s: VisualizerSettings, audio: { bass: number; mid: number; treble: number; energy: number; features?: AudioReading | null } | null, dt: number,
    shot: { cx: number; cy: number; zoom: number }, turn: number, canvas: { width: number; height: number },
    bubbles: readonly Rim[], beads: readonly Rim[], size: number,
  ): void => {
    const kick = audio?.features?.onsets?.kick, snare = audio?.features?.onsets?.snare;
    const kicked = !!kick && kick.at !== null && kick.at !== kickAt, snared = !!snare && snare.at !== null && snare.at !== snareAt;
    kickAt = kick?.at ?? null; snareAt = snare?.at ?? null;
    if (!((s.edgeLamp ?? 0) > 0.001)) { dropTorches(edge); return; }
    const v = edge.view;
    v.cx = shot.cx; v.cy = shot.cy; v.zoom = shot.zoom; v.turn = turn; v.w = canvas.width; v.h = canvas.height;
    // Sound Drive is over the lamps as over every hand the music has: at 0 they walk by themselves and no torch is swung.
    const drive = Math.max(0, Math.min(1, 2 * (s.audioImpact ?? 0)));
    if (audio) {
      levels01(audio, heard);
      heard.bass *= drive; heard.mid *= drive; heard.treble *= drive;
      if (kicked) swingTorch(edge, 0, drive * (kick.last ?? kick.strength), bubbles, beads, size);
      if (snared) swingTorch(edge, 1, drive * (snare.last ?? snare.strength), bubbles, beads, size);
    }
    stepEdge(edge, dt, audio ? heard : null, size);
  };
}
