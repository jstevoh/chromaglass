/**
 * The engine's messages: what a host sends the plate and what the plate sends
 * back (PLAN 50d, 13-native-6b). It is the edge between the app's domain
 * (the desks, the ear, MIDI, the phone) and the engine's, so the owner OKs
 * its shape: he did, as drafted, on 2026-12-12, and it is settled (50d-3).
 * Both hosts carry this set itself, not a copy: the web's worker
 * (`?engine=worker`, 50d-5e: `workerHost.ts`, whose own lane beside this one
 * is `workerLane.ts`) and the Mac helper's engine lane (13-native-6b-1,
 * `scripts/dawnplate-engine.ts`, which serves hello, settings, desk and
 * clock so far and counts the rest). A word this set does not have yet
 * waits in the worker's own lane until the owner adds it here. Three have:
 * the cover glass's press joined as `cover` (50d-5e-1b), and a film's kind
 * and the poured video's frames as the `film` command and a `picture` for
 * the `pour` (50d-5e-2b, the owner's yes of 2026-12-25).
 * `npm run enginewire` reads both hosts for drift: each must name these
 * unions, neither lane may name a message of its own like one of these, and
 * the worker's switch has a case for every type.
 *
 * Why one shape for two hosts. On the web the engine moves into a dedicated
 * worker on a transferred OffscreenCanvas (50d, measured by 50d-0: the frame
 * starts 1.2 ms late at the 95th percentile there, against 6.8 to 10.1 ms on
 * the page's thread under the page's own load). On the Mac the same engine
 * runs in the app's Node helper on Dawn, drawing into IOSurfaces the app shows
 * on its own CAMetalLayer (13-native-6a). The desks stay in the page in both,
 * so they must send the same thing whichever host draws: if the two hosts
 * took two vocabularies, every desk control would be written twice and the
 * two would drift, which is the two-engines cost the owner's rule of
 * 2026-11-29 (one shared engine) exists to avoid.
 *
 * Why plain JSON for every control message. The three carriers are not
 * equal. A worker's `postMessage` clones typed arrays and transfers bitmaps;
 * the Mac app's web view reaches Swift through `WKScriptMessageHandler`,
 * which takes only JSON-shaped values (strings, numbers, arrays, objects);
 * and Swift reaches the Node helper by JSON lines on a pipe (6a's
 * `dawnplate-host.mjs`). A shape that leaned on structured clone would need a
 * second codec for the Mac, and the second codec is where the two hosts
 * would differ. So every message below survives `JSON.parse(JSON.stringify())`
 * unchanged (`npm run enginewire` proves it for every type), and readings
 * that are typed arrays in the page (the room's flow lattice) travel as
 * plain values (`wireReading`, `wireScene`). They are small: the busiest
 * control message is the ear's reading, about 2.7 KB sixty times a second.
 *
 * Pictures are the one exception, and they get their own lane (`picture`).
 * A film frame is a megabyte at the grid's size; as JSON it would be four
 * times that and parsed on the show's thread. So a picture is a reference
 * the host knows how to carry: a transferred ImageBitmap or VideoFrame in a
 * worker, an IOSurface's id on the Mac (the road 6a already built for the
 * plate going the other way), or, for a picture loaded once (a logo, a still),
 * its pixels as base64.
 *
 * Why stamps. Today the frame reads what it needs at the top of each frame
 * (`hear()`, `ride()`, the tempo source, the room's reading): an input lands
 * on whichever frame happens to read it, up to a frame late and jittered by
 * where in the frame it arrived. Across a thread or a process that gets
 * worse, not better, unless each input says when it happened. So every input
 * carries `at`, the time it started on its sender's own clock (MIDI's driver
 * time, the pointer event's `timeStamp`, the ear's audio clock), and each
 * sender says once, in `hello`, where its clock starts (`origin`, as
 * `performance.timeOrigin`). The engine turns every `at` into its own time
 * with that offset, refined by `clock` pings (the least one-way time of a
 * window, as `EarWorkletReadings` does for the audio clock), and applies the
 * input at a fixed delay behind when it happened (54i-2): a constant lag a
 * performer adapts to, in place of a jitter nobody can.
 */
import type { VisualizerSettings, LiquidType } from '../types';
import type { HandTool } from '../sim/tools';
import type { LookPhase, FrameDigest } from '../sim/frameTypes';
import type { HandBlend } from '../lib/handFade';
import type { AudioReading } from '../lib/audioFeatures';
import type { TempoReading } from '../lib/tempo';
import type { SoundBinding, MidiEvent, MidiTarget } from '../lib/midi';
import type { OutputConfig } from '../lib/outputConfig';
import type { EngineStatus } from '../lib/platform';
import type { PaceSample } from '../lib/scenePacing';
import type { SceneReading } from '../lib/sceneSense';
import type { DissolvePlan } from '../lib/focusDissolve';
import type { ReportCall, ReportArg } from './reportParts';
import type { CartridgeAsk } from '../lib/cartridgeBridge';

