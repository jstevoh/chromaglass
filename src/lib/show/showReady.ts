/**
 * "Ready for the show": the readings a show needs, gathered into one list
 * with one verdict (PLAN 54r-6, which is 14k's pre-show panel merged with
 * R4-card, the load-in card).
 *
 * What was wrong before it. Every reading below already existed, each on its
 * own surface: the ear's on the header's Sound dot, the projector's on a chip
 * and in the Wall panel, the wake lock's as a sentence at the foot of the Wall
 * panel, the offline copy's nowhere a person could see, MIDI's in the MIDI
 * panel, the GPU's in Settings. Fifteen minutes before the doors the question
 * is a single one, "can I start?", and answering it meant opening six places
 * and remembering what each should say. The plan's show calendar reads "Go or
 * no-go by 54r-6's check, then the show" for both dated shows, so the answer
 * has to be one thing that can be read at a glance from the desk and from the
 * phone in the operator's hand at the wall.
 *
 * Why a pure function here, and no React. The desk's panel and the phone's
 * card must never disagree about whether the show is ready, and "the phone
 * shares, never forks" (`.claude/rules/phone.md`), so the judging is one
 * function both draw. Kept in `lib/` with only plain values in and plain
 * values out, it is also checkable in Node with known answers (`npm run
 * showready`, scripts/showready.mjs): every rule below has a case there that
 * turns red when the rule is taken out.
 *
 * The three states a line can be in, and why there are three and not two:
 *
 * - `fail` is "the show cannot start like this": the ear hears nothing, the
 *   test pattern is still on the wall, the projector was found and the show
 *   is not on it, the plate has no engine. Any one makes the verdict
 *   `not-ready`.
 * - `warn` is "look at this, then decide": no controller plugged in, no
 *   second screen found, the room silent at this moment. Each is a perfectly
 *   good way to play (by mouse, on a mirrored screen, before the band has
 *   started), so none of them may hold the verdict at no-go: a check that is
 *   red for a show that is in fact fine teaches the operator to read past it,
 *   which is the fault `EngineStatus.stepRate`'s comment records for the old
 *   "50% speed" readout. They make the verdict `look`.
 * - `unknown` is "not read yet": the page has not reported the reading (the
 *   projector hook has not run, the kept files are still being counted). It
 *   is never dressed as `ok`. It makes the verdict `look` too, with its own
 *   words in the headline, so a list that has not finished reading cannot say
 *   "Ready".
 *
 * No bar here is new. Each rule reuses the rule the app already judges that
 * reading by, so the ready list cannot contradict the surface it gathers
 * from: deafness is the analyser's own (`useAudioAnalyzer`'s `deaf`: the
 * audio context stopped or two readings in a row went stale), a slow solver
 * is the stage status's "Solver slow" bar (under 95% of the steps asked for,
 * `components/desk/stageMode.ts`), a window that does not fill its screen is
 * `lib/windowFill.ts`'s read, the wake lock's words are the Wall panel's.
 */
import type { EngineStatus } from '../platform';
import type { MidiNow, ProjectorNow } from '../remoteProtocol';

export type ReadyState = 'ok' | 'warn' | 'fail' | 'unknown';
export type ReadyId = 'sound' | 'projector' | 'card' | 'awake' | 'cache' | 'midi' | 'gpu';
export type ReadyVerdict = 'ready' | 'look' | 'not-ready';

export interface ReadyLine {
  id: ReadyId;
  /** The reading's name, two words at most: the list is read at arm's length. */
  label: string;
  state: ReadyState;
  /** What is so, in a sentence. */
  says: string;
  /** What to do about it, when there is something to do. Never on an `ok` line. */
  fix?: string;
}

/**
 * The copy of the app this browser keeps for a night without the network
 * (`public/sw.js`): `own` where the app carries its files itself (the Mac app,
 * the phone app), `none` where this address keeps no copy and `why` says so,
 * `kept` with how many of the manifest's files are in the cache, `unlisted`
 * when files are kept and the manifest cannot be fetched to count them against
 * (the network is already down: the worker never caches the manifest itself).
 */
