/*
 * The engine's messages as the Mac app's plate helper serves them (PLAN
 * 13-native-6b-1): `hello`, `open`, `settings`, `desk`, `clock` and `close`
 * from src/engine/messages.ts, the shape the owner OK'd on 2026-12-12, read
 * as JSON lines on the helper's pipe beside 6a's own frame lane
 * (`draw`/`drawn`, which surface a frame goes into).
 *
 * What this first piece is for. 6a proved the engine's WGSL draws on Dawn in
 * a Node process into the app's IOSurfaces, but the helper drew one look,
 * Classic with the look's own settings, and nothing could reach it after it
 * opened. A show is a desk turning the look while it plays: Lamp Warmth
 * pulled toward halogen, the stir turned up on a drop. So the first messages
 * the helper takes are the ones that open a plate with the page's settings
 * and then change them: `open` with the whole look and desk, `settings` and
 * `desk` as patches, which is what every desk control and every MIDI fader
 * sends. With these a desk drives a look on the Metal plate; the hop from
 * the web view to Swift to this pipe is 13-native-6b-2's.
 *
 * Where a setting lands. The helper still steps the lab's solver and draws
 * the plate's own shader (scripts/dawnplate-entry.ts), not the app's frame
 * loop: that loop is moving into src/engine a stage at a time (50c-7d) and
 * gets its second host in 13-native-6b proper. So a patch lands in the two
 * places the lab reads the look: the plate's shader takes the settings
 * whole, as the app's draw does, so every setting the plate reads (the lamp,
 * the light, the colour) reaches the picture unchanged; and the step takes
 * the liquid's settings through `stepOver`, the eleven the dish check
 * (classicdish) steps a look with. The app derives its step from the look in
 * FluidSimulation.deriveStep, which reads more of it (the music's cords, the
 * slosh, the magnet) and needs a sim of the app's own: that derivation comes
 * with the loop, and until then a setting the step reads only there changes
 * nothing here. PLAN 13-native-6b-5 holds that gap.
 *
 * The desk's state (the layer and liquid in hand, the projector's geometry,
 * whether the show runs) is kept and answered, but nothing in the lab's
 * plate reads it yet: the app's frame loop is what reads it (isActive gates
 * the show's own pours and the music, activeLayer which layer a hand
 * touches), so it waits for the loop as the full derivation does.
 *
 * Stamps. Every `settings` and `desk` carries `at`, when it happened on the
 * page's clock, and the page said in `hello` where that clock starts. The
 * lane turns each `at` into its own clock (`engineAt`) and keeps how long
 * each took from happening to being taken (`lags`), which is the hop
 * 13-native-6b-2 must hold under 54i-2's fixed delay. A patch is applied
 * when it arrives, between two frames, not yet at that fixed delay behind
 * its stamp: the delay needs the loop's clock (54i-2), and this lane only
 * measures what it will have to hide.
 */
import { ENGINE_WIRE_VERSION, readEngineIn } from '../src/engine/messages';
import type { EngineIn, EngineOut, EnginePort, DeskState, OpenMsg, SettingsMsg, DeskMsg } from '../src/engine/messages';
import type { VisualizerSettings } from '../src/types';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import { stirOf } from '../src/lib/stir';

export { ENGINE_WIRE_VERSION, readEngineIn };

/*
 * The liquid a look steps with, from its settings: Thin Gap, its carry, its
 * oil and its stir, as classicdish.mjs steps Classic and 6a's helper did.
 * Recomputed on every `settings` patch, so a stir turned up on a desk is a
 * stir the next step takes.
 */
export function stepOver(s: VisualizerSettings): Partial<GpuStepParams> {
  return {
    thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate,
    turbScale: stirOf(s.turbulenceScale ?? 0), turbDetail: Math.max(1, Math.min(4, Math.round(s.turbulenceDetail ?? 3))),
  } as Partial<GpuStepParams>;
}

/*
 * The grid the helper opens at. The page's Simulation Resolution says it when
 * it names one; 'auto' is the governor's pick in the app, and the governor is
 * still the page's (50c-7d-6 moved its rung into the engine, not into the
 * helper), so 'auto' opens at 512², the grid 6a measured the helper at.
 */
export const HELPER_AUTO_GRID = 512;
export function gridOf(s: Pick<VisualizerSettings, 'simResolution'>): number {
  const r = s.simResolution;
  return typeof r === 'number' && r >= 64 && r <= 2048 ? Math.round(r) : HELPER_AUTO_GRID;
}