/** Bumped when a message changes shape; `hello` carries it and the engine refuses another. */
export const ENGINE_WIRE_VERSION = 1;

/** Milliseconds on the sender's own clock (its `performance.now()`, or the helper's and Swift's equivalent). */
export type SenderMs = number;

/*
 * The ports. Messages come from more than one place, and each place has its
 * own clock: the page (the desks, the pointer, MIDI as the page maps it), the
 * ear (an AudioWorklet on the audio clock, 54i-3, which posts to the engine
 * on a channel of its own and never through the page's thread), and on the
 * Mac the app itself (the trackpad's fingers, Fingers.swift, which can reach
 * the helper without a hop through the web view).
 */
export type EnginePort = 'page' | 'ear' | 'app';

/** Where an input began, for the crash log and for the jitter lines (54i-2 counts each separately). */
export type InputSource = 'desk' | 'ride' | 'remote' | 'midi' | 'preset' | 'evolve' | 'check';

// ─── Pictures ────────────────────────────────────────────────

/**
 * A picture handed to the engine, by the carriage its host has.
 *
 * `bitmap` holds an ImageBitmap or VideoFrame, put in the transfer list by a
 * worker host; it is typed `unknown` here because it is the one field that
 * does not survive JSON, and the Mac host never sends it. `surface` names an
 * IOSurface the app made global (6a's hand-off, read with IOSurfaceLookup).
 * `pixels` is RGBA rows as base64 (top row first, colour not multiplied by
 * its alpha, as a canvas's `getImageData` gives them), for a picture sent
 * once: the mark to a thread that takes no bitmap (PLAN 37x-12e,
 * `components/plateWorkerPictures.ts`).
 */
export type PictureRef =
  | { kind: 'bitmap'; bitmap: unknown; width: number; height: number }
  | { kind: 'surface'; id: number; width: number; height: number }
  | { kind: 'pixels'; width: number; height: number; rgba: string };

/** The film's kind, as the engine's `filmRef` holds it. */
export type FilmKind = 'none' | 'file' | 'camera' | 'window';

// ─── Host → engine ───────────────────────────────────────────

/**
 * The first message on every port. `origin` is where the sender's clock starts,
 * in epoch milliseconds (`performance.timeOrigin`); on one machine the ports'
 * origins agree to a millisecond, which `clock` pings then refine.
 */
export interface HelloMsg { type: 'hello'; port: EnginePort; version: number; origin: number }

/**
 * The engine's surface and how it starts. `target` is where it draws: the
 * transferred OffscreenCanvas in a worker (not JSON: the worker host's own
 * field) or the IOSurfaces the Mac app made, which the engine draws into in
 * turn, as 6a's `open` does. Which surface a frame goes into, and when the
 * wall is done with it (6a's `draw`/`drawn`), is the Mac host's own frame
 * lane between the app and the helper, not a message the desks send, so it
 * is not here. `role` is the component's `draft`/`hidden` today:
 * a draft never paints the wall, answers no projector and keeps out of the
 * crash log.
 *
 * `counts` is where the page's three press counters stood when the engine
 * opened (PLAN 50d-5b-5). Seed, Clear and Drain reach the frame as counters
 * that grow with each press, and the frame acts when a counter differs from
 * the value it last saw; the inbox starts both from these counts, so an
 * engine opened at counts (3, 1, 0) has nothing pending and replays none of
 * those presses, and goes on counting from where the page stands. The
 * worker's open has always carried them (`WorkerOpen` inherits this field).
 * The plain open did not: the Mac wire dropped them on the way and the
 * helper's `openApp` filled in zeros, so a helper opened mid-show (the app
 * reloads its page, or the Metal path is switched on an hour into a show)
 * counted from nothing where the page counted from three, and every report
 * that sets the two side by side read numbers that never met. It also left
 * the helper's open one careless edit away from the replay this field
 * prevents: counts taken from the page with the last-acted values left at
 * zero would throw the dye in and drain the dish again for every press.
 */
export interface OpenMsg {
  type: 'open';
  width: number; height: number; dpr: number;
  /**
   * A surfaces target's `format` is what the Mac app made its IOSurfaces in:
   * half floats on a screen with headroom (the XDR panel), 8-bit BGRA on any
   * other and when left out (13-native-6b-9). The helper answers the engine's
   * `(dynamic-range: high)` from it, so the engine draws the format the wall is.
   * Its `gamut` is the primaries the wall's layer shows (13-native-6b-19):
   * `p3` when the app tagged its extended-range layer Display P3 (the XDR
   * panel), sRGB when left out. The helper answers `(color-gamut: p3)` from it
   * on a half-float wall only, as a browser on that screen would, so the
   * engine's finish writes P3 primaries into a layer that reads them as P3.
   */
  target: { kind: 'canvas'; canvas: unknown } | { kind: 'surfaces'; ids: number[]; format?: 'bgra8unorm' | 'rgba16float'; gamut?: 'srgb' | 'p3' };
  role: 'show' | 'draft' | 'hidden';
  settings: VisualizerSettings;
  desk: DeskState;
  counts: OpenCounts;
}

