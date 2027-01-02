#!/usr/bin/env node
/**
 * Try an add-on without the app (docs/addons.md "Trying one", PLAN 61c-4).
 *
 * Plays `*.chromaglass-addon.json` through the pretend ChromaGlass's song
 * (`./pretend.mjs`'s `songAt`) using the app's own file reader, sandbox, end
 * messages, hang limits, and device guard (bundled into `./try/app.mjs` by
 * `node scripts/kittry.mjs`), with only the packages listed in
 * `kit/package.json` installed beside `kit/`.
 *
 * CLI:
 *   node kit/try.mjs <file> [--seed=7] [--seconds=60] [--dial=key=number] [--json]
 *
 * Order of events matches the app and docs/addons.md:
 *   1. Run the script once at t = 0 and answer anything it sends.
 *   2. Deliver a report every 50 ms from 0 (`songAt(seed, t)` with `type: 'feed'`)
 *      and a beat at round(n * 60000 / bpm) for n = 1, 2, ... When a beat and a
 *      report land on the same millisecond, the beat goes first because the
 *      plate has pressed before it is reported.
 *   3. Answer every sent message before the next beat or report, in send order;
 *      anything `answer()` sends joins the back of that queue.
 *   4. Start the show's dials at `kit/dials.json` defaults and glide them at the
 *      guard's rate on the song clock; the performer touches nothing.
 *
 * The sandbox runs inside a `node:worker_threads` worker (`./try/worker.mjs`)
 * so the main thread enforces the same second wall as `src/addons/wall.ts`:
 * after `HANG_STEPS` awake steps of `HANG_STEP_MS` with no answer (or
 * `LOAD_STEPS` while loading the engine), the worker is terminated and the run
 * ends with `endWords('stuck')` and exit code 1. Each step is scheduled when
 * the previous one runs, so a machine held up for a second counts one step and
 * not four. Inside the worker, QuickJS's 20 ms limit uses process CPU time so a
 * minute of song packed into a fraction of a second — or a busy machine — does
 * not falsely end a good script.
 *
 * `--dial` values are passed alongside `dialBounds` from the file's declared
 * dials, so values past `min` or `max` are held to that end just as in the app.
 *
 * Untrusted text from the script is run through one cleaner covering
 * `\p{Cc}\p{Cf}\p{Zl}\p{Zp}` so readable output stays one line with no raw
 * control or bidi characters, and `--json` escapes the characters `JSON.stringify`
 * leaves raw (such as U+009B, U+2028, U+2029, and U+202E) as `\uXXXX` while
 * keeping the parsed JSON value identical.
 *
 * Exit code is 0 when the song plays through, and 1 when the add-on is ended
 * (with `--json` or without), its file is refused, a `--dial` names a dial the
 * file does not declare, or the arguments/file cannot be used. Refusals and
 * CLI errors are written as plain sentences to stderr with nothing on stdout.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { songAt } from './pretend.mjs';
import { createDeviceGuard, endWords, HANG_STEP_MS, HANG_STEPS, LOAD_STEPS, readAddonFile, seedOf } from './try/app.mjs';

const REPORT_MS = 50;
const LOOK_GAP_MS = 4_000;
const DIALS = JSON.parse(readFileSync(new URL('./dials.json', import.meta.url), 'utf8'));
const USAGE = 'Usage: node kit/try.mjs <file> [--seed=7] [--seconds=60] [--dial=key=number] [--json]';

/**
 * One cleaner for every string that may hold control, format, or line-break
 * characters (`endWords`'s class): replaced with `\uXXXX` per UTF-16 code unit
 * so readable lines never forge terminal sequences or extra lines, and JSON
 * lines stay valid RFC 8259 JSON with the exact same parsed value.
 */
const UNSAFE_TEXT = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;
const escapeUnits = (ch) => {
  let out = '';
  for (let i = 0; i < ch.length; i++) out += `\\u${ch.charCodeAt(i).toString(16).padStart(4, '0')}`;
  return out;
};
const clean = (value) => String(value).replace(UNSAFE_TEXT, escapeUnits);
const jsonLine = (value) => clean(JSON.stringify(value));

/**
 * The show's dials on the song clock, matching `scripts/addonplay.mjs`.
 * The performer touches nothing during a try run, so `held()` is always empty
 * and glides interpolate linearly from their start position without timers.
 */
function dialsAt(now) {
  const at = new Map(Object.entries(DIALS).map(([k, d]) => [k, { from: d.default, to: d.default, start: 0, ms: 0 }]));
  const where = (k) => {
    const g = at.get(k);
    const u = g.ms ? Math.min(1, (now() - g.start) / g.ms) : 1;
    return u >= 1 ? g.to : g.from + (g.to - g.from) * u;
  };
  let look = -Infinity;
  return {
    known: () => true,
    has: (k) => at.has(k),
    held: () => [],
    where,
    armed: () => false,
    glide(to, seconds) {
      for (const [k, v] of Object.entries(to)) {
        at.set(k, { from: where(k), to: v, start: now(), ms: Math.min(30, Math.max(0.5, seconds)) * 1000 });
      }
    },
    lookTooSoon: () => now() - look < LOOK_GAP_MS,
    lookChanged() { look = now(); },
  };
}

