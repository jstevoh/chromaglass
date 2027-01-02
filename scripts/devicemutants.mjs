/**
 * The gadgets' rules, each taken out of a copy of the show server in turn
 * (PLAN 61a-2). `npm run devicelink` runs these after its own lines: every
 * copy has to fail the line that rule is for, or the line measures nothing.
 *
 * A mutant is a whole run of the check against a copy of `server/` in
 * `scratch/`, in a process of its own, because half of these rules are only
 * seen across a restart or a dropped link. `part` says which of the check's
 * shows holds the line, so a mutant starts one server and not three. They
 * mostly wait, so eight run at once.
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { port } from './ports.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Starts above 6000, which fetch() refuses as a bad port (index 39 put DEVICELINK_PORT_E on 6000).
const BASE = port(6001, 'DEVICELINK_MUTANT_PORT');
const AT_ONCE = 8;

const relay = 'remote-server.js', door = 'devices.js', guard = 'deviceGuard.js', feed = 'deviceFeed.js';
/** `line` is the words the failing line has to carry. */
export const MUTANTS = [
  { rule: 'the switch', file: relay, find: "  if (!devices.on()) return turnAway(socket, 'off');\n", replace: '', line: 'gadgets are off until the performer turns them on' },
  { rule: 'only the laptop decides', file: relay, find: "      if (from !== 'display') return;\n      DEVICE_DESK", replace: '      DEVICE_DESK', line: 'a phone cannot turn them on' },
  { rule: 'nothing is heard before Allow', file: relay, find: "from === 'device-pairing' || ", replace: '', line: 'until it is allowed it reaches nothing' },
  { rule: 'the performer’s mode, not the hello’s', file: door, find: 'Object.assign(d, said);', replace: 'Object.assign(d, said, { mode: said.wants });', line: 'still only listening' },
  { rule: 'the page is never sent a key', file: door, find: 'devices: store.devices.map(({ id, name, mode, wants, made }) => ({ id,', replace: 'devices: store.devices.map(({ id, key, name, mode, wants, made }) => ({ id, key,', line: 'without its key' },
  { rule: 'a listener only listens', file: guard, find: "if (device.mode !== 'play') return", replace: 'if (false) return', line: "a listener's dial is refused" },
  { rule: 'a change of mode is told', file: relay, find: "    if (socket) sendTo(socket, { type: 'mode', mode });\n", replace: '', line: 'and the gadget is told' },
  { rule: 'the room is not a gadget’s', file: 'device-dials.json', find: '{\n', replace: '{\n "dimmer": {"min":0,"max":1},\n', line: 'a room setting (dimmer) is refused' },
  { rule: 'four dials a second', file: guard, all: true, find: "    if (!free(recent, PATCHES_PER_S)) return tooFast('dial');\n", replace: '', line: 'the fifth does not' },
  { rule: 'a message is one change, whatever it names', file: guard, find: "    recent.push(now());\n    const to =", replace: "    for (const _ of names) recent.push(now());\n    const to =", line: 'nor does naming two dials in each cost any more' },
  { rule: 'a board that says file:// is not from here', file: relay, find: "  if (!origin) return true;\n", replace: "  if (!origin || origin === 'file://') return true;\n", line: 'so is a board whose library sends Origin: file://' },
  { rule: 'ten gestures a second', file: guard, find: "    if (!free(recent, GESTURES_PER_S)) return tooFast('hand');\n", replace: '', line: 'the eleventh does not' },
  { rule: 'a pace each', file: guard, find: 'paces.get(id)', replace: "paces.get('all')", also: [["paces.has(id)", "paces.has('all')"], ["paces.set(id,", "paces.set('all',"]], line: 'each has a pace of its own' },
  { rule: 'one look in four seconds', file: guard, find: 'LOOKS.has(asked) && dials.lookTooSoon()', replace: 'false', line: 'a second look change at once is not' },
  { rule: 'the performer’s hand wins', file: guard, find: 'const held = dials.held(names);', replace: 'const held = [];', line: 'moved at the desk is left to them' },
  { rule: 'a hand is aimed at the picture', file: guard, find: '{ type, wall: true }', replace: '{ type }', line: 'marked as aimed at the picture' },
  { rule: 'a tilt is let go of', file: guard, find: 'if (leaning === id)', replace: 'if (false)', line: 'leaves it level' },
  { rule: 'switched off, the glides stop', file: relay, find: "  guard.dials.stop();\n", replace: '', line: 'stops where it is' },
  { rule: 'the switch is remembered', file: door, find: 'store.on = kept?.on === true;', replace: '', line: 'after a restart' },
  { rule: 'forgotten is out', file: relay, find: "    if (socket) turnAway(socket, 'key');\n", replace: '', line: 'forgotten is closed' },
  { rule: 'sixteen and no more', file: door, find: '>= DEVICES_MAX,', replace: '>= 99,', line: 'the seventeenth does not' },
  { rule: 'Home or Pro', part: 'free', file: relay, find: "  if (!homeLinks()) return turnAway(socket, 'licence');\n", replace: '', line: 'with no Home or Pro licence' },
  { rule: 'what was missed is not a hand', part: 'rest', file: relay, find: ')) guard.dials.newcomer();', replace: ')) void 0;', line: 'while nobody was listening' },
  { rule: 'a gadget only just gone is not nobody', part: 'rest', file: relay, find: 'Date.now() - gadgetsLeftAt > GADGET_LINGER_MS && ', replace: '', line: 'a hand moved while a gadget was calling again' },
  { rule: 'an object is not a word', part: 'rest', file: guard, find: "v !== null && typeof v === 'object' ? '?' : String(v)", replace: 'String(v)', line: 'made to break the reader' },
  { rule: 'no flood', part: 'rest', file: guard, find: 'return ++heard.n <= FRAMES_PER_S;', replace: 'return true;', line: 'is put out' },
  { rule: 'only its own lean', part: 'rest', file: guard, find: 'tilted() { leaning = null; }', replace: 'tilted() {}', line: 'tilted since stays' },
  { rule: 'ten asks given up', file: door, find: 'lately(address).length >= GIVEN_UP_MAX', replace: 'false', line: 'told to wait' },
  { rule: 'the page is told four times a second', file: relay, find: 'devicesToTell ??= setTimeout(', replace: 'setTimeout(', also: [['Math.max(0, devicesTold + 250 - Date.now())', '0']], line: 'the page hears of it' },
  { rule: 'a gadget has one link', part: 'rest', file: relay, find: "roles.set(old, 'gone'); old.terminate();", replace: '', line: 'the older one is hung up on' },
  { rule: 'only listening, its glides stop', part: 'rest', file: relay, find: "    if (mode === 'listen') deviceGuard.stop(id);\n", replace: '', line: 'made to listen in the middle of a glide' },
  { rule: 'an even glide', part: 'rest', file: 'assistant.js', find: "(g.by === 'assistant' ? u * u * (3 - 2 * u) : u)", replace: '(u * u * (3 - 2 * u))', line: 'goes at an even rate' },
  { rule: 'a reset board asks once', part: 'rest', file: door, find: 'if (!laptop) for (const [id, a] of asks)', replace: 'if (false) for (const [id, a] of asks)', line: 'its first ask is closed' },
  { rule: 'three Noes and no more', part: 'rest', file: relay, find: '    if (no.address) wrongKey(no.address);\n', replace: '', line: 'is not heard again' },
  { rule: 'the beat is sent at once, not held for the next report', part: 'feed', file: relay, find: 'const deviceFeed = createDeviceFeed({ devices });', replace: 'const deviceFeed = createDeviceFeed({ devices });\nlet pendingBeats = 0;', also: [['      deviceFeed.feed(message);\n', '      deviceFeed.feed(message);\n      while (pendingBeats > 0) { pendingBeats--; deviceFeed.beat(); }\n'], ['      deviceFeed.beat();\n', '      pendingBeats++;\n']], line: 'every beat is passed on' },
  { rule: 'a slow reader is skipped, never queued', part: 'feed', file: feed, find: '      if (socket.bufferedAmount > 0) continue;\n', replace: '', line: 'what it did not take was let go, not kept for it' },
  { rule: 'a feed is sent only for a report', part: 'feed', file: feed, find: '    feed(report) {\n      broadcast(() => feedOf(report, clock()));\n    },', replace: '    feed(report) {\n      broadcast(() => feedOf(report, clock()));\n      setTimeout(() => broadcast(() => feedOf(report, clock())), 25).unref?.();\n    },', line: 'a report from the page is a report to the gadget, one for one' },
  { rule: 'a gadget turned off is not fed', file: relay, find: '  for (const id of devices.connected()) turnAway(devices.socketOf(id), reason);\n', replace: '', line: 'switched off, every gadget is told and closed' },
  { rule: 'only a display may say hand-moved', part: 'hand', file: relay, find: "      if (from === 'display') guard.onHandMoved(message);\n", replace: '      guard.onHandMoved(message);\n', line: 'only the laptop’s page can say it' },
  { rule: 'nobody else is sent hand-moved', part: 'hand', file: relay, find: "      if (from === 'display') guard.onHandMoved(message);\n      return;\n", replace: "      if (from === 'display') guard.onHandMoved(message);\n", line: 'and nobody else is sent it' },
  { rule: 'hand-moved holds during a look change', part: 'hand', file: 'assistant.js', find: '      const t = now();\n      for (const k of Object.keys(moved)) {\n', replace: '      const t = now();\n      if (t < quietUntil) return;\n      for (const k of Object.keys(moved)) {\n', line: 'a hand while a look goes up is a hand' },
  { rule: 'hand-moved marks as well as stops', part: 'hand', file: 'assistant.js', find: '        handAt.set(k, t);\n        glides.delete(k);\n', replace: '        glides.delete(k);\n', line: 'and that one is the hand’s as well' },
];