/** The counters as they stood when the engine opened: the props' first values. */
export interface OpenCounts { seeds: number; clears: number; drains: number }

export interface ResizeMsg { type: 'resize'; width: number; height: number; dpr: number }

/**
 * The look's settings that changed, as a patch: never the whole object after
 * `open` (it is about 6 KB, and a fader would send it sixty times a second).
 * A desk's or a preset's changes go at most once a page frame. A MIDI
 * fader's ride (`source: 'ride'`) goes at once, from the write the MIDI
 * handler makes, with the driver's time in `at` (50d-5b-1; the page's sender
 * is `components/plateRide.ts`): its patch is the whole overlay the ride lays
 * over the look just then, and an empty one ends the ride. A write held by
 * Input Delay goes when it comes due, stamped with that time.
 *
 * `gone` (50d-5b-2) names the settings the look no longer has: a look laid
 * without one of the optional settings takes the key away, and the plate must
 * go back to that setting's own default. The patch cannot say so by itself.
 * On the page a key taken away was a key left `undefined` in the patch, which
 * a worker's structured clone keeps and every JSON codec drops (the Mac
 * helper's lines, the script message handler), so the helper kept drawing the
 * old value with nothing to tell it otherwise. A list of names is plain JSON,
 * a few bytes on the rare message that needs it, and absent on every other:
 * a receiver that does not read it (a helper built before it) keeps the key,
 * which is what it did before.
 */
export interface SettingsMsg {
  type: 'settings'; at: SenderMs; source: InputSource; patch: Partial<VisualizerSettings>;
  gone?: (keyof VisualizerSettings)[];
}

/**
 * What the desk holds that is not the look: the layer, liquid and tool in
 * hand, the room's projector geometry (`output`, a property of the room, never
 * of a preset), whether the show is running and driven, and the sound
 * bindings the frame steps against the beat. A patch, like `settings`.
 */
export interface DeskState {
  activeLayer: number;
  selectedLiquid: LiquidType;
  activeTool: HandTool;
  toolAmount: number;
  isActive: boolean;
  isAutomated: boolean;
  output: OutputConfig | null;
  soundBindings: SoundBinding[];
}
export interface DeskMsg { type: 'desk'; at: SenderMs; patch: Partial<DeskState> }

/**
 * The fingers on the plate, as events, not as a snapshot: a stroke's every
 * sample counts (a drag laid between two frames is dye on the plate), and a
 * snapshot a frame would drop the moves between. The page maps each pointer
 * to the plate's uv with the last `shot` it was sent (50c-1a), so the engine
 * never sees the page's pixels; the hand's state (its stroke, its clock, the
 * drops it has laid) is the engine's. Batched: the page sends what arrived
 * since its last frame in one message, each sample with its own event time.
 */
export interface HandSample { id: number; phase: 'down' | 'move' | 'up' | 'cancel'; x: number; y: number; at: SenderMs; force?: number }
export interface HandsMsg { type: 'hands'; samples: HandSample[] }

/**
 * The cover glass pressed down by a hand (50d-5e-1b): how hard, as the
 * `FluidSimulation.coverHand` the cover's ledger reads each step (lib/cover.ts:
 * a press thins the gap and squeezes liquid to the rim, a lift draws it back),
 * on one layer, or on none (`layer: null`, every layer let go). The page works
 * the press out from the pinch (components/coverPinch.ts), because the pinch is
 * two of the page's pointers and the hand's weight is a desk matter; the engine
 * only lays it on the glass.
 *
 * Why it is a word of its own and not a `hands` sample or a `command`. A hand
 * sample is a point that moves and paints; the press is a level the glass
 * holds until the next one, and the ledger integrates it over its own steps,
 * so a missed sample would leave the glass pressed, not a stroke short. A
 * command is an act the desk takes once (a preset, a clear); the press rides
 * the pinch at the pointer's rate. Until this it was the worker lane's own
 * word (50d-5e-1), so the Mac helper had to route it past the engine's reader
 * by name; now both hosts read it as the engine's.
 *
 * Why no `at`. Every other input carries its sender's time so the engine can
 * place it in its own clock; the press is the newest level, read whole by the
 * next step whenever it lands, and nothing it does depends on when within the
 * frame it arrived. The shape is the one proposed in the plan, unchanged.
 */
export interface CoverMsg { type: 'cover'; layer: number | null; hand: number }

/**
 * A gesture from a hand that is not this screen's pointer: the phone, a MIDI
 * pad, the assistant, a check. The shape of `PlateGesture`
 * (components/visualizerHandle.ts), repeated here because the engine may not
 * import components/; it moves here when the handle does.
 */
