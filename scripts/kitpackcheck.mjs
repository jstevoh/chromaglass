/**
 * The public kit, packed, held to docs/kit-repo.md (`npm run kitpackcheck`, PLAN 61d-1).
 *
 * `scripts/kitpack.mjs` is to make a public repository out of `kit/` and the
 * assistant's server in `mcp/`. Once it is out nobody can call it back, so what
 * matters is what a stranger's copy holds and whether it works with nothing of
 * ours beside it. So the tree is packed into the system's own temporary folder,
 * where no import can reach this repository's files or its node_modules by
 * walking up, and everything below is asked of that copy.
 *
 *   tree    the right files, the same every time, and nothing here changed
 *   words   the licence, one version, nothing private, pages a stranger can follow
 *   alone   it runs with nothing beside it, and the packed server is ours
 *   runs    its own `npm test` passes, and fails on each of the broken copies
 *   ship    the npm package, the Desktop extension, the plugin and release.yml
 *
 * A group named in `--owed=` prints one line and fails nothing for as long as
 * the thing it is about is not there: the pack script for the first three, a
 * `test` in the packed package.json for `runs`, release.yml for `ship`. So it
 * can be built in that order, in one pull request or several. An owed group that has what it
 * needs fails until its id is taken out of scripts/checks.json.
 *
 * The pack script is run from a copy of this repository and never from the
 * repository itself: it takes files away by design, and one of the folders it
 * is asked to refuse is our own `mcp/`, whose package.json has the very name
 * the public one has. The first draft of the trial pack script emptied it.
 *
 * Two of its questions are asked of behaviour and not of text, because the
 * text can be right and the thing wrong. Whether the packed server is ours: both are
 * run against one stand-in show and must say the same to it and to the
 * assistant, word for word. And whether the packed test tests anything: it
 * is run on broken copies. A test that only prints "ok" passes every other line.
 *
 * Node, and `unzip` for the extension. No browser and no build of the app; the
 * network only for the extension's packer, if the tree's script fetches one.
 */
import { build } from 'esbuild';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { builtinModules } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { closedIn, flow, inside, privates, read, TEST, testedFirst, triggers, unlisted, walk, writeHook } from './kitpackrules.mjs';
import { assistant, everyWay, INFO, ROOM, standIn } from './kitpacktalk.mjs';
import { port } from './ports.mjs';

const IDS = { tree: 'the packed tree', words: 'what it says', alone: 'on its own', runs: 'its own test', ship: 'the ways it ships' };
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS[id]) { console.error(`${id}: not one of ${Object.keys(IDS).join(', ')}`); process.exit(2); }

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${String(detail).slice(0, 400)}` : ''}`); };
const some = (list, n = 4) => `${list.slice(0, n).join('; ')}${list.length > n ? ` and ${list.length - n} more` : ''}`;

const PACKER = 'scripts/kitpack.mjs', NAME = 'chromaglass-mcp', SERVER = 'mcp/chromaglass-mcp.js';
const WORK = mkdtempSync(join(realpathSync(tmpdir()), 'kitpack-'));
process.on('exit', () => rmSync(WORK, { recursive: true, force: true }));
const HOME = join(WORK, 'home');
mkdirSync(HOME);
// What a stranger's shell has: a path and a home, and none of our own variables.
// npm is told there is no registry, so a step that needs the network fails here.
const ENV = { PATH: process.env.PATH, HOME, TMPDIR: tmpdir(), npm_config_registry: 'http://127.0.0.1:9', npm_config_update_notifier: 'false' };
// The one step that may fetch: the Desktop extension's own packer, as sendreel's
// does, pinned. It gets this shell's way to the network, and nothing an outer
// `npm run` left behind, which would point the inner one at our package.json.
const NET = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^npm_/i.test(k) || /cafile|proxy|registry/i.test(k)));
// Every Node program started with this writes down any call out of this computer.
const HOOK = join(WORK, 'hook.mjs'), CALLED = join(WORK, 'called.txt');
writeHook(HOOK, CALLED);
const WATCHED = { ...ENV, NODE_OPTIONS: `--import ${HOOK}` };
const calls = () => { const t = read(CALLED).trim(); rmSync(CALLED, { force: true }); return t.replace(/\n/g, ', '); };
const PORTS = [port(5794, 'KITPACK_PORT'), port(5795, 'KITPACK_PORT_B')];

