/*
 * The licence door, tried on the real packed app (PLAN 13-native-4d-2).
 *
 * The native app's door is LicenceDoor.swift and Launch.read(): a release build asks for a
 * key always, and takes from its environment neither a licence public key, a sign-in
 * emulator, another repository, server or Node, an NDI library to load, nor any NODE_ or DYLD_
 * variable, because each of those is a way to open a paid show without paying, or to run
 * someone else's code inside the app that holds the licence (LicenceDoor.swift says which way).
 * `swift test` holds the rule as a function (LicenceDoorTests). What it cannot hold is the
 * app that ships: that Launch.read() really calls it in the release build, that the packed
 * server then refuses what the rule meant it to refuse, and that the release build does not
 * fall back to "not packed, so open" when its binary is copied out of its bundle, which is the
 * first thing a person trying the door would do (LicenceDoor.isPacked's comment says why a
 * path is never believed by a release build). These are those lines, run by `macpack --check`
 * on the app it just packed.
 *
 * The forgery. A fresh Ed25519 pair, made here and thrown away with the run, signs a Pro key
 * for nobody. Handed to the app the way a forger would: the key itself in
 * CHROMAGLASS_LICENSE_KEY (which the door lets through, as it must: it is how a buyer's own
 * key reaches the server), the forger's public half in LICENSE_PUBLIC_KEY, a sign-in emulator
 * in FIREBASE_AUTH_EMULATOR, and NODE_OPTIONS asking the server's Node to load a script that
 * leaves a mark on disk. Two controls come first, so a pass is not a forgery that would have
 * failed anyway: the packed Node, given the forger's public key, takes the forged key as a
 * valid Pro key (and without it, refuses it), and the packed Node, given that NODE_OPTIONS,
 * does load the script and leave the mark. Then the app, opened with all of it:
 *   - its server says free and asks for sign-in (/license-info.json);
 *   - it refuses the forged key when it is typed in (/license-activate, 403);
 *   - it takes a key the build's own check key signed (desktop.yml's one-time pair, private
 *     half in DESKTOP_CHECK_PRIVATE_KEY_FILE, the Electron check's name), so the refusal above
 *     is a door that tells keys apart and not a server that refuses everything;
 *   - no mark on disk, and its own log names what it dropped.
 *
 * The copied-out binary. Contents/MacOS/ChromaGlassNative copied to a folder of its own, with
 * the Frameworks it links beside it as its rpath expects (so it runs, rather than failing for
 * want of Sparkle and passing for the wrong reason), and opened with the forgery and with
 * CHROMAGLASS_REPO, _SERVER_ROOT and _NODE pointing back into the app it came from: the
 * environment of a person who has the app and wants its show without its door. A release
 * build must still read itself as packed, drop all of it, find no show beside itself and say
 * so: its log says what it dropped and "could not find its show", and no server listens.
 *
 * What these lines cannot reach is the page: WebKit's own processes are launched by the
 * system, not as the app's children, so neither the network-off profile nor these lines see
 * what the page asks of the outside. That reading is the owner's Mac's, in docs/plan/needs/.
 */
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { request } from 'node:http';

const FORGED = { id: 'cgk_macpack_forged', tier: 'pro', email: 'forged@example.com' };
// The good key is short-lived (verifyLicenseKey honours exp): it is signed by the build's own
// check key, so if one ever leaked out of a run's temp folder it would open only that build's
// check, and only for a quarter of an hour.
const checked = () => ({ id: 'cgk_macpack_check', tier: 'pro', email: 'check@example.com', exp: Date.now() + 15 * 60_000 });
/** What the door must drop of the forgery, named in the app's own `launch` line. */
const MUST_DROP = ['CHROMAGLASS_LIBNDI', 'FIREBASE_AUTH_EMULATOR', 'LICENSE_PUBLIC_KEY', 'NODE_OPTIONS'];
/** And of the copied-out binary's way back into the app it came from. */
const MUST_DROP_LOOSE = [...MUST_DROP, 'CHROMAGLASS_NODE', 'CHROMAGLASS_REPO', 'CHROMAGLASS_SERVER_ROOT'];