export interface WireGesture {
  tool: string; x: number; y: number; dx?: number; dy?: number; color?: string; clear?: boolean;
  layer?: number; amount?: number; id?: number; liquid?: LiquidType; gain?: number;
}
export interface GestureMsg { type: 'gesture'; at: SenderMs; source: InputSource; gesture: WireGesture }

/** What a look, a preset or a plate carries besides its settings (the handle's `extras`). */
// `fromPreset` is the built-in a saved look was copied from. It rides with the
// dyes because a worker, the Mac's helper and a cast screen have no list of
// saved looks to ask, and everything keyed by a built-in's id (lib/lookOrigin)
// has to answer for the copy there too.
export interface PresetExtras { contract?: number[] | null; injectStyles?: string[] | null; liquids?: string[] | null; fromPreset?: string | null }

/**
 * The handle's acts, one `op` each (components/visualizerHandle.ts). The
 * component's counters (`seedCount`, `clearTrigger`, `drainTrigger`,
 * `spinFlick`) become acts too: a counter is how a prop says "again", and a
 * message says it by arriving. An act that answers (`rack`'s dissolve plan,
 * `pinBack`'s yes) carries an `id`, and the engine answers it as an `answer`.
 */
export type Command =
  | { op: 'seed' }
  | { op: 'clear' }
  | { op: 'drain' }
  | { op: 'spinFlick'; layer: number }
  | { op: 'pour'; gust?: number }
  | { op: 'applyPreset'; presetId: string; extras?: PresetExtras; phase?: LookPhase }
  | { op: 'adoptPreset'; presetId: string; extras?: PresetExtras }
  | { op: 'handoff'; seconds: number; phase?: LookPhase }
  | { op: 'handBlend'; blend: HandBlend | null }
  | { op: 'rack'; seconds: number; back?: boolean; two?: boolean }
  | { op: 'deck'; seconds: number; to: 0 | 1 }
  | { op: 'pinBack'; presetId: string; name: string }
  | { op: 'sendBack'; presetId: string | null; look: VisualizerSettings | null; seconds: number; name?: string | null; extras?: PresetExtras }
  | { op: 'paletteWindow'; size: number | null; lead: number }
  | { op: 'injectStyle'; styles: string[] }
  | { op: 'plateLiquids'; ids: string[] }
  | { op: 'harmony'; indices: number[] }
  | { op: 'harmonyLock'; indices: number[] | null; recolourSeconds?: number }
  | { op: 'evolvePalette' }
  | { op: 'theme'; theme: string; energy?: number }
  | { op: 'tilt'; x: number; y: number }
  | { op: 'stepDyes' }
  | { op: 'pace'; sample: PaceSample }
  | { op: 'pourText'; rows: { text: string; weight?: number }[]; colour?: string; logo?: { picture: PictureRef; aspect: number } }
  | { op: 'envelopes'; velocity?: number; from?: 'note' | 'pad' }
  | { op: 'noteVoice'; event: MidiEvent; target: Extract<MidiTarget, { kind: 'voices' }> }
  /** The film on or off, and which kind; its frames follow as `picture`s (50d-5e-2b). */
  | { op: 'film'; kind: FilmKind }
  | { op: 'stopFilm' }
  | { op: 'clearMark' }
  /*
    The Logo Reveal's press (PLAN 37x-12e, lib/logoReveal.ts): the loaded mark
    poured as thick ink and held. A press is a moment the page's module state
    held, which no engine in another realm could read; as a command it is
    asked again in the engine's own realm. `beats` is a song show's hold and
    is left out of a plain press, which holds for the Logo hold setting (left
    out, not undefined: a line of JSON has no undefined to carry).
  */
  | { op: 'logoReveal'; beats?: number }
  /*
    What the page asks of the cartridge slot (PLAN 34a-10b, lib/cartridgeBridge.ts):
    play a file's shader, play one the engine holds built in, move its dials,
    or take it off. Like the Logo Reveal's press it was module state on the
    page that no engine in another realm could read. The ask is JSON whole.
  */
  | { op: 'cartridge'; ask: CartridgeAsk }
  | { op: 'stage'; size: { width: number; height: number } | null }
  | { op: 'snapshot'; act: 'take' | 'restore' | 'drop'; snapshotId: number };
export interface CommandMsg { type: 'command'; at: SenderMs; source: InputSource; id?: number; command: Command }

/**
 * The ear's reading, each ear tick (60 a second), on the ear's own port.
 * The raw spectrum and wave (`frequencyData`, `timeDomainData`, `spectrum`)
 * stay in the ear: nothing in the frame reads them (checked 2026-12-12: only
 * the page's meters, the song render's levels and the cast sender do), and
 * they are four fifths of a reading's bytes. Times inside the reading
 * (`time`, each onset's `at`) are on the ear's clock, as `at` is.
 */
