/**
 * The phone's half of the home-network link to the ChromaGlass TV app
 * (contract: `docs/near.md` in the TV ear kit).
 *
 * The native plugin (`TvNear` in `ios/App/App/TvNear.swift` and
 * `android/app/src/main/java/app/chromaglass/TvNearPlugin.java`) does only
 * Bonjour/NSD browsing, raw TCP lines, raw UDP datagrams and the screen wake
 * flag; it decides nothing. Every rule of the wire lives here, with no
 * Capacitor import and no DOM dependency, so Node can exercise the whole
 * client against the pretend TV on real sockets.
 *
 * The phone is the TV's ear first. It may also pick the look and change the
 * TV's three settings (`songs`, `facts`, `lamp`). It never touches the liquid:
 * playing by hand stays with the Mac app.
 */

export const TV_NEAR_VERSION = 1;
export const TV_NEAR_SERVICE = '_chromaglass-tv._tcp';
export const TV_NEAR_MAX_LINE = 4096;
export const TV_NEAR_TOKEN_BYTES = 4;
export const TV_NEAR_MEASURE_BYTES = 8;
export const TV_NEAR_PACKET_BYTES = TV_NEAR_TOKEN_BYTES + TV_NEAR_MEASURE_BYTES;

export const TV_NEAR_HELLO_MS = 5000;
export const TV_NEAR_STILL_MS = 5000;
export const TV_NEAR_QUIET_MS = 15000;
export const TV_NEAR_TICK_MS = 500;
export const TV_NEAR_NO_TV_MS = 3000;

export const TV_NEAR_ASKS_PER_SECOND = 10;
// Bounds incoming lines per second so a stuck or hostile TV cannot keep the page busy.
const TV_NEAR_LINES_PER_SECOND = 30;
export const TV_NEAR_LAMP_DEBOUNCE_MS = 100;
export const TV_NEAR_MAX_LOOKS = 32;
export const TV_NEAR_MAX_NAME = 64;
export const TV_NEAR_PHONE_NAME_MAX = 32;

export const TV_NEAR_LAMP_MIN = 40;
export const TV_NEAR_LAMP_MAX = 100;
export const TV_NEAR_LAMP_STEP = 10;
export const TV_NEAR_LAMP_VALUES = [40, 50, 60, 70, 80, 90, 100] as const;

export type TvNearFacts = 0 | 1 | 2;
export type TvNearLamp = (typeof TV_NEAR_LAMP_VALUES)[number];

export interface TvNearFound {
  id: string;
  name: string;
}

/** Validated whole state reported by the TV. */
export interface TvNearState {
  looks: string[];
  look: number;
  lamp: TvNearLamp;
  /** Optional Night warm-gel level (`0..2`) advertised by Lamp / compatible TVs. */
  night?: number;
  facts: TvNearFacts;
  /** Absent while `locked` is true. */
  songs?: boolean;
  /** True while only one look is open on the TV. */
  locked?: true;
}

export interface TvNearCalibrationPayload {
  calibratedAt?: number;
  noiseFloor: number;
  inputGain: number;
  bandEq: { bass: number; mid: number; treble: number };
  summary?: string;
}

/**
 * The five numbers of a profile and nothing else, for the app's own listener:
 * the date and the sentence are the page's.
 */
function calibrationForListener(profile: TvNearCalibrationPayload | null): TvNearCalibrationPayload | null {
  if (!profile) return null;
  return {
    noiseFloor: profile.noiseFloor,
    inputGain: profile.inputGain,
    bandEq: {
      bass: profile.bandEq?.bass ?? 1,
      mid: profile.bandEq?.mid ?? 1,
      treble: profile.bandEq?.treble ?? 1,
    },
  };
}

export type TvNearPhase = 'idle' | 'hello' | 'linked';
export type TvNearNotice = 'replaced' | 'version' | 'gone' | null;
export type TvNearPlatform = 'ios' | 'android' | 'web';
export type TvNearListenStopReason =
  | 'stopped'
  | 'replaced'
  | 'gone'
  | 'interrupted'
  | 'closed'
  | 'mic-refused'
  | 'no-mic'
  | 'mic-busy'
  | 'error';

export interface TvNearLevel {
  level: number;
  bass: number;
  mid: number;
  treble: number;
  hit: number;
  /**
   * The same moment's reading before the room's profile shaped it, from the
   * app's own listener. A calibration run is made of these and never of the
   * four above: a profile worked out from readings that a profile had already
   * gated and scaled would measure that profile, not the room. Absent when the
   * listener sent none, and then the reading is no sample for a run.
   */
  raw?: { level: number; bass: number; mid: number; treble: number };
}

export interface TvNearListeningEvent {
  active: boolean;
  reason?: TvNearListenStopReason;
}

export interface TvNearListenerHandle {
  remove: () => Promise<void> | void;
}

