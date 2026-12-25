// The native Mac app's Show menu, licence door, controller and system sound
// (mac/, PLAN.md 13-native-2 and 13-native-3): the lines `npm run macshell` adds for them.
//
// A module beside scripts/macshell.mjs because that file is near the size where a
// file stops being read whole (CLAUDE.md, "Size"); it is run only from there, with
// that script's own `check`, probe and helper.
//
// THE CORE'S PART (`hostCore`, every machine with Swift, CI included). Each rule is
// asked of the code the app runs, through `cgshell-probe`, and judged here:
//
//  - THE LICENCE DOOR. A packed app asks for a key always and hands the show server
//    no signing key, no sign-in emulator and no other server or Node from its
//    environment (LicenceDoor.swift). Asked as a table first, then proven the only
//    way that counts: this script signs a Pro key with a key pair of its own and
//    names its public half in LICENSE_PUBLIC_KEY, which is exactly what someone
//    after a free Pro would do. Started as from the repository, the real server
//    takes the key (the control: the forgery works when allowed to). Started as a
//    packed app, the same key and the same variable must leave the server on Free.
//    And the names Electron's own packed app deletes (read from desktop/main.js)
//    must all be among those dropped here, so the two doors cannot drift apart.
//  - THE SHOW MENU. Below Pro, OSC and Link are grey and unticked whatever the state
//    says; at Pro they follow it; every title and id is one the Electron app's menu
//    has (read from desktop/main.js). The helper's word on Pro is asked of the real
//    server both ways, and the menu's one question (OSC) is put through the same
//    class the app uses and must open a real socket and close it.
//  - WEB MIDI. CoreMIDI's words to the page's bytes and back, for every kind of
//    message, with sysex and MIDI 2.0 packets skipped by their own length. Then the
//    shim itself (Resources/midi.js, as the app injects it) in a stand-in page: the
//    ports, a note heard on the right port only and stamped on the page's clock from
//    the driver's time, ports coming and going, `send` reaching the app or throwing.
//    The shim and the core must agree on which bytes are whole messages.
//  - THE SYSTEM'S SOUND. Known samples through the core's folding and packing and
//    out through the bridge's decoding, sample for sample; and listening is the ask:
//    the first listener starts the tap, the last one leaving stops it.
//
// THE APP'S PART (`hostQuestion`, `judgeHost`; a Mac, inside part 3's one launch).
// The real menu in the real menu bar, picked without a mouse through the debug
// build's check door; a note played into CoreMIDI from a virtual port and heard by
// the page, and a note the page sends caught at another; and CoreAudio's tap read
// while this script plays a quiet tone. That last line is red on a Mac that has not
// allowed the app to hear the system's sound, and says so: silence is not a pass.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createSocket } from 'node:dgram';
import { join } from 'node:path';
import vm from 'node:vm';
import { signLicenseKey } from '../server/license-key.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A stand-in page with both injected files run in it, as the app runs them. */
function standInPage(probeSays, { hostname = 'localhost', answer = () => null, navigator = {}, clock = () => performance.now() } = {}) {
  const posted = [];
  const window = {
    location: { hostname },
    atob: (text) => Buffer.from(text, 'base64').toString('latin1'),
    navigator,
    performance: { now: clock },
    webkit: { messageHandlers: { chromaglass: { postMessage: (m) => { posted.push(m); return Promise.resolve(answer(m)); } } } },
  };
  const context = vm.createContext({ window });
  let threw = null;
  try {
    vm.runInContext(probeSays('bridge').stdout, context, { filename: 'bridge.js (as injected)' });
    vm.runInContext(probeSays('midijs').stdout, context, { filename: 'midi.js (as injected)' });
  } catch (err) { threw = err; }
  const speak = (channel, payload, door) => vm.runInContext(probeSays('emit', channel, JSON.stringify(payload), ...(door ? ['--door', door] : [])).stdout, context);
  return { window, posted, context, threw, speak };
}