export type WireReading = Omit<AudioReading, 'spectrum'>;
export interface EarBands { volume: number; bass: number; mid: number; treble: number; energy: number; spectralCentroid: number; timbre: number; complexity: number; passage?: number }
/**
 * `bands` is `null` when there is no ear to read (none started, the
 * microphone off, a cast receiver's plate before its first reading), as a
 * render step's is: the plate reads "no sound" differently from a silent one
 * (no music air, no bass on the dish, the debug hook's `heard: null`), so a
 * reading of zeros would not say the same thing (PLAN 50d-5d-2).
 *
 * `heard` (PLAN 54i-13a), on the same clock as `at`: when the Mac heard the
 * sample the reading ends on, from the native app's tap stamp
 * (`tapClock.ts`). Only the Mac's own ear sends it (`macEar.ts`), and only
 * while the source is the System audio tap, so the helper can read how old
 * the sound is when it lands (`tapAge` in its readback). Absent everywhere
 * else, which is the line as it always was.
 */
export interface EarMsg { type: 'ear'; at: SenderMs; bands: EarBands | null; reading: WireReading | null; heard?: SenderMs }

/** The tempo when it is not the microphone's (MIDI clock, tap, Link, the DAW): sent when its beat or period changes, `beatAt` on the sender's clock. */
export interface TempoMsg { type: 'tempo'; at: SenderMs; reading: TempoReading | null }

/**
 * What a camera sees, twenty times a second: the room's (`room`) or the film
 * projector's own picture (`film`). `SceneReading` (lib/sceneSense.ts) with
 * its two flow lattices (24 by 24 floats) as the float32 bytes in base64, and
 * without its `motion` lattice, which nothing on the engine's side reads
 * (the patch bay reads the room's numbers, `RoomStir` its flow). As decimal
 * JSON the three lattices were 35 KB a reading, 700 KB a second, most of the
 * lane (`npm run enginewire` measured it, 2026-12-12); as bytes the two are
 * 6 KB, and they come back the same floats to the bit.
 */
export type WireScene = Omit<SceneReading, 'flowX' | 'flowY' | 'motion'> & { flowX: string; flowY: string };
export interface SceneMsg { type: 'scene'; at: SenderMs; which: 'room' | 'film'; reading: WireScene | null }

/**
 * A picture for the plate: a still poured in (`image`, the handle's
 * `injectImage`), a film's frame (`film`, sent at the film's own rate by
 * whoever decodes it: the page on the web, the app on the Mac, 13-native-6b-3),
 * or the mark (`mark`, a logo or title card, once). A film's frame never
 * goes as `pixels`: a small one is 300 KB of base64, seven megabytes a second
 * at the film's rate, which is the lane the pictures were taken off. A still
 * and the mark do, to the Mac app's helper, once each and at a bounded size
 * (`components/plateWorkerPictures.ts` `POUR_PIXELS`, `MARK_PIXELS`), and so
 * does the logo poured with words (`pourText`).
 *
 * A poured video's frame (`pour`, 50d-5e-2b) is a film's frame in all of
 * that but where it goes: onto the plate as liquid, every frame until the
 * next arrives, not over it as light. `picture` null takes it back (the
 * video paused or stopped), because a frame left standing would go on being
 * poured; a film left standing is only a still. `source` names the hand-over
 * it came from: another one is another video, whose first frame is a cut and
 * not motion, so the pour starts afresh (`frame/room.ts`).
 */
export type PictureMsg =
  | { type: 'picture'; at: SenderMs; use: 'image' | 'mark'; picture: PictureRef }
  | { type: 'picture'; at: SenderMs; use: 'film'; picture: Exclude<PictureRef, { kind: 'pixels' }> }
  | { type: 'picture'; at: SenderMs; use: 'pour'; source: string; picture: Exclude<PictureRef, { kind: 'pixels' }> | null };

/**
 * A song render (the handle's `render()`): the plate stepped offline, a frame
 * per call, at the render's own times, and its frames handed back as
 * pictures. `step` carries the reading for that frame, since an offline
 * render has no ear.
 *
 * `begin` carries the seed the look is laid from (PLAN 50d-5c-2). On one
 * thread the renderer sets it (`setShowSeed`) before it calls `begin`, and
 * the engine reads it from the same module; an engine on another thread has
 * its own copy of that module, so the seed has to come with the message or
 * the same song and seed give a different film. Left out, the engine lays
 * from the seed it has (a host that shares the renderer's thread).
 */
export type RenderAct =
  | { act: 'begin'; fps: number; width: number; height: number; stepRate?: number; grid?: number | null; lookId?: string | null; digest?: boolean; seed?: number }
  | { act: 'step'; timestampUs: number; durationUs: number; bands: EarBands | null; reading: WireReading | null }
  | { act: 'settle' }
  | { act: 'end' };