/**
 * The environment the opened app starts from: the check's own, less every name the door is
 * about or the app reads for its licence, user data or server. Without this a pass could be
 * the shell's and not the door's (a CHROMAGLASS_REQUIRE_SIGNIN already set says "asks for
 * sign-in" whatever the door did), and a CHROMAGLASS_LICENSE_FILE set in the shell would have
 * the check activate its key into the owner's real licence file. The forgery and the check's
 * own folders are added after this, so each name the app sees is one the check chose.
 */
export const opened = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => !/^(CHROMAGLASS_|LICENSE_|FIREBASE_|NODE_|DYLD_)/.test(k) && k !== 'GOOGLE_JWKS'));
/** A detail line with the home folder said as ~, as the rest of macpack's lines say it. */
export const scrub = (s) => String(s).split(homedir()).join('~');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logLines = (dir) => (existsSync(join(dir, 'host.log')) ? readFileSync(join(dir, 'host.log'), 'utf8').trim().split('\n') : []);
/** The app's `launch … does not read A, B from its environment.` line, as a list of names. */
const droppedIn = (lines) => {
  const at = lines.map((l) => / launch a packed app does not read (.+) from its environment\./.exec(l)).find(Boolean);
  return at ? at[1].split(/,\s*/) : null;
};

/** One request to the app's own server, as the laptop makes it (loopback, JSON, no Origin). */
function ask(port, method, path, body) {
  return new Promise((done) => {
    const data = body ? JSON.stringify(body) : undefined;
    const req = request({ host: '127.0.0.1', port, method, path, timeout: 5000, headers: data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {} }, (r) => {
      let text = '';
      r.setEncoding('utf8');
      r.on('data', (c) => { text += c; });
      r.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* said below */ } done({ status: r.statusCode, json, text: text.slice(0, 160) }); });
    });
    req.on('error', (e) => done({ status: 0, json: null, text: String(e.code ?? e.message) }));
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.end(data);
  });
}

/**
 * Makes the forgery in `dir` and proves it would work on a door that let it through.
 * Returns the environment to open the app with and the mark's path.
 */
export async function forgery({ res, dir, check }) {
  const { signLicenseKey } = await import(join(res, 'server', 'license-key.js'));
  const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const key = await signLicenseKey(FORGED, await crypto.subtle.exportKey('jwk', privateKey));
  const mark = join(dir, 'hook-ran');
  const hook = join(dir, 'hook.cjs');
  writeFileSync(hook, `require('node:fs').writeFileSync(${JSON.stringify(mark)}, String(process.pid));\n`);
  const env = {
    CHROMAGLASS_LICENSE_KEY: key,
    LICENSE_PUBLIC_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', publicKey)),
    FIREBASE_AUTH_EMULATOR: '127.0.0.1:9',
    NODE_OPTIONS: `--require ${hook}`,
    // A library for the app to dlopen into itself as NDI (PLAN 13-native-4d-3). The path is
    // one that is not there: the line is that the opened app's door names it among what it
    // dropped; that NdiOut then never looks there is macshell's NDI line, on the stand-in.
    CHROMAGLASS_LIBNDI: join(dir, 'libndi.dylib'),
  };

  // Control 1: the forged key is a good key to a server that trusts the forger, and only to one.
  const verify = `import(${JSON.stringify(join(res, 'server', 'license-key.js'))}).then(async (m) => console.log(JSON.stringify(await m.verifyLicenseKey(process.env.CHROMAGLASS_LICENSE_KEY))))`;
  const read = (extra) => { const r = spawnSync(join(res, 'node'), ['-e', verify], { env: { ...opened(), CHROMAGLASS_LICENSE_KEY: key, ...extra }, encoding: 'utf8', timeout: 30_000 }); try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: scrub((r.stderr || r.stdout).trim().split('\n').pop()) }; } };
  const trusted = read({ LICENSE_PUBLIC_KEY: env.LICENSE_PUBLIC_KEY });
  const builtIn = read({});
  check('licence door (control): the forged key is a valid Pro key to the packed server\'s own code given the forger\'s public key, and refused without it', trusted.valid === true && trusted.tier === 'pro' && builtIn.valid === false,
    `with it: ${trusted.valid ? trusted.tier : trusted.error}; without: ${builtIn.valid ? builtIn.tier : builtIn.error}`);
  // Control 2: the packed Node does run what NODE_OPTIONS names, so a missing mark below means the door.
  const hooked = spawnSync(join(res, 'node'), ['-e', '0'], { env: { ...opened(), NODE_OPTIONS: env.NODE_OPTIONS }, encoding: 'utf8', timeout: 30_000 });
  const ran = existsSync(mark);
  check('licence door (control): the packed Node, given the forger\'s NODE_OPTIONS, loads its script and leaves the mark', hooked.status === 0 && ran, ran ? 'mark left' : scrub((hooked.stderr || `ended ${hooked.status}`).trim().split('\n').pop()));
  rmSync(mark, { force: true });
  return { env, mark, dir };
}