export async function hostCore({ check, note, probeSays, serve, stopProbe, root, scratch, freeBase, until, sleep }) {
  const say = (...args) => { const r = probeSays(...args); try { return JSON.parse(r.stdout); } catch { return null; } };
  const main = readFileSync(join(root, 'desktop', 'main.js'), 'utf8');

  // ── the licence door ────────────────────────────────────────────────────
  const TRUST = ['LICENSE_PUBLIC_KEY', 'LICENSE_BUILD_CHECK_KEY', 'FIREBASE_AUTH_EMULATOR', 'GOOGLE_JWKS', 'FIREBASE_PROJECT_ID'];
  // Where the server, the site and Node are, and everything Node or the loader reads for itself (by prefix: the list
  // grows with every Node, so three are named here that the code does not name).
  const ELSEWHERE = ['CHROMAGLASS_REPO', 'CHROMAGLASS_NODE', 'CHROMAGLASS_SERVER_ROOT', 'REMOTE_DIST', 'NODE_OPTIONS', 'NODE_PATH', 'NODE_EXTRA_CA_CERTS', 'NODE_TLS_REJECT_UNAUTHORIZED', 'NODE_USE_ENV_PROXY', 'DYLD_INSERT_LIBRARIES',
    // A library NdiOut would dlopen into the app itself (PLAN 13-native-4d-3).
    'CHROMAGLASS_LIBNDI'];
  const KEPT = ['CHROMAGLASS_LICENSE_KEY', 'CHROMAGLASS_LICENSE_FILE', 'SHOW_KEY', 'CHROMAGLASS_OFFLINE', 'NODES', 'PATH'];
  const pairs = [...TRUST, ...ELSEWHERE, ...KEPT].map((n) => `${n}=x`);
  const appPath = '/Applications/ChromaGlass.app/Contents/MacOS/ChromaGlassNative';
  const packed = say('door', 'packed', appPath, ...pairs);
  const gone = packed ? [...TRUST, ...ELSEWHERE].filter((n) => n in packed.environment) : ['no answer'];
  const lost = packed ? KEPT.filter((n) => packed.environment[n] !== 'x') : ['no answer'];
  check('a packed app asks for a key, and hands the server no signing key, no sign-in emulator and no other server or Node from its environment',
    !!packed && packed.requireSignIn === true && packed.environment.CHROMAGLASS_REQUIRE_SIGNIN === '1' && gone.length === 0 && same(packed.dropped, [...TRUST, ...ELSEWHERE].sort()),
    packed ? `still there: ${gone.join(', ') || 'none'}; dropped ${packed.dropped.length}` : 'the probe did not answer');
  check('what a packed app may be told still crosses: a key to verify, the licence file, the show key, offline', lost.length === 0, `lost: ${lost.join(', ') || 'none'}`);
  const own = say('door', 'packed', appPath, 'LICENSE_BUILD_CHECK_KEY=theirs', '--build-check-key=the build\'s');
  check('the only check key a packed app trusts is its own build\'s, never the environment\'s', own?.environment.LICENSE_BUILD_CHECK_KEY === 'the build\'s', JSON.stringify(own?.environment ?? null));
  const repo = say('door', 'repo', join(root, 'mac/.build/debug/ChromaGlassNative'), ...pairs);
  check('from the repository nothing is taken away and no key is asked for, so working on the app needs none',
    !!repo && repo.requireSignIn === false && !('CHROMAGLASS_REQUIRE_SIGNIN' in repo.environment) && repo.dropped.length === 0 && [...TRUST, ...ELSEWHERE, ...KEPT].every((n) => repo.environment[n] === 'x'));
  const asked = say('door', 'repo', 'x', 'CHROMAGLASS_REQUIRE_SIGNIN=');
  check('from the repository the door shuts when asked, even by an empty word', asked?.requireSignIn === true && asked?.environment.CHROMAGLASS_REQUIRE_SIGNIN === '1');
  const paths = [
    [appPath, true], ['/Users/x/Desktop/ChromaGlass Native.app/Contents/MacOS/ChromaGlassNative', true], ['/Applications/ChromaGlass.APP/Contents/MacOS/ChromaGlassNative', true],
    [join(root, 'mac/.build/arm64-apple-macosx/debug/ChromaGlassNative'), false], ['/tmp/Contents/MacOS/ChromaGlassNative', false],
    ['/Applications/ChromaGlass.app/Contents/Resources/ChromaGlassNative', false], ['/Applications/ChromaGlass.app/ChromaGlassNative', false],
  ];
  const wrongPaths = paths.filter(([p, want]) => say('door', 'repo', p)?.pathIsPacked !== want).map(([p]) => p);
  check('to a debug build, packed means inside an .app\'s Contents/MacOS and nothing else does', wrongPaths.length === 0, wrongPaths.join(', '));
  // A release build never asks the path at all: it is packed wherever it runs. That is one `#if` in the app's
  // Launch.swift, which no Linux build compiles, so it is held here by reading it.
  const launch = readFileSync(join(root, 'mac/Sources/ChromaGlassNative/Launch.swift'), 'utf8').replace(/\s+/g, ' ');
  check('a release build is packed wherever it is run from, so copying the binary out of its app opens nothing', /#if DEBUG let packed = LicenceDoor\.isPacked\([^#]*\) #else let packed = true #endif/.test(launch) && (launch.match(/let packed =/g) ?? []).length === 2);
  // Electron's packed app deletes these by name (desktop/main.js `start`). Each must be dropped here too.
  const electronDeletes = [...main.matchAll(/delete process\.env\.([A-Z_]+);/g)].map((m) => m[1]);
  const notDropped = electronDeletes.filter((n) => !(packed?.dropped ?? []).includes(n));
  check('every variable the Electron app\'s packed build deletes, this one drops', electronDeletes.length >= 5 && notDropped.length === 0, `Electron deletes ${electronDeletes.join(', ')}; not dropped here: ${notDropped.join(', ') || 'none'}`);

  // The forgery, against the real server.
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const forged = await signLicenseKey({ id: 'cgk_macshell_forged', tier: 'pro', email: 'check@example.com' }, await crypto.subtle.exportKey('jwk', pair.privateKey));
  const forgery = { LICENSE_PUBLIC_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)), CHROMAGLASS_LICENSE_KEY: forged };
  const base = await freeBase();
  let menuServer = null;
  {
    const open = serve({ data: join(scratch, 'door-repo'), port: base, extra: forgery });
    const ready = await open.next('ready', 0, 30_000);
    const state = ready ? await open.next('state', 0, 10_000) : null;
    check('control: from the repository, a Pro key this script signed itself is taken by the real server', ready?.licenseTier === 'pro' && state?.pro === true && state?.tier === 'pro', `licence ${ready?.licenseTier ?? 'none'}, the helper says ${JSON.stringify(state ?? null)}`);
    // Assistant Control (PLAN 44l-1c): the menu's pick goes through the helper to the server's own
    // setAssistantSwitch, which writes the file the assistant reads (ShowServer sets CHROMAGLASS_ASSISTANT_FILE
    // in the data folder), and the helper's next word to the menu carries the switch as it now stands.
    const switchFile = join(scratch, 'door-repo', 'assistant');
    const asked = open.events.length;
    open.child.stdin.write('assistant play\n');
    const set = await open.next('answer', asked, 10_000);
    const setTold = await until(() => open.events.slice(asked).find((e) => e.kind === 'state' && e.assistant === 'play'), 5000);
    const written = existsSync(switchFile) ? readFileSync(switchFile, 'utf8').trim() : 'no file';
    check('at Pro, Assistant Control picked in the menu writes the switch through the real server, and the helper\'s next word ticks it',
      state?.assistant === 'off' && set?.ok === true && set?.assistant === 'play' && written === 'play' && !!setTold,
      `before: ${state?.assistant ?? 'none'}; answer ${JSON.stringify(set ?? null)}; file says ${written}; state said ${setTold?.assistant ?? 'nothing'}`);
    await stopProbe(open);
    // The packed show's switch is seeded with a word chosen here, Suggest, so the refusal below proves the server
    // read the switch at this path and left it alone; an unread or wrongly placed switch cannot say 'suggest'.
    const shutFile = join(scratch, 'door-packed', 'assistant');
    mkdirSync(join(scratch, 'door-packed'), { recursive: true });
    writeFileSync(shutFile, 'suggest\n');
    const shut = serve({ data: join(scratch, 'door-packed'), port: base + 1, packed: true, extra: forgery });
    const readyShut = await shut.next('ready', 0, 30_000);
    const stateShut = readyShut ? await shut.next('state', 0, 10_000) : null;
    check('as a packed app, the same forged key and the same variable leave the real server on Free', !!readyShut && readyShut.licenseTier !== 'pro' && stateShut?.pro === false && stateShut?.tier === 'free', `licence ${readyShut?.licenseTier ?? 'no ready line'}, the helper says ${JSON.stringify(stateShut ?? null)}`);
    // Below Home the server refuses the switch whatever the menu asks (a pick can still arrive from a menu
    // drawn a moment before a key was taken out), says why, and writes nothing.
    const askedShut = shut.events.length;
    shut.child.stdin.write('assistant play\n');
    const refusedSwitch = await shut.next('answer', askedShut, 10_000);
    const shutSays = existsSync(shutFile) ? readFileSync(shutFile, 'utf8').trim() : 'no file';
    check('on Free the real server refuses Assistant Control, says why, reads its tier as Free, and leaves the switch as it was',
      refusedSwitch?.ok === false && /licence/.test(String(refusedSwitch?.why)) && refusedSwitch?.tier === 'free' && refusedSwitch?.assistant === 'suggest' && shutSays === 'suggest',
      `answer ${JSON.stringify(refusedSwitch ?? null)}; file says ${shutSays}`);
    await stopProbe(shut);
  }

  // ── the Show menu ───────────────────────────────────────────────────────
  const menu = (state) => say('menu', JSON.stringify(state));
  const flat = (m) => (m?.items ?? []).flatMap((i) => [i, ...(i.children ?? [])]);
  const by = (m, id) => flat(m).find((i) => i.id === id);
  const free = menu({ pro: false, tier: 'free', osc: 'local', link: true, ambient: false, assistant: 'play', ndi: true });
  // NDI Out is Pro's alone (desktop/main.js `enabled: pro`), so a sender said to be on is still grey and unticked below it.
  const gated = ['osc-menu', 'osc-off', 'osc-local', 'osc-network', 'link', 'ndi-out'];
  const minds = ['assistant-menu', 'assistant-off', 'assistant-suggest', 'assistant-play', 'assistant-full'];
  check('below Pro the menu\'s OSC and Link are grey and unticked whatever the server was last told, and one item says where Pro is',
    !!free && [...gated, ...minds].every((id) => by(free, id)?.enabled === false && by(free, id)?.checked === false) && by(free, 'pro-learn-more')?.enabled === true && by(free, 'ambient')?.enabled === true && by(free, 'details')?.enabled === true,
    JSON.stringify(flat(free).map((i) => `${i.id}:${i.enabled ? 'on' : 'grey'}${i.checked ? '✓' : ''}`)));
  const pro = menu({ pro: true, tier: 'pro', osc: 'local', link: true, ambient: true, assistant: 'full' });
  check('at Pro they follow the show: one OSC choice ticked, Link ticked, Ambient ticked, the assistant\'s mode ticked, and no item selling Pro',
    !!pro && [...gated, ...minds].every((id) => by(pro, id)?.enabled === true) && same(flat(pro).filter((i) => i.checked).map((i) => i.id), ['ambient', 'osc-local', 'link', 'assistant-full']) && !by(pro, 'pro-learn-more'),
    JSON.stringify(flat(pro).filter((i) => i.checked).map((i) => i.id)));
  // Home is the tier between: the assistant is licensed there (server/assistantLicence.js ASSISTANT_TIERS), OSC and
  // Link are not. Suggest is said, so the tick has to come from the state and not from the menu's default of Off.
  const home = menu({ pro: false, tier: 'home', osc: 'network', link: true, assistant: 'suggest' });
  check('at Home Assistant Control is lit with the said mode ticked while OSC and Link stay grey, and Learn More is still there',
    !!home && minds.every((id) => by(home, id)?.enabled === true) && gated.every((id) => by(home, id)?.enabled === false && by(home, id)?.checked === false)
    && same(flat(home).filter((i) => i.checked).map((i) => i.id), ['assistant-suggest']) && !!by(home, 'pro-learn-more'),
    JSON.stringify(flat(home).map((i) => `${i.id}:${i.enabled ? 'on' : 'grey'}${i.checked ? '✓' : ''}`)));
  // Sending at Pro: the switch is ticked, and the grey line under it is the line it was handed, word for word (the
  // host hands it NdiState.statusLine; the line's own wording is checked against Electron's in scripts/macshell-ndi.mjs).
  const sending = menu({ pro: true, tier: 'pro', ndi: true, ndiLine: 'Sending as “ChromaGlass” · 2 receivers' });
  check('at Pro a sending NDI Out is ticked, its grey line is the host\'s line carried as handed, and About and the trademark line sit under it',
    by(sending, 'ndi-out')?.checked === true && by(sending, 'ndi-out')?.enabled === true && by(sending, 'ndi-status')?.title === 'Sending as “ChromaGlass” · 2 receivers' && by(sending, 'ndi-status')?.enabled === false
    && by(pro, 'ndi-out')?.checked === false && by(sending, 'ndi-about')?.enabled === true && by(sending, 'ndi-trademark')?.enabled === false,
    JSON.stringify(['ndi-out', 'ndi-status', 'ndi-about', 'ndi-trademark'].map((id) => by(sending, id) ?? id)));
  const titles = flat(free).filter((i) => i.kind !== 'separator');
  // NDI's trademark line and its idle status line are written in desktop/ndi.js and main.js's `ndiStatusLine`, so
  // both files are where a title may be found.
  const electronWords = main + readFileSync(join(root, 'desktop', 'ndi.js'), 'utf8');
  const strangers = titles.filter((i) => !electronWords.includes(`'${i.title}'`)).map((i) => i.title);
  const ids = ['osc-menu', 'link', 'assistant-menu', 'pro-learn-more'].filter((id) => !main.includes(`'${id}'`) || !by(free, id));
  check('every title in the native Show menu is one the Electron app\'s has, and the ids its checks use are the same', titles.length === 17 && strangers.length === 0 && ids.length === 0 && main.includes('`osc-${mode}`') && main.includes('`assistant-${mode}`'), `${titles.length} items; not Electron's: ${strangers.join(' | ') || 'none'}; ids not Electron's: ${ids.join(' | ') || 'none'}`);
  // And the other way round: an item added to the Electron app's Show menu turns this red until the native menu has it,
  // or it is written down here as owed with the step that brings it.
  // NDI Out reached the Electron app's menu (13.3, #1105) while this was in review, and this line said so
  // the first time the two met. It was owed here to 13.3-7, which brought the switch, its status line, the
  // link to ndi.video and NDI's trademark line (ShowMenu.swift), so nothing is owed now.
  // Assistant Control (PLAN 44l-1) reached the Electron app's menu the same way and was owed here to 44l-1c,
  // which brought it: the helper now carries the switch's door (serve.mjs `do: 'assistant'`), and the menu
  // has it, so it is no longer written down as owed. Anything owed again is written here by name with its step:
  // nothing is owed quietly, and the line prints what is.
  const MENU_OWED = {};
  const showBlock = main.slice(main.indexOf("label: 'Show'"), main.indexOf('// What the updater found'));
  const electronLabels = [...showBlock.matchAll(/label: '([^']+)'/g)].map((m) => m[1]).filter((l) => l !== 'Show');
  const lacking = electronLabels.filter((l) => !titles.some((t) => t.title === l) && !(l in MENU_OWED));
  check('every item the Electron app\'s Show menu has, the native one has, or it is written down as owed', electronLabels.length >= 5 && lacking.length === 0, `Electron's: ${electronLabels.length}; lacking here: ${lacking.join(' | ') || 'none'}; owed: ${electronLabels.filter((l) => l in MENU_OWED).map((l) => `${l} (${MENU_OWED[l]})`).join(' | ') || 'none'}`);
  check('Learn More opens the Account sheet for someone with a key and the website for someone with none', menu({ tier: 'home' })?.learnMoreOpensAccount === true && free?.learnMoreOpensAccount === false);
  const details = probeSays('details', JSON.stringify({ key: '12345678', port: 3004, httpsPort: 3447, hosts: ['10.0.0.5'], pro: false, osc: 'off' })).stdout;
  const alone = probeSays('details', JSON.stringify({ key: '12345678', port: 3000, hosts: [], pro: true, osc: 'network' })).stdout;
  check('Show Server Details says what the terminal server prints: the key, each address, OSC as it is, a moved port',
    details.includes('Show key: 12345678') && details.includes('Phone remote: http://10.0.0.5:3004/?remote=1&key=12345678') && details.includes('https://10.0.0.5:3447/?cast=true&key=12345678') && details.includes('requires ChromaGlass Pro') && details.includes('Port 3000 was taken')
    && alone.includes('No network') && alone.includes('from anyone on the network') && !alone.includes('was taken'));
  {
    const dir = join(scratch, 'oscmode');
    const mode = (...env) => say('oscmode', dir, ...env)?.mode;
    const none = mode();
    writeFileSync(join(scratch, 'door-repo', 'show.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(scratch, 'door-repo', 'show.json'), 'utf8')), osc: 'network' }));
    const kept = say('oscmode', join(scratch, 'door-repo'));
    // No socket is opened by this question (`oscmode` only reads the store and the
    // words it is handed), so any port that is not 0 asks it the same thing. It is
    // this run's own all the same and not a number written here: `npm run ports`
    // reads every script for a port that does not move with its runner, and a
    // literal after `OSC_PORT=` is one to it whether or not anything listens there
    // (it went red on exactly that, on this file's first push).
    const forced = [say('oscmode', join(scratch, 'door-repo'), 'OSC_PORT=0')?.mode, say('oscmode', join(scratch, 'door-repo'), `OSC_PORT=${base + 9}`, 'OSC_BIND=127.0.0.1')?.mode];
    check('OSC opens off, comes back as it was left in show.json, and the environment wins without being written down', none === 'off' && kept?.mode === 'network' && kept?.bind === '0.0.0.0' && same(forced, ['off', 'local']), JSON.stringify({ none, kept, forced }));
  }
  {
    // The helper's own word, and the menu's one question, through the class the app uses.
    menuServer = serve({ data: join(scratch, 'menu'), port: base + 2, extra: { CHROMAGLASS_REQUIRE_SIGNIN: '1' } });
    const ready = await menuServer.next('ready', 0, 30_000);
    const first = ready ? await menuServer.next('state', 0, 10_000) : null;
    check('asked for a sign-in and holding no key, the real server\'s word to the menu is Free, with this machine\'s addresses beside it', first?.pro === false && first?.tier === 'free' && first?.link === false && Array.isArray(first?.hosts), JSON.stringify(first ?? null));
    const udp = base + 3;
    const before = menuServer.events.length;
    menuServer.child.stdin.write(`osc ${udp} 127.0.0.1\n`);
    const opened = await menuServer.next('answer', before, 10_000);
    // Is the socket really there? Ask the system, not the server: while the server holds the port, a plain bind of it
    // by this script is refused, and once the menu says off, the same bind succeeds.
    const canHold = () => new Promise((done) => {
      const s = createSocket('udp4');
      s.once('error', () => { try { s.close(); } catch { /* never opened */ } done(false); });
      s.bind(udp, '127.0.0.1', () => s.close(() => done(true)));
    });
    const heldWhileOpen = !(await canHold());
    const told = await until(() => menuServer.events.slice(before).find((e) => e.kind === 'state' && /^udp /.test(e.osc ?? '')), 5000);
    const mid = menuServer.events.length;
    menuServer.child.stdin.write(`osc 0 127.0.0.1\n`);
    const closed = await menuServer.next('answer', mid, 10_000);
    const freeAfter = closed ? await until(canHold, 2000) : false;
    check('the menu\'s OSC choice reaches the running server: the port is held while it says open and free once it says off', /^udp /.test(opened?.osc ?? '') && heldWhileOpen && !!told && closed?.osc === 'off' && freeAfter === true, `opened: ${opened?.osc ?? opened?.error ?? 'no answer'} (port held: ${heldWhileOpen}); state said ${told?.osc ?? 'nothing'}; closed: ${closed?.osc ?? closed?.error ?? 'no answer'} (port free: ${freeAfter})`);
    await stopProbe(menuServer);
  }

  // ── Web MIDI ────────────────────────────────────────────────────────────
  const fromWords = (...w) => say('midi', 'in', ...w)?.messages;
  const toWords = (...b) => say('midi', 'out', ...b.map(String))?.words ?? null;
  check('CoreMIDI\'s words become the bytes a browser hands the page: notes, a knob, a program, a bend, the clock',
    same(fromWords('20903c7f', '20803c00', '20b00740', '20c00500', '20d04000', '20e00040', '10f80000', '10f21234'), [[0x90, 0x3c, 0x7f], [0x80, 0x3c, 0], [0xb0, 7, 0x40], [0xc0, 5], [0xd0, 0x40], [0xe0, 0, 0x40], [0xf8], [0xf2, 0x12, 0x34]]));
  // Each longer packet's later words are written to look like notes: read as packets of their own, they would be heard.
  const mixed = ['30160102', '20903c01', '40903c00', '20903c02', '50000000', '20903c03', '20903c04', '20903c05', 'd0000000', '20903c06', '20903c07', '20903c08', 'b0000000', '20903c09', '20903c0a', '20903c7f'];
  check('sysex and MIDI 2.0 packets are skipped by their own length, and the note after them is still the only note',
    same(fromWords(...mixed), [[0x90, 0x3c, 0x7f]]), JSON.stringify(fromWords(...mixed)));
  // Every status byte there is, with data, there and back.
  const every = [];
  for (let status = 0x80; status <= 0xff; status++) {
    const n = status < 0xc0 || (status >= 0xe0 && status < 0xf0) || status === 0xf2 ? 2 : status < 0xe0 || status === 0xf1 || status === 0xf3 ? 1 : status === 0xf6 || status >= 0xf8 ? 0 : -1;
    if (n >= 0) every.push([status, ...[0x11, 0x7f].slice(0, n)]);
  }
  const there = toWords(...every.flat());
  check('every message a port can carry goes out and comes back the same', Array.isArray(there) && there.length === every.length && same(fromWords(...there), every), `${every.length} kinds, ${there?.length ?? 0} words`);
  const refused = [[60, 127], [0x90, 60], [0x90, 60, 200], [0xf0, 1, 2, 0xf7], [0x90, 60, 127, 60, 127], [0xf4], []];
  const sent = refused.filter((b) => toWords(...b) !== null);
  check('bytes that are not whole messages are refused whole (no status, cut short, data over 127, sysex, running status), and a whole one beside them is not', sent.length === 0 && toWords(0x90, 60, 127) !== null, `sent anyway: ${JSON.stringify(sent)}`);

  {
    const ports = { inputs: [{ id: '101', name: 'APC40 mkII', manufacturer: 'Akai' }, { id: '102', name: 'Keys', manufacturer: '' }], outputs: [{ id: '201', name: 'APC40 mkII', manufacturer: 'Akai' }] };
    // The page's clock and the Mac's are a second apart here, so a stamp moved rightly lands where neither clock alone would put it.
    let pageNow = 5000;
    const hostNow = () => pageNow + 1000;
    const page = standInPage(probeSays, { clock: () => pageNow, answer: (m) => (m.name === 'midi-open' ? ports : m.name === 'midi-clock' ? hostNow() : true) });
    const request = page.window.navigator.requestMIDIAccess;
    check('the page finds Web MIDI where a browser keeps it', !page.threw && typeof request === 'function', page.threw ? page.threw.message : '');
    if (typeof request === 'function') {
      const access = await request({ sysex: false });
      const again = await request();
      const opens = page.posted.filter((m) => m.name === 'midi-open').length;
      check('it lists the Mac\'s ports by id and name, once, the same object to every asker', access === again && opens === 1 && same([...access.inputs.values()].map((p) => [p.id, p.name, p.type, p.state]), [['101', 'APC40 mkII', 'input', 'connected'], ['102', 'Keys', 'input', 'connected']]) && access.outputs.get('201')?.name === 'APC40 mkII' && access.sysexEnabled === false, `${opens} opens`);
      const sysex = await request({ sysex: true }).then(() => 'granted', (e) => e.name);
      check('system exclusive is refused, as a browser refuses it unasked', sysex === 'NotAllowedError', sysex);
      const heard = [];
      const other = [];
      access.inputs.get('101').onmidimessage = (e) => heard.push([Array.from(e.data), e.data.constructor.name, e.timeStamp, e.target === access.inputs.get('101')]);
      access.inputs.get('102').addEventListener('midimessage', (e) => other.push(Array.from(e.data)));
      pageNow = 5040;
      page.speak('in', [['101', [0x90, 60, 100], hostNow() - 7], ['999', [0x90, 1, 1], hostNow()], ['101', [0xb0, 7, 64], hostNow() + 50]], '__cgNativeMidi');
      check('a note reaches the port it came in on and no other, as bytes, stamped on the page\'s clock from the driver\'s time, and never from the future',
        same(heard, [[[0x90, 60, 100], 'Uint8Array', 5033, true], [[0xb0, 7, 64], 'Uint8Array', 5040, true]]) && other.length === 0, JSON.stringify(heard));
      const changes = [];
      access.onstatechange = (e) => changes.push(`${e.port.name}:${e.port.state}`);
      const keys = access.inputs.get('102');
      page.speak('ports', { inputs: [ports.inputs[0], { id: '103', name: 'Pads', manufacturer: '' }], outputs: ports.outputs }, '__cgNativeMidi');
      check('a port pulled out and one plugged in are told to the page, and the maps follow', same(changes.sort(), ['Keys:disconnected', 'Pads:connected']) && !access.inputs.has('102') && access.inputs.get('103')?.name === 'Pads' && keys.state === 'disconnected', JSON.stringify(changes));
      const out = access.outputs.get('201');
      const before = page.posted.length;
      out.send([0x90, 5, 127]);
      out.send(new Uint8Array([0xb0, 16, 3]), pageNow + 250);
      out.send([0x80, 5, 0], Infinity);
      const sends = page.posted.slice(before).filter((m) => m.name === 'midi-send').map((m) => m.body);
      check('send reaches the app with the port and the bytes, now or at a time moved onto the Mac\'s clock, and a time that is no time is now', same(sends, [{ id: '201', bytes: [0x90, 5, 127], at: 0 }, { id: '201', bytes: [0xb0, 16, 3], at: hostNow() + 250 }, { id: '201', bytes: [0x80, 5, 0], at: 0 }]), JSON.stringify(sends));
      // The shim and the core must refuse the same bytes: a message the shim lets through and the app drops would vanish in silence.
      const verdicts = [...refused.filter((b) => b.length), [0x90, 60, 127], [0xf8], [0x90, 60, 127, 0x80, 60, 0]].map((b) => {
        let threw = null;
        try { out.send(b); } catch (e) { threw = e.name; }
        return [JSON.stringify(b), threw, toWords(...b) === null];
      });
      const split = verdicts.filter(([, threw, coreRefuses]) => (threw !== null) !== coreRefuses);
      const names = verdicts.filter(([, threw]) => threw).map(([, threw]) => threw);
      check('the page\'s send throws for exactly the bytes the core refuses, with the errors Web MIDI names', split.length === 0 && names.includes('InvalidAccessError') && names.includes('TypeError'), split.length ? `they differ on ${split.map(([b]) => b).join(' ')}` : names.join(', '));
    }
    const stranger = standInPage(probeSays, { hostname: 'example.com' });
    const browser = () => 'the engine\'s own';
    const hasOwn = standInPage(probeSays, { navigator: { requestMIDIAccess: browser } });
    check('a page that is not the app\'s gets no MIDI from it, and a web engine with its own keeps its own', stranger.window.navigator.requestMIDIAccess === undefined && hasOwn.window.navigator.requestMIDIAccess === browser);
  }

  // ── the system's sound ──────────────────────────────────────────────────
  {
    const page = standInPage(probeSays);
    const native = page.window.__CHROMAGLASS_NATIVE__;
    const heard = [];
    const before = page.posted.length;
    const offA = native.onSystemAudioPcm((samples, rate, channels) => heard.push([samples, rate, channels]));
    const offB = native.onSystemAudioPcm(() => {});
    const asks = () => page.posted.slice(before).filter((m) => m.name === 'system-audio').map((m) => m.body);
    const started = same(asks(), [true]);
    // 1030 frames of two channels: left a ramp, right silence; then one frame that is not a number on the left
    // and one far too loud on both. One packet of 1024 frames must come out, left and right in turn (13-native-3b:
    // the recorder takes this stream, so the left stays the left), and the six frames over must wait.
    const frames = [];
    for (let i = 0; i < 1030; i++) frames.push(i / 1024, 0);
    frames[2 * 5] = 'nan'; frames[2 * 6] = 9; frames[2 * 6 + 1] = 9;
    const js = probeSays('pcm', '44100', '2', 'interleaved', ...frames.map(String)).stdout.trim().split('\n').filter(Boolean);
    for (const line of js) vm.runInContext(line, page.context);
    const got = heard[0]?.[0];
    const wrong = [];
    for (let i = 0; got && i < 1024; i++) {
      const wantL = i === 5 ? 0 : i === 6 ? 1 : Math.fround(i / 1024);
      const wantR = i === 6 ? 1 : 0;
      if (Math.abs(got[2 * i] - wantL) > 1e-6 || Math.abs(got[2 * i + 1] - wantR) > 1e-6) wrong.push(i);
    }
    check('known samples come out of the packing and the bridge the same: two channels in turn, 1024 frames to a packet, silence for not-a-number, held at full scale',
      js.length === 1 && heard.length === 1 && got?.constructor?.name === 'Float32Array' && got.length === 2048 && heard[0][1] === 44100 && heard[0][2] === 2 && wrong.length === 0,
      `${js.length} packets, ${got?.length ?? 0} samples, ${heard[0]?.[2]} channels, wrong at frames ${wrong.slice(0, 5).join(',') || 'none'}`);
    const planar = [];
    for (let i = 0; i < 1024; i++) planar.push(i / 1024);
    for (let i = 0; i < 1024; i++) planar.push(0);
    const before2 = heard.length;
    for (const line of probeSays('pcm', '48000', '2', 'planar', ...planar.map(String)).stdout.trim().split('\n').filter(Boolean)) vm.runInContext(line, page.context);
    const second = heard[before2]?.[0];
    check('a device that hands each channel whole comes out the same, left and right in turn', !!second && second.length === 2048 && Math.abs(second[2 * 512] - 0.5) < 1e-6 && second[2 * 512 + 1] === 0 && Math.abs(second[2 * 1023] - 1023 / 1024) < 1e-6 && heard[before2][1] === 48000 && heard[before2][2] === 2,
      `${second?.length ?? 0} samples, left at 512 ${second?.[1024]}, right at 512 ${second?.[1025]}`);
    // One channel (a mono interface) is heard on both sides; four (a surround device) fold the even ones left and
    // the odd ones right, each averaged over its own count, so a left-only tone stays left.
    const before3 = heard.length;
    const mono = [];
    for (let i = 0; i < 1024; i++) mono.push(i / 2048);
    for (const line of probeSays('pcm', '48000', '1', 'interleaved', ...mono.map(String)).stdout.trim().split('\n').filter(Boolean)) vm.runInContext(line, page.context);
    const quad = [];
    for (let i = 0; i < 1024; i++) quad.push(0.5, 0, 0.25, 0);
    for (const line of probeSays('pcm', '48000', '4', 'interleaved', ...quad.map(String)).stdout.trim().split('\n').filter(Boolean)) vm.runInContext(line, page.context);
    const m = heard[before3]?.[0];
    const q = heard[before3 + 1]?.[0];
    check('one channel is heard on both sides, and four fold even to the left and odd to the right',
      !!m && m.length === 2048 && m[2 * 700] === m[2 * 700 + 1] && Math.abs(m[2 * 700] - 700 / 2048) < 1e-6 && !!q && q.length === 2048 && Math.abs(q[2 * 9] - 0.375) < 1e-6 && q[2 * 9 + 1] === 0,
      `mono ${m?.[1400]}/${m?.[1401]}, four ${q?.[18]}/${q?.[19]}`);
    // When each packet was heard (54i-13a): 2100 frames handed in as seven callbacks of 300, each stamped with the
    // host time of its own first frame, must come out as two packets whose stamps are the first frame's host time
    // (the packer counts back from the newest callback, so a wrong count is a whole callback, 6.25 ms, off) and
    // the wall each maps to. The second packet starts 1024 frames on: 21.33 ms at 48 kHz.
    const before4 = heard.length;
    const stamps = [];
    const offS = native.onSystemAudioPcm((samples, rate, channels, stamp) => stamps.push(stamp ?? null));
    const ramp = [];
    for (let i = 0; i < 2100; i++) ramp.push(i / 4096, 0);
    const H = 5_000_000_000;
    const stamped = probeSays('pcm', '--host', String(H), '--split', '300', '--wall', '1700000000000', '48000', '2', 'interleaved', ...ramp.map(String)).stdout.trim().split('\n').filter(Boolean);
    for (const line of stamped) vm.runInContext(line, page.context);
    offS();
    const wantHost = [H, H + Math.round(1024 / 48000 * 1e9)];
    check('a packet from the tap is stamped with the host time of its own first frame, and the wall it maps to (54i-13a)',
      stamped.length === 2 && stamps.length === 2 && stamps.every((st, i) => st && st.host === wantHost[i] && Math.abs(st.wall - (wantHost[i] / 1e6 + 1700000000000)) < 1e-3)
        && heard.length === before4 + 2 && Math.abs(heard[before4 + 1][0][0] - 1024 / 4096) < 1e-6,
      `${stamped.length} packets, stamps ${JSON.stringify(stamps)}, want hosts ${wantHost.join(', ')}`);
    offA(); offA();
    const still = same(asks(), [true]);
    offB();
    check('listening is the ask: the first listener starts the tap, the last one leaving stops it, and neither is said twice', started && still && same(asks(), [true, false]), JSON.stringify(asks()));
  }
  void note; void sleep;
}

// ── the app's part ────────────────────────────────────────────────────────────

/** A quiet tone, played by this Mac for as long as the returned function is not called. */
export function playTone(dir) {
  const rate = 44100, seconds = 20;
  const data = Buffer.alloc(rate * seconds * 2);
  for (let i = 0; i < rate * seconds; i++) data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 0.04 * 32767), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const file = join(dir, 'macshell-tone.wav');
  writeFileSync(file, Buffer.concat([head, data]));
  let stopped = false;
  let playing = null;
  const again = () => {
    if (stopped) return;
    playing = spawn('afplay', [file], { stdio: 'ignore' });
    playing.once('exit', again);
    playing.once('error', () => { stopped = true; });
  };
  again();
  return () => { stopped = true; try { playing?.kill(); } catch { /* gone */ } };
}