/** What a plate run holds that a patch changes: the settings the plate draws with and the step it takes. */
export type LanePlate = { settings: VisualizerSettings; over: Partial<GpuStepParams> };

/*
 * The lane's state and every message it serves. `now` is the helper's own
 * `performance.now()` and `timeOrigin` its `performance.timeOrigin`, handed
 * in so the check can run the lane with no GPU and a clock of its own.
 */
export class EngineLane {
  /** Where each port's clock starts (epoch ms), from its `hello`. */
  origins: Partial<Record<EnginePort, number>> = {};
  settings: VisualizerSettings | null = null;
  desk: DeskState | null = null;
  plate: LanePlate | null = null;
  role: OpenMsg['role'] = 'show';
  /** Milliseconds from each stamped input happening to the lane taking it, on the lane's clock. */
  lags: number[] = [];
  /** Messages of the shape this lane does not serve yet, by type: counted, never acted on. */
  unserved: Record<string, number> = {};
  constructor(readonly timeOrigin: number) {}

  /** A sender's `at` on the lane's own clock, or null before that port said hello. */
  engineAt(port: EnginePort, at: number): number | null {
    const o = this.origins[port];
    return o === undefined ? null : at + (o - this.timeOrigin);
  }

  /** `hello`: the port's clock, and a refusal of any other version of the shape. */
  hello(m: Extract<EngineIn, { type: 'hello' }>): EngineOut[] {
    if (m.version !== ENGINE_WIRE_VERSION) {
      return [{ type: 'fault', kind: 'crash', message: `engine messages version ${m.version} from the ${m.port}; this helper reads version ${ENGINE_WIRE_VERSION}` }];
    }
    this.origins[m.port] = m.origin;
    return [];
  }

  /** `open`: the look and desk the plate opens with. The host lays the plate and its surfaces; the lane keeps what a patch changes. */
  open(m: OpenMsg, plate: LanePlate) {
    this.settings = m.settings;
    this.desk = m.desk;
    this.role = m.role;
    this.plate = plate;
    plate.settings = m.settings;
    plate.over = stepOver(m.settings);
  }

  /*
   * A `settings` patch. Merged into a new object, not the old one, because the
   * plate's draw may still hold the old one for a frame in flight: the next
   * frame takes the new settings whole. The step's liquid is recomputed from
   * the merged look.
   */
  patchSettings(m: SettingsMsg, now: number): EngineOut[] {
    if (!this.settings || !this.plate) return [this.beforeOpen('settings')];
    this.stamp(m.at, now);
    this.settings = { ...this.settings, ...m.patch };
    this.plate.settings = this.settings;
    this.plate.over = stepOver(this.settings);
    return [];
  }

  patchDesk(m: DeskMsg, now: number): EngineOut[] {
    if (!this.desk) return [this.beforeOpen('desk')];
    this.stamp(m.at, now);
    this.desk = { ...this.desk, ...m.patch };
    return [];
  }

  /*
   * A patch before `open` has nothing to patch: a patch is a change to the
   * look the plate opened with. Said, not dropped in silence, because it means
   * the host sent its lines out of order, and the change it carried is lost.
   */
  private beforeOpen(type: string): EngineOut {
    return { type: 'fault', kind: 'crash', message: `a ${type} patch before open: nothing to patch, the change is lost` };
  }

  private stamp(at: number, now: number) {
    // `settings` and `desk` come from the page: the desks, the phone and MIDI as the page maps it.
    const t = this.engineAt('page', at);
    if (t !== null) this.lags.push(now - t);
  }

  /*
   * Every message but `open` and `close`, which the host serves (they lay and
   * free the GPU's plate). A message the lane does not serve yet is counted
   * and answered with nothing: the page goes on sending the whole shape, and
   * the helper takes each type as its piece lands (13-native-6b-2 onward).
   */
  take(m: Exclude<EngineIn, { type: 'open' } | { type: 'close' }>, now: number): EngineOut[] {
    switch (m.type) {
      case 'hello': return this.hello(m);
      case 'settings': return this.patchSettings(m, now);
      case 'desk': return this.patchDesk(m, now);
      case 'clock': return [{ type: 'clockReply', port: m.port, sent: m.sent, engine: now }];
      default:
        this.unserved[m.type] = (this.unserved[m.type] ?? 0) + 1;
        return [];
    }
  }
}