/** The door of the opened app, asked over its own server on `port` while it runs. */
export async function tryDoor({ port, logs, forged, plist, check }) {
  const info = await ask(port, 'GET', '/license-info.json');
  check('licence door: opened with a forged key, the forger\'s public key and an emulator, the app\'s server says free and asks for sign-in', info.status === 200 && info.json?.valid === false && info.json?.tier === 'free' && info.json?.requireSignIn === true,
    info.json ? `${info.status}: valid ${info.json.valid}, tier ${info.json.tier}, requireSignIn ${info.json.requireSignIn}` : `${info.status} ${info.text}`);
  const typed = await ask(port, 'POST', '/license-activate', { key: forged.env.CHROMAGLASS_LICENSE_KEY, machineId: 'macpack-check' });
  check('licence door: the forged key, typed in, is refused', typed.status === 403 && typed.json?.valid === false && typed.json?.tier === 'free' && typed.json?.error === 'invalid-signature', `${typed.status}: ${typed.json ? `valid ${typed.json.valid}, ${typed.json.error ?? ''}` : typed.text}`);

  // The other side: a key the build itself trusts opens it, or the refusals above prove nothing.
  const file = process.env.DESKTOP_CHECK_PRIVATE_KEY_FILE;
  const buildKey = plist('ChromaGlassCheckKey');
  if (file && existsSync(file)) {
    if (!buildKey) {
      check('licence door: a key signed by the build\'s own check key opens it', false, 'a private check key was given, but the app carries no ChromaGlassCheckKey: was CHROMAGLASS_BUILD_CHECK_KEY set at the pack?');
    } else {
      const { signLicenseKey } = await import(new URL('../server/license-key.js', import.meta.url).href);
      // Signed in a try that says only the error's name: a JSON.parse error quotes the text it
      // could not read, and that text is the private half of the check key.
      let good = null;
      try { good = await signLicenseKey(checked(), readFileSync(file, 'utf8')); } catch (err) {
        check('licence door: a key signed by the build\'s own check key opens it', false, `could not sign with DESKTOP_CHECK_PRIVATE_KEY_FILE (${err?.name ?? 'error'})`);
      }
      if (good) {
      const took = await ask(port, 'POST', '/license-activate', { key: good, machineId: 'macpack-check' });
      const after = await ask(port, 'GET', '/license-info.json');
      check('licence door: a key signed by the build\'s own check key opens it, and the server then says Pro', took.status === 200 && took.json?.valid === true && after.json?.valid === true && after.json?.tier === 'pro',
        `${took.status}: ${took.json ? `valid ${took.json.valid}, ${took.json.tier ?? took.json.error}` : took.text}; then ${after.json?.tier ?? after.text}`);
      }
    }
  } else {
    console.log(`      licence door: no DESKTOP_CHECK_PRIVATE_KEY_FILE, so the good key's line is desktop.yml's (${buildKey ? 'the app carries a check key' : 'the app carries no check key'})`);
  }

  const marked = existsSync(forged.mark);
  check('licence door: the server\'s Node did not run what NODE_OPTIONS named', !marked, marked ? `mark left by pid ${readFileSync(forged.mark, 'utf8')}` : 'no mark');
  const dropped = droppedIn(logLines(logs));
  const unsaid = MUST_DROP.filter((n) => !dropped?.includes(n));
  check('licence door: the app\'s own log names what it dropped from its environment', dropped && unsaid.length === 0, dropped ? (unsaid.length ? `did not name ${unsaid.join(', ')}` : dropped.join(', ')) : 'no launch line');
}

/**
 * The release binary copied out of its bundle, opened with the forgery and pointed back into
 * the app it came from. `offline` is the network-off profile and `listening(pid)` the open
 * lines' own port reader, so this is judged by the same means.
 */
