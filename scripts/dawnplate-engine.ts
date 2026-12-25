/*
 * The engine's messages as the Mac app's plate helper serves them (PLAN
 * 13-native-6b-1, 6b-5): `hello`, `open`, `settings`, `desk`, `command`'s applyPreset, `clock` and `close`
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
 * Where a setting lands. Since 13-native-6b-6 the engine lane's `open`
 * mounts the app's own engine (openApp, scripts/dawnplate-app.ts) and every
 * message after it goes to that engine whole, so a patch reaches the step
 * (FluidSimulation.deriveStep, every setting the app's step reads) and the
 * draw, the cords, the hands and the music as it does in the page. This lane
 * keeps beside it what a check reads back: the look and desk last sent, each
 * patch's lag, the looks sent. `stepOver` below is the older lane's step, the
 * eleven liquid settings the dish check (classicdish) steps the lab's solver
 * with; 6a's frame lane still steps with it. (6b-5's openLook, the app's
 * FluidSimulation stepped on the lab's solver with none of the loop's other
 * stages, stood between the two until 13-native-6b-8 removed it.)
 *
 * The desk's state is kept and answered for the readback; the engine, sent
 * the same message, is what plays it (whether the show runs, the layer and
 * liquid in hand, the projector's geometry).
 *
 * A look laid. `command` carries the desk's acts; the one this lane reads is
 * `applyPreset`, the look the page laid, which it queues (takeLooks) and
 * counts for the readback, while the engine, sent the same command, lays it
 * with its phase as the page does. The look's settings come as a `settings`
 * message of their own, as the page sends them. With no engine behind the
 * lane (the lane alone, as `npm run enginehelper -- --lane-only` drives it)
 * every other act is counted as unserved, by its op.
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
import type { EngineIn, EngineOut, EnginePort, DeskState, OpenMsg, SettingsMsg, DeskMsg, CommandMsg, PresetExtras } from '../src/engine/messages';
import type { VisualizerSettings } from '../src/types';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import { stirOf } from '../src/lib/stir';
import { settingsAfter } from '../src/engine/inbox';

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
  /**
   * What rides the desks' settings now (PLAN 50d-5b-1a): a MIDI fader, a cord
   * or the sound, as the last `ride` message said it, laid over `settings`
   * and never merged into them. The page and the worker's host
   * (`src/engine/workerHost.ts`) both hold a ride this way since 50d-5b-1,
   * and an empty ride is how the page lets one go. Merged, as this lane did
   * until then, a fader let go left the plate at its last value for good:
   * the empty patch had nothing in it to say what the desk had underneath,
   * and the desk, whose own number never moved, had nothing to send.
   */
  private ridden: Partial<VisualizerSettings> = {};
  settings: VisualizerSettings | null = null;
  desk: DeskState | null = null;
  plate: LanePlate | null = null;
  role: OpenMsg['role'] = 'show';
  /** Milliseconds from each stamped input happening to the lane taking it, on the lane's clock. */
  lags: number[] = [];
  /** Messages of the shape this lane does not serve yet, by type (a `command` by its op): counted, never acted on. */
  unserved: Record<string, number> = {};
  /** Looks the page laid (`command` applyPreset) that the host has not laid yet, oldest first (takeLooks). */
  looks: { presetId: string; extras?: PresetExtras }[] = [];
  /** How many looks the lane has been sent, for the host's readback. */
  looksTaken = 0;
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
    this.ridden = {};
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
   * the merged look. A setting the look no longer has (the message's `gone`,
   * 50d-5b-2) is left out of the new object by the inbox's own rule, so the
   * helper goes back to that setting's default as the page's plate does: a
   * plain merge kept it, since JSON had dropped the `undefined` that said so.
   * A ride (`source: 'ride'`) is the whole overlay each time and replaces the
   * last one; the desk's settings under it are left as the desk said them.
   */
  patchSettings(m: SettingsMsg, now: number): EngineOut[] {
    if (!this.settings || !this.plate) return [this.beforeOpen('settings')];
    this.stamp(m.at, now);
    if (m.source === 'ride') this.ridden = m.patch;
    else this.settings = settingsAfter(this.settings, m.patch, m.gone);
    this.plate.settings = { ...this.settings, ...this.ridden };
    this.plate.over = stepOver(this.plate.settings);
    return [];
  }

  patchDesk(m: DeskMsg, now: number): EngineOut[] {
    if (!this.desk) return [this.beforeOpen('desk')];
    this.stamp(m.at, now);
    this.desk = { ...this.desk, ...m.patch };
    return [];
  }

  /*
   * A `command`. applyPreset is queued for the host to lay between frames; a
   * look sent before `open` is a fault, as a patch is, since there is no dish
   * to lay it on. Any other act is counted under its op and left alone.
   */
  command(m: CommandMsg, now: number): EngineOut[] {
    const c = m.command;
    if (c.op !== 'applyPreset') {
      const k = `command:${c.op}`;
      this.unserved[k] = (this.unserved[k] ?? 0) + 1;
      return [];
    }
    if (!this.plate) return [this.beforeOpen('look')];
    this.stamp(m.at, now);
    this.looks.push({ presetId: c.presetId, extras: c.extras });
    this.looksTaken++;
    return [];
  }

  /** The looks queued since the last frame, handed over once: the host lays each in order. */
  takeLooks(): { presetId: string; extras?: PresetExtras }[] {
    if (!this.looks.length) return this.looks;
    const l = this.looks;
    this.looks = [];
    return l;
  }

  /*
   * A patch before `open` has nothing to patch: a patch is a change to the
   * look the plate opened with. Said, not dropped in silence, because it means
   * the host sent its lines out of order, and the change it carried is lost.
   */
  private beforeOpen(type: string): EngineOut {
    return { type: 'fault', kind: 'crash', message: `a ${type} ${type === 'look' ? 'laid' : 'patch'} before open: nothing to ${type === 'look' ? 'lay it on' : 'patch'}, the change is lost` };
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
      case 'command': return this.command(m, now);
      default:
        this.unserved[m.type] = (this.unserved[m.type] ?? 0) + 1;
        return [];
    }
  }
}
