#!/usr/bin/env node
/**
 * Try an add-on without the app (docs/addons.md "Trying one", PLAN 61c-4).
 *
 * Plays `*.chromaglass-addon.json` through the pretend ChromaGlass's song
 * (`./pretend.mjs`'s `songAt`) using the app's own file reader, sandbox, end
 * messages, and device guard (bundled into `./try/app.mjs` by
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
 * Time limits inside the sandbox are counted in process CPU time rather than
 * wall-clock time so a minute of song packed into a few seconds — or a machine
 * momentarily busy with something else — does not falsely end a good script.
 *
 * Exit code is 0 when the song plays through, and 1 when the add-on is ended
 * (with `--json` or without), its file is refused, a `--dial` names a dial the
 * file does not declare, or the arguments/file cannot be used. Refusals and
 * CLI errors are written as plain sentences to stderr with nothing on stdout.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { songAt } from './pretend.mjs';
import { createDeviceGuard, createSandbox, endWords, loadQuickJSEngine, readAddonFile, seedOf } from './try/app.mjs';

const REPORT_MS = 50;
const LOOK_GAP_MS = 4_000;
const DIALS = JSON.parse(readFileSync(new URL('./dials.json', import.meta.url), 'utf8'));
const USAGE = 'Usage: node kit/try.mjs <file> [--seed=7] [--seconds=60] [--dial=key=number] [--json]';

const cpuMs = () => {
  const c = process.cpuUsage();
  return (c.user + c.system) / 1000;
};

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
  if (answer.ok) {
    const dials = answer.dials ? ` ${JSON.stringify(answer.dials)}` : '';
    return `${fmtTime(t)}  ${what} -> ok${dials}\n`;
  }
  return `${fmtTime(t)}  ${what} -> refused: ${answer.words}\n`;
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
  for (const [key, value] of opts.dials) {
    if (!declared.has(key)) throw new Error(`This add-on has no dial called "${key}".`);
    dialValues.set(key, value);
  }

  const engine = await loadQuickJSEngine();

  const bpm = songAt(opts.seed, 0).bpm;
  const totalMs = opts.seconds * 1000;
  let t = 0;
  const now = () => t;
  const show = dialsAt(now);
  const guard = createDeviceGuard({ dials: show, send() {}, showing: () => true, now });
  const box = await createSandbox({
    engine,
    seed: seedOf(addon.made.id),
    dials: Object.fromEntries(dialValues),
    clock: now,
    now: cpuMs,
  });

  if (!opts.json) {
    process.stdout.write(`${addon.name} (by ${addon.made.by}) — song ${opts.seed}, ${opts.seconds} s, ${bpm} bpm\n`);
    for (const w of warnings) process.stdout.write(`note: ${w}\n`);
  }

  let end = null;
  let totalMoves = 0;
  let refusedMoves = 0;

  const heard = (turn) => {
    const out = [...turn.out];
    end ??= turn.end;
    while (out.length && !end) {
      const raw = out.shift();
      const answer = guard.hear({ id: 'addon-one', mode: 'play' }, raw);
      const say = JSON.parse(raw);
      totalMoves++;
      if (!answer.ok) refusedMoves++;
      if (opts.json) process.stdout.write(`${JSON.stringify({ t, say, answer })}\n`);
      else process.stdout.write(formatMoveLine(t, say, answer));
      const next = box.answer(JSON.stringify(answer));
      end ??= next.end;
      out.push(...next.out);
    }
  };

  try {
    heard(box.start(addon.script));
    for (let r = 0, b = 1; !end;) {
      const report = r * REPORT_MS;
      const beat = bpm ? Math.round(b * 60_000 / bpm) : Infinity;
      t = Math.min(report, beat);
      if (t >= totalMs) break;
      // Beat precedes report when both fall on the same millisecond.
      if (beat <= report) {
        heard(box.beat(JSON.stringify({ type: 'beat', t: beat, n: b })));
        b++;
        continue;
      }
      heard(box.tick(JSON.stringify({ type: 'feed', ...songAt(opts.seed, report), t: report })));
      r++;
    }
  } finally {
    box.dispose?.();
  }

  if (end) {
    const words = endWords(end.reason, end.detail);
    if (opts.json) process.stdout.write(`${JSON.stringify({ t, end: words })}\n`);
    else process.stdout.write(`\n${fmtTime(t)}  ENDED: ${words}\n`);
    return 1;
  }

  if (!opts.json) {
    process.stdout.write(`\nDone: ${totalMoves} message${totalMoves === 1 ? '' : 's'} (${refusedMoves} refused).\n`);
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
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  }
}