export async function tryLoose({ contents, forged, offline, listening, check }) {
  const at = join(forged.dir, 'loose');
  const bin = join(at, 'MacOS', 'ChromaGlassNative');
  mkdirSync(join(at, 'MacOS'), { recursive: true });
  cpSync(join(contents, 'MacOS', 'ChromaGlassNative'), bin);
  cpSync(join(contents, 'Frameworks'), join(at, 'Frameworks'), { recursive: true, verbatimSymlinks: true });
  const res = join(contents, 'Resources');
  const first = await runLoose({ at, bin, res, logs: join(at, 'logs'), forged, offline, listening });
  // A Developer ID build is signed with the hardened runtime, and its signature seals the bundle
  // (Info.plist, the resources, the nested code): the main executable taken out of that bundle no
  // longer matches its own seal, and macOS kills it before main(), so before any log line
  // (desktop.yml run 50840937228: "no host.log (it ended SIGKILL)"). That is not the door being
  // tested: a crash, jetsam or a kill from elsewhere would read the same, and the door is the
  // binary's own code (Launch.read dropping the names, the app refusing without its show), which
  // a kill before main() never reaches. So when the copy dies that way the check does not take
  // the death as a pass. It signs the same copy again ad hoc and without the hardened runtime,
  // the signature macOS runs loose (the cloud's and a PR's packs are signed that way), and runs
  // it again: the bytes of the program are the release binary's, only the signature differs, so
  // the full test below is the door measured on the release's own code. What macOS and codesign
  // said of the first copy is printed beside it, for the reader, not as the test.
  let second = null;
  let why = '';
  if (first.lines.length === 0 && first.ended === 'SIGKILL' && !first.weKilled) {
    const verdict = sealed(contents, bin);
    why = `the Developer ID copy was killed by macOS ${first.secs} s in, before any log line${first.kernel ? ` (the system log: ${first.kernel})` : ''}; codesign on it: ${verdict.loose.ok ? 'passes' : `refused (${verdict.loose.said})`}, on the app: ${verdict.app.ok ? 'passes' : `refused (${verdict.app.said})`}; signed ${verdict.runtime ? 'with' : 'without'} the hardened runtime, ${verdict.team ? 'with a team' : 'with no team'}${first.server ? `; yet a server listened on ${first.server.ports.join(', ')}` : ''}`;
    const resign = spawnSync('codesign', ['--force', '--sign', '-', bin], { encoding: 'utf8', timeout: 60_000 });
    if (resign.status === 0) second = await runLoose({ at, bin, res, logs: join(at, 'logs-adhoc'), forged, offline, listening });
    else why += `; signing it ad hoc failed (${scrub((resign.stderr || '').trim().split('\n').at(-1) ?? resign.status)})`;
  }
  const run = second ?? first;
  const { lines, server } = run;
  const dropped = droppedIn(lines);
  const unsaid = MUST_DROP_LOOSE.filter((n) => !dropped?.includes(n));
  const refused = lines.some((l) => / fail ChromaGlass could not find its show\./.test(l));
  // "Nothing listened" is the open lines' own port reader, polled while it ran: a server on any
  // port of its own would show there, the same means that finds the opened app's. A server on
  // either run fails it, so the first copy's death cannot hide one it started.
  const leaked = first.server ?? server;
  check(`licence door: copied out of its bundle and pointed back at the app's own server and Node, the release binary still drops them, says it found no show, and no port of its listened${second ? ' (signed ad hoc, as macOS will not run the Developer ID copy loose)' : ''}`,
    lines.length > 0 && refused && dropped && unsaid.length === 0 && !leaked && !existsSync(forged.mark),
    `${why ? `${why}; signed ad hoc and run again: ` : ''}${lines.length === 0 ? `no host.log (it ${run.ended === null ? 'ran' : `ended ${run.ended}${run.weKilled ? ', sent by this check' : ''}`}: macOS may not run it loose)`
      : `${refused ? 'said it found no show' : 'never said it found no show'}; ${dropped ? (unsaid.length ? `did not drop ${unsaid.join(', ')}` : `dropped ${MUST_DROP_LOOSE.length} names`) : 'no launch line'}; ${leaked ? `a server listened on ${leaked.ports.join(', ')}` : 'nothing listened'}${existsSync(forged.mark) ? '; the mark was left' : ''}`}`);
}