/**
 * Surface of the native `TvNear` plugin and the `window.__tvNear` test seam.
 *
 * `measure` carries twelve small integers (`0..255`) rather than a typed array
 * because Capacitor bridges JS objects through JSON, where a `Uint8Array`
 * would serialize as an indexed object instead of an array.
 *
 * The native shells also implement `listen`, `stopListening`, `listeningState`
 * and the `level`/`listening` events so capture, analysis, UDP sending and the
 * `still` keepalive keep running with the screen off.
 */
export interface TvNearPlugin {
  find(): Promise<void>;
  stopFinding(): Promise<void>;
  link(opts: { id: string }): Promise<void>;
  say(opts: { line: string }): Promise<void>;
  measure(opts: { bytes: number[] }): Promise<void>;
  awake(opts: { on: boolean }): Promise<void>;
  unlink(): Promise<void>;
  /**
   * `calibration` is the room's profile the listener applies to each reading
   * before it is sent (`applyRoomCalibration` in `tvRoomCalib.ts`, ported to
   * both apps); null or absent is no profile.
   */
  listen?(opts: { token: string; tvName?: string; calibration?: TvNearCalibrationPayload | null }): Promise<void>;
  /** Change, or with null take away, the listener's profile while it listens. */
  setCalibration?(opts: { calibration: TvNearCalibrationPayload | null }): Promise<void>;
  stopListening?(): Promise<void>;
  listeningState?(): Promise<TvNearListeningEvent>;
  addListener(event: 'found', cb: (data: { tvs: TvNearFound[] }) => void): Promise<TvNearListenerHandle> | TvNearListenerHandle;
  addListener(event: 'line', cb: (data: { line: string }) => void): Promise<TvNearListenerHandle> | TvNearListenerHandle;
  addListener(event: 'closed', cb: (data: { why?: string }) => void): Promise<TvNearListenerHandle> | TvNearListenerHandle;
  addListener(event: 'level', cb: (data: TvNearLevel) => void): Promise<TvNearListenerHandle> | TvNearListenerHandle;
  addListener(event: 'listening', cb: (data: TvNearListeningEvent) => void): Promise<TvNearListenerHandle> | TvNearListenerHandle;
}

export const TV_NEAR_MESSAGES = {
  none: 'No ChromaGlass TV found on this Wi-Fi. Open ChromaGlass on the TV, on the same Wi-Fi as this phone.',
  replaced: 'Another phone is listening for this TV now.',
  version: 'This TV and this phone speak different versions. Update ChromaGlass on both.',
  gone: 'The TV has gone. It may be off, or on another Wi-Fi.',
  locked: 'One look is open on this TV. Tap another and the TV shows how to open the rest.',
  privacy: 'The sound stays on this phone. The TV gets eight numbers, thirty times a second.',
  keepOpen: 'Keep ChromaGlass open while it listens.',
  screenOffIos: 'It keeps listening with the screen off. Stop it here.',
  screenOffAndroid: 'It keeps listening with the screen off. Stop it here, or from the notification.',
  micRefused: 'Microphone access is off. Allow ChromaGlass to use the microphone in your phone\'s settings, then tap Listen again.',
  noMic: 'No microphone is available on this phone.',
  micBusy: 'Could not start the microphone. Close any other app using it and try again.',
  audioBlocked: 'Audio was paused by the phone. Tap Listen again.',
  interrupted: 'Listening stopped because a call or another app used the microphone. Tap Listen again.',
  notForeground: 'Open ChromaGlass to start listening.',
  calibHeardNothing: 'That run heard nothing, so nothing was saved. Check that the phone is listening, then try again.',
  notHttps: 'This page needs a secure connection to use the microphone.',
} as const;

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const CONTROL_RUNS = /[\u0000-\u001f\u007f-\u009f]+/g;
const TOKEN_HEX = /^[0-9a-f]{8}$/i;
const UTF8 = new TextEncoder();

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Strip control characters and trim to a single bounded display line.
 * Used for TV discovery names and our own outgoing phone name.
 */
export function cleanTvName(raw: unknown, maxLen: number = TV_NEAR_MAX_NAME): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_RUNS, ' ').trim().slice(0, maxLen);
}

/**
 * Whether an address belongs to the home network (matching `near.mjs`):
 * IPv4 `10/8`, `172.16/12`, `192.168/16`, `169.254/16`, `127/8`;
 * IPv6 `::1`, `fe80::/10`, `fc00::/7`, and IPv4-mapped IPv6 forms.
 */
export function isHomeAddress(address: string): boolean {
  if (typeof address !== 'string') return false;
  const a = address
    .toLowerCase()
    .replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '')
    .replace(/%.*$/, '');
  const four = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a);
  if (four) {
    const x = Number(four[1]);
    const y = Number(four[2]);
    return x === 10 || x === 127 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 169 && y === 254);
  }
  if (!a.includes(':')) return false;
  return a === '::1' || /^fe[89ab]/.test(a) || /^f[cd]/.test(a);
}

export function isValidLamp(v: unknown): v is TvNearLamp {
  return typeof v === 'number'
    && Number.isInteger(v)
    && v >= TV_NEAR_LAMP_MIN
    && v <= TV_NEAR_LAMP_MAX
    && v % TV_NEAR_LAMP_STEP === 0;
}