export interface RenderMsg { type: 'render'; id: number; render: RenderAct }

/**
 * A question the page asked by calling the handle and reading the answer at
 * once. Across a thread every answer is a message later, so the page asks by
 * id and the engine answers in an `answer`. What the page needs every frame
 * (where the plate is drawn, for the pointer and `wallToPlate`) is pushed in
 * `shot` instead, so no ask sits on a frame's path.
 *
 * The `?debug` report crosses in two asks, beside 50c-1a's `shot` (PLAN
 * 50c-2b; the parts are named in `reportParts.ts`). `debug` asks for its
 * values (a key, or the whole report for an empty one), copied: the live
 * objects (`governor`, `fluids`, `settings`) come back as what they held when
 * asked, not as objects a check can write to. `debugCall` asks the engine to
 * call one of the report's functions by name, its reads (`plateStats`,
 * `tool`) and its acts (`throwFrames`, `markTest`), with arguments JSON
 * keeps. What stays on the page (`wallToPlate`, `aimProbe`, `plateAt`,
 * `pinch`) is never asked for.
 *
 * A crash report's two engine parts cross as two more (PLAN 50c-2e): on the
 * worker path the engine registers its GPU and its frame with the worker's
 * own copy of `lib/crashLog.ts`, and the page's report, which is the one a
 * person sends, had neither. `reportGpu` asks for the adapter, format and
 * limits and whether the device is lost, at the moment of the report;
 * `reportGrab` for the plate's frame, read back from the stage's texture (a
 * presented canvas reads back black), as RGBA rows in a `pixels` picture so
 * it survives JSON like every other answer here, thinned to the report's
 * width on the engine's side so a 4K plate is not 44 MB of base64.
 */
export type Ask =
  | { what: 'kicks' }
  | { what: 'songShape' }
  | { what: 'macroCentre' }
  | { what: 'layerReport' }
  | { what: 'motionReport' }
  | { what: 'dyeRoom' }
  | { what: 'describePlate' }
  | { what: 'plateReading'; voices: number }
  | { what: 'digest' }
  | { what: 'debug'; key: string }
  | { what: 'debugCall'; key: ReportCall; args: ReportArg[] }
  | { what: 'reportGpu' }
  | { what: 'reportGrab'; maxWidth: number };
export interface AskMsg { type: 'ask'; id: number; ask: Ask }

/** A clock ping; the engine replies at once with its own time. */
export interface ClockMsg { type: 'clock'; port: EnginePort; sent: SenderMs }

export interface CloseMsg { type: 'close' }

export type EngineIn =
  | HelloMsg | OpenMsg | ResizeMsg | SettingsMsg | DeskMsg | HandsMsg | CoverMsg | GestureMsg | CommandMsg
  | EarMsg | TempoMsg | SceneMsg | PictureMsg | RenderMsg | AskMsg | ClockMsg | CloseMsg;

// ─── Engine → host ───────────────────────────────────────────

/** The device is up and the first frame drawn (as 6a's `ready`). */
export interface ReadyMsg { type: 'ready'; adapter: string; features: string[]; grid: number; stepRate: number }

/**
 * Each frame, what the page needs to place a pointer on the plate and to
 * draw the desk's overlays: the closeup camera and the dishes' spread as
 * drawn (`MacroShot`), each layer's turn, the back layer's view. With it the page answers `wallToPlate` and
 * `drawnRect` itself, at once, as it did. About 150 bytes.
 */
export interface ShotMsg {
  type: 'shot'; frame: number; at: SenderMs;
  cx: number; cy: number; zoom: number; whip: number; dishSpread?: number;
  turns: number[]; layer1View: { zoom: number; dx: number; dy: number };
}

/** The engine's status (`onEngineStatus` today), ten times a second and on any change of grid or solver. */
export interface StatusMsg { type: 'status'; status: EngineStatus }

/** The look's phase, when it changes. */
export interface PhaseMsg { type: 'phase'; phase: LookPhase }

/**
 * What the component calls back today: the back look let go
 * (`onBackLookCleared`), a sound trigger to run (`onSoundTrigger`), the magnet
 * or a ferrofluid pour asking the app for the setting that shows it
 * (`onMagnetInHand`, `onFerrofluidPoured`), and a painted gesture for the
 * performance recorder (`onManualGesture`). `onAim` and `onPinchZoom` stay on
 * the page with the pointer: they are the page's hands, not the engine's.
 */
