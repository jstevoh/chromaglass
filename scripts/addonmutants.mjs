/**
 * The wall's rules, each taken out of a copy in turn (PLAN 61c-1). `npm run
 * addons` runs these after its own lines: every copy has to fail the line that
 * rule is for, or the line measures nothing.
 *
 * As scripts/devicemutants.mjs does it for the gadgets: a mutant is a run of
 * one part of the check, in a process of its own, against a copy in `scratch/`
 * of the folder the rule lives in. The page's own part has none here. Its two
 * rules, the browser's hold on the worker and the stripping of its world, are
 * each taken away inside that part, in a copy of the built app and of the server.
 *
 * A limit is raised and not removed where removing it would leave a loop that
 * really is endless.
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { port } from './ports.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = port(5841, 'ADDONS_MUTANT_PORT');
const AT_ONCE = 5, PATIENCE_MS = 60_000;

const box = 'sandbox.ts', wall = 'wall.ts', limits = 'limits.ts', relay = 'remote-server.js', door = 'addons.js', list = 'addonsNow.ts';
/** `line` is the words the failing line has to carry. */
export const MUTANTS = [
  // The sandbox.
  { part: 'sandbox', rule: 'a tick has twenty thousandths of a second', file: limits, find: 'TICK_MS = 20;', replace: 'TICK_MS = 400;', line: 'an endless loop ends: slow' },
  { part: 'sandbox', rule: 'and its first run a fifth', file: limits, find: 'START_MS = 200;', replace: 'START_MS = 1500;', line: 'an endless loop as it starts' },
  // Numbers a loose line lets by, each a little under what that line would see.
  { part: 'sandbox', rule: 'and not a hundred and fifty', file: limits, find: 'TICK_MS = 20;', replace: 'TICK_MS = 150;', line: 'each limit is the number' },
  { part: 'sandbox', rule: 'nor twice the memory QuickJS may hand out', file: limits, find: 'MEMORY_SOFT_BYTES = 14 ', replace: 'MEMORY_SOFT_BYTES = 28 ', line: 'each limit is the number' },
  { part: 'sandbox', rule: 'looking for its tick is timed', file: box, find: 'const asked = turn(START_MS, true,', replace: 'const asked = turn(1500, true,', line: 'a tick that loops when it is looked for' },
  { part: 'sandbox', rule: 'memory has no second chance', file: box, find: "if (reason === 'memory') return end('memory');", replace: '', line: 'a memory grab ends: memory' },
  { part: 'sandbox', rule: 'five strikes', file: box, find: 'if (strikes.length >= STRIKES)', replace: 'if (false)', line: 'an endless loop ends: slow' },
  { part: 'sandbox', rule: 'and an old strike is forgotten', file: box, find: 'while (strikes.length && t - strikes[0].at >= STRIKE_WINDOW_MS) strikes.shift();', replace: '', line: 'one slow tick in ninety' },
  { part: 'sandbox', rule: 'thirty-two megabytes', file: limits, find: 'MEMORY_MAX_PAGES = 512;', replace: 'MEMORY_MAX_PAGES = 2048;', also: [['MEMORY_SOFT_BYTES = 14 ', 'MEMORY_SOFT_BYTES = 90 ']], line: 'more than its memory' },
  { part: 'sandbox', rule: 'being cut off inside a promise is a strike', file: box, find: "else strike('slow', '');", replace: 'else {}', line: 'a loop inside a promise' },
  { part: 'sandbox', rule: 'and it is one as it starts', file: box, find: "if (first) end('slow');", replace: 'if (first) { /* */ }', line: 'a loop in a promise as it starts' },
  { part: 'sandbox', rule: 'a hundred messages a second', file: box, find: 'if (sent.length > MESSAGES_PER_S)', replace: 'if (false)', line: 'a flood spread over many ticks' },
  { part: 'sandbox', rule: 'two thousand letters a message', file: box, find: 'length <= MESSAGE_CHARS', replace: 'length < 1e9', line: 'a message of a hundred thousand letters' },
  { part: 'sandbox', rule: 'one that was ended says nothing', file: box, find: 'return ended ? { out: [], end: ended }', replace: 'return ended ? { out, end: ended }', line: 'a flood ends: flood' },
  { part: 'sandbox', rule: 'no bigger than an add-on', file: box, find: 'if (text.length > SOURCE_CHARS)', replace: 'if (false)', line: 'a script of 200,001 letters' },
  { part: 'sandbox', rule: 'no clock of its own', file: box, find: 'Date: false', replace: 'Date: true', line: 'nothing of the browser or of Node' },
  { part: 'sandbox', rule: 'luck from its name', file: box, find: 'let a = seed >>> 0', replace: 'let a = 5', line: 'the same show gives the same moves' },
  { part: 'sandbox', rule: 'what send uses was taken first', file: box, find: 'const s = write(', replace: 'const s = JSON.stringify(', line: 'one that rewrites the language' },
  { part: 'sandbox', rule: 'a fault is one line', file: 'words.ts', find: ".replace(/[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}\\s]+/gu, ' ')", replace: '', line: 'one short line' },
  { part: 'sandbox', rule: 'a fault is read with the slice taken first', file: box, find: 'rapply(slc, v, [0, 200])', replace: 'v.slice(0, 200)', line: 'an error that hides what it is' },
  // The page's side.
  { part: 'wall', rule: 'one piece at a time', file: wall, find: 'if (over || waiting) return;', replace: 'if (over || !worker) return;', line: 'one piece of the show at a time' },
  { part: 'wall', rule: 'the heartbeat', file: wall, find: "if (--left <= 0) end('stuck'); else", replace: '', line: 'one that stops answering' },
  { part: 'wall', rule: 'only the time the page was awake', file: limits, find: 'HANG_STEP_MS = 250;', replace: 'HANG_STEP_MS = 1000;', also: [['HANG_STEPS = 4;', 'HANG_STEPS = 1;'], ['LOAD_STEPS = 40;', 'LOAD_STEPS = 10;']], line: 'a page that was held up' },
  { part: 'wall', rule: 'its number', file: wall, find: 'm.n !== n || ', replace: '', line: 'an answer ahead of the question' },
  { part: 'wall', rule: 'only when asked', file: wall, find: 'waiting ? readReply(data, n) : null', replace: 'readReply(data, n)', line: 'two answers to one question' },
  { part: 'wall', rule: 'text and nothing else', file: wall, find: "typeof s === 'string' && s.length", replace: '(s?.length ?? 0)', line: 'something that is not text' },
  { part: 'wall', rule: 'and no hole among it', file: wall, find: '[...m.out].every(', replace: 'm.out.every(', line: 'a list with a hole in it' },
  { part: 'wall', rule: 'short text', file: wall, find: ' && s.length <= MESSAGE_CHARS', replace: '', line: 'a text of 2,001 letters' },
  { part: 'wall', rule: 'a short list', file: wall, find: ' || m.out.length > MESSAGES_PER_S', replace: '', line: 'a hundred and one at once' },
  { part: 'wall', rule: 'its own count', file: wall, find: "return end('flood');", replace: 'void 0;', line: 'the page counts messages for itself' },
  { part: 'wall', rule: 'the worker is ended', file: wall, find: 'worker.terminate(); ', replace: '', line: 'turned off, it is ended' },
  { part: 'wall', rule: 'over is over', file: wall, find: 'if (m.end) return', replace: 'if (false) return', line: 'one that says it is over' },
  { part: 'wall', rule: 'too big is not begun', file: wall, find: 'if (source.length > SOURCE_CHARS)', replace: 'if (false)', line: 'too big is never given a worker' },
  { part: 'wall', rule: 'an end it may tell', file: wall, find: 'ITS_ENDS.includes(m.end?.reason)', replace: '!!m.end.reason', line: 'an end that is the performer’s to say' },
  { part: 'wall', rule: 'an account that is text', file: wall, find: "typeof m.end.detail === 'string' && ", replace: '!!', line: 'an account of it that is not text' },
  { part: 'wall', rule: 'a short account', file: wall, find: ' && m.end.detail.length <= DETAIL_CHARS', replace: '', line: 'an account of it of 1,001 letters' },
  { part: 'wall', rule: 'no pile of answers', file: wall, find: 'if (next.answer.length >= MESSAGES_PER_S)', replace: 'if (false)', line: 'answers are not kept' },
  { part: 'wall', rule: 'the server is told, though it spoke', file: list, find: "'add-ons need ChromaGlass Home or Pro') : undefined);", replace: "'add-ons need ChromaGlass Home or Pro') : undefined, true);", line: 'put out for its last life' },
  // The show server.
  { part: 'server', rule: 'the worker’s rule', file: door, find: "'Content-Security-Policy': ADDON_CSP", replace: '', line: 'leave to load nothing' },
  { part: 'server', rule: 'and only the worker’s', file: door, find: '(/[\\\\/]addonWorker-[\\w-]+\\.js$/.test(path) ?', replace: '(true ?', line: 'and only that file' },
  { part: 'server', rule: 'only the laptop’s page', file: relay, find: "addons.hear(from === 'display' ? socket : null, message)", replace: 'addons.hear(socket, message)', also: [["const addons = createAddons({ guard: deviceGuard, send: (socket, m) => sendTo(socket, m)", "const addons = createAddons({ guard: deviceGuard, send: (_s, m) => { for (const c of clientsOf('display')) sendTo(c, m); }"]], line: 'a phone cannot turn one on' },
  { part: 'server', rule: 'nobody speaks as the server', file: relay, find: ", 'addon-in', 'addon-out', 'addon-answer', 'addon-feed', 'addon-beat'", replace: '', line: 'a phone cannot turn one on' },
  { part: 'server', rule: 'nothing is sent with none on', file: door, find: "report(socket, lights) { if (pages.has(socket))", replace: 'report(socket, lights) {', line: 'with no add-on on' },
  { part: 'server', rule: 'nor on a beat', file: door, find: 'beat(socket) { if (pages.has(socket))', replace: 'beat(socket) {', line: 'with no add-on on' },
  { part: 'server', rule: 'only one that is on is heard', file: door, find: 'if (!pages.get(socket)?.has(name)) return;', replace: '', line: 'one that is not on is not heard' },
  { part: 'server', rule: 'off stops its glides', file: door, find: '    guard.stop(idOf(name));\n', replace: '', line: 'its glides stop where they are' },
  { part: 'server', rule: 'four at once', file: door, find: '>= MOST)', replace: '>= 99)', line: 'the fifth is told no' },
  { part: 'server', rule: 'a name is a name', file: door, find: "typeof message.addon === 'string' && NAME.test(message.addon)", replace: 'true', line: 'a name that is not one' },
  { part: 'server', rule: 'one body each', file: door, find: 'if ([...pages.values()].some((on) => on.has(name)))', replace: 'if (false)', line: 'cannot run in two windows' },
  { part: 'server', rule: 'no flood', file: door, find: 'if (!guard.counted(id))', replace: 'if (false)', line: 'a flood that got past the page' },
  { part: 'server', rule: 'the one switch', file: relay, find: "    if (on === false) addons.end('off');\n", replace: '', line: 'one switch turns every one' },
  { part: 'server', rule: 'gone with its page', file: relay, find: '      addons.gone(socket);\n', replace: '', line: 'a page that goes' },
  { part: 'server', rule: 'Home or Pro', file: door, find: 'if (!allowed())', replace: 'if (false)', line: 'with no Home or Pro licence' },
];