export function isValidFacts(v: unknown): v is TvNearFacts {
  return v === 0 || v === 1 || v === 2;
}

export function isValidNight(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 2;
}

/** Parse an 8-hex-digit token into its 4 raw bytes, or null if malformed. */
export function parseToken(hex: unknown): Uint8Array | null {
  if (typeof hex !== 'string' || !TOKEN_HEX.test(hex)) return null;
  const out = new Uint8Array(TV_NEAR_TOKEN_BYTES);
  for (let i = 0; i < TV_NEAR_TOKEN_BYTES; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Strictly validate a whole state object from the TV.
 *
 * Unknown extra fields are ignored so a newer TV can add fields without
 * breaking version 1 phones. Look lists past 32 entries, look names that are
 * empty, longer than 64 characters or carry control characters, out-of-range
 * `look`, non-step `lamp`, invalid `facts`, or malformed `locked`/`songs`
 * return null so the caller keeps the last good state.
 */
export function parseTvState(raw: unknown): TvNearState | null {
  if (!isPlainObject(raw)) return null;
  const rawLooks = raw.looks;
  if (!Array.isArray(rawLooks) || rawLooks.length === 0 || rawLooks.length > TV_NEAR_MAX_LOOKS) return null;
  const looks: string[] = [];
  for (const item of rawLooks) {
    if (typeof item !== 'string') return null;
    if (item.length === 0 || item.length > TV_NEAR_MAX_NAME || CONTROL_CHARS.test(item)) return null;
    const trimmed = item.trim();
    if (!trimmed) return null;
    looks.push(trimmed);
  }
  if (typeof raw.look !== 'number' || !Number.isInteger(raw.look) || raw.look < 0 || raw.look >= looks.length) {
    return null;
  }
  if (!isValidLamp(raw.lamp)) return null;
  if (!isValidFacts(raw.facts)) return null;

  if (raw.locked !== undefined && typeof raw.locked !== 'boolean') return null;
  const locked = raw.locked === true;

  if (raw.songs !== undefined && typeof raw.songs !== 'boolean') return null;
  if (!locked && typeof raw.songs !== 'boolean') return null;

  const night = isValidNight(raw.night) ? Math.round(raw.night * 20) / 20 : undefined;
  const base: TvNearState = locked
    ? { looks, look: raw.look, lamp: raw.lamp, facts: raw.facts, locked: true }
    : { looks, look: raw.look, lamp: raw.lamp, facts: raw.facts, songs: raw.songs as boolean };
  return night !== undefined ? { ...base, night } : base;
}

/** Validate and normalize a list of TVs received from `found`. */
export function parseFoundTvs(raw: unknown): TvNearFound[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: TvNearFound[] = [];
  for (const entry of raw) {
    if (!isPlainObject(entry)) continue;
    if (typeof entry.id !== 'string' || !entry.id.trim()) continue;
    const name = cleanTvName(entry.name, TV_NEAR_MAX_NAME);
    if (!name || seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push({ id: entry.id, name });
  }
  return out;
}

/**
 * Build the 12-byte UDP measure payload: 4 token bytes followed by the 8
 * bytes produced by `Sender.packet()`.
 */
export function packMeasure(token: Uint8Array, eightBytes: Uint8Array): number[] {
  if (token.length !== TV_NEAR_TOKEN_BYTES) {
    throw new Error(`Expected ${TV_NEAR_TOKEN_BYTES}-byte token, got ${token.length}`);
  }
  if (eightBytes.length !== TV_NEAR_MEASURE_BYTES) {
    throw new Error(`Expected ${TV_NEAR_MEASURE_BYTES}-byte measure, got ${eightBytes.length}`);
  }
  return [
    token[0], token[1], token[2], token[3],
    eightBytes[0], eightBytes[1], eightBytes[2], eightBytes[3],
    eightBytes[4], eightBytes[5], eightBytes[6], eightBytes[7],
  ];
}

export function buildHelloLine(phoneName?: string): string {
  const name = cleanTvName(phoneName, TV_NEAR_PHONE_NAME_MAX);
  return JSON.stringify(name ? { hello: TV_NEAR_VERSION, name } : { hello: TV_NEAR_VERSION });
}

export type TvNearIncoming =
  | { kind: 'hello'; token: Uint8Array; state: TvNearState }
  | { kind: 'state'; state: TvNearState }
  | { kind: 'version' }
  | { kind: 'replaced' }
  | { kind: 'still' }
  | { kind: 'bad-state' }
  | { kind: 'ignore' };

/** Decode one JSON line from the TV without mutating client state. */
export function parseTvLine(line: string, awaitingHello: boolean): TvNearIncoming {
  if (typeof line !== 'string' || UTF8.encode(line).byteLength > TV_NEAR_MAX_LINE) return { kind: 'ignore' };
  let msg: unknown;
  try {
    msg = JSON.parse(line);
  } catch {
    return { kind: 'ignore' };
  }
  if (!isPlainObject(msg)) return { kind: 'ignore' };

  if (msg.sorry === 'version') return { kind: 'version' };
  if (msg.replaced === true) return { kind: 'replaced' };
  if (awaitingHello) {
    if (typeof msg.hello === 'number' && Number.isInteger(msg.hello) && msg.hello !== TV_NEAR_VERSION) {
      return { kind: 'version' };
    }
    if (msg.hello !== TV_NEAR_VERSION) return { kind: 'ignore' };
    const token = parseToken(msg.token);
    const state = parseTvState(msg);
    if (!token || !state) return { kind: 'bad-state' };
    return { kind: 'hello', token, state };
  }
  if (msg.still !== undefined) return { kind: 'still' };
  if ('looks' in msg) {
    const state = parseTvState(msg);
    return state ? { kind: 'state', state } : { kind: 'bad-state' };
  }
  return { kind: 'ignore' };
}

/** True when a test seam (`window.__tvNear`) is installed on the page. */
export function hasTvNearHook(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.__tvNear);
  } catch {
    return false;
  }
}

/** True when the TV ear entry should be shown (phone app shell or test seam). */
export function canUseTvNear(): boolean {
  if (hasTvNearHook()) return true;
  try {
    if (typeof window === 'undefined') return false;
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    return typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform() === true;
  } catch {
    return false;
  }
}

type CapBridge = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  nativePromise?: (plugin: string, method: string, options: unknown) => Promise<unknown>;
  addListener?: (plugin: string, event: string, cb: (data: unknown) => void) => TvNearListenerHandle;
};