function parseSeed(raw) {
  if (!raw.length) throw new Error('The --seed flag needs a value.');
  return /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw;
}

function parseSeconds(raw) {
  if (!raw.trim()) throw new Error('The --seconds flag needs a number.');
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid --seconds value "${raw}": expected a number of 0 or more.`);
  return n;
}

function parseDialArg(raw) {
  const eq = raw.indexOf('=');
  if (eq <= 0) throw new Error(`Invalid --dial value "${raw}": use --dial=key=number.`);
  const key = raw.slice(0, eq);
  const valueText = raw.slice(eq + 1);
  if (!valueText.trim()) throw new Error(`Dial "${key}" needs a number.`);
  const value = Number(valueText);
  if (!Number.isFinite(value)) throw new Error(`Dial "${key}" needs a number, not "${valueText}".`);
  return [key, value];
}

function parseArgs(argv) {
  const opts = { file: null, seed: 7, seconds: 60, json: false, dials: [], help: false };
  let afterStop = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (afterStop) {
      if (opts.file !== null) throw new Error(`Unexpected extra file argument: ${a}`);
      opts.file = a;
      continue;
    }
    if (a === '--') { afterStop = true; continue; }
    if (a === '--help' || a === '-h') { opts.help = true; continue; }
    if (a === '--json') { opts.json = true; continue; }
    const takeValue = (flag) => {
      if (a.startsWith(`${flag}=`)) return a.slice(flag.length + 1);
      if (a === flag) {
        if (i + 1 >= argv.length) throw new Error(`Missing value for ${flag}.`);
        return argv[++i];
      }
      return undefined;
    };
    const seedVal = takeValue('--seed');
    if (seedVal !== undefined) { opts.seed = parseSeed(seedVal); continue; }
    const secVal = takeValue('--seconds');
    if (secVal !== undefined) { opts.seconds = parseSeconds(secVal); continue; }
    const dialVal = takeValue('--dial');
    if (dialVal !== undefined) { opts.dials.push(parseDialArg(dialVal)); continue; }
    if (a.startsWith('-')) throw new Error(`Unknown option: ${a}`);
    if (opts.file !== null) throw new Error(`Unexpected extra file argument: ${a}`);
    opts.file = a;
  }
  if (!opts.help && opts.file === null) throw new Error(USAGE);
  return opts;
}

const fmtTime = (ms) => `${(ms / 1000).toFixed(2).padStart(6)}s`;

function describeSay(say) {
  if (!say || typeof say !== 'object') return String(say);
  const { id: _id, type, ...rest } = say;
  void _id;
  if (typeof type !== 'string') return JSON.stringify(rest);
  if (type === 'dial' && rest.dials && typeof rest.dials === 'object') {
    const glide = typeof rest.glide === 'number' ? ` (glide ${rest.glide}s)` : '';
    return `dial ${JSON.stringify(rest.dials)}${glide}`;
  }
  if (type === 'read') return `read ${JSON.stringify(rest.dials ?? [])}`;
  if (type === 'action') return `action ${String(rest.action ?? '')}`;
  const extras = Object.entries(rest).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`);
  return extras.length ? `${type} ${extras.join(' ')}` : type;
}

function formatMoveLine(t, say, answer) {
  const what = describeSay(say);
  const line = answer.ok
    ? `${fmtTime(t)}  ${what} -> ok${answer.dials ? ` ${JSON.stringify(answer.dials)}` : ''}`
    : `${fmtTime(t)}  ${what} -> refused: ${answer.words}`;
  return `${clean(line)}\n`;
}

/**
 * Start `./try/worker.mjs` and enforce `wall.ts`'s awake-step hang deadline.
 * Every exit path awaits `close()` so no worker thread outlives the command.
 */