/**
 * One run of the loose copy under the network-off profile with the forgery, pointed back into
 * the app: its log lines, whether a server of its listened, how it ended and whether this check
 * sent the signal that ended it.
 */
async function runLoose({ at, bin, res, logs, forged, offline, listening }) {
  const child = spawn('sandbox-exec', ['-p', offline, bin], {
    env: { ...opened(), ...forged.env, CHROMAGLASS_REPO: res, CHROMAGLASS_SERVER_ROOT: join(res, 'server'), CHROMAGLASS_NODE: join(res, 'node'), CHROMAGLASS_USER_DATA: join(at, 'data'), CHROMAGLASS_LOG_DIR: logs, CHROMAGLASS_WALL: '0', CHROMAGLASS_NO_UPDATES: '1' },
    stdio: 'ignore',
  });
  let ended = null;
  let endedAt = null;
  let weKilled = false;
  const startedAt = Date.now();
  child.once('error', () => { ended = 'not run'; });
  child.once('exit', (code, sig) => { ended = sig ?? code; endedAt = Date.now(); });
  // The refusal is said as the app starts (Launch.read is its first act after the log and the
  // menus), so 20 s is long; a server, if one came up, would be listening well within it.
  let lines = [];
  let server = null;
  try {
  for (let i = 0; i < 20; i++) {
    await sleep(1000);
    lines = logLines(logs);
    server = server ?? listening(child.pid);
    if (ended !== null || lines.some((l) => / fail ChromaGlass could not find its show\./.test(l))) break;
  }
  await sleep(1000);
  server = server ?? listening(child.pid);
  } finally {
    if (ended === null) {
      weKilled = true;
      child.kill('SIGTERM');
      await sleep(3000);
      if (ended === null) child.kill('SIGKILL');
    }
  }
  const secs = endedAt === null ? null : ((endedAt - startedAt) / 1000).toFixed(1);
  const kernel = ended === 'SIGKILL' && !weKilled ? kernelSaid(child.pid) : '';
  return { lines, server, ended, weKilled, secs, kernel };
}

/**
 * `codesign --verify --strict` on the app the binary came from (`contents` is its Contents
 * folder) and on the loose copy, with codesign's own last line, and whether the copy is signed
 * with the hardened runtime and a team: printed beside a kill, so the reader sees why macOS
 * would not run it.
 */
function sealed(contents, loose) {
  const verify = (path) => {
    const r = spawnSync('codesign', ['--verify', '--strict', '--verbose=2', path], { encoding: 'utf8', timeout: 60_000 });
    const lines = `${r.stderr ?? ''}${r.stdout ?? ''}`.trim().split('\n').filter(Boolean);
    return { ok: r.status === 0, said: scrub(lines.at(-1) ?? (r.error ? r.error.message : `exit ${r.status}`)) };
  };
  const said = spawnSync('codesign', ['-dv', loose], { encoding: 'utf8', timeout: 60_000 }).stderr ?? '';
  const team = /^TeamIdentifier=(\S+)/m.exec(said)?.[1];
  const runtime = /flags=\S*\(([^)]*)\)/.exec(said)?.[1]?.split(',').includes('runtime') ?? false;
  return { app: verify(join(contents, '..')), loose: verify(loose), team: Boolean(team && team !== 'not'), runtime };
}

/**
 * What the system log says about the pid in the last two minutes, from the kernel or the
 * code-signing daemons: printed beside a kill so the reader sees macOS's own reason, never
 * part of the test (its wording changes between releases). Two lines at most, home folder scrubbed; empty if `log` says nothing.
 */
function kernelSaid(pid) {
  const r = spawnSync('log', ['show', '--last', '2m', '--style', 'compact', '--predicate',
    `eventMessage CONTAINS "${pid}" AND (process == "kernel" OR process == "amfid" OR sender == "AppleMobileFileIntegrity")`],
  { encoding: 'utf8', timeout: 30_000 });
  return scrub((r.stdout ?? '').split('\n').filter((l) => l.includes(String(pid))).slice(0, 2).map((l) => l.replace(/^\S+ \S+\s+\S+\s+/, '').slice(0, 200)).join(' | '));
}