/** A copy of server/ with the rule gone, or why there is none. */
function copyWithout(m, i) {
  const dir = join(ROOT, 'scratch', 'device-mutants', String(i));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // Not this machine's own keys and licence.
  cpSync(join(ROOT, 'server'), join(dir, 'server'), { recursive: true, filter: (p) => !/[\\/]\.[^\\/]+$/.test(p) });
  const file = join(dir, 'server', m.file);
  let src = readFileSync(file, 'utf8');
  for (const [find, replace] of [[m.find, m.replace], ...(m.also ?? [])]) {
    if (!src.includes(find)) return { why: `its text is not in server/${m.file}: "${find}"` };
    src = m.all ? src.split(find).join(replace) : src.replace(find, replace);
  }
  writeFileSync(file, src);
  return { server: join(dir, 'server', 'remote-server.js') };
}

/** Run them all; `say(ok, name, detail)` for each. */
export async function runMutants(script, say) {
  const left = MUTANTS.map((m, i) => ({ m, i }));
  const one = async () => {
    for (let next; (next = left.shift());) {
      const { m, i } = next, { server, why } = copyWithout(m, i);
      if (!server) { say(false, m.rule, why); continue; }
      const at = BASE + 5 * i;
      const env = { ...process.env, DEVICELINK_PORT: String(at), DEVICELINK_PORT_B: String(at + 1), DEVICELINK_PORT_C: String(at + 2), DEVICELINK_PORT_D: String(at + 3), DEVICELINK_PORT_E: String(at + 4) };
      const out = await new Promise((done) => {
        const runArgs = m.part === 'feed' ? ['--only=feed'] : [`--part=${m.part ?? 'role'}`];
        const p = spawn(process.execPath, [...process.execArgv, script, ...runArgs, `--server=${server}`], { env, stdio: ['ignore', 'pipe', 'pipe'] });
        let text = '';
        p.stdout.on('data', (d) => { text += d; });
        p.stderr.on('data', (d) => { text += d; });
        p.on('close', () => done(text));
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