function startWorker(workerData) {
  const worker = new Worker(new URL('./try/worker.mjs', import.meta.url), { workerData });
  let closed = false;
  let timer;
  let nextId = -1;
  let pending = null;

  const clearWait = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };
  const settle = (reply) => {
    clearWait();
    const done = pending;
    pending = null;
    done?.(reply);
  };
  // Each step is armed only after the previous one ran, so a stalled main thread counts one step, not several.
  const wait = (steps, id) => {
    clearWait();
    let left = steps;
    const step = () => {
      timer = undefined;
      if (pending === null || id !== nextId) return;
      if (--left <= 0) settle({ out: [], end: { reason: 'stuck', detail: '' } });
      else timer = setTimeout(step, HANG_STEP_MS);
    };
    timer = setTimeout(step, HANG_STEP_MS);
  };
  const close = async () => {
    if (closed) return;
    closed = true;
    clearWait();
    pending = null;
    await worker.terminate();
  };

  const ready = new Promise((resolveReady) => {
    pending = resolveReady;
    wait(LOAD_STEPS, -1);
  });

  worker.on('message', (msg) => {
    if (pending === null) return;
    if (!msg || typeof msg !== 'object' || msg.id !== nextId || !Array.isArray(msg.out)) {
      settle({ out: [], end: { reason: 'broke', detail: '' } });
      return;
    }
    settle({ out: msg.out, end: msg.end ?? null });
  });
  worker.on('messageerror', () => settle({ out: [], end: { reason: 'broke', detail: '' } }));
  worker.on('error', (err) => settle({ out: [], end: { reason: nextId < 0 ? 'engine' : 'broke', detail: err instanceof Error ? err.message : '' } }));
  worker.on('exit', () => {
    if (pending !== null) settle({ out: [], end: { reason: nextId < 0 ? 'engine' : 'broke', detail: '' } });
  });

  const ask = async (kind, json, t) => {
    if (closed) return { out: [], end: { reason: 'off', detail: '' } };
    const id = ++nextId;
    const reply = await new Promise((resolveTurn) => {
      pending = resolveTurn;
      wait(HANG_STEPS, id);
      worker.postMessage({ id, kind, json, t });
    });
    if (reply.end?.reason === 'stuck') await close();
    return reply;
  };

  return { ready, ask, close };
}

async function runTry(opts) {
  let fileText;
  try {
    fileText = readFileSync(opts.file, 'utf8');
  } catch (err) {
    throw new Error(`Could not read "${opts.file}": ${err?.code ?? err?.message ?? 'unknown error'}.`);
  }

  const { addon, warnings } = readAddonFile(fileText);
  const declared = new Set(addon.dials.map((d) => d.key));
  const dialValues = new Map(addon.dials.map((d) => [d.key, d.value]));
  const dialBounds = Object.fromEntries(new Map(addon.dials.map((d) => [d.key, [d.min, d.max]])));
  for (const [key, value] of opts.dials) {
    if (!declared.has(key)) throw new Error(`This add-on has no dial called "${key}".`);
    dialValues.set(key, value);
  }

  const bpm = songAt(opts.seed, 0).bpm;
  const totalMs = opts.seconds * 1000;
  let t = 0;
  const now = () => t;
  const show = dialsAt(now);
  const guard = createDeviceGuard({ dials: show, send() {}, showing: () => true, now });

  if (!opts.json) {
    process.stdout.write(`${clean(`${addon.name} (by ${addon.made.by}) — song ${opts.seed}, ${opts.seconds} s, ${bpm} bpm`)}\n`);
    for (const w of warnings) process.stdout.write(`${clean(`note: ${w}`)}\n`);
  }

  const runner = startWorker({
    seed: seedOf(addon.made.id),
    dials: Object.fromEntries(dialValues),
    dialBounds,
  });

  let end = null;
  let totalMoves = 0;
  let refusedMoves = 0;

  const heard = async (turn) => {
    const out = [...turn.out];
    end ??= turn.end;
    while (out.length && !end) {
      const raw = out.shift();
      const answer = guard.hear({ id: 'addon-one', mode: 'play' }, raw);
      const say = JSON.parse(raw);
      totalMoves++;
      if (!answer.ok) refusedMoves++;
      if (opts.json) process.stdout.write(`${jsonLine({ t, say, answer })}\n`);
      else process.stdout.write(formatMoveLine(t, say, answer));
      const next = await runner.ask('answer', JSON.stringify(answer), t);
      end ??= next.end;
      out.push(...next.out);
    }
  };

  try {
    const booted = await runner.ready;
    if (booted.end) end = booted.end;
    else await heard(await runner.ask('start', addon.script, 0));
    for (let r = 0, b = 1; !end;) {
      const report = r * REPORT_MS;
      const beat = bpm ? Math.round(b * 60_000 / bpm) : Infinity;
      t = Math.min(report, beat);
      if (t >= totalMs) break;
      // Beat precedes report when both fall on the same millisecond.
      if (beat <= report) {
        await heard(await runner.ask('beat', JSON.stringify({ type: 'beat', t: beat, n: b }), beat));
        b++;
        continue;
      }
      await heard(await runner.ask('tick', JSON.stringify({ type: 'feed', ...songAt(opts.seed, report), t: report }), report));
      r++;
    }
  } finally {
    await runner.close();
  }

  if (end) {
    const words = endWords(end.reason, end.detail);
    if (opts.json) process.stdout.write(`${jsonLine({ t, end: words })}\n`);
    else process.stdout.write(`${clean(`${fmtTime(t)}  ENDED: ${words}`)}\n`);
    return 1;
  }

  if (!opts.json) {
    process.stdout.write(`Done: ${totalMoves} message${totalMoves === 1 ? '' : 's'} (${refusedMoves} refused).\n`);
  }
  return 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help) {
      process.stdout.write(`${USAGE}\n`);
    } else {
      process.exitCode = await runTry(opts);
    }
  } catch (err) {
    process.stderr.write(`${clean(err instanceof Error ? err.message : String(err))}\n`);
    process.exitCode = 1;
  }
}