/** Run inside the show, after part 3's own questions; adds `out.host`. `out`, `native`, `wire` and `sleep` are that script's. */
export const hostQuestion = `
    {
      const h = out.host = {};
      const app = (name, body = null) => wire.postMessage({ name, body });
      const until = async (fn, ms) => { const end = performance.now() + ms; for (;;) { const got = await fn(); if (got || performance.now() > end) return got; await sleep(50); } };
      try {
        // The Show menu, as the menu bar holds it.
        native.setAmbient(false); await sleep(200);
        h.menu = await app('check-menu');
        // Show mode, on settings that are a file: a check's launch never touches the Mac's own (13-native-1v).
        const settled = (want) => until(async () => { const m = await app('check-show-mode'); return m && !m.busy && m.on === want ? m : null; }, 8000);
        await settled(false);
        await app('check-menu-pick', 'show-mode'); h.showModeOn = await settled(true);
        h.menuShowMode = await app('check-menu');
        await app('check-menu-pick', 'show-mode'); h.showModeOff = await settled(false);
        h.menuShowModeOff = await app('check-menu');
        const ambient = []; const offA = native.onAmbientChange((on) => ambient.push(on));
        await app('check-menu-pick', 'ambient'); await sleep(200);
        h.menuAmbient = await app('check-menu');
        native.setAmbient(false); await sleep(200);
        h.menuAfter = await app('check-menu'); offA(); h.ambient = ambient;
        const link = []; const offL = native.onLinkMenu((on) => link.push(on));
        await app('check-menu-pick', 'link'); await sleep(200); offL(); h.link = link;
        await app('check-menu-pick', 'osc-local'); await sleep(600);
        h.menuOsc = await app('check-menu'); h.details = await app('check-details');
        await app('check-menu-pick', 'osc-off'); await sleep(300);
        h.menuOscOff = await app('check-menu');
        await app('check-menu-pick', 'assistant-suggest');
        h.menuMind = await until(async () => { const m = await app('check-menu'); const tick = (m?.items ?? []).flatMap((i) => i.children ?? []).find((i) => i.id === 'assistant-suggest'); return tick?.checked ? m : null; }, 3000) ?? await app('check-menu');
        await app('check-menu-pick', 'assistant-off');
        h.menuMindOff = await until(async () => { const m = await app('check-menu'); const tick = (m?.items ?? []).flatMap((i) => i.children ?? []).find((i) => i.id === 'assistant-off'); return tick?.checked ? m : null; }, 3000) ?? await app('check-menu');

        // A controller, with none on the desk: the check's own two ports.
        h.midiKind = typeof navigator.requestMIDIAccess;
        h.loop = await app('check-midi-loop');
        const access = await navigator.requestMIDIAccess({ sysex: false });
        const named = (map, name) => [...map.values()].find((p) => p.name === name);
        const keys = await until(() => named(access.inputs, 'ChromaGlass Check Keys'), 3000);
        const lamps = await until(() => named(access.outputs, 'ChromaGlass Check Lamps'), 3000);
        h.ports = { inputs: [...access.inputs.values()].map((p) => p.name), outputs: [...access.outputs.values()].map((p) => p.name) };
        const notes = [];
        if (keys) keys.addEventListener('midimessage', (e) => notes.push({ data: Array.from(e.data), late: performance.now() - e.timeStamp }));
        for (const bytes of [[0x90, 60, 100], [0xb0, 7, 64], [0x80, 60, 0]]) { await app('check-midi-play', bytes); await sleep(20); }
        await until(() => notes.length >= 3, 2000);
        h.notes = notes;
        if (lamps) { lamps.send([0x90, 5, 127]); lamps.send([0xb0, 16, 3, 0x80, 5, 0]); }
        h.sunk = await until(async () => { const s = await app('check-midi-sunk'); return s && s.length >= 3 ? s : null; }, 2000) || await app('check-midi-sunk');

        // The system's sound: the script outside is playing a quiet tone.
        const pcm = { packets: 0, samples: 0, rate: 0, peak: 0, kind: '', channels: 0 };
        const offP = native.onSystemAudioPcm((s, rate, channels) => {
          pcm.packets++; pcm.samples += s.length; pcm.rate = rate; pcm.kind = s.constructor.name; pcm.channels = channels;
          for (let i = 0; i < s.length; i += 4) { const a = Math.abs(s[i]); if (a > pcm.peak) pcm.peak = a; }
        });
        await sleep(4000);
        // The page's own question about the tap (PLAN.md 13-native-3a), asked beside the check's door so the two can be held together.
        h.heard = await native.systemAudioStats().catch((e) => ({ error: String(e) }));
        h.sound = await app('check-sound');
        offP(); await sleep(500);
        h.soundAfter = await app('check-sound');
        h.pcm = pcm;
        h.display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }).then((s) => { s.getTracks().forEach((t) => t.stop()); return 'shared'; }, (e) => 'refused: ' + e.name);
      } catch (e) { h.error = String(e && e.stack || e); }
    }
`;