export type EngineEvent =
  | { event: 'backLookCleared' }
  | { event: 'soundTrigger'; bindingId: string }
  | { event: 'magnetInHand'; ferrofluid: boolean }
  | { event: 'ferrofluidPoured' }
  | { event: 'manualGesture'; gesture: { tool: string; x: number; y: number; dx?: number; dy?: number; color?: string; clear?: boolean } }
  /**
   * Whether the plate is held to a stage (a render's frame, or the app's
   * `setStage`): the page fits its canvas inside its box while it is (PLAN
   * 50d-5d-2; it was a state setter the page lent the engine).
   */
  | { event: 'staged'; staged: boolean }
  /**
   * The first frame drawn after the plate stepped (with the show paused, the
   * first frame drawn at all): what the opening picture was covering for
   * (`introPlateFrame` in `lib/intro.ts`). Said only by an engine that runs
   * away from the page, a worker or the Mac app's helper, whose frame loop has
   * no document to take the picture down in (13-native-1h-13: under the helper
   * it stood over a lit plate for its whole sixty second cap).
   */
  | { event: 'plateFrame' }
  /**
   * What a cartridge's shader came to when the GPU compiled it (34a-10b): the
   * page shows a stranger's file as playing only once this says `ok`, and the
   * error's first lines when it does not. Said only by an engine away from the
   * page; an engine on the page tells the page's listeners itself.
   */
  | { event: 'cartridge'; id: string; ok: boolean; error: string };
export interface EventMsg { type: 'event'; at: SenderMs; event: EngineEvent }

/** The answer to an `ask`, a `command` with an id, or a `render` act; `error` in place of `value` when it failed. */
export type AnswerValue =
  | { what: 'kicks'; kicks: number }
  | { what: 'songShape'; report: unknown }
  | { what: 'macroCentre'; centre: { x: number; y: number } | null }
  | { what: 'layerReport'; layers: { index: number; fill: number; colour: string }[] }
  | { what: 'motionReport'; motion: { speed: number; turning: number; driftX: number; driftY: number } | null; zones?: { left: string; centre: string; right: string; top: string; bottom: string; edge: string[] } | null }
  | { what: 'dyeRoom'; room: number }
  | { what: 'describePlate'; contract: number[] | null; injectStyles: string[]; liquids: string[]; fromPreset: string | null }
  | { what: 'plateReading'; reading: { wetness: number; colour: [number, number, number]; cells: number[]; flow: number; swirl: number } | null }
  | { what: 'digest'; digest: FrameDigest | null }
  | { what: 'debug'; value: unknown }
  | { what: 'debugCall'; value: unknown }
  | { what: 'reportGpu'; gpu: Record<string, unknown> | null }
  | { what: 'reportGrab'; frame: { picture: Extract<PictureRef, { kind: 'pixels' }>; painted: boolean } | null }
  | { what: 'rack'; plan: DissolvePlan }
  | { what: 'pinBack'; pinned: boolean }
  | { what: 'renderBegun'; grid: number; lookId: string; stepRate: number }
  | { what: 'renderFrame'; picture: PictureRef }
  | { what: 'done' };
export interface AnswerMsg { type: 'answer'; id: number; value?: AnswerValue; error?: string }

/**
 * What went wrong on the engine's side: a device lost, out of memory, a GPU
 * validation error, a crash in the frame. `report` is the crash log's part
 * (lib/crashLog.ts) the page files with its own.
 */
export interface FaultMsg { type: 'fault'; kind: 'deviceLost' | 'outOfMemory' | 'gpuError' | 'crash'; message: string; report?: unknown }

/** The reply to a `clock` ping: the sender's time echoed and the engine's own. */
export interface ClockReplyMsg { type: 'clockReply'; port: EnginePort; sent: SenderMs; engine: number }

export type EngineOut = ReadyMsg | ShotMsg | StatusMsg | PhaseMsg | EventMsg | AnswerMsg | FaultMsg | ClockReplyMsg;

// ─── Every type, with its rate ───────────────────────────────

/**
 * How often each message is sent at most, a second, in a show: what
 * `npm run enginewire` multiplies by each message's measured bytes to hold
 * the control lane's total under its bar. A rate of 0 is a message sent on
 * an act (a preset, a question), not on a clock. `picture` counts a film's
 * frames (30 a second), which go by reference and so cost the lane little.
 */
export const ENGINE_IN_RATES: Record<EngineIn['type'], number> = {
  hello: 0, open: 0, resize: 0, close: 0,
  settings: 60, desk: 60,
  hands: 60, cover: 60, gesture: 60, command: 10,
  ear: 60, tempo: 2, scene: 20,
  picture: 30, render: 0, ask: 10, clock: 2,
};
export const ENGINE_OUT_RATES: Record<EngineOut['type'], number> = {
  ready: 0, shot: 120, status: 10, phase: 0, event: 10, answer: 10, fault: 0, clockReply: 2,
};

/** The message types, in the order above; a host checks a line's `type` against these before it acts on it. */
export const ENGINE_IN_TYPES = Object.keys(ENGINE_IN_RATES) as EngineIn['type'][];
export const ENGINE_OUT_TYPES = Object.keys(ENGINE_OUT_RATES) as EngineOut['type'][];

