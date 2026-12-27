/**
 * What somebody else's add-on may use (PLAN 61c-1). What the performer is told when one is ended
 * is words.ts.
 *
 * One table, because the same numbers are held in three places: by the sandbox the script runs
 * in, by the page that listens to it, and by the check that attacks both (`npm run addons`). A
 * limit that only the sandbox knew would be gone the day the sandbox was broken out of.
 *
 * Every number here was chosen from what an honest add-on costs, not from what the machine can
 * bear. The gravity-well starter kind of script (read the feed, do some sums, send a drop) takes
 * under a tenth of a millisecond a tick and under one megabyte, so each limit is a hundred times
 * what is needed and still nothing the show would feel.
 */

/** A WebAssembly page. */
const PAGE = 65_536;

/**
 * The sandbox's whole memory: 32 MB, the engine's own first 16 included.
 *
 * This is the `maximum` of the memory the engine is given, which the browser enforces, and not
 * QuickJS's own memory limit alone. Measured: with QuickJS told 16 MB, the memory had grown to
 * 61 MB by the time a script that took one megabyte buffers was refused, because what the limit
 * counts and what the heap grows by are not the same thing. The maximum cannot be argued with.
 */
export const MEMORY_START_PAGES = 256;
export const MEMORY_MAX_PAGES = 512;
export const MEMORY_MAX_BYTES = MEMORY_MAX_PAGES * PAGE;
/** QuickJS's own limit, under the hard one so that a script which asks for too much is told so in its own language and can be named for it. */
export const MEMORY_SOFT_BYTES = 14 * 1_048_576;
/** Its call stack. A quarter of a megabyte is some thousands of calls deep. */
export const STACK_BYTES = 256 * 1024;

/** How long one tick, beat or answer may take before it is cut off. The feed comes every 50 ms, so a script cut every time still leaves its own core more than half idle. */
export const TICK_MS = 20;
/** How long the script may take to be read and run through once, before its first tick. */
export const START_MS = 200;
/** Cut off or thrown this many times inside `STRIKE_WINDOW_MS`, it is ended. One is not enough: a laptop that stopped for a moment looks from inside like a tick that took too long. */
export const STRIKES = 5;
export const STRIKE_WINDOW_MS = 10_000;

/** The longest message it may send, in characters. The longest honest one, sixteen dials by their longest names, is under 700. */
export const MESSAGE_CHARS = 2_000;
/** The longest account of what went wrong, before `endWords` makes one short line of it. */
export const DETAIL_CHARS = 1_000;
/** Messages in one second before it is a flood. The guard lets through four dial messages and ten gestures; a script that sends one of each on every tick sends forty and is only refused. */
export const MESSAGES_PER_S = 100;

/**
 * How long the page waits for the worker to answer one tick before it ends it.
 *
 * The cut at `TICK_MS` is asked for by QuickJS between its own steps, and some of its built-ins
 * are one long step: looking for half a million letters in a million never came back at all when
 * it was tried. Nothing inside the worker can stop that, so the page does, from outside. It is
 * counted in steps of `HANG_STEP_MS` that the page itself was awake for: a page that was busy for
 * two seconds would otherwise blame the add-on for them.
 */
export const HANG_STEP_MS = 250;
export const HANG_STEPS = 4;
/** The same for loading the engine, which on a cold laptop reads half a megabyte off the disk and compiles it. */
export const LOAD_STEPS = 40;

/** The longest script. */
export const SOURCE_CHARS = 200_000;