const same = (a, b) => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));
const differ = (a, b) => { const x = walk(a), y = walk(b); return [...x.filter((f) => !same(join(a, f), join(b, f))), ...y.filter((f) => !x.includes(f))]; };
const json = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
const pack = (to, env = {}) => spawnSync(process.execPath, [PACKER, to], { cwd: SOURCE, env: { ...WATCHED, ...env }, encoding: 'utf8', timeout: 60_000 });
/** A command in a folder of its own, its output and how it ended; never waits past `ms`. */
const run = (cmd, args, cwd, ms = 60_000, env = ENV) => new Promise((resolve) => {
  const t = performance.now(), kid = spawn(cmd, args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  kid.stdout.on('data', (b) => { out += b; }); kid.stderr.on('data', (b) => { out += b; });
  // The whole group, so a server a broken test left behind goes with it.
  const stop = () => { try { process.kill(-kid.pid, 'SIGKILL'); } catch { /* gone */ } };
  const late = setTimeout(stop, ms);
  kid.on('error', (e) => { clearTimeout(late); resolve({ code: 127, out: String(e.message), s: 0 }); });
  kid.on('exit', (code, signal) => { clearTimeout(late); stop(); setTimeout(() => resolve({ code: signal ? `killed after ${ms / 1000} s` : code, out, s: (performance.now() - t) / 1000 }), 50); });
});

const TREE = join(WORK, 'tree');
const packed = existsSync(PACKER);
/**
 * The repository as git has it, with what is changed and not yet committed, in
 * a folder of its own with a history of one. `public/` is left out for its
 * size. Then two files git ignores go into its `kit/`, as they lie about on
 * anyone's Mac: a pack script that copies the folder sends them out.
 */
const SOURCE = join(WORK, 'source'), STRAYS = ['kit/.DS_Store', 'kit/draft.log'];
if (packed) {
  for (const f of git('ls-files', '-z', '-co', '--exclude-standard')) if (!f.startsWith('public/') && existsSync(f)) cpSync(f, join(SOURCE, f));
  for (const a of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'one']]) execFileSync('git', a, { cwd: SOURCE });
  if (existsSync('node_modules')) symlinkSync(join(process.cwd(), 'node_modules'), join(SOURCE, 'node_modules'));
  for (const f of STRAYS) writeFileSync(join(SOURCE, f), 'the notes of one afternoon');
}
/** Every file of it, ignored ones too, which `git status` does not speak of. */
const state = () => walk(SOURCE).map((f) => `${f} ${createHash('sha1').update(readFileSync(join(SOURCE, f))).digest('hex')}`).join('\n');
const before = packed ? state() : '';
const first = packed ? pack(TREE) : null;
const firstCalls = calls();
const pkg = json(join(TREE, 'package.json')) ?? {};
const VERSION = json('mcp/package.json')?.version;
const at = (f) => join(TREE, f);

const THERE = {
  tree: packed || `${PACKER} is not written`, words: packed || `${PACKER} is not written`, alone: packed || `${PACKER} is not written`,
  runs: !!pkg.scripts?.test || 'the packed package.json has no test', ship: existsSync(at('.github/workflows/release.yml')) || 'the tree has no .github/workflows/release.yml',
};
async function group(id, rows) {
  if (only.size && !only.has(id)) return;
  if (THERE[id] !== true) {
    if (owed.has(id)) { waiting++; console.log(` owed  ${IDS[id]} — ${THERE[id]}`); } else check(`${IDS[id]}: it is there to be asked`, false, THERE[id]);
    return;
  }
  if (owed.has(id)) check(`${IDS[id]} is owed`, false, `what it waits for is there: take "${id}" out of --owed in scripts/checks.json`);
  try { await rows((name, ok, detail) => check(`${IDS[id]}: ${name}`, !!ok, detail)); } catch (e) { check(`${IDS[id]}: every line was reached`, false, e.stack?.split('\n').slice(0, 2).join(' ')); }
}

// ── The tree ───────────────────────────────────────────────────────────

