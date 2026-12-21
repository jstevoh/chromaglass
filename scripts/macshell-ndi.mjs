// NDI® Out in the native Mac app (PLAN.md 13.3-7), the part of `npm run macshell` that asks
// it. Called from scripts/macshell.mjs with its `check` and its probe; it runs in the cloud
// (Linux, the core and the probe build there) and on the Mac runner alike.
//
// What the Electron app does is the yardstick, read from its own files rather than copied
// here: the grey line under the menu item is desktop/main.js's `ndiStatusLine`, run on each
// state the native sender passed through; where libndi is looked for is desktop/libndi.js's
// `libndiCandidates`; the frame NDI is handed is checked against the stand-in libndi that
// `npm run ndiout` builds for the Electron sender (scripts/ndistub/libndi_stub.c), which
// remembers what C read through the pointers, so a frame that only looks right to the Swift
// side cannot pass.
//
// Three parts:
//   A. the sender (`cgshell-probe ndi <stand-in>`, NdiProbe.swift): where it looks, what it
//      says with no NDI, at Free and at Pro, 60 frames byte for byte, the frames it refuses
//      and why, receivers, off, and the licence falling below Pro while it sends.
//   B. the grey line, word for word against Electron's, on every state A saw and on states
//      made by hand for the turnings A does not pass (a long reason cut, starting, one receiver).
//   C. the page's road: the bridge as the app injects it, in a stand-in page, hands the page a
//      port when the sender is on, packs each frame the page posts into the header the core
//      reads (the core's own parser reads the bridge's bytes: `cgshell-probe ndiframe`),
//      answers every frame, counts the ones a slow app let go, and closes the port when the
//      sender stops.
//
// What only a Mac with NDI on it and a real receiver can say (the menu item ticks, Resolume or
// OBS sees the source, desktop-ndi.mjs against the packed app) is docs/plan/needs/13.3-7-*.md.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { libndiCandidates } from '../desktop/libndi.js';
import { NDI_LINK, NDI_TRADEMARK, NDI_PRO_ONLY } from '../desktop/ndi.js';

const W = 640;
const H = 360;
const STRIDE = W * 4 + 256;

/** The probe's pattern for frame n (NdiProbe.swift `ndiProbeFrame`), worked out again here. */
function patternSum(n) {
  const row = new Uint8Array(STRIDE);
  let s = 0n;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < STRIDE; x++) row[x] = (x * 7 + y * 13 + n) & 255;
    if (y === 0) new DataView(row.buffer).setUint32(0, n, true);
    // The stand-in sums only the xres x 4 bytes of each row it is pointed at, as a
    // receiver reads them: the padding past the width must not be what it reads.
    for (let x = 0; x < W * 4; x++) s = (s * 31n + BigInt(row[x])) & 0xffffffffffffffffn;
  }
  return s;
}

/** desktop/main.js's `ndiStatusLine`, taken from the file and run on a given state. */
function electronLine(root) {
  const main = readFileSync(join(root, 'desktop', 'main.js'), 'utf8');
  const m = main.match(/function ndiStatusLine\(\) \{\n([\s\S]*?)\n\}/);
  if (!m) return null;
  // eslint-disable-next-line no-new-func
  const fn = new Function('ndiOut', m[1]);
  return (state) => fn({ state: () => state });
}

