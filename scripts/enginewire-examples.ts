/**
 * One of every engine message, and one of every variant inside one, typed
 * against src/engine/messages.ts (PLAN 50d-3, 13-native-6b-1). `npm run lint`
 * typechecks this file, so an example that drifts from the shape (a tool the
 * hands do not have, a setting that is not a setting) is a type error, and a
 * message type, command, ask, answer, event or render act with no example
 * here is one too: each map is keyed by the union's own discriminant.
 * `scripts/enginewire.mjs` sends all of them through JSON.
 *
 * Every optional field is filled somewhere, so a field that would not survive
 * the wire (left `undefined`, a NaN, a typed array) is sent at least once.
 */
import type {
  EngineIn, EngineOut, Command, Ask, AnswerValue, EngineEvent, RenderAct, PictureRef, DeskState, EarBands, HandSample,
} from '../src/engine/messages.ts';
import { ENGINE_WIRE_VERSION, wireReading, wireScene } from '../src/engine/messages.ts';
import type { AudioReading } from '../src/lib/audioFeatures.ts';
import type { SceneReading } from '../src/lib/sceneSense.ts';
import type { EngineStatus } from '../src/lib/platform.ts';
import { DEFAULT_SETTINGS, DEFAULT_LIQUID_TYPES } from '../src/types.ts';
import { DEFAULT_OUTPUT } from '../src/lib/outputConfig.ts';

type ByType<U extends { type: string }> = { [K in U['type']]: Extract<U, { type: K }> };
type ByKey<U, D extends keyof U> = { [K in U[D] & string]: Extract<U, Record<D, K>> };