/**
 * A line from the other side names a message type this version knows, or null
 * (the Node helper's guard on its pipe). It reads the `type` only: the
 * sender is the app's own page or helper, never the network, so the guard is
 * there to drop a stale version's line, not to validate each field.
 */
export function readEngineIn(x: unknown): EngineIn | null {
  return x !== null && typeof x === 'object' && (ENGINE_IN_TYPES as string[]).includes((x as { type?: unknown }).type as string) ? x as EngineIn : null;
}
export function readEngineOut(x: unknown): EngineOut | null {
  return x !== null && typeof x === 'object' && (ENGINE_OUT_TYPES as string[]).includes((x as { type?: unknown }).type as string) ? x as EngineOut : null;
}

// ─── The two readings that are not JSON as the page holds them ──

/**
 * The ear's reading as the wire carries it: the spectrum left behind (the
 * frame never reads it) and every field left `undefined` dropped, since JSON
 * drops it anyway and a worker would not, which is a difference between the
 * hosts. Arrays and the onsets are copied, so a reading the ear refills in
 * place is not changed under a message in flight.
 */
export function wireReading(r: AudioReading): WireReading {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    if (k === 'spectrum' || v === undefined) continue;
    // A typed array spread into an object would cross as `{"0":…}`: refuse it, so a new one is a decision, not a drift.
    if (ArrayBuffer.isView(v)) throw new Error(`wireReading: ${k} is a typed array; carry it as bytes or leave it in the ear`);
    out[k] = Array.isArray(v) ? v.slice() : k === 'onsets' ? structuredClone(v) : v && typeof v === 'object' ? { ...v } : v;
  }
  return out as WireReading;
}

/**
 * An `ear` as the wire carries it: the bands as numbers, the reading as
 * `wireReading`'s copy, and `heard` when the line has one. This was a local
 * in `plateWorker.ts` that rebuilt the line field by field, and when 54i-13a
 * added `heard` (when the Mac's tap heard the sound) it was left out: every
 * one of the 3072 Mac ear lines in the MacBook Pro's first reading carried
 * `heard` into this copy and none came out, so the helper's `tapAge` read
 * null in the app while `npm run enginehop`, which feeds the helper directly,
 * read it fine. Here, beside the other wire forms, `enginehop`'s lane lines
 * send the Mac ear's own line through it.
 */
export function wireEar(m: EarMsg): EarMsg {
  const b = m.bands;
  return {
    type: 'ear', at: m.at,
    bands: b && { volume: b.volume, bass: b.bass, mid: b.mid, treble: b.treble, energy: b.energy, spectralCentroid: b.spectralCentroid, timbre: b.timbre, complexity: b.complexity, passage: b.passage },
    reading: m.reading && wireReading(m.reading as unknown as AudioReading),
    ...(typeof m.heard === 'number' ? { heard: m.heard } : {}),
  };
}

/** Float32 lattice to base64 and back: bytes, so the floats return to the bit (btoa/atob: page, worker and Node alike). */
const toB64 = (a: Float32Array): string => bytesToB64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
const fromB64 = (s: string): Float32Array => new Float32Array(bytesFromB64(s).buffer);

/**
 * Bytes to base64 and back, as a `pixels` picture carries its RGBA rows (the
 * mark sent to a thread that takes no bitmap, PLAN 37x-12e). In pieces of
 * 8 KB, since a spread of a whole picture's bytes is more arguments than a
 * call may take.
 */
export function bytesToB64(u: Uint8Array | Uint8ClampedArray): string {
  let bin = '';
  for (let i = 0; i < u.length; i += 0x2000) bin += String.fromCharCode(...u.subarray(i, i + 0x2000));
  return btoa(bin);
}
export function bytesFromB64(s: string): Uint8Array {
  const bin = atob(s), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
/** A `pixels` picture's bytes read back; null where it has no size, or fewer bytes than its size says (cut short on the way). */
export function pixelsFrom(p: Extract<PictureRef, { kind: 'pixels' }>): { width: number; height: number; data: Uint8Array } | null {
  if (!(p.width > 0) || !(p.height > 0)) return null;
  const data = bytesFromB64(p.rgba);
  return data.length < p.width * p.height * 4 ? null : { width: p.width, height: p.height, data };
}

/** The camera's reading as the wire carries it: its flow lattices as bytes, its motion lattice left behind. */
export function wireScene(s: SceneReading): WireScene {
  const { flowX, flowY, motion: _motion, people, ...rest } = s;
  return { ...rest, flowX: toB64(flowX), flowY: toB64(flowY), people: people.map((p) => ({ ...p })) };
}

/** The engine's side: the reading back as the frame reads it, with an empty motion lattice (nothing there reads it). */
export function sceneFromWire(w: WireScene): SceneReading {
  const flowX = fromB64(w.flowX), flowY = fromB64(w.flowY);
  return { ...w, flowX, flowY, motion: new Float32Array(flowX.length), people: w.people.map((p) => ({ ...p })) };
}