export async function ndiCore({ check, probeSays, root, scratch }) {
  // ── A. the sender against the stand-in ──
  const stubPath = join(scratch, process.platform === 'darwin' ? 'libndi_stub.dylib' : 'libndi_stub.so');
  try {
    execFileSync(process.env.CC || 'cc', ['-shared', '-fPIC', '-O1', '-o', stubPath, join(root, 'scripts', 'ndistub', 'libndi_stub.c')], { stdio: 'pipe' });
  } catch (e) {
    check('NDI: the stand-in libndi compiles', false, String(e.stderr ?? e.message).slice(0, 300));
    return;
  }
  const out = probeSays('ndi', stubPath);
  let p = null;
  try { p = JSON.parse(out.stdout); } catch { /* said below */ }
  check('NDI: the sender runs against the stand-in libndi', out.status === 0 && !!p && !p.error, p?.error ?? (out.stderr || out.stdout).slice(0, 300));
  if (!p || p.error) return;

  const env = { CHROMAGLASS_LIBNDI: '/x/env.dylib', NDI_RUNTIME_DIR_V6: '/x/runtime' };
  // Both platforms' lists, whichever this runs on: the probe gives its own and the other's,
  // so a Linux run still holds the Mac's (NDI Tools' place, the .dylib) to Electron's.
  const plat = process.platform === 'darwin' ? 'darwin' : 'linux';
  const other = plat === 'darwin' ? 'linux' : 'darwin';
  const wantPlaces = libndiCandidates({ env, resourcesPath: '/x/Resources', platform: plat });
  const wantBare = libndiCandidates({ env: {}, resourcesPath: null, platform: plat });
  const wantOther = libndiCandidates({ env, resourcesPath: '/x/Resources', platform: other });
  const wantOtherBare = libndiCandidates({ env: {}, resourcesPath: null, platform: other });
  const same = (a, b) => Array.isArray(a) && JSON.stringify(a.map((x) => [x.path, x.from])) === JSON.stringify(b.map((x) => [x.path, x.from]));
  const mac = plat === 'darwin' ? [p.places, wantPlaces] : [p.placesOther, wantOther];
  check('NDI: libndi is looked for where the Electron app looks, in the same order, on a Mac and here (desktop/libndi.js)',
    same(p.places, wantPlaces) && same(p.placesBare, wantBare) && same(p.placesOther, wantOther) && same(p.placesOtherBare, wantOtherBare)
      && mac[1].some((x) => x.from === 'NDI Tools'),
    `Mac: native ${(mac[0] ?? []).map((x) => x.from).join(' → ')}; Electron ${mac[1].map((x) => x.from).join(' → ')}`);

  // A packed app (PLAN 13-native-4d-3): the licence door drops CHROMAGLASS_LIBNDI, and NDI's
  // list is made through the door, so a packed app looks where Electron would with the variable
  // unset, on both platforms, while the same environment from the repository still looks there
  // first (the control: without it an empty variable would pass this line). Then the stand-in,
  // which the line below proves NdiOut opens from the repository, is named to a packed list and
  // not opened: nothing made, and the places it says it tried do not include it.
  const unset = { NDI_RUNTIME_DIR_V6: env.NDI_RUNTIME_DIR_V6 };
  const wantPacked = libndiCandidates({ env: unset, resourcesPath: '/x/Resources', platform: plat });
  const wantPackedOther = libndiCandidates({ env: unset, resourcesPath: '/x/Resources', platform: other });
  const fromVar = (list) => (list ?? []).some((x) => x.from === 'CHROMAGLASS_LIBNDI');
  check('NDI: a packed app never looks where CHROMAGLASS_LIBNDI points: its list is Electron\'s with the variable unset, the app\'s own copy first, while the repository\'s still starts with it',
    same(p.placesPacked, wantPacked) && same(p.placesPackedOther, wantPackedOther) && !fromVar(p.placesPacked) && !fromVar(p.placesPackedOther)
      && p.placesPacked[0]?.from === 'app' && p.places?.[0]?.from === 'CHROMAGLASS_LIBNDI',
    `packed ${(p.placesPacked ?? []).map((x) => x.from).join(' → ')}; repository ${(p.places ?? []).map((x) => x.from).join(' → ')}`);
  const ps = p.packedStub ?? {};
  check('NDI: a packed app pointed at a loadable libndi by CHROMAGLASS_LIBNDI does not open it, and says it looked only in its own places',
    p.packedWhy === null && ps.on === true && ps.loaded === false && p.packedMade === 0
      && /\(looked in: app: \/nonexistent\/libndi-for-the-check \(not there\)\)$/.test(ps.error ?? '') && !String(ps.error).includes(stubPath),
    `${ps.error ?? 'no state'}; made ${p.packedMade}`);
  // The two lines above hold `NdiLibrary.places(packed: true)`, which the probe calls itself. What
  // makes a packed app call it so is two lines of the app (ChromaGlassNative), which no Linux build
  // compiles: NdiHost passing its `packed` on, and ShowHost handing it the launch's. Lose either and
  // the packed app reads the raw environment again while the lines above stay green, so the
  // wiring is held here by reading it, as macshell-host holds Launch.swift's release `#if`. The
  // packed binary itself is macpack-door's, on a Mac.
  const flat = (f) => readFileSync(join(root, 'mac/Sources/ChromaGlassNative', f), 'utf8').replace(/\s+/g, ' ');
  const hostSrc = flat('NdiHost.swift');
  const showSrc = flat('ShowHost.swift');
  const placesCalls = hostSrc.match(/NdiLibrary\.places\([^)]*\)/g) ?? [];
  const hostCalls = showSrc.match(/NdiHost\([^)]*\)/g) ?? [];
  check('NDI: the app makes its sender\'s list with the launch\'s own packed (NdiHost passes packed: packed, ShowHost hands it launch.packed, and neither has another way in)',
    placesCalls.length === 1 && /packed: packed\)$/.test(placesCalls[0]) && /init\(packed: Bool\)/.test(hostSrc) && !/init\(\)/.test(hostSrc)
      && hostCalls.length === 1 && hostCalls[0] === 'NdiHost(packed: launch.packed)',
    `NdiHost: ${placesCalls.join(', ') || 'no places call'}; ShowHost: ${hostCalls.join(', ') || 'no NdiHost made'}`);

  check('NDI: at Free the switch stays off and says why, and NDI is never opened',
    p.freeWhy === 'NDI Out is part of ChromaGlass Pro' && p.free.on === false && p.free.error === p.freeWhy
      && p.freeCounts.created === 0 && p.freeCounts.sent === 0,
    `${p.freeWhy}; created ${p.freeCounts.created}`);

  check('NDI: with no NDI on the Mac, the switch stays on with where it looked, and a frame sent then is refused, not crashed on',
    p.missing.on === true && p.missing.loaded === false && /^NDI is not on this Mac \(looked in: .*libndi-for-the-check/.test(p.missing.error)
      && p.missingTook === false && p.missing.refused.closed === 1 && p.missing.sent === 0,
    p.missing.error);

  const s = p.started;
  check('NDI: at Pro it serves as "ChromaGlass" under the name NDI announces, loaded from where it was pointed',
    p.proWhy === null && s.on && s.serving && s.loaded === true && s.name === 'ChromaGlass' && s.source === 'STUB (ChromaGlass)'
      && s.from === 'CHROMAGLASS_LIBNDI' && s.version === 'stand-in libndi for the checks'
      && p.startedCounts.created === 1 && p.startedCounts.destroyed === 0 && p.startedCounts.sent === 0,
    `${s.source}, from ${s.from}, created ${p.startedCounts.created}`);

  const f = p.frame;
  const want = patternSum(59);
  check('NDI: 60 padded frames reach NDI as sent: size, RGBA FourCC, stride, 29.97 as 30000/1001, progressive, NDI\'s own timecode, every byte',
    p.sentOk === 60 && p.afterFrames.sent === 60 && p.afterFrames.received === 60 && p.afterFrames.dropped === 0
      && f.xres === W && f.yres === H && f.stride === STRIDE && f.fourcc === 0x41424752 && f.n === 30000 && f.d === 1001
      && f.type === 1 && f.timecode === '9223372036854775807' && f.first === 59 && f.sum === String(want),
    `${f.xres}x${f.yres} stride ${f.stride} fourcc ${f.fourcc} ${f.n}/${f.d} first ${f.first} sum ${f.sum === String(want) ? 'matches' : `${f.sum} ≠ ${want}`}`);

  check('NDI: bad frames are refused by name before NDI sees them (no magic, unknown format, zero size, short body) and a frame behind the last is let go',
    JSON.stringify(p.badTook) === '[false,false,false,false]' && p.badReachedC === 0 && p.behindTook === true
      && p.afterBad.refused.empty === 1 && p.afterBad.refused.format === 1 && p.afterBad.refused.size === 1 && p.afterBad.refused.short === 1
      && p.afterBad.refused.behind === 3 && p.afterBad.dropped === 7 && p.afterBad.sent === 61
      && p.afterBad.error === 'NDI Out gets no pixels from the show page',
    JSON.stringify(p.afterBad.refused));

  check('NDI: receivers are counted from NDI', p.polled.receivers === 2, `receivers ${p.polled.receivers}`);
  check('NDI: off destroys the sender and stops sending',
    p.offWhy === null && p.off.on === false && p.off.serving === false && p.offCounts.destroyed === 1 && p.offCounts.sent === 61,
    `destroyed ${p.offCounts.destroyed}, sent ${p.offCounts.sent}`);
  check('NDI: a licence that falls below Pro while it sends stops it and says why',
    p.dropped.on === false && p.dropped.error === 'NDI Out is part of ChromaGlass Pro' && p.droppedCounts.created === 2 && p.droppedCounts.destroyed === 2,
    `created ${p.droppedCounts.created}, destroyed ${p.droppedCounts.destroyed}`);
  // Each change the sender makes is told to the app once, in order: on at Free (refused),
  // on at Pro, the first frames, the receivers counted, off, on again, the licence falling.
  // A missing tell in any one of them (the poll, the tier, off) and the menu and the page
  // go stale: so the whole run, not a count.
  const noPixels = 'NDI Out gets no pixels from the show page';
  const wantSaid = [
    [false, false, 0, NDI_PRO_ONLY, 0],
    [true, true, 0, null, 0],
    [true, true, 0, noPixels, 60],
    [true, true, 2, noPixels, 61],
    [false, false, 0, noPixels, 61],
    [true, true, 0, null, 0],
    [false, false, 0, null, 0],
    [false, false, 0, NDI_PRO_ONLY, 0],
  ];
  const gotSaid = (p.said ?? []).map((x) => [x.on, x.serving, x.receivers, x.error ?? null, x.sent]);
  check('NDI: each change is told to the app once and in order (refused at Free, on, frames, receivers, off, on, the licence falling)',
    JSON.stringify(gotSaid) === JSON.stringify(wantSaid), `${gotSaid.length} told: ${JSON.stringify(gotSaid)}`);
  check('NDI: the About panel carries Electron\'s trademark line and link (desktop/main.js setAboutPanelOptions)',
    p.credits === `${NDI_TRADEMARK}. ${NDI_LINK}`, p.credits);

  // ── B. the grey line, against Electron's own function ──
  const line = electronLine(root);
  if (!line) {
    check('NDI: Electron\'s grey line is found in desktop/main.js', false, 'no `function ndiStatusLine()`');
  } else {
    const states = ['missing', 'free', 'started', 'afterFrames', 'afterBad', 'polled', 'off', 'dropped'].map((k) => [k, p[k]])
      .concat((p.made ?? []).map((st, i) => [`made ${i}`, st]));
    const differ = states.filter(([, st]) => line(st) !== st.line);
    const cut = (p.made ?? [])[0];
    check('NDI: the grey line under the menu item is word for word Electron\'s, on every state (cut long reasons, starting, 1 and n receivers)',
      differ.length === 0 && (p.made ?? []).length === 6 && cut?.line.endsWith('…') && cut.line.length === 90,
      differ.length ? differ.map(([k, st]) => `${k}: “${st.line}” ≠ “${line(st)}”`).join('; ') : `${states.length} states`);
  }

  // ── C. the page's road ──
  const license = { valid: true, tier: 'pro', email: null, id: 'check', exp: null, error: null, enforced: true };
  const injected = probeSays('bridge', '--license', JSON.stringify(license));
  let answerState = { on: true, loaded: true, serving: true };
  const asked = [];
  const posted = [];
  const fetched = [];
  const ports = [];
  let resolveFetch = [];
  const window = {
    location: { hostname: 'localhost' },
    webkit: { messageHandlers: { chromaglass: { postMessage: (m) => {
      asked.push(m);
      if (m.name === 'ndi-set') { answerState = { ...answerState, on: m.body === true }; return Promise.resolve({ error: null, state: answerState }); }
      if (m.name === 'ndi-state') return Promise.resolve(answerState);
      return Promise.resolve(null);
    } } } },
    postMessage: (data, origin, transfer) => posted.push({ data, transfer }),
  };
  // A MessageChannel of the page's realm whose two ends hand messages straight across, and
  // a fetch that holds each POST until the check lets it go (the app's answer after NDI).
  // The stand-in carries a message even to an end that was closed: a real port would not,
  // but then "nothing more is sent" would be the stand-in's word, not the bridge's own
  // guard (`port !== ndiPort`).
  class Port {
    constructor() { this.other = null; this.onmessage = null; this.closed = false; this.got = []; }
    postMessage(data) { if (this.other) { this.other.got.push(data); this.other.onmessage?.({ data }); } }
    close() { this.closed = true; }
  }
  class MessageChannel {
    constructor() { this.port1 = new Port(); this.port2 = new Port(); this.port1.other = this.port2; this.port2.other = this.port1; ports.push(this); }
  }
  const fetch = (url, opts) => { fetched.push({ url, body: opts.body }); return new Promise((r) => resolveFetch.push(r)); };
  const context = vm.createContext({ window, MessageChannel, fetch });
  vm.runInContext(injected.stdout, context, { filename: 'bridge.js (as injected)' });
  const ndi = window.__CHROMAGLASS_NATIVE__?.ndi;
  const tick = () => new Promise((r) => setImmediate(r));

  const r = await ndi.set(true);
  await tick();
  const handed = posted.find((m) => m.data?.chromaglassNdi === 'port');
  const pagePort = handed?.transfer?.[0];
  check('NDI page: set(true) answers { error, state } as Electron does, and the page is handed a port',
    !!r && r.error === null && r.state.on === true && asked.some((m) => m.name === 'ndi-set' && m.body === true) && !!pagePort,
    `answer ${JSON.stringify(r)}, port ${!!pagePort}`);

  // The page posts three frames while the app still holds the first: the second is
  // overtaken by the third (acknowledged at once, counted), the third goes when the first
  // is answered, with "1 dropped before" in its header.
  const frame = (n, format = 'RGBA') => {
    const data = vm.runInContext(`new Uint8Array(${W * 4 * 2})`, context);
    data[0] = n;
    return { width: W, height: 2, stride: W * 4, format, fps: 29.97, data: data.buffer };
  };
  const acks = () => pagePort.got.filter((m) => m?.type === 'ack').length;
  pagePort.postMessage(frame(1));
  pagePort.postMessage(frame(2));
  pagePort.postMessage(frame(3));
  const oneInFlight = fetched.length === 1 && acks() === 1;
  resolveFetch.shift()?.({ status: 204 });
  await tick(); await tick();
  const second = fetched[1];
  resolveFetch.shift()?.({ status: 204 });
  await tick(); await tick();
  check('NDI page: one frame in flight to the app at a time; one overtaken while it waited is answered at once and counted in the next',
    oneInFlight && fetched.length === 2 && acks() === 3 && fetched.every((x) => x.url === 'cgframe://frame/ndi') && second?.body[28] === 3,
    `in flight ${fetched.length}, acks ${acks()}, next is frame ${second?.body[28]}`);

  // The core's own parser reads the bridge's bytes.
  const asks = (body) => {
    const file = join(scratch, 'ndi-body.bin');
    writeFileSync(file, Buffer.from(body.buffer, body.byteOffset, body.byteLength));
    try { return JSON.parse(probeSays('ndiframe', file).stdout); } catch { return null; }
  };
  const read = second ? asks(second.body) : null;
  check('NDI page: the core reads the header the bridge writes: size, stride, format, 29.97 as 30000/1001 (desktop/ndiSender.js does the same), the count let go',
    read?.refusal === null && read.frame.width === W && read.frame.height === 2 && read.frame.stride === W * 4 && read.frame.format === 'RGBA'
      && read.frame.fps === 29.97 && read.frame.rateN === 30000 && read.frame.rateD === 1001 && read.frame.droppedBefore === 1 && read.bytes === 28 + W * 4 * 2,
    JSON.stringify(read));
  pagePort.postMessage(frame(4, 'YUYV'));
  const oddRead = fetched[2] ? asks(fetched[2].body) : null;
  resolveFetch.shift()?.({ status: 204 });
  await tick();
  check('NDI page: a format the sender does not know reaches the core as one it refuses by name', oddRead?.refusal === 'format', JSON.stringify(oddRead));

  // The app says the sender stopped (the menu, or the licence falling): the port closes and
  // the page is told, as desktop/ndi.js tells it.
  vm.runInContext(probeSays('emit', 'ndi-state', JSON.stringify({ on: false, loaded: true, serving: false })).stdout, context);
  await tick();
  const closed = posted.some((m) => m.data?.chromaglassNdi === 'closed');
  pagePort.postMessage(frame(5));
  check('NDI page: when the app says the sender stopped, the port closes and the page is told "closed"; nothing more is sent',
    closed && ports[0].port2.closed && fetched.length === 3, `closed ${closed}, posts ${fetched.length}`);

  // On, but refused by the runtime (no NDI on this Mac): no port, so the page reads back nothing.
  const before = posted.length;
  vm.runInContext(probeSays('emit', 'ndi-state', JSON.stringify({ on: true, loaded: false, serving: false, error: 'NDI is not on this Mac' })).stdout, context);
  await tick();
  const openedOnMissing = posted.slice(before).some((m) => m.data?.chromaglassNdi === 'port');
  vm.runInContext(probeSays('emit', 'ndi-state', JSON.stringify({ on: true, loaded: true, serving: true })).stdout, context);
  await tick();
  const reopened = posted.slice(before).some((m) => m.data?.chromaglassNdi === 'port');
  check('NDI page: a switch on with no NDI on the Mac hands the page no port; on and loaded hands it a new one',
    !openedOnMissing && reopened && ports.length === 2, `on with none: ${openedOnMissing ? 'port' : 'none'}, then ${reopened ? 'port' : 'none'}`);

  // A page that reloads while the sender runs asks state() as it starts (src/lib/ndiOut.ts)
  // and must get a port again, as Electron's pageLoaded hands one: the bridge follows the
  // answer to state() as it follows "ndi-state".
  vm.runInContext(probeSays('emit', 'ndi-state', JSON.stringify({ on: false, loaded: true, serving: false })).stdout, context);
  await tick();
  answerState = { on: true, loaded: true, serving: true };
  const beforeAsk = posted.length;
  const st = await ndi.state();
  await tick();
  const handedOnAsk = posted.slice(beforeAsk).some((m) => m.data?.chromaglassNdi === 'port');
  check('NDI page: a page that asks state() while the sender runs is handed a port again (a reload)',
    st?.on === true && handedOnAsk && ports.length === 3 && asked.some((m) => m.name === 'ndi-state'),
    `state ${JSON.stringify(st)}, port ${handedOnAsk}, ports ${ports.length}`);
  resolveFetch = [];
}