export type ReadyCache =
  | { kind: 'own' }
  | { kind: 'none'; why: string }
  | { kind: 'kept'; have: number; of: number }
  | { kind: 'unlisted'; have: number };

/**
 * What `app/readyNow.ts` could find out about the offline copy, before it is
 * a `ReadyCache`. Kept apart from the reading so the rule has a known-answer
 * test (`npm run showready`, part 6) and the reading is only fetches.
 */
export interface ReadyCacheFacts {
  /** The Mac app or the phone app: the files are inside the app. */
  own: boolean;
  /** A production build. The development server registers no worker (`main.tsx`). */
  built: boolean;
  /** Service workers and caches exist at this address (they need https or localhost, and not every private window has them). */
  able: boolean;
  /** `precache-manifest.json` as the host serves it now; null when it could not be fetched. */
  manifest: { version: string; files: readonly string[] } | null;
  /** The paths in the cache named by the manifest's version; null when there is no cache of that name. */
  kept: readonly string[] | null;
  /** How many files this channel's fullest cache holds, whatever its version: all there is to say with no manifest. */
  entries: number;
}

/** A manifest entry or a cache key as the path both are compared by: no origin, no query, no fragment. */
const pathOf = (u: string): string => u.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '').replace(/[?#].*$/, '');

/**
 * The offline copy's reading from what was found. The order is the order of
 * what the operator can do about it: an app that carries its files needs
 * nothing; an address that keeps none never will, so it says why once; with
 * no manifest the kept files are counted and not judged; and a manifest whose
 * cache does not exist yet (a first visit, or a deploy newer than the worker
 * this page runs under) is "0 of N so far", which is true of that version and
 * turns into "all N" by itself when its worker has installed. A file is
 * counted once however many times the manifest names it, and a kept file the
 * manifest does not name counts for nothing.
 */
export function readyCache(f: ReadyCacheFacts): ReadyCache {
  if (f.own) return { kind: 'own' };
  if (!f.built) return { kind: 'none', why: 'this is a development build' };
  if (!f.able) return { kind: 'none', why: 'this address or browser keeps no files' };
  if (!f.manifest) {
    return f.entries > 0 ? { kind: 'unlisted', have: f.entries } : { kind: 'none', why: 'nothing is kept yet and the network is down' };
  }
  const want = new Set(f.manifest.files.map(pathOf));
  if (!f.kept) return { kind: 'kept', have: 0, of: want.size };
  const got = new Set(f.kept.map(pathOf));
  let have = 0;
  for (const w of want) if (got.has(w)) have++;
  return { kind: 'kept', have, of: want.size };
}

export interface ReadySignals {
  /** The page runs inside the Mac app, which holds the display awake itself for as long as it is open. */
  app: boolean;
  sound: {
    /** `AudioSource`, as `app/soundNow.ts` holds it. */
    source: string;
    /** The source in words (`soundSourceWords`), e.g. "Mic (Volt 2)". */
    words: string;
    /** The analyser's own `deaf`: sound has stopped arriving at all. */
    deaf: boolean;
    /** The input that was unplugged, by its name, or null. */
    lost: string | null;
    /** `soundMoving` of the last few seconds' levels; null before there are enough. */
    moving: boolean | null;
  };
  cast: ProjectorNow['cast'];
  /** Whether the show's window fills its screen (`useCastSession`'s read); null when not known or no window. */
  fills: boolean | null;
  wall: { test: boolean; identifying: boolean } | null;
  wake: { supported: boolean; held: boolean } | null;
  cache: ReadyCache | null;
  midi: (Pick<MidiNow, 'supported' | 'on' | 'open' | 'error' | 'inputs' | 'input'> & {
    /**
     * A controller was chosen by name and it is not among the ones plugged in. `MidiNow` cannot say this:
     * the store names a missing choice `all` (app/outputsNow.ts), which is right for the remote's menu and
     * wrong here, because the hook wires only the chosen port and so hears nothing (hooks/useMidi.ts,
     * `wireInputs`). app/outputsNow.ts `midiChosenGone` carries the true reading.
     */
    chosenGone: boolean;
  }) | null;
  engine: Pick<EngineStatus, 'engine' | 'grid' | 'steppedDown' | 'gpuUnavailable' | 'frameMs' | 'stepsPerSec' | 'stepRate'> | null;
}

export interface ReadyReport {
  verdict: ReadyVerdict;
  /** One sentence for the top of the panel and the phone's card. */
  headline: string;
  lines: ReadyLine[];
  fails: number;
  warns: number;
  unknowns: number;
}

/** How many level readings `soundMoving` wants before it will say anything. */
export const READY_SOUND_READS = 4;

/** The stage status's "Solver slow" bar (`components/desk/stageMode.ts`), named here so the two read alike. */
export const READY_SLOW_STEPS = 0.95;

/**
 * Whether sound is arriving and moving, from the last few seconds' levels
 * (`AudioData.volume`, read a few times a second by `app/readyNow.ts`).
 *
 * The rule is the show soak's ("above zero and moving", `npm run nativesoak
 * -- --show`): some reading is above zero, and the readings are not all one
 * value. Both halves matter. A muted input reads exactly zero every time. A
 * stuck analyser repeats its last reading forever, which is above zero and
 * does not move: that plate looks alive to a level meter and is deaf. A
 * live microphone in a quiet room still reads a floor that jitters, so a
 * quiet room is "moving"; what this cannot tell is a quiet room from a quiet
 * band, which is what the operator's own ears are for.
 */
export function soundMoving(reads: readonly number[]): boolean | null {
  if (reads.length < READY_SOUND_READS) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of reads) {
    if (!Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return hi > 0 && hi > lo;
}

function soundLine(s: ReadySignals['sound']): ReadyLine {
  const base = { id: 'sound' as const, label: 'Sound' };
  if (s.lost) {
    return { ...base, state: 'fail', says: `${s.lost} was unplugged.`, fix: 'Plug it back in, or pick another input in Sound.' };
  }
  if (s.source === 'none') {
    return { ...base, state: 'warn', says: 'No sound is chosen: the plate plays without it.', fix: 'Pick the input in Sound.' };
  }
  if (s.deaf) {
    return { ...base, state: 'fail', says: `${s.words} is chosen and nothing is arriving.`, fix: 'Click the page once, then pick the input again in Sound.' };
  }
  if (s.source === 'simulated' || s.source === 'drone') {
    return { ...base, state: 'warn', says: `${s.words}: sound the app makes, not the room's.`, fix: 'Pick the room\'s input in Sound before the doors.' };
  }
  if (s.moving === null) return { ...base, state: 'unknown', says: `${s.words}: listening.` };
  if (!s.moving) {
    return { ...base, state: 'warn', says: `${s.words} is silent right now.`, fix: 'Make a sound: this line turns green when it is heard.' };
  }
  return { ...base, state: 'ok', says: `Hearing ${s.words}.` };
}

function projectorLine(cast: ReadySignals['cast'], fills: boolean | null): ReadyLine {
  const base = { id: 'projector' as const, label: 'Projector' };
  if (!cast) return { ...base, state: 'unknown', says: 'Not read yet.' };
  if (cast.casting) {
    const where = cast.screen ? `On ${cast.screen}` : 'The show\'s window is open';
    if (fills === false) {
      return {
        ...base, state: 'warn',
        says: `${where}, but not full screen: its title bar shows on the wall.`,
        fix: 'Press Make it full screen, or click the wall window and press F.',
      };
    }
    return { ...base, state: 'ok', says: fills ? `${where}, full screen.` : `${where}.` };
  }
  if (cast.mode === 'off') {
    return { ...base, state: 'warn', says: 'The projector is switched off in the app: the show stays on this screen.' };
  }
  if (cast.screen) {
    return { ...base, state: 'fail', says: `Found ${cast.screen}, and the show is not on it.`, fix: 'Press Wall.' };
  }
  if (cast.permission === 'denied') {
    return {
      ...base, state: 'fail',
      says: 'This browser was refused the list of screens, so no projector can be found.',
      fix: 'Allow window management for this site, or press Wall and drag the window across.',
    };
  }
  if (cast.permission === 'prompt') {
    return { ...base, state: 'warn', says: 'Has not looked for a projector yet.', fix: 'Press Wall once: the browser asks to see the screens.' };
  }
  return {
    ...base, state: 'warn',
    says: 'No second screen found: the show plays on this screen.',
    fix: 'Plug the projector in. If it mirrors this screen, this is fine.',
  };
}

function cardLine(wall: ReadySignals['wall']): ReadyLine {
  const base = { id: 'card' as const, label: 'Wall' };
  if (!wall) return { ...base, state: 'unknown', says: 'Not read yet.' };
  if (wall.test) return { ...base, state: 'fail', says: 'The test pattern is on the wall.', fix: 'Switch to Live before the doors.' };
  if (wall.identifying) return { ...base, state: 'warn', says: 'Identify\'s numbers are on the wall.' };
  // The test card and Identify are switches the page holds whether or not a
  // show window is open, so the fine reading says only what was read: both are
  // off. "The wall shows the plate" was the first wording, and a page that had
  // not yet looked for a projector read it out over no wall at all; whether a
  // wall is up is the Projector line's to say.
  return { ...base, state: 'ok', says: 'On Live: no test pattern, no numbers.' };
}

function awakeLine(app: boolean, wake: ReadySignals['wake']): ReadyLine {
  const base = { id: 'awake' as const, label: 'Awake' };
  if (app) return { ...base, state: 'ok', says: 'The app keeps the screen awake for as long as it is open.' };
  if (!wake) return { ...base, state: 'unknown', says: 'Not read yet.' };
  if (!wake.supported) {
    return {
      ...base, state: 'fail',
      says: 'This address cannot keep the screen awake.',
      fix: 'Turn off sleep and the screensaver on this machine by hand (keeping awake needs https or localhost).',
    };
  }
  if (!wake.held) {
    return { ...base, state: 'warn', says: 'The screen is not being kept awake right now.', fix: 'Start the plate: it is held while the plate plays.' };
  }
  return { ...base, state: 'ok', says: 'The screen is being kept awake.' };
}

function cacheLine(cache: ReadySignals['cache']): ReadyLine {
  const base = { id: 'cache' as const, label: 'Offline copy' };
  if (!cache) return { ...base, state: 'unknown', says: 'Counting the kept files.' };
  if (cache.kind === 'own') return { ...base, state: 'ok', says: 'The app carries its own copy: it plays with the network gone.' };
  if (cache.kind === 'none') {
    return { ...base, state: 'warn', says: `No offline copy here: ${cache.why}.`, fix: 'Keep the network up all night, or play from the Mac app.' };
  }
  if (cache.kind === 'unlisted') {
    // Not ok: with no list there is no saying the copy is whole. Not a fail either: the page did open.
    return {
      ...base, state: 'warn',
      says: `${cache.have} files kept; the network is down, so the list cannot be checked.`,
      fix: 'Go back on the network once before the doors to be sure the copy is whole.',
    };
  }
  if (cache.of > 0 && cache.have >= cache.of) {
    return { ...base, state: 'ok', says: `All ${cache.of} files kept: it plays with the network gone.` };
  }
  return {
    ...base, state: 'warn',
    says: `${cache.have} of ${cache.of} files kept so far.`,
    fix: 'Stay on the network a minute: the rest arrive by themselves.',
  };
}

function midiLine(midi: ReadySignals['midi']): ReadyLine {
  const base = { id: 'midi' as const, label: 'MIDI' };
  if (!midi) return { ...base, state: 'unknown', says: 'Not read yet.' };
  if (!midi.supported) return { ...base, state: 'warn', says: 'This browser has no MIDI.', fix: 'Use the Mac app or Chrome if a controller plays tonight.' };
  if (!midi.on) return { ...base, state: 'warn', says: 'MIDI is switched off.', fix: 'Switch it on under MIDI in Settings if a controller plays tonight.' };
  if (midi.error) return { ...base, state: 'fail', says: `MIDI did not open: ${midi.error}.`, fix: 'Switch MIDI off and on again under MIDI in Settings.' };
  if (!midi.open) return { ...base, state: 'unknown', says: 'Opening.' };
  if (midi.chosenGone) {
    return { ...base, state: 'fail', says: 'The chosen controller is not plugged in, so none is heard.', fix: 'Plug it in, or choose All devices under MIDI in Settings.' };
  }
  if (midi.inputs.length === 0) return { ...base, state: 'warn', says: 'No controller found.', fix: 'Plug it in: it is picked up by itself.' };
  const heard = midi.input !== 'all' ? midi.input : midi.inputs.length === 1 ? midi.inputs[0] : `${midi.inputs.length} controllers`;
  return { ...base, state: 'ok', says: `Hears ${heard}.` };
}

function gpuLine(engine: ReadySignals['engine']): ReadyLine {
  const base = { id: 'gpu' as const, label: 'Plate' };
  if (!engine) return { ...base, state: 'unknown', says: 'The plate has not reported yet.' };
  if (engine.engine === 'none') {
    return {
      ...base, state: 'fail',
      says: engine.gpuUnavailable ? 'This machine\'s GPU cannot run the plate.' : 'The plate has no engine right now.',
      fix: engine.gpuUnavailable ? 'Play from another machine, or the Mac app.' : 'Reload the app; if it stays, restart the machine.',
    };
  }
  const fps = engine.frameMs > 0 ? Math.round(1000 / engine.frameMs) : 0;
  const rung = fps > 0 ? `${engine.grid}² at ${fps} frames a second` : `${engine.grid}²`;
  const asked = engine.stepRate > 0 ? engine.stepRate : 60;
  if (engine.stepsPerSec > 0 && engine.stepsPerSec < asked * READY_SLOW_STEPS) {
    return {
      ...base, state: 'warn',
      says: `${rung}, and the liquid runs at ${Math.round((engine.stepsPerSec / asked) * 100)}% speed.`,
      fix: 'Pick a lighter look, or a coarser grid under Simulation in Settings.',
    };
  }
  if (engine.steppedDown) {
    return { ...base, state: 'warn', says: `${rung}: it has stepped down on this machine to hold its speed.` };
  }
  return { ...base, state: 'ok', says: `${rung}.` };
}

const things = (n: number) => (n === 1 ? '1 thing' : `${n} things`);

/** The list and its verdict. The lines come in the order a load-in walks them: sound, wall, machine. */
export function showReady(s: ReadySignals): ReadyReport {
  const lines: ReadyLine[] = [
    soundLine(s.sound),
    projectorLine(s.cast, s.fills),
    cardLine(s.wall),
    awakeLine(s.app, s.wake),
    cacheLine(s.cache),
    midiLine(s.midi),
    gpuLine(s.engine),
  ];
  const count = (state: ReadyState) => lines.filter(l => l.state === state).length;
  const fails = count('fail');
  const warns = count('warn');
  const unknowns = count('unknown');
  const verdict: ReadyVerdict = fails > 0 ? 'not-ready' : warns + unknowns > 0 ? 'look' : 'ready';
  let headline: string;
  if (fails > 0) {
    headline = `Not ready: ${things(fails)} to fix.`;
  } else if (warns > 0) {
    // With lines still unread beside the warnings the headline names both. "Ready once you have looked at
    // 1 thing" over six grey lines would promise more than the list has read, which is the fault the third
    // state exists to prevent.
    headline = unknowns > 0
      ? `Ready once you have looked at ${things(warns)}; still reading ${unknowns}.`
      : `Ready once you have looked at ${things(warns)}.`;
  } else if (unknowns > 0) {
    headline = `Still reading ${things(unknowns)}.`;
  } else {
    headline = 'Ready for the show.';
  }
  return { verdict, headline, lines, fails, warns, unknowns };
}