const STAYS = ['mcp/tunnel.js', 'mcp/tunnel-worker.js', 'mcp/youtube-mcp.js', 'mcp/README.md', 'mcp/package.json'];
const CLOSED = STAYS.filter((f) => f.endsWith('.js'));
const NEEDS = ['README.md', 'LICENSE', 'CHANGELOG.md', 'package.json', 'kit/MAKERS.md', 'kit/paste.md', 'kit/pretend.mjs', 'kit/check.mjs', SERVER, 'mcp/editTools.js', 'mcp/assistant-settings.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json', '.mcp.json'];
const LIST = '.packed.json';
const TOP = new Set([LIST, 'README.md', 'LICENSE', 'CHANGELOG.md', 'SECURITY.md', 'package.json', '.gitignore', '.gitattributes', '.npmignore', '.mcp.json', '.claude-plugin', '.github', 'kit', 'mcp', 'mcpb', 'test', 'scripts', 'assets', 'skills', 'commands', 'agents']);
await group('tree', (row) => {
  const files = walk(TREE);
  row('the pack script writes it, and ends well', first.status === 0 && files.length > 0, first.status === 0 ? `${files.length} files` : `exit ${first.status}: ${(first.stderr || first.stdout).slice(-300)}`);
  row('and changes nothing in this repository', state() === before, 'every file of the copy it ran from, ignored ones too, before and after');
  row('and sends nothing anywhere', first.status === 0 && !firstCalls, firstCalls && `it called ${firstCalls}`);
  const missing = NEEDS.filter((f) => !existsSync(at(f)));
  row('it has the files a stranger starts from', !missing.length, missing.length ? `missing: ${some(missing)}` : `${NEEDS.length} files`);
  const kit = git('ls-files', '-z', '-co', '--exclude-standard', 'kit').filter((f) => existsSync(f)).map((f) => f.slice(4)), off = kit.filter((f) => !same(join('kit', f), at(join('kit', f)))), extra = walk(at('kit')).filter((f) => !kit.includes(f));
  row('kit/ is what git has of ours, byte for byte', kit.length > 0 && !off.length && !extra.length, off.length || extra.length ? `not the same: ${some([...off, ...extra])}` : `${kit.length} files`);
  const closed = [...STAYS.filter((f) => existsSync(at(f))), ...files.filter((f) => !STAYS.includes(f)).flatMap((f) => { const was = CLOSED.find((c) => same(c, at(f))); return was ? [`${f}, which is ${was}`] : []; })], odd = [...new Set(files.map((f) => f.split('/')[0]))].filter((f) => !TOP.has(f));
  const more = walk(at('mcp')).filter((f) => !['chromaglass-mcp.js', 'editTools.js', 'assistant-settings.json'].includes(f)), big = more.filter((f) => statSync(at(join('mcp', f))).size > 16_000);
  row('what stays here is not in it, and nothing nobody asked for is', !closed.length && !odd.length && !big.length && more.length <= 3, [...closed, ...odd, ...big].length ? some([...closed, ...odd, ...big.map((f) => `mcp/${f}`)]) : `beside the three in mcp/: ${more.join(', ') || 'none'}`);
  const { found: taken, against, run: six } = closedIn(TREE, CLOSED);
  row(`no ${six} lines in a row of it are from src/, server/ or what stays here, and none is squeezed`, against > 50_000 && !taken.length, taken.length ? some(taken, 2) : `against ${against.toLocaleString('en-US')} such runs`);

  // Another day and another person's computer, as far as a program can tell.
  const second = join(WORK, 'second'); mkdirSync(second);
  const elsewhere = join(WORK, 'elsewhere'); mkdirSync(elsewhere);
  pack(second, { HOME: elsewhere, KITPACK_DAYS: '400' });
  row('packed twice, a year apart and from two homes, it is the same to the letter', files.length > 0 && !differ(TREE, second).length, some(differ(TREE, second)) || `${files.length} files`);
  // The folder is to be a clone of the public repository, packed over each time. What it packed before is
  // what its own list says, so a file no longer made is planted there and on the list, as an older pack leaves it.
  const list = json(join(second, LIST));
  row('it leaves a list of what it packed', Array.isArray(list) && walk(TREE).every((f) => f === LIST || list.includes(f)) && list.every((f) => files.includes(f)), Array.isArray(list) ? `${list.length} files in ${LIST}` : `no list in ${LIST}`);
  const relist = (dir, more) => writeFileSync(join(dir, LIST), JSON.stringify([...(json(join(dir, LIST)) ?? []), more]));
  mkdirSync(join(second, '.git')); writeFileSync(join(second, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(second, 'kit', 'gone.md'), 'a file no longer made'); relist(second, 'kit/gone.md'); appendFileSync(join(second, 'README.md'), 'an old line');
  const had = walk(second).length; pack(second);
  row('packed over an earlier one it is the same again, and a .git in it is left alone', read(join(second, '.git', 'HEAD')).startsWith('ref:') && !differ(TREE, second).length, some(differ(TREE, second)) || `${had} files before, ${walk(second).length} after`);

  // Four folders it is to refuse, and leave as they were to the last file: a stranger's; one it packed that
  // someone has put a letter in; one whose list names a file outside it, as a pull request to the public repository
  // could make it do; and our own mcp/, whose package.json says it is chromaglass-mcp too.
  const make = (n, f) => { const d = join(WORK, n); mkdirSync(d); f(d); return d; }, whole = (d) => { cpSync(TREE, d, { recursive: true }); };
  const outside = join(WORK, 'outside.txt'); writeFileSync(outside, 'not in the folder at all');
  const refuse = {
    "a stranger's": make('theirs', (d) => { mkdirSync(join(d, 'kit')); writeFileSync(join(d, 'letter.txt'), 'mine'); writeFileSync(join(d, 'kit', 'MAKERS.md'), 'mine too'); }),
    'a packed one with a letter in it': make('letter', (d) => { whole(d); writeFileSync(join(d, 'letter.txt'), 'mine'); }),
    'a packed one whose list reaches outside it': make('reach', (d) => { whole(d); relist(d, '../outside.txt'); }),
    'our own mcp/': join(SOURCE, 'mcp'),
  };
  const print = (d) => walk(d).map((f) => `${f} ${createHash('sha1').update(readFileSync(join(d, f))).digest('hex')}`).join('\n');
  const wrong = Object.entries(refuse).flatMap(([n, d]) => { const was = print(d), { status } = pack(d); return [...(status === 0 || status === null ? [`${n}: not refused`] : []), ...(print(d) !== was ? [`${n}: changed`] : [])]; });
  row('a folder that holds anything else is refused, and left as it was', !wrong.length && existsSync(outside), some(wrong) || (existsSync(outside) ? Object.keys(refuse).join('; ') : 'a file outside the folder is gone'));
});

// ── What it says ───────────────────────────────────────────────────────

const url = (v) => String(v?.url ?? v ?? '').replace(/^git\+/, '').replace(/\.git$|#.*$/g, '');

await group('words', (row) => {
  const found = privates(TREE);
  row('nothing private in any file', walk(TREE).length > 10 && !found.length, found.length ? some(found, 3) : `${walk(TREE).length} files`);
  const plugin = json(at('.claude-plugin/plugin.json')) ?? {}, market = json(at('.claude-plugin/marketplace.json')) ?? {}, mcp = json(at('.mcp.json')) ?? {};
  const licence = read(at('LICENSE'));
  const wrong = walk(TREE).filter((f) => /Business Source License|\bBUSL?-1\.1\b/.test(read(at(f))));
  row('it is MIT, and says so in one voice', /^MIT License/m.test(licence) && /Permission is hereby granted, free of charge/.test(licence) && /WITHOUT WARRANTY OF ANY KIND/.test(licence) && /Copyright \(c\) 20\d\d/.test(licence) && pkg.license === 'MIT' && plugin.license === 'MIT' && !wrong.length,
    wrong.length ? `another licence in ${some(wrong)}` : `package ${pkg.license}, plugin ${plugin.license}`);
  row('it is chromaglass-mcp, public, from a public address', pkg.name === NAME && pkg.private !== true && /^https:\/\/github\.com\/[\w-]+\/[\w-]+$/.test(url(pkg.repository)) && url(pkg.repository) !== 'https://github.com/jstevoh/chromaglass' && [plugin.repository, plugin.homepage].filter(Boolean).every((v) => url(v) === url(pkg.repository)), `${pkg.name}${pkg.private ? ', private' : ''}, ${url(pkg.repository) || 'no repository'}`);
  const starts = Object.values(mcp.mcpServers ?? {}).flatMap((s) => [s.command, ...(s.args ?? [])]).join(' ');
  const versions = { 'package.json': pkg.version, plugin: plugin.version, marketplace: market.plugins?.[0]?.version, '.mcp.json': starts.match(/@(\d[\w.-]*)/)?.[1], changelog: read(at('CHANGELOG.md')).match(/^## \[?v?(\d[\w.-]*)/m)?.[1] };
  row("one version everywhere, mcp/package.json's", /^\d+\.\d+\.\d+/.test(VERSION ?? '') && Object.values(versions).every((v) => v === VERSION), `here ${VERSION ?? 'none'}; ${Object.entries(versions).map(([k, v]) => `${k} ${v ?? 'none'}`).join(', ')}`);

  const readme = read(at('README.md')).replace(/\s+/g, ' ');
  const asks = [['npx -y chromaglass-mcp', /npx -y chromaglass-mcp\b/], ['node kit/pretend.mjs', /node kit\/pretend\.mjs/], ['a Home or Pro licence', /\bHome\b[^.]*\bPro\b/], ['a link to kit/MAKERS.md', /\]\((?:\.\/)?kit\/MAKERS\.md\)/], ['a link to kit/paste.md', /\]\((?:\.\/)?kit\/paste\.md\)/]];
  const unsaid = asks.filter(([, re]) => !re.test(readme)).map(([w]) => w);
  row('the front page says how to start each half and who may join a show', !unsaid.length, unsaid.length ? `does not say: ${unsaid.join('; ')}` : `${readme.length} letters`);
  const pages = walk(TREE).filter((f) => f.endsWith('.md'));
  const ours = inside(TREE, pages);
  row('no page speaks of our plan or of "the owner"', pages.length >= 4 && !ours.length, some(ours) || `${pages.length} pages`);
  const own = read(at(SERVER)).slice(0, 4000).match(/private tool|not shipped|the owner's own use/i);
  row('nor does the server say at its top that it is private', existsSync(at(SERVER)) && !own, own?.[0]);
  // A link, and a file named in `code`: both have to be there for someone who has only this.
  const lost = pages.flatMap((f) => { const t = read(at(f)); return [
    ...[...t.matchAll(/\]\((?!https?:|#|mailto:)([^)\s#]+)[^)]*\)/g)].map((m) => join(dirname(f), m[1])),
    // kit/ is ours as it stands, and paste.md says which file of ours it is made from.
    ...[...t.matchAll(f.startsWith('kit/') ? /`(?:node )?((?:kit|mcp|test|scripts)\/[\w./-]*\w)`/g : /`(?:node )?((?:kit|mcp|test|scripts|src|server|docs)\/[\w./-]*\w)`/g)].map((m) => m[1])].filter((p) => !existsSync(at(p))).map((p) => `${f}: ${p}`); });
  row('every file a page names or links to is in it', !lost.length, some(lost));
});

// ── On its own ─────────────────────────────────────────────────────────

const HELLO = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'kitpackcheck', version: '1' } };
/** One of each kind of call, and whether it is to be done or refused: the show asked, a look's setting and a room's told apart, a look armed, a file too long to send and one that goes, notes, and a call there is none of.
 *  Both halves are asked of OUR server too: the first draft of this list named tools that do not exist and a file outside the home folder, and two programs refusing the same nonsense in the same words agreed perfectly. */
const LONG = 'long.json', SHORT = 'short.json';
const CALLS = [['show_state', {}, true], ['list_looks', {}, true], ['get_settings', {}, true], ['set', { settings: { [INFO[0]]: 0.5 } }, true], ['set', { settings: { [ROOM[0]]: 1 } }, true], ['arm_look', { look_id: 'silk' }, true],
  ['set_list_edit', { command: 'import', path: `~/${LONG}` }, false], ['set_list_edit', { command: 'import', path: `~/${SHORT}` }, true], ['sequence_edit', { command: 'read', sequence: 'one' }, true], ['add_note', { note: 'Slow is better.' }, true], ['read_notes', {}, true], ['no_such_tool', {}, false]];
/** Everything said to one server and by it: the listed calls, then every tool in every way (`everyWay`). */
async function talk(server, cwd, home) {
  const show = await standIn(home.port), env = { ...ENV, HOME: home.dir, CHROMAGLASS_PORT: String(home.port) };
  const a = assistant(process.execPath, [server], env, cwd), said = {};
  for (const [k, v] of Object.entries(await a.ask('initialize', HELLO))) said[`initialize ${k}`] = v;
  const { tools } = await a.ask('tools/list', {});
  for (const t of tools ?? []) said[`tool ${t.name}`] = t;
  for (const [i, [name, args]] of CALLS.entries()) said[`call ${i + 1}, ${name}`] = JSON.parse(JSON.stringify(await a.ask('tools/call', { name, arguments: args })).replaceAll(home.dir, '~'));
  const all = (tools ?? []).flatMap(everyWay);
  for (const [name, args] of all) said[`${name} ${JSON.stringify(args).slice(0, 60)}`] = JSON.parse(JSON.stringify(await a.ask('tools/call', { name, arguments: args })).replaceAll(home.dir, '~'));
  a.end(); show.close();
  return { said, heard: show.heard, all: all.length };
}

await group('alone', async (row) => {
  const js = walk(TREE).filter((f) => /\.(m?js|cjs)$/.test(f));
  // The bundler finds every import, a late one included, and stops on one it cannot
  // follow. Packages are left out of the bundle and listed, so they can be asked about.
  let outside = [], asked = {}, why = '';
  try {
    const made = await build({ entryPoints: js.map(at), absWorkingDir: TREE, bundle: true, write: false, outdir: join(WORK, 'none'), platform: 'node', format: 'esm', packages: 'external', metafile: true, logLevel: 'silent' });
    outside = Object.keys(made.metafile.inputs).filter((f) => f.startsWith('..'));
    asked = Object.fromEntries(Object.entries(made.metafile.inputs).map(([f, { imports }]) => [f, imports]));
  } catch (e) { why = e.errors?.map((x) => `${x.location?.file}: ${x.text}`).slice(0, 2).join('; ') ?? String(e); }
  // Files are read by a path beside the program, in one of two ways; each has to end in the tree, at something that is there.
  const beside = js.flatMap((f) => { const t = read(at(f)), dir = dirname(f); return [
    ...[...t.matchAll(/new URL\(\s*['"`](\.[^'"`$]+)['"`]\s*,\s*import\.meta\.url/g)].map((m) => join(dir, m[1])).filter((p) => p.startsWith('..') || !existsSync(at(p))),
    ...[...t.matchAll(/(?:import\.meta\.dirname|__dirname|dirname\(fileURLToPath\(import\.meta\.url\)\))((?:\s*,\s*['"`][^'"`$]+['"`])+)/g)].map((m) => join(dir, ...[...m[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((x) => x[1]))).filter((p) => p.startsWith('..')),
  ].map((p) => `${f} reads ${p}`); });
  row('nothing in it is imported or read from outside it', js.length >= 5 && !why && !outside.length && !beside.length, why || some([...outside, ...beside]) || `${js.length} files`);
  // The rule is in kitpackrules.mjs (`unlisted`), and is asked first about trees made up here, one fault each, so that it is known to see them.
  const builtin = (p) => p.startsWith('node:') || builtinModules.includes(p), box = { dependencies: { wasm: '1.2.3' } }, ask = (path) => [{ path, external: true }];
  const made = (imports, root = {}, kit = box) => unlisted(imports, (d) => ({ '.': { engines: { node: '>=22' }, ...root }, kit })[d] ?? null, builtin);
  const fine = made({ 'kit/try/app.mjs': [...ask('wasm/core'), ...ask('node:fs')], 'kit/try.mjs': [{ path: 'kit/try/app.mjs' }], [SERVER]: ask('ws') });
  const faults = {
    'a package nobody lists': made({ 'kit/try/app.mjs': ask('other') }), 'a listed one asked for by the checker': made({ 'kit/check.mjs': ask('wasm') }),
    "the server asking for the tester's": made({ [SERVER]: ask('wasm') }), 'the checker built on the tester': made({ 'kit/check.mjs': [{ path: 'kit/try/app.mjs' }] }),
    'a version that floats': made({}, {}, { dependencies: { wasm: '^1.2.3' } }), 'one more at the root': made({}, { dependencies: { wasm: '1.2.3' } }), 'Node 20 with no ws': made({}, { engines: { node: '>=20' } }),
  };
  const missed = Object.keys(faults).filter((k) => faults[k].length !== 1);
  row('the rule on packages sees each fault it is for', !fine.length && !missed.length, fine.length ? `it refuses a good tree: ${some(fine)}` : missed.length ? `not once: ${missed.join('; ')}` : `${Object.keys(faults).length} made trees, and a good one`);
  const wrong = unlisted(asked, (d) => json(at(join(d, 'package.json'))), builtin);
  row("it needs no package but ws on Node 20, and the add-on tester's own two, listed beside it", !why && !wrong.length, why || some(wrong) || `node ${pkg.engines?.node ?? 'not said'}; kit/package.json lists ${Object.keys(json(at('kit/package.json'))?.dependencies ?? {}).join(', ') || 'nothing, and there is no tester yet'}`);

  const good = join(HOME, 'good.json'), bad = join(HOME, 'bad.json');
  const sample = [...read('kit/formats.md').matchAll(/```json\n([\s\S]*?)```/g)][0][1];
  writeFileSync(good, sample); writeFileSync(bad, sample.replace(/"format"/, '"fromat"'));
  const [yes, no] = await Promise.all([good, bad].map((f) => run(process.execPath, ['kit/check.mjs', f], TREE)));
  row('the checker passes a good file and not a bad one', yes.code === 0 && no.code !== 0 && no.code !== 127, `exit ${yes.code} and ${no.code}`);
  const show = spawn(process.execPath, ['kit/pretend.mjs', '--port', String(PORTS[0])], { cwd: TREE, env: ENV, stdio: 'ignore' });
  let info = null;
  for (let i = 0; i < 40 && !info; i++) { await new Promise((r) => setTimeout(r, 100)); info = await fetch(`http://127.0.0.1:${PORTS[0]}/remote-info.json`).then((r) => r.json(), () => null); }
  show.kill('SIGKILL'); await new Promise((r) => { if (show.exitCode !== null || show.signalCode) r(); else show.on('exit', r); });
  row('the pretend show starts', info?.pretend === true, JSON.stringify(info));

  const homes = ['here', 'there'].map((n, i) => { const dir = join(HOME, n); mkdirSync(dir); writeFileSync(join(dir, LONG), `"${'x'.repeat(300_100)}"`); writeFileSync(join(dir, SHORT), '{"items":[]}'); return { dir, port: PORTS[i] }; });
  // Each is given the files in a home of its own, since the server reads none outside it.
  const told = await Promise.all([talk(SERVER, process.cwd(), homes[0]), talk(SERVER, TREE, homes[1])]);
  const [mine, theirs] = told.map((t) => ({ ...t.said, 'initialize serverInfo': { ...t.said['initialize serverInfo'], version: '' } }));
  const off = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])].filter((k) => JSON.stringify(mine[k]) !== JSON.stringify(theirs[k]));
  const tools = Object.keys(mine).filter((k) => k.startsWith('tool ')).length;
  row("the assistant's server answers as ours does, word for word", tools > 30 && !off.length, off.length ? `${some(off)}: ${JSON.stringify(theirs[off[0]])?.slice(0, 200)}` : `${tools} tools, ${CALLS.length + told[0].all} calls`);
  const undone = CALLS.map(([name, , done], i) => [`${i + 1}, ${name}`, done, !mine[`call ${i + 1}, ${name}`]?.isError]).filter(([, want, got]) => want !== got).map(([n, want]) => `${n} was ${want ? 'refused' : 'done'}`);
  row('and the calls were real ones: ours did what it should and refused the rest', !undone.length, some(undone) || `${CALLS.filter((c) => c[2]).length} done, ${CALLS.filter((c) => !c[2]).length} refused`);
  // But for the hello's number, asked for below: whether ours has it too or the pack script puts it in is the builder's to choose.
  const [toOurs, toTheirs] = told.map((t) => t.heard.map((m) => JSON.stringify({ ...m, ...(m.type === 'hello' ? { v: 0 } : {}) }, m.type === 'hello' ? ['role', 'key', 'type', 'v'] : undefined))), at1 = toOurs.findIndex((m, i) => m !== toTheirs[i]);
  row('and says the same to the show', toOurs.length > 40 && toOurs.length === toTheirs.length && at1 < 0, at1 < 0 ? `${toOurs.length} and ${toTheirs.length} messages` : `ours ${toOurs[at1].slice(0, 120)}, theirs ${toTheirs[at1]?.slice(0, 120)}`);
  const hello = told[1].heard.find((m) => m.type === 'hello');
  row('its hello has the number of the protocol', hello?.v === 1 && hello.role === 'assistant', JSON.stringify(hello));
  row("it says the package's version of itself", !!VERSION && told[1].said['initialize serverInfo']?.version === VERSION, `${told[1].said['initialize serverInfo']?.version}, and the package is ${VERSION ?? 'without one'}`);
  const notes = walk(homes[1].dir).filter((f) => read(join(homes[1].dir, f)).includes('Slow is better.'));
  row("its notes are in the user's own folder, and not beside the program", notes.length === 1 && !walk(TREE).some((f) => read(at(f)).includes('Slow is better.')), notes.join(', ') || 'none written');
  const shut = await standIn(PORTS[0], 'assistant-needs-licence'), b = assistant(process.execPath, [at(SERVER)], { ...ENV, CHROMAGLASS_PORT: String(PORTS[0]) }, HOME);
  await b.ask('initialize', HELLO);
  const refusal = JSON.stringify(await b.ask('tools/call', { name: 'show_state', arguments: {} })); b.end(); shut.close();
  row('with no licence it says what is needed', /Home or Pro/.test(refusal), refusal.slice(0, 160));
});

// ── Its own test ───────────────────────────────────────────────────────

/** Copies with one thing wrong each. Each is a fault a pull request to the public repository could bring, and `npm test` is all that stands there. */
const edit = (f, change) => (root) => { const p = join(root, f), was = read(p), now = change(was); if (now === was) throw new Error(`${f}: nothing to break`); writeFileSync(p, now); };
const BREAKS = {
  'the pretend show ends at once': edit('kit/pretend.mjs', (t) => `${t}\nprocess.exit(0);\n`),
  'the checker passes every file': edit('kit/check.mjs', (t) => `${t.startsWith('#!') ? `${t.split('\n')[0]}\n` : ''}import nothing from 'node:process'; nothing.exit(0);\n${t.replace(/^#!.*\n/, '')}`),
  "the assistant's server has no tools": edit(SERVER, (t) => t.replace(/case 'tools\/list'/, "case 'tools/none'")),
  "the assistant's server never says hello": edit(SERVER, (t) => t.replace(/type: 'hello'/, "type: 'hullo'")),
  'a home folder in a page': edit('kit/MAKERS.md', (t) => `${t}\nSaved in /ho${'me'}/someone/shows.\n`),
  'an address in the code': edit('mcp/editTools.js', (t) => `${t}\n// ask someone${'@'}somewhere.net\n`),
  'an import from outside': edit('mcp/editTools.js', (t) => `${t}\nif (globalThis.never) await import('../../server/assistant.js');\n`),
  "a model's name": edit(SERVER, (t) => `${t}\n// tried with son${'net'}-4\n`),
  'a key': edit('kit/check.mjs', (t) => `${t}\n// gh${'p_'}${'a1B2'.repeat(9)}\n`),
  ...Object.fromEntries(['tunnel.js', 'tunnel-worker.js', 'youtube-mcp.js'].map((f) => [`a closed file, ${f}`, (root) => writeFileSync(join(root, 'mcp', f), 'export {};\n')])),
  'a plugin at another version': edit('.claude-plugin/plugin.json', (t) => t.replace(/("version":\s*")[^"]+/, '$19.9.9')),
  'a marketplace at another version': edit('.claude-plugin/marketplace.json', (t) => t.replace(/("version":\s*")[^"]+/g, '$19.9.9')),
  'a plugin that starts another version': edit('.mcp.json', (t) => t.replace(/(chromaglass-mcp@)[^"]+/, '$19.9.9')),
};
await group('runs', async (row) => {
  const copy = (n) => { const to = join(WORK, `copy-${n}`); cpSync(TREE, to, { recursive: true }); return to; };
  const whole = await run('npm', ['test'], copy('whole'), 60_000, WATCHED), called = calls();
  row('it passes, with no network and nothing installed, inside a minute', whole.code === 0 && !called, called ? `it called ${called}` : whole.code === 0 ? `${whole.s.toFixed(1)} s` : `${whole.code}: ${whole.out.slice(-300)}`);
  const slips = [], names = Object.keys(BREAKS);
  // One at a time: the tree's test may have a port of its own, and two on one port would both fail for nothing.
  for (const [i, name] of names.entries()) {
    const root = copy(i); BREAKS[name](root);
    if ((await run('npm', ['test'], root, 60_000)).code === 0) slips.push(name);
  }
  row('and fails on a copy with any one thing broken', whole.code === 0 && !slips.length, slips.length ? `still passes with ${slips.join('; ')}` : `${names.length} copies`);
});

// ── The ways it ships ──────────────────────────────────────────────────

await group('ship', async (row) => {
  // npm's package, unpacked and started through a link in a bin folder, which is how npx starts it.
  const box = join(WORK, 'npm'); mkdirSync(box);
  const packedUp = await run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', box], TREE), tgz = readdirSync(box).find((f) => f.endsWith('.tgz'));
  if (tgz) spawnSync('tar', ['-xzf', tgz], { cwd: box });
  const inside = walk(join(box, 'package')), bins = Object.values(typeof pkg.bin === 'string' ? { [pkg.name]: pkg.bin } : pkg.bin ?? {});
  row('the npm package holds the server, the kit, the licence and the front page, and no test', [SERVER, ...walk(at('kit')).map((f) => `kit/${f}`), 'LICENSE', 'README.md', 'package.json'].every((f) => inside.includes(f)) && !inside.some((f) => /^(test|scripts|\.github)\//.test(f)), tgz ? `${inside.length} files` : packedUp.out.slice(-200));
  const named = typeof pkg.bin === 'string' ? NAME : Object.keys(pkg.bin ?? {}).find((k) => k === NAME), starts = named ? join(box, 'package', typeof pkg.bin === 'string' ? pkg.bin : pkg.bin[named]) : '';
  const bin = join(WORK, 'bin'); mkdirSync(bin);
  let said = { ended: 'no such command' };
  // npm makes a bin executable when it installs one, whatever the mode in the package; a missing `#!` it does not mend.
  if (existsSync(starts)) { spawnSync('chmod', ['+x', starts]); symlinkSync(starts, join(bin, NAME)); const a = assistant(NAME, [], { ...ENV, PATH: `${bin}:${ENV.PATH}` }, HOME); said = await a.ask('initialize', HELLO); a.end(); }
  row('and `npx chromaglass-mcp` starts it', said.serverInfo?.name === 'chromaglass' && said.serverInfo.version === VERSION, JSON.stringify(said.serverInfo ?? said).slice(0, 200) + (bins.length ? '' : ', no bin'));

  const ext = join(WORK, 'out.mcpb'), made = pkg.scripts?.mcpb ? await run('npm', ['run', 'mcpb', '--', ext], TREE, 90_000, NET) : { code: 'no `mcpb` script', out: '' }, open = join(WORK, 'mcpb');
  if (existsSync(ext)) spawnSync('unzip', ['-q', ext, '-d', open]);
  const man = json(join(open, 'manifest.json')) ?? {}, entry = man.server?.entry_point;
  let hi = { ended: made.code };
  if (entry && existsSync(join(open, entry))) { const cfg = man.server.mcp_config ?? {}; const a = assistant(cfg.command === 'node' ? process.execPath : String(cfg.command), (cfg.args ?? []).map((x) => x.replaceAll('${__dirname}', open)), ENV, HOME); hi = await a.ask('initialize', HELLO); a.end(); }
  row('the Desktop extension is made, and starts from the folder it is opened in', man.server?.type === 'node' && man.version === VERSION && man.license === 'MIT' && hi.serverInfo?.version === VERSION, man.name ? `${man.name} ${man.version}, ${walk(open).length} files, ${JSON.stringify(hi.serverInfo ?? hi).slice(0, 120)}` : `${made.code} ${made.out.slice(-200)}`);
  row('and holds the licence, and no test nor anything of the public repository’s own', existsSync(open) && !walk(open).some((f) => /^(test|scripts|\.github)\//.test(f)) && walk(open).includes('LICENSE'), `${walk(open).length} files`);

  const servers = Object.values(json(at('.mcp.json'))?.mcpServers ?? {});
  row('the plugin starts this very version', servers.length === 1 && servers[0].command === 'npx' && (servers[0].args ?? []).join(' ') === `-y ${NAME}@${VERSION}` && json(at('.claude-plugin/marketplace.json'))?.plugins?.[0]?.source === './', JSON.stringify(servers));

  const dir = at('.github/workflows'), flows = Object.fromEntries(walk(dir).map((f) => [f, flow(read(join(dir, f)))])), rel = flows['release.yml'] ?? '';
  const loose = Object.entries(flows).flatMap(([f, t]) => [...t.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]).filter((u) => !u.startsWith('./') && !/@[0-9a-f]{40}$/.test(u)).map((u) => `${f}: ${u}`));
  row('every action is pinned to a full commit', Object.keys(flows).length >= 2 && !loose.length, some(loose) || `${Object.keys(flows).length} workflows`);
  const on = triggers(rel);
  row('a release is started by hand, and by no push to a branch', on.includes('workflow_dispatch') && on.every((t) => t === 'workflow_dispatch' || t === 'push') && (!on.includes('push') || (/^ {4}tags:/m.test(rel) && !/^ {4}branches/m.test(rel))), on.join(', '));
  const sends = testedFirst(rel, [/npm publish/, /gh release create/]);
  row('it runs the test before it sends anything', sends.every(Boolean) && !/continue-on-error|npm test\s*\|\||always\(\)/.test(rel), `npm: ${sends[0] ? 'after the test' : 'not after the test'}; the GitHub release: ${sends[1] ? 'after the test' : 'not after the test'}`);
  row('to npm by trusted publishing, with no token kept', /id-token:\s*write/.test(rel) && (/npm publish[^\n]*--provenance/.test(rel) || pkg.publishConfig?.provenance === true) && !/--dry-run/.test(rel) && !Object.values(flows).some((t) => /NPM_TOKEN|NODE_AUTH_TOKEN|_authToken|secrets\.(?!GITHUB_TOKEN\b)/.test(t)), (rel.match(/npm publish[^\n]*/) ?? ['no npm publish'])[0]);
  row("the tag is v and the package's version", /\bv\$[({]/.test(rel) && /package\.json|npm pkg get version/.test(rel), rel.match(/[^\n]*\bv\$[({][^\n]*/)?.[0].trim() ?? 'no tag made from a version');
  const fetched = walk(TREE).filter((f) => !f.endsWith('.md')).flatMap((f) => [...read(at(f)).matchAll(/@anthropic-ai\/mcpb(?!(?:@|["']\s*:\s*["'])\d+\.\d+\.\d+)/g)].map(() => f));
  row("the extension's packer, if it is fetched, is pinned to a version", !fetched.length, some(fetched));
  /* The command is the packed repository's own, not this one's, so it is written as a pattern: `npm run panel`
     reads every command spelled out in this folder as one that has to run here, and there is no such script here. */
  row('with the extension on the GitHub release', /npm\s+run\s+mcpb\b|mcpb\.mjs/.test(rel) && /gh release create[^\n]*\.mcpb/.test(rel), (rel.match(/gh release create[^\n]*/) ?? ['no GitHub release'])[0]);
  row('and every pull request there runs the test', Object.entries(flows).some(([f, t]) => f !== 'release.yml' && triggers(t).includes('pull_request') && TEST.test(t)), Object.keys(flows).join(', '));
});

console.log(failed ? `\n${failed} of ${passed + failed} failed${waiting ? `, ${waiting} owed` : ''}` : `\nall ${passed} passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