/** The switch and the lines under it, in the menu's order (ShowModeHost.swift). */
const SHOW_MODE = ['show-mode', ...['quiet', 'night', 'corners', 'awake', 'wall', 'sound', 'power', 'setup'].map((id) => `show-mode-${id}`)];

export function judgeHost(answer, { check, note }) {
  const h = answer.host;
  check('the app answered for its menu, its controller and its sound', !!h && !h.error, h?.error ?? (h ? '' : 'no answer'));
  if (!h || h.error) return;
  const flat = (m) => (m?.items ?? []).flatMap((i) => [i, ...(i.children ?? [])]);
  const by = (m, id) => flat(m).find((i) => i.id === id);
  const ids = flat(h.menu).map((i) => i.id);
  // From the repository with no sign-in asked the show is open, Pro included (desktop/main.js `isProTier`).
  // The four NDI lines are in both apps' menus since 13.3-7 (desktop/main.js `ndi-out` to `ndi-trademark`), but this list, read only on a Mac under its lock, was never told of them.
  check('the Show menu is in the menu bar with the Electron app\'s items, lit as an open show\'s are',
    h.menu?.inBar === true && same(ids, [...SHOW_MODE, 'ambient', 'details', 'osc-menu', 'osc-off', 'osc-local', 'osc-network', 'link', 'assistant-menu', 'assistant-off', 'assistant-suggest', 'assistant-play', 'assistant-full', 'ndi-out', 'ndi-status', 'ndi-about', 'ndi-trademark', 'pro-learn-more'])
    && by(h.menu, 'osc-menu').enabled && by(h.menu, 'link').enabled && by(h.menu, 'assistant-menu').enabled && by(h.menu, 'assistant-off')?.checked === true && by(h.menu, 'pro-learn-more').hidden === true && by(h.menu, 'ambient').checked === false,
    JSON.stringify(flat(h.menu).map((i) => `${i.id}:${i.hidden ? 'hidden' : i.enabled ? 'on' : 'grey'}${i.checked ? '✓' : ''}`)));
  // The lines under the switch are there only while it is on. This folder's Mac is an empty one: no Do Not Disturb shortcut, so
  // its line warns and Set Up is offered, and no Night Shift to read, so that line must say it could not be held and not that it is; the sound and the charger are this Mac's own and may say nothing.
  const shown = (m) => (m?.items ?? []).filter((i) => i.id.startsWith('show-mode') && !i.hidden).map((i) => i.id);
  const always = SHOW_MODE.filter((id) => !['show-mode-sound', 'show-mode-power'].includes(id));
  check('Show mode picked in the menu ticks, says each thing it did and what is still missing, and picked again leaves only the switch',
    same(shown(h.menu), ['show-mode']) && h.showModeOn?.on === true && by(h.menuShowMode, 'show-mode')?.checked === true && always.every((id) => shown(h.menuShowMode).includes(id))
      && /NOT silenced/.test(by(h.menuShowMode, 'show-mode-quiet')?.title ?? '') && /could not be held off/.test(by(h.menuShowMode, 'show-mode-night')?.title ?? '') && /^Hot corners are off$/.test(by(h.menuShowMode, 'show-mode-corners')?.title ?? '')
      && h.showModeOff?.on === false && by(h.menuShowModeOff, 'show-mode')?.checked === false && same(shown(h.menuShowModeOff), ['show-mode']),
    JSON.stringify((h.menuShowMode?.items ?? []).filter((i) => i.id.startsWith('show-mode') && !i.hidden).map((i) => i.title)));
  check('Ambient picked in the menu reaches the page and ticks; switched off by the page, the tick goes', same(h.ambient, [true, false]) && by(h.menuAmbient, 'ambient')?.checked === true && by(h.menuAfter, 'ambient')?.checked === false, JSON.stringify(h.ambient));
  check('Link picked in the menu asks the page, which owns the switch', same(h.link, [true]), JSON.stringify(h.link));
  const ticked = (m) => flat(m).filter((i) => i.id.startsWith('osc-') && i.checked).map((i) => i.id);
  check('an OSC choice picked in the menu is the one ticked, and Show Server Details says it', same(ticked(h.menuOsc), ['osc-local']) && String(h.details).includes('from this Mac only') && same(ticked(h.menuOscOff), ['osc-off']), `${ticked(h.menuOsc)} then ${ticked(h.menuOscOff)}`);
  const minded = (m) => flat(m).filter((i) => i.id.startsWith('assistant-') && i.checked).map((i) => i.id);
  check('an assistant mode picked in the menu goes through the show server and is the one ticked, and Off puts it back', same(minded(h.menuMind), ['assistant-suggest']) && same(minded(h.menuMindOff), ['assistant-off']), `${minded(h.menuMind)} then ${minded(h.menuMindOff)}`);
  check('the page has Web MIDI in this web engine, and the Mac\'s ports are in it', h.midiKind === 'function' && h.loop === true && h.ports?.inputs.includes('ChromaGlass Check Keys') && h.ports?.outputs.includes('ChromaGlass Check Lamps'), JSON.stringify(h.ports ?? null));
  const late = (h.notes ?? []).map((n) => n.late);
  check('notes played into CoreMIDI reach the page whole, in order, each stamped within 50 ms of when it was heard',
    same((h.notes ?? []).map((n) => n.data), [[0x90, 60, 100], [0xb0, 7, 64], [0x80, 60, 0]]) && late.every((ms) => ms >= 0 && ms < 50), `stamped ${late.map((ms) => ms.toFixed(1)).join(', ')} ms before they were heard`);
  check('what the page sends comes out of the app at the port it named', same(h.sunk, [[0x90, 5, 127], [0xb0, 16, 3], [0x80, 5, 0]]), JSON.stringify(h.sunk));
  const s = h.sound ?? {};
  check('the tap on the system\'s sound runs while the page listens, at the device\'s own rate, as floats in two channels, and stops with the last listener',
    s.running === true && s.callbacks > 20 && h.pcm?.packets > 20 && h.pcm.kind === 'Float32Array' && h.pcm.rate === Math.round(s.sampleRate) && h.pcm.channels === 2 && h.soundAfter?.running === false,
    `${s.callbacks ?? 0} callbacks, ${h.pcm?.packets ?? 0} packets at ${h.pcm?.rate ?? 0} Hz in ${h.pcm?.channels ?? 0} channels, ${s.problem || 'no problem said'}`);
  check('the tone this script is playing is in what the page heard (red on a Mac that has not allowed the app the system\'s sound)', h.pcm?.peak > 0.002 && h.pcm.peak < 0.5, `loudest sample ${Number(h.pcm?.peak ?? 0).toFixed(4)} in the page, ${Number(s.peak ?? 0).toFixed(4)} at the tap; the tone is 0.04`);
  // What the page's notice is made from (src/lib/systemHeard.ts) must be the tap's real count, through the member the page
  // itself calls and not only through the check's door: frames delivered, the loudest of them above zero while the tone
  // plays, at the tap's own rate. On a Mac that refused the app this line is red beside the tone's, and what it prints
  // (frames with a peak of exactly zero, or no frames at all) is the reading docs/plan/needs/13-native-3a-mac.md waits on.
  const w = h.heard ?? {};
  check('the page\'s own question about the tap is answered with the tap\'s count: running, frames delivered and the tone\'s peak in them',
    w.running === true && w.frames > 0 && w.frames <= s.frames && w.peak > 0.002 && w.peak < 0.5 && Math.round(w.sampleRate) === Math.round(s.sampleRate) && (w.problem ?? '') === '',
    w.error ? w.error : `${w.frames ?? 0} frames, loudest ${Number(w.peak ?? 0).toFixed(4)}, at ${w.sampleRate ?? 0} Hz, ${w.problem || 'no problem said'}; the door then read ${s.frames ?? 0} frames`);
  check('the page asking to share the screen is refused at once, with no picker (the system\'s sound has its own door)', String(h.display).startsWith('refused'), String(h.display));
  note(`sound: ${JSON.stringify(s)}`);
}