/** Native platform reported by Capacitor (`ios`, `android`, or `web`). */
export function getTvNearPlatform(): TvNearPlatform {
  try {
    if (typeof window === 'undefined') return 'web';
    const cap = (window as unknown as { Capacitor?: CapBridge }).Capacitor;
    const p = typeof cap?.getPlatform === 'function' ? cap.getPlatform() : '';
    if (p === 'ios' || p === 'android') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

/**
 * Return the active `TvNearPlugin`: `window.__tvNear` when set by a check,
 * otherwise Capacitor's native `TvNear` bridge inside the phone apps.
 */
export function getTvNearPlugin(): TvNearPlugin | null {
  try {
    if (typeof window === 'undefined') return null;
    if (window.__tvNear) return window.__tvNear;
    const cap = (window as unknown as { Capacitor?: CapBridge }).Capacitor;
    if (
      typeof cap?.isNativePlatform !== 'function'
      || cap.isNativePlatform() !== true
      || typeof cap.nativePromise !== 'function'
      || typeof cap.addListener !== 'function'
    ) {
      return null;
    }
    const call = (method: string, options: unknown = {}) =>
      cap.nativePromise!('TvNear', method, options).then(() => undefined);
    return {
      find: () => call('find'),
      stopFinding: () => call('stopFinding'),
      link: (opts) => call('link', opts),
      say: (opts) => call('say', opts),
      measure: (opts) => call('measure', opts),
      awake: (opts) => call('awake', opts),
      unlink: () => call('unlink'),
      listen: (opts) => call('listen', opts),
      setCalibration: (opts) => call('setCalibration', opts),
      stopListening: () => call('stopListening'),
      listeningState: () =>
        cap.nativePromise!('TvNear', 'listeningState', {}).then((res) => {
          const obj = isPlainObject(res) ? res : {};
          const reason = typeof obj.reason === 'string' ? (obj.reason as TvNearListenStopReason) : undefined;
          return { active: obj.active === true, ...(reason ? { reason } : {}) };
        }),
      addListener: (event, cb) =>
        cap.addListener!('TvNear', event, cb as (data: unknown) => void),
    };
  } catch {
    return null;
  }
}

export interface TvNearSnapshot {
  phase: TvNearPhase;
  tvs: TvNearFound[];
  linkedTv: TvNearFound | null;
  lastTv: TvNearFound | null;
  /** Last valid whole state sent by the TV. */
  lastGood: TvNearState | null;
  /** State drawn in the UI (shows a tap at once, snaps back on the TV's next word). */
  shown: TvNearState | null;
  notice: TvNearNotice;
  /** True once `TV_NEAR_NO_TV_MS` has elapsed since browsing started with no TVs found. */
  noneAfterWait: boolean;
}

export interface TvNearClientOptions {
  phoneName?: string;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
}

type AskKey = 'look' | 'lamp' | 'night' | 'facts' | 'songs';

/**
 * Stateful protocol controller over any `TvNearPlugin` (native, mock, or Node
 * socket stand-in). Owns hello, strict state reading, optimistic taps that
 * snap back on disagreement, the 5 s `still` heartbeat, the 15 s quiet
 * timeout, the 10 asks/s rate cap, trailing lamp coalescing and the 12-byte
 * measure packets.
 */
export class TvNearClient {
  private readonly plugin: TvNearPlugin;
  private readonly phoneName: string;
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  private readonly clearTimer: (id: ReturnType<typeof setTimeout>) => void;

  private readonly subscribers = new Set<(snap: TvNearSnapshot) => void>();
  private readonly levelSubscribers = new Set<(level: TvNearLevel) => void>();
  private readonly listeningSubscribers = new Set<(event: TvNearListeningEvent) => void>();
  private handles: TvNearListenerHandle[] = [];
  private attachPromise: Promise<void> | null = null;
  private disposed = false;

  private phase: TvNearPhase = 'idle';
  private tvs: TvNearFound[] = [];
  private linkedTv: TvNearFound | null = null;
  private lastTv: TvNearFound | null = null;
  private token: Uint8Array | null = null;
  private tokenHexValue: string | null = null;
  private lastGood: TvNearState | null = null;
  private shown: TvNearState | null = null;
  private notice: TvNearNotice = null;
  private noneAfterWait = false;
  private finding = false;

  private helloAt = 0;
  private lastHeardAt = 0;
  private lastSaidAt = 0;
  private tickTimer: ReturnType<typeof setTimeout> | null = null;
  private noneTimer: ReturnType<typeof setTimeout> | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private lampTimer: ReturnType<typeof setTimeout> | null = null;
  private nightTimer: ReturnType<typeof setTimeout> | null = null;
  private askTimes: number[] = [];
  private lineTimes: number[] = [];
  private pendingAsks = new Map<AskKey, number | boolean>();
  private pendingLamp: TvNearLamp | null = null;
  private pendingNight: number | null = null;
  // Numbers each link try so a slow rejection or resolve from an earlier try
  // cannot end or send hello for a newer try to the same TV.
  private attempt = 0;
  private awakeOn = false;
  /** Guards against overwriting `replaced`/`version` when the TV closes right after sending it. */
  private closingLocally = false;

  constructor(plugin: TvNearPlugin, opts: TvNearClientOptions = {}) {
    this.plugin = plugin;
    this.phoneName = cleanTvName(opts.phoneName ?? '', TV_NEAR_PHONE_NAME_MAX);
    this.now = opts.now ?? (() => Date.now());
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((id) => clearTimeout(id));
  }

  subscribe(fn: (snap: TvNearSnapshot) => void): () => void {
    this.subscribers.add(fn);
    fn(this.snapshot());
    return () => { this.subscribers.delete(fn); };
  }

  subscribeLevel(fn: (level: TvNearLevel) => void): () => void {
    this.levelSubscribers.add(fn);
    return () => { this.levelSubscribers.delete(fn); };
  }

  subscribeListening(fn: (event: TvNearListeningEvent) => void): () => void {
    this.listeningSubscribers.add(fn);
    return () => { this.listeningSubscribers.delete(fn); };
  }

  hasNativeListening(): boolean {
    return typeof this.plugin.listen === 'function' && typeof this.plugin.stopListening === 'function';
  }

  snapshot(): TvNearSnapshot {
    return {
      phase: this.phase,
      tvs: this.tvs,
      linkedTv: this.linkedTv,
      lastTv: this.lastTv,
      lastGood: this.lastGood,
      shown: this.shown,
      notice: this.notice,
      noneAfterWait: this.noneAfterWait,
    };
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const fn of this.subscribers) fn(snap);
  }

  private async ensureListeners(): Promise<void> {
    if (this.attachPromise) return this.attachPromise;
    this.attachPromise = (async () => {
      const hFound = await this.plugin.addListener('found', (data) => {
        if (this.disposed) return;
        this.onFound(parseFoundTvs(data?.tvs));
      });
      const hLine = await this.plugin.addListener('line', (data) => {
        if (this.disposed) return;
        this.onLine(typeof data?.line === 'string' ? data.line : '');
      });
      const hClosed = await this.plugin.addListener('closed', () => {
        if (this.disposed) return;
        this.onClosed();
      });
      const extra: TvNearListenerHandle[] = [];
      // Register native listening events only when the plugin implements them
      // so test stand-ins that expose only found/line/closed are untouched.
      if (this.hasNativeListening()) {
        extra.push(await this.plugin.addListener('level', (data) => {
          if (this.disposed || !isPlainObject(data)) return;
          const level: TvNearLevel = {
            level: Number(data.level) || 0,
            bass: Number(data.bass) || 0,
            mid: Number(data.mid) || 0,
            treble: Number(data.treble) || 0,
            hit: Number(data.hit) || 0,
          };
          if (isPlainObject(data.raw)) {
            level.raw = {
              level: Number(data.raw.level) || 0,
              bass: Number(data.raw.bass) || 0,
              mid: Number(data.raw.mid) || 0,
              treble: Number(data.raw.treble) || 0,
            };
          }
          for (const fn of this.levelSubscribers) fn(level);
        }));
        extra.push(await this.plugin.addListener('listening', (data) => {
          if (this.disposed || !isPlainObject(data)) return;
          const reason = typeof data.reason === 'string' ? (data.reason as TvNearListenStopReason) : undefined;
          const ev: TvNearListeningEvent = { active: data.active === true, ...(reason ? { reason } : {}) };
          for (const fn of this.listeningSubscribers) fn(ev);
        }));
      }
      if (this.disposed) {
        void hFound?.remove();
        void hLine?.remove();
        void hClosed?.remove();
        for (const h of extra) void h?.remove();
        return;
      }
      this.handles = [hFound, hLine, hClosed, ...extra];
    })();
    return this.attachPromise;
  }

  async startFinding(): Promise<void> {
    if (this.disposed) return;
    await this.ensureListeners();
    if (this.disposed) return;
    this.finding = true;
    this.noneAfterWait = false;
    this.clearNoneTimer();
    this.noneTimer = this.setTimer(() => {
      this.noneTimer = null;
      if (this.finding && this.tvs.length === 0 && this.phase === 'idle') {
        this.noneAfterWait = true;
        this.emit();
      }
    }, TV_NEAR_NO_TV_MS);
    this.emit();
    await this.plugin.find().catch(() => {});
  }

  async stopFinding(): Promise<void> {
    this.finding = false;
    this.clearNoneTimer();
    await this.plugin.stopFinding().catch(() => {});
  }

  private onFound(tvs: TvNearFound[]): void {
    this.tvs = tvs;
    if (tvs.length > 0) {
      this.noneAfterWait = false;
      this.clearNoneTimer();
    } else if (this.finding && !this.noneTimer && this.phase === 'idle') {
      this.noneTimer = this.setTimer(() => {
        this.noneTimer = null;
        if (this.finding && this.tvs.length === 0 && this.phase === 'idle') {
          this.noneAfterWait = true;
          this.emit();
        }
      }, TV_NEAR_NO_TV_MS);
    }
    this.emit();
  }

  /** Link only when a person taps a TV (or taps Take it back). */
  async link(tv: TvNearFound): Promise<void> {
    if (this.disposed) return;
    await this.ensureListeners();
    if (this.disposed) return;
    // Stamp this link try so callbacks from an older try are ignored once a
    // newer try begins.
    const mine = ++this.attempt;
    this.resetLinkState();
    this.linkedTv = tv;
    this.lastTv = tv;
    this.notice = null;
    this.phase = 'hello';
    const t = this.now();
    this.helloAt = t;
    this.lastHeardAt = t;
    this.lastSaidAt = t;
    this.startTick();
    this.emit();

    try {
      await this.plugin.link({ id: tv.id });
      if (mine !== this.attempt || this.disposed || this.phase !== 'hello' || this.linkedTv?.id !== tv.id) return;
      const line = buildHelloLine(this.phoneName);
      this.lastSaidAt = this.now();
      await this.plugin.say({ line });
    } catch {
      if (mine === this.attempt && this.phase === 'hello' && this.linkedTv?.id === tv.id) {
        this.finishLink('gone');
      }
    }
  }

  async takeBack(): Promise<void> {
    if (!this.lastTv) return;
    await this.link(this.lastTv);
  }

  async unlink(): Promise<void> {
    if (this.phase === 'idle') return;
    this.closingLocally = true;
    this.resetLinkState();
    this.notice = null;
    this.phase = 'idle';
    await this.setAwake(false);
    this.emit();
    try {
      await this.plugin.unlink();
    } catch {
      // Already closed on the native side.
    } finally {
      this.closingLocally = false;
    }
  }

  private onLine(line: string): void {
    if (this.phase === 'idle') return;
    const t = this.now();
    // Any whole line proves the TV is still there for the 15 s silence rule,
    // even if its state is refused or ignored.
    this.lastHeardAt = t;
    while (this.lineTimes.length > 0 && t - this.lineTimes[0] >= 1000) {
      this.lineTimes.shift();
    }
    if (this.lineTimes.length >= TV_NEAR_LINES_PER_SECOND) return;
    this.lineTimes.push(t);
    const parsed = parseTvLine(line, this.phase === 'hello');
    if (parsed.kind === 'version') {
      this.finishLink('version');
      return;
    }
    if (parsed.kind === 'replaced') {
      this.finishLink('replaced');
      return;
    }
    if (parsed.kind === 'bad-state') {
      if (this.phase === 'hello') this.finishLink('gone');
      return;
    }
    if (parsed.kind === 'ignore') return;

    if (parsed.kind === 'hello') {
      this.token = parsed.token;
      this.tokenHexValue = Array.from(parsed.token, (b) => b.toString(16).padStart(2, '0')).join('');
      this.lastGood = parsed.state;
      this.shown = parsed.state;
      this.phase = 'linked';
      this.emit();
      return;
    }
    if (parsed.kind === 'state') {
      this.lastGood = parsed.state;
      // Always snap back to what the TV said, except keep a still-unsent
      // lamp or night drag value until its coalesced ask has gone out.
      let shown = parsed.state;
      if (this.pendingLamp !== null) shown = { ...shown, lamp: this.pendingLamp };
      if (this.pendingNight !== null) shown = { ...shown, night: this.pendingNight };
      this.shown = shown;
      this.emit();
    }
  }

  private onClosed(): void {
    if (this.closingLocally || this.phase === 'idle') return;
    this.finishLink('gone');
  }

  private finishLink(notice: TvNearNotice): void {
    this.closingLocally = true;
    this.resetLinkState();
    this.phase = 'idle';
    this.notice = notice;
    void this.setAwake(false);
    this.emit();
    // An empty list that arrived while still linked could not start the 3 s
    // "no TV found" wait until the phase returned to idle.
    this.onFound(this.tvs);
    void this.plugin.unlink().catch(() => {}).finally(() => {
      this.closingLocally = false;
    });
  }

  private resetLinkState(): void {
    this.clearTick();
    this.clearAskTimers();
    this.pendingAsks.clear();
    this.pendingLamp = null;
    this.pendingNight = null;
    this.askTimes = [];
    this.lineTimes = [];
    this.token = null;
    this.tokenHexValue = null;
    this.linkedTv = null;
    this.lastGood = null;
    this.shown = null;
  }

  private startTick(): void {
    this.clearTick();
    const step = () => {
      this.tickTimer = null;
      this.tick(this.now());
      if (this.phase !== 'idle' && !this.disposed) {
        this.tickTimer = this.setTimer(step, TV_NEAR_TICK_MS);
      }
    };
    this.tickTimer = this.setTimer(step, TV_NEAR_TICK_MS);
  }

  /** Advance heartbeat and quiet/hello deadlines. Exposed so Node tests can drive a fake clock. */
  tick(t: number = this.now()): void {
    if (this.phase === 'hello') {
      if (t - this.helloAt >= TV_NEAR_HELLO_MS) this.finishLink('gone');
      return;
    }
    if (this.phase !== 'linked') return;
    if (t - this.lastHeardAt >= TV_NEAR_QUIET_MS) {
      this.finishLink('gone');
      return;
    }
    if (t - this.lastSaidAt >= TV_NEAR_STILL_MS) {
      this.lastSaidAt = t;
      void this.plugin.say({ line: JSON.stringify({ still: 1 }) }).catch(() => {});
    }
  }

  setLook(index: number): void {
    if (this.phase !== 'linked' || !this.shown) return;
    if (!Number.isInteger(index) || index < 0 || index >= this.shown.looks.length) return;
    // While locked, still ask the TV so it shows how to open the rest, without
    // flashing the locked look as selected on the phone.
    if (!this.shown.locked) {
      this.shown = { ...this.shown, look: index };
      this.emit();
    }
    this.queueAsk('look', index);
  }

  setSongs(on: boolean): void {
    if (this.phase !== 'linked' || !this.shown || this.shown.locked) return;
    this.shown = { ...this.shown, songs: Boolean(on) };
    this.emit();
    this.queueAsk('songs', Boolean(on));
  }

  setFacts(facts: TvNearFacts): void {
    if (this.phase !== 'linked' || !this.shown || !isValidFacts(facts)) return;
    this.shown = { ...this.shown, facts };
    this.emit();
    this.queueAsk('facts', facts);
  }

  /**
   * Coalesce lamp drags so moving the slider sends the last value rather than
   * every intermediate step, still subject to the 10 asks/s cap.
   */
  setLamp(lamp: number): void {
    if (this.phase !== 'linked' || !this.shown || !isValidLamp(lamp)) return;
    this.shown = { ...this.shown, lamp };
    this.pendingLamp = lamp;
    this.emit();
    if (this.lampTimer !== null) this.clearTimer(this.lampTimer);
    this.lampTimer = this.setTimer(() => {
      this.lampTimer = null;
      const value = this.pendingLamp;
      this.pendingLamp = null;
      if (value !== null && this.phase === 'linked') this.queueAsk('lamp', value);
    }, TV_NEAR_LAMP_DEBOUNCE_MS);
  }

  /**
   * Coalesce optional night-lamp (`0..2`) drags for receivers that advertise
   * `night` in their state (such as ChromaGlass Lamp CG-L1).
   */
  setNight(night: number): void {
    if (this.phase !== 'linked' || !this.shown || !isValidNight(night)) return;
    const rounded = Math.round(night * 20) / 20;
    this.shown = { ...this.shown, night: rounded };
    this.pendingNight = rounded;
    this.emit();
    if (this.nightTimer !== null) this.clearTimer(this.nightTimer);
    this.nightTimer = this.setTimer(() => {
      this.nightTimer = null;
      const value = this.pendingNight;
      this.pendingNight = null;
      if (value !== null && this.phase === 'linked') this.queueAsk('night', value);
    }, TV_NEAR_LAMP_DEBOUNCE_MS);
  }

  private queueAsk(key: AskKey, value: number | boolean): void {
    this.pendingAsks.set(key, value);
    this.flushAsks();
  }

  private flushAsks(): void {
    if (this.phase !== 'linked' || this.pendingAsks.size === 0) return;
    const t = this.now();
    while (this.askTimes.length > 0 && t - this.askTimes[0] >= 1000) {
      this.askTimes.shift();
    }
    while (this.pendingAsks.size > 0 && this.askTimes.length < TV_NEAR_ASKS_PER_SECOND) {
      const next = this.pendingAsks.entries().next();
      if (next.done) break;
      const [key, value] = next.value;
      this.pendingAsks.delete(key);
      this.askTimes.push(t);
      this.lastSaidAt = t;
      void this.plugin.say({ line: JSON.stringify({ [key]: value }) }).catch(() => {});
    }
    if (this.pendingAsks.size > 0 && this.flushTimer === null) {
      const wait = Math.max(10, 1000 - (t - this.askTimes[0]));
      this.flushTimer = this.setTimer(() => {
        this.flushTimer = null;
        this.flushAsks();
      }, wait);
    }
  }

  /** Send one 8-byte `Sender.packet()` prefixed with the 4-byte session token. */
  sendMeasure(eightBytes: Uint8Array): void {
    if (this.phase !== 'linked' || !this.token) return;
    const bytes = packMeasure(this.token, eightBytes);
    void this.plugin.measure({ bytes }).catch(() => {});
  }

  /**
   * Start native microphone capture and background UDP/still sending.
   *
   * The room's profile goes with the call, and is always said, null included:
   * the listener sends measures to the TV by itself, so a profile the page
   * kept to itself shaped nothing (the second review of the screen-off
   * listener found exactly that), and a listener told nothing would be free to
   * keep the last session's.
   */
  async startNativeListening(tvName?: string, calibration: TvNearCalibrationPayload | null = null): Promise<void> {
    if (!this.hasNativeListening() || this.phase !== 'linked' || !this.tokenHexValue) {
      throw new Error('not-linked');
    }
    await this.plugin.listen!({ token: this.tokenHexValue, tvName, calibration: calibrationForListener(calibration) });
  }

  /**
   * Give the app's own listener a new profile, or with null take it away,
   * while it listens. The page takes it away for a calibration run so the run
   * is made of the room, and gives the run's profile back after.
   */
  setNativeCalibration(calibration: TvNearCalibrationPayload | null): void {
    if (!this.hasNativeListening() || typeof this.plugin.setCalibration !== 'function') return;
    void this.plugin.setCalibration({ calibration: calibrationForListener(calibration) }).catch(() => {});
  }

  /** Stop native microphone capture and release the audio session/service. */
  async stopNativeListening(): Promise<void> {
    if (!this.hasNativeListening()) return;
    await this.plugin.stopListening!().catch(() => {});
  }

  /** Read the native listener's current active state and last stop reason. */
  async getNativeListeningState(): Promise<TvNearListeningEvent | null> {
    if (typeof this.plugin.listeningState !== 'function') return null;
    try {
      return await this.plugin.listeningState();
    } catch {
      return null;
    }
  }

  /**
   * Push the calibrated room noise floor and 3-band speaker EQ to a linked
   * receiver (e.g. ChromaGlass Lamp CG-L1). Strict v1 TVs ignore unknown keys.
   */
  sendCalibration(profile: TvNearCalibrationPayload): void {
    if (this.phase !== 'linked') return;
    this.lastSaidAt = this.now();
    const payload: TvNearCalibrationPayload = {
      calibratedAt: profile.calibratedAt,
      noiseFloor: profile.noiseFloor,
      inputGain: profile.inputGain,
      bandEq: {
        bass: profile.bandEq.bass,
        mid: profile.bandEq.mid,
        treble: profile.bandEq.treble,
      },
      summary: profile.summary,
    };
    void this.plugin.say({ line: JSON.stringify({ calibration: payload }) }).catch(() => {});
  }

  async setAwake(on: boolean): Promise<void> {
    if (this.awakeOn === on) return;
    this.awakeOn = on;
    await this.plugin.awake({ on }).catch(() => {});
  }

  /** Force a screen-awake release (e.g. clearing MainActivity's launch flag on Android). */
  async releaseAwake(): Promise<void> {
    this.awakeOn = false;
    await this.plugin.awake({ on: false }).catch(() => {});
  }

  private clearTick(): void {
    if (this.tickTimer !== null) {
      this.clearTimer(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private clearNoneTimer(): void {
    if (this.noneTimer !== null) {
      this.clearTimer(this.noneTimer);
      this.noneTimer = null;
    }
  }

  private clearAskTimers(): void {
    if (this.flushTimer !== null) {
      this.clearTimer(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.lampTimer !== null) {
      this.clearTimer(this.lampTimer);
      this.lampTimer = null;
    }
    if (this.nightTimer !== null) {
      this.clearTimer(this.nightTimer);
      this.nightTimer = null;
    }
  }

  async dispose(): Promise<void> {
    this.disposed = true;
    this.finding = false;
    this.clearNoneTimer();
    this.resetLinkState();
    this.phase = 'idle';
    await this.stopNativeListening();
    await this.setAwake(false);
    await this.plugin.stopFinding().catch(() => {});
    await this.plugin.unlink().catch(() => {});
    for (const h of this.handles) {
      try { await h?.remove(); } catch { /* listener already removed */ }
    }
    this.handles = [];
    this.subscribers.clear();
    this.levelSubscribers.clear();
    this.listeningSubscribers.clear();
  }
}