export function engineExamples(reading: AudioReading, scene: SceneReading) {
  const at = 81234.567;
  const liquid = DEFAULT_LIQUID_TYPES[1] ?? DEFAULT_LIQUID_TYPES[0];
  const bands: EarBands = { volume: 0.61, bass: 0.72, mid: 0.44, treble: 0.31, energy: 0.58, spectralCentroid: 2140.5, timbre: 0.36, complexity: 0.29, passage: 0.52 };
  const desk: DeskState = {
    activeLayer: 0, selectedLiquid: liquid, activeTool: 'dropper', toolAmount: 1, isActive: true, isAutomated: true, output: DEFAULT_OUTPUT,
    soundBindings: [
      { id: 'kick-pour', source: 'kick', target: { kind: 'preset', presetId: 'classic' } },
      { id: 'mids-speed', source: 'tonalMid', target: { kind: 'setting', key: 'dishSpread', min: 0, max: 1 }, depth: 0.4 },
    ],
  };
  // A page frame's pointer samples: two fingers, two coalesced moves each at 120 Hz, one with a trackpad's force.
  const samples: HandSample[] = [];
  for (const id of [1, 2]) for (const k of [0, 1]) samples.push({ id, phase: k ? 'move' : 'down', x: 0.4123 + k * 0.0021, y: 0.5871 - id * 0.1, at: at + k * 4.1, ...(id === 2 ? { force: 0.37 } : {}) });
  const status: EngineStatus = {
    label: 'WebGPU · 512² · 1.0x', engine: 'webgpu', grid: 512, dpr: 2, tier: 'native', gpu: 'strong', renderer: 'GPU',
    governed: true, steppedDown: false, gpuUnavailable: false, frameMs: 8.33, gpuLagMs: 6.1, simMs: 2.4, layers: 2,
    stepsPerSec: 120, stepRate: 120, otherMs: 1.2, workMs: 5.7, moves: ['512 → 768'],
    gpuPasses: Array.from({ length: 14 }, (_, i) => ({ label: `pass ${i}`, ms: 0.12 * (i + 1) })),
  };
  const surface: PictureRef = { kind: 'surface', id: 4711, width: 1920, height: 1080 };
  // A logo once: 8 by 4 pixels of RGBA, base64.
  const pixels: PictureRef = { kind: 'pixels', width: 8, height: 4, rgba: Buffer.from(Array.from({ length: 8 * 4 * 4 }, (_, i) => (i * 37) & 255)).toString('base64') };
  const extras = { contract: [0.2, 0.8], injectStyles: ['swirl'], liquids: ['water', 'oil'] };
  const phase = { phaseAmount: 0.7, phaseScale: 1.1 };

  const commands: ByKey<Command, 'op'> = {
    seed: { op: 'seed' }, clear: { op: 'clear' }, drain: { op: 'drain' },
    spinFlick: { op: 'spinFlick', layer: 1 },
    pour: { op: 'pour', gust: 0.6 },
    applyPreset: { op: 'applyPreset', presetId: 'classic', extras, phase },
    adoptPreset: { op: 'adoptPreset', presetId: 'lava', extras: { contract: null, injectStyles: null, liquids: null } },
    handoff: { op: 'handoff', seconds: 8, phase },
    handBlend: { op: 'handBlend', blend: { at: 0.02, side: 0, start: { from: phase, to: { id: 'mike-kills', phase } } } },
    rack: { op: 'rack', seconds: 4, back: true, two: false },
    deck: { op: 'deck', seconds: 2, to: 1 },
    pinBack: { op: 'pinBack', presetId: 'night-sea', name: 'Night Sea' },
    sendBack: { op: 'sendBack', presetId: null, look: DEFAULT_SETTINGS, seconds: 6, name: 'My look', extras },
    paletteWindow: { op: 'paletteWindow', size: null, lead: 2 },
    injectStyle: { op: 'injectStyle', styles: ['bloom', 'swirl'] },
    plateLiquids: { op: 'plateLiquids', ids: ['water', 'ferrofluid'] },
    harmony: { op: 'harmony', indices: [1, 4, 7] },
    harmonyLock: { op: 'harmonyLock', indices: [2, 5], recolourSeconds: 3 },
    evolvePalette: { op: 'evolvePalette' },
    theme: { op: 'theme', theme: 'storm', energy: 0.8 },
    tilt: { op: 'tilt', x: -0.12, y: 0.31 },
    stepDyes: { op: 'stepDyes' },
    pace: { op: 'pace', sample: { activity: 0.4, dim: 0.1 } },
    pourText: { op: 'pourText', rows: [{ text: 'School', weight: 1.2 }, { text: 'of Rock' }], colour: 'contrast', logo: { picture: pixels, aspect: 2 } },
    envelopes: { op: 'envelopes', velocity: 0.9, from: 'pad' },
    noteVoice: { op: 'noteVoice', event: { kind: 'noteon', channel: 1, number: 60, value: 100 }, target: { kind: 'voices', tool: 'dropper', liquid: 'oil', attack: 0.02, release: 0.4, cap: 8, area: 0.3 } },
    film: { op: 'film', kind: 'camera' }, stopFilm: { op: 'stopFilm' }, clearMark: { op: 'clearMark' }, logoReveal: { op: 'logoReveal', beats: 8 },
    cartridge: { op: 'cartridge', ask: { builtIn: { id: 'fractal-tunnel', params: [0.8, 6, 1, 1, 1, 1, 1, 1, 0.5], mix: 1 } } },
    stage: { op: 'stage', size: { width: 3840, height: 2160 } },
    snapshot: { op: 'snapshot', act: 'take', snapshotId: 3 },
  };
  const asks: ByKey<Ask, 'what'> = {
    kicks: { what: 'kicks' }, songShape: { what: 'songShape' }, macroCentre: { what: 'macroCentre' }, layerReport: { what: 'layerReport' }, motionReport: { what: 'motionReport' },
    dyeRoom: { what: 'dyeRoom' }, describePlate: { what: 'describePlate' }, plateReading: { what: 'plateReading', voices: 4 },
    digest: { what: 'digest' }, debug: { what: 'debug', key: 'governor' }, debugCall: { what: 'debugCall', key: 'throwFrames', args: [10] },
    reportGpu: { what: 'reportGpu' }, reportGrab: { what: 'reportGrab', maxWidth: 960 },
  };
  const answers: ByKey<AnswerValue, 'what'> = {
    kicks: { what: 'kicks', kicks: 214 },
    songShape: { what: 'songShape', report: { now: { section: 'verse', energy: 0.4 }, bar: { n: 32 }, events: [{ kind: 'drop', seq: 3 }] } },
    macroCentre: { what: 'macroCentre', centre: { x: 0.51, y: 0.49 } },
    layerReport: { what: 'layerReport', layers: [{ index: 0, fill: 0.62, colour: '#ff8800' }, { index: 1, fill: 0.2, colour: '#2233ff' }] },
    motionReport: { what: 'motionReport', motion: { speed: 0.03, turning: -1.5, driftX: 0.01, driftY: -0.02 } },
    dyeRoom: { what: 'dyeRoom', room: 0.37 },
    describePlate: { what: 'describePlate', contract: null, injectStyles: ['swirl'], liquids: ['water'], fromPreset: 'lava-lamp' },
    plateReading: { what: 'plateReading', reading: { wetness: 0.7, colour: [0.9, 0.4, 0.1], cells: [1, 2, 3, 4], flow: 0.3, swirl: 0.1 } },
    digest: { what: 'digest', digest: { frame: 123456, grid: 512, look: 'classic', flipped: false, back: null } },
    debug: { what: 'debug', value: { rung: 3, ladder: [256, 384, 512, 768] } },
    debugCall: { what: 'debugCall', value: { mean: 0.42, max: 1.7 } },
    reportGpu: { what: 'reportGpu', gpu: { label: 'Apple GPU', gpuClass: 'apple', fallback: false, format: 'rgba16float', limits: { maxTextureDimension2D: 16384 }, lost: false } },
    reportGrab: { what: 'reportGrab', frame: { picture: { kind: 'pixels', width: 2, height: 1, rgba: 'AAAA/wAAAP8=' }, painted: true } },
    rack: { what: 'rack', plan: { delayMs: 250, seconds: 4 } },
    pinBack: { what: 'pinBack', pinned: true },
    renderBegun: { what: 'renderBegun', grid: 512, lookId: 'classic', stepRate: 60 },
    renderFrame: { what: 'renderFrame', picture: surface },
    done: { what: 'done' },
  };
  const events: ByKey<EngineEvent, 'event'> = {
    backLookCleared: { event: 'backLookCleared' },
    soundTrigger: { event: 'soundTrigger', bindingId: 'kick-pour' },
    magnetInHand: { event: 'magnetInHand', ferrofluid: true },
    ferrofluidPoured: { event: 'ferrofluidPoured' },
    manualGesture: { event: 'manualGesture', gesture: { tool: 'blow', x: 0.3, y: 0.6, dx: 0.02, dy: -0.01, color: '#44ccff', clear: false } },
    staged: { event: 'staged', staged: true },
    plateFrame: { event: 'plateFrame' },
    cartridge: { event: 'cartridge', id: 'fractal-tunnel', ok: false, error: 'line 12: unresolved value' },
  };
  const renderActs: ByKey<RenderAct, 'act'> = {
    begin: { act: 'begin', fps: 30, width: 1920, height: 1080, stepRate: 60, grid: null, lookId: 'classic', digest: true },
    step: { act: 'step', timestampUs: 1_000_000, durationUs: 33_333, bands, reading: wireReading(reading) },
    settle: { act: 'settle' }, end: { act: 'end' },
  };

  /** The examples a map stands for: the one the table counts first, the rest after it. */
  const IN: ByType<EngineIn> = {
    hello: { type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: 1765520433123.456 },
    open: { type: 'open', width: 3024, height: 1964, dpr: 2, target: { kind: 'surfaces', ids: [11, 12, 13] }, role: 'show', settings: DEFAULT_SETTINGS, desk, counts: { seeds: 3, clears: 1, drains: 0 } },
    resize: { type: 'resize', width: 3840, height: 2160, dpr: 1 },
    settings: { type: 'settings', at, source: 'ride', patch: { dishSpread: 0.734 } },
    desk: { type: 'desk', at, patch: { activeTool: 'blow', toolAmount: 0.8, selectedLiquid: liquid } },
    hands: { type: 'hands', samples },
    cover: { type: 'cover', layer: 1, hand: 0.6 },
    gesture: { type: 'gesture', at, source: 'remote', gesture: { tool: 'dropper', x: 0.3, y: 0.7, dx: 0.01, dy: 0.02, color: '#ff00aa', clear: false, amount: 0.6, layer: 0, id: 3, liquid, gain: 1.2 } },
    command: { type: 'command', at, source: 'desk', id: 7, command: commands.rack },
    ear: { type: 'ear', at, bands, reading: wireReading(reading) },
    tempo: { type: 'tempo', at, reading: { period: 476.19, beatAt: 81100.25, source: 'clock', seq: 214, bar: 3 } },
    scene: { type: 'scene', at, which: 'room', reading: wireScene(scene) },
    picture: { type: 'picture', at, use: 'film', picture: surface },
    render: { type: 'render', id: 9, render: renderActs.step },
    ask: { type: 'ask', id: 12, ask: asks.plateReading },
    clock: { type: 'clock', port: 'ear', sent: at },
    close: { type: 'close' },
  };
  const OUT: ByType<EngineOut> = {
    ready: { type: 'ready', adapter: 'GPU (Metal)', features: ['shader-f16', 'subgroups', 'float32-filterable'], grid: 512, stepRate: 120 },
    shot: { type: 'shot', frame: 123456, at, cx: 0.5123, cy: 0.4877, zoom: 1.5, whip: 0.25, dishSpread: 0.4137, turns: [0.1234, -0.05], layer1View: { zoom: 1, dx: 0.01, dy: -0.02 } },
    status: { type: 'status', status },
    phase: { type: 'phase', phase },
    event: { type: 'event', at, event: events.soundTrigger },
    answer: { type: 'answer', id: 7, value: answers.rack },
    fault: { type: 'fault', kind: 'deviceLost', message: 'GPU device was lost', report: { reason: 'unknown', frame: 123456 } },
    clockReply: { type: 'clockReply', port: 'ear', sent: at, engine: 81236.002 },
  };

  /** Every other variant, as the message that carries it, so each crosses the wire too. */
  const variants: (EngineIn | EngineOut)[] = [
    ...Object.values(commands).map((command, i): EngineIn => ({ type: 'command', at, source: 'desk', id: i, command })),
    ...Object.values(asks).map((ask, i): EngineIn => ({ type: 'ask', id: i, ask })),
    ...Object.values(answers).map((value, i): EngineOut => ({ type: 'answer', id: i, value })),
    { type: 'answer', id: 99, error: 'no plate yet' },
    ...Object.values(events).map((event): EngineOut => ({ type: 'event', at, event })),
    ...Object.values(renderActs).map((render, i): EngineIn => ({ type: 'render', id: i, render })),
    // The Reveal logo press with no beats of its own: the engine holds it for the setting's (37x-12e).
    { type: 'command', at, source: 'desk', id: 98, command: { op: 'logoReveal' } },
    // The cartridge slot's other three asks: a file's own shader, the dials moved, and off (34a-10b).
    { type: 'command', at, source: 'desk', id: 99, command: { op: 'cartridge', ask: { play: { id: 'a-file', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv, param(0u), 1.0); }', params: [0.5], palette: ['#112233', '#445566', '#778899'], mix: 0.75, usesFeedback: false } } } },
    { type: 'command', at, source: 'desk', id: 100, command: { op: 'cartridge', ask: { set: { params: [0.25], mix: 0.5 } } } },
    { type: 'command', at, source: 'desk', id: 101, command: { op: 'cartridge', ask: { stop: true } } },
    { type: 'picture', at, use: 'mark', picture: pixels },
    { type: 'picture', at, use: 'image', picture: surface },
    { type: 'picture', at, use: 'pour', source: '1:clip', picture: surface },
    { type: 'picture', at, use: 'pour', source: '', picture: null },
    { type: 'ear', at, bands, reading: null },
    { type: 'ear', at, bands: null, reading: null },
    { type: 'scene', at, which: 'film', reading: null },
    { type: 'tempo', at, reading: { period: 500, beatAt: null, source: 'manual', seq: 1 } },
    { type: 'desk', at, patch: { output: null, soundBindings: [] } },
    { type: 'open', width: 800, height: 600, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'draft', settings: DEFAULT_SETTINGS, desk, counts: { seeds: 0, clears: 0, drains: 0 } },
    { type: 'fault', kind: 'crash', message: 'frame threw' },
    { type: 'hello', port: 'app', version: ENGINE_WIRE_VERSION, origin: 1765520433000 },
  ];
  return { IN, OUT, variants, counts: {
    commands: Object.keys(commands).length, asks: Object.keys(asks).length, answers: Object.keys(answers).length,
    events: Object.keys(events).length, renderActs: Object.keys(renderActs).length,
  } };
}