/** A copy of the folder with the rule gone, or why there is none. */
function copyWithout(m, i) {
  const dir = join(ROOT, 'scratch', 'addon-mutants', String(i)), from = m.part === 'server' ? 'server' : m.file === list ? 'src/app' : 'src/addons';
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // Not this machine's own keys and licence.
  cpSync(join(ROOT, from), join(dir, 'copy'), { recursive: true, filter: (p) => !/[\\/]\.[^\\/]+$/.test(p) });
  const file = join(dir, 'copy', m.file);
  let src = readFileSync(file, 'utf8');
  for (const [find, replace] of [[m.find, m.replace], ...(m.also ?? [])]) {
    if (!src.includes(find)) return { why: `its text is not in ${from}/${m.file}: "${find}"` };
    src = src.replace(find, () => replace);
  }
  writeFileSync(file, src);
  return { arg: m.part === 'server' ? `--server=${join(dir, 'copy', 'remote-server.js')}` : `--${m.file === list ? 'app' : 'addons'}=${join(dir, 'copy')}` };
}

/** Run them all, or those of one part; `say(ok, name, detail)` for each. */
export async function runMutants(script, say) {
  const left = MUTANTS.map((m, i) => ({ m, i }));
  const one = async () => {
    for (let next; (next = left.shift());) {
      const { m, i } = next, { arg, why } = copyWithout(m, i);
      if (!arg) { say(false, m.rule, why); continue; }
      const at = BASE + 3 * i;
      const env = { ...process.env, ADDONS_PORT: String(at), ADDONS_PORT_B: String(at + 1), ADDONS_PORT_C: String(at + 2) };
      const out = await new Promise((done) => {
        const p = spawn(process.execPath, [...process.execArgv, script, `--part=${m.part}`, arg], { env, stdio: ['ignore', 'pipe', 'pipe'] });
        let text = '';
        const late = setTimeout(() => p.kill('SIGKILL'), PATIENCE_MS);
        p.stdout.on('data', (d) => { text += d; });
        p.stderr.on('data', (d) => { text += d; });
        p.on('close', () => { clearTimeout(late); done(text); });
      });
      const failed = out.split('\n').filter((l) => l.startsWith(' FAIL'));
      const caught = failed.find((l) => l.includes(m.line));
      // A run that never got to its end failed for its own reasons, not the rule's.
      const ended = /\n(all \d+ passed|\d+ of \d+ failed)/.test(out);
      say(!!caught && ended, m.rule, !ended ? `the run did not finish: ${out.trim().split('\n').at(-1)?.slice(0, 160)}` : caught ? `caught by "${m.line}"` : `NOT CAUGHT: "${m.line}" still passes${failed.length ? `, though ${failed.length} others fail` : ''}`);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, one));
}
