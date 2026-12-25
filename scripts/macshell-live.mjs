// The live stream and the recorder in the native Mac app (PLAN.md 13-native-5, 54n-3), for
// `npm run macshell`.
//
// What the owner needs from the native app before it takes the Electron app's download
// (Gate A) is that it streams and records as that one does. The page's side does not
// change: `src/lib/liveStream.ts` encodes with WebCodecs and hands packets to
// `__CHROMAGLASS_NATIVE__.live`; `useRecorder.ts` runs MediaRecorder on the plate. What
// is new is everything under the bridge: the packets leave the page as bytes through
// the app's own door (`cgframe://frame/live`), the app checks them and writes them down
// a pipe (LiveWire.swift, LiveHelper.swift), and a Node helper (Resources/live.mjs) runs
// the Electron app's RTMP client, `desktop/liveSession.js`, unchanged. The keys are in
// the login Keychain (LiveKeys.swift).
//
// Two parts, each judged from outside what it judges, at an RTMP server of this
// script's own (scripts/rtmpListener.mjs), which records every tag that arrives.
//
// THE CORE (anywhere Swift builds; CI's logic shard). The real bridge.js, as the app
// injects it, run in a stand-in page whose message handler and `fetch` are the probe's
// stdin, and the probe drives the real LiveHelper and live.mjs:
//
//   - the wire: a body of the page's four kinds is counted; one holding the app's own
//     control kind, a record cut short, an id longer than its record, or a kind nobody
//     wrote is refused whole;
//   - a stream of known packets (two outputs, a landscape on a key kept by name and a
//     portrait on a key the repository's app takes from the page, and audio) arrives at
//     the listener byte for byte, in order, each at its own timestamp, each output's
//     sequence header before its first frame, each at its own size; the key by name is
//     asked of the app once and never crosses the page;
//   - the keys: on Linux the store has no Keychain and says so in keys.js's words; on a
//     Mac they are set, listed (names only) and removed in the login Keychain, under a
//     check's own service;
//   - a body that smuggles a control record is refused and starts nothing; a packed
//     app refuses a key the page hands over;
//   - the helper killed mid-stream: the page is told the stream failed, and the next
//     start brings a new helper;
//   - the bridge's own queue, when the app stops taking bodies: the video waiting is let
//     go to the next keyframe and counted, and the audio and configurations are kept.
//
// THE APP (a Mac; part 3 of macshell). The real show page in the app's WKWebView, on the
// Mac's own web engine: the encoders probed (54n-3: a realtime WebKit encoder given no
// bitrate or frame rate outputs nothing and says nothing, WebKit bug 264894, so every
// one the page makes must come out with frames), a stream of the plate to a landscape
// and a portrait destination, both on keys kept in the Keychain, for `--live-seconds`
// (10 by default; 600 for the plan's ten minutes), with the drops and the sound's skew
// printed; and a take recorded by the page's own Record key, saved by the app, played
// back by the web engine and, where ffprobe is installed, read by it.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { startRtmpListener, summarize } from './rtmpListener.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One record of the wire: `[length u32 LE][kind][head][data]`. */
const rec = (kind, head, data) => {
  const h = Buffer.from(head);
  const d = Buffer.from(data);
  const b = Buffer.alloc(5 + h.length + d.length);
  b.writeUInt32LE(1 + h.length + d.length);
  b[4] = kind.charCodeAt(0);
  h.copy(b, 5);
  d.copy(b, 5 + h.length);
  return b;
};
const videoHead = (key, id, ms) => { const i = Buffer.from(id); const h = Buffer.alloc(2 + i.length + 8); h[0] = key ? 1 : 0; h[1] = i.length; i.copy(h, 2); h.writeDoubleLE(ms, 2 + i.length); return h; };

/** The probe's live mode, with its lines parsed as they come. */
function liveProbe(PROBE, root, extra = [], onEvent = null) {
  const child = spawn(PROBE, ['live', '--root', join(root, 'desktop'), ...extra], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = [];
  let buffer = '';
  const waiters = [];
  child.stdout.on('data', (d) => {
    buffer += d.toString();
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl); buffer = buffer.slice(nl + 1);
      const sp = line.indexOf(' ');
      let body = null;
      try { body = JSON.parse(line.slice(sp + 1)); } catch { /* a word alone */ }
      const got = { kind: sp < 0 ? line : line.slice(0, sp), body };
      lines.push(got);
      if (got.kind === 'event' && onEvent) onEvent(got.body);
      for (const w of waiters.splice(0)) w();
    }
  });
  const exited = new Promise((done) => child.once('exit', done));
  const say = (line) => { try { child.stdin.write(`${line}\n`); } catch { /* gone */ } };
  /** The next line of `kind` (and matching `test`) from `from` on, or null after `ms`. */
  const next = async (kind, test = () => true, ms = 15_000, from = 0) => {
    const end = Date.now() + ms;
    for (;;) {
      const hit = lines.slice(from).find((l) => l.kind === kind && test(l.body));
      if (hit) return hit.body;
      if (Date.now() > end) return null;
      await new Promise((r) => { waiters.push(r); setTimeout(r, 100); });
    }
  };
  let tags = 0;
  const ask = async (body) => {
    const tag = `t${++tags}`;
    say(`ask ${tag} ${JSON.stringify(body)}`);
    const a = await next('answer', (b) => b?.tag === tag, 20_000);
    if (!a) throw new Error(`no answer to ${JSON.stringify(body).slice(0, 80)}`);
    if (a.error) throw new Error(a.error);
    return a.value;
  };
  let medias = 0;
  const media = async (bytes) => {
    const n = ++medias;
    say(`media ${Buffer.from(bytes).toString('base64')}`);
    const seen = () => lines.filter((l) => l.kind === 'media').length >= n;
    const end = Date.now() + 15_000;
    while (!seen() && Date.now() < end) await new Promise((r) => { waiters.push(r); setTimeout(r, 100); });
    return lines.filter((l) => l.kind === 'media')[n - 1]?.body?.ok ?? null;
  };
  const counts = async () => { const from = lines.length; say('counts'); return next('counts', () => true, 5000, from); };
  const end = async () => { try { child.stdin.end(); } catch { /* gone */ } return Promise.race([exited, sleep(5000).then(() => { child.kill('SIGKILL'); return 'killed'; })]); };
  return { child, lines, say, next, ask, media, counts, end };
}

/** The bridge as the app injects it, in a stand-in page: `postMessage` and `fetch` are the caller's. */
function bridgePage(source, { postMessage, fetch }) {
  const window = { location: { hostname: 'localhost' }, webkit: { messageHandlers: { chromaglass: { postMessage } } } };
  const context = vm.createContext({ window, fetch });
  vm.runInContext(source, context, { filename: 'bridge.js (as injected)' });
  return { window, context, api: window.__CHROMAGLASS_NATIVE__ };
}

/** Every tag of one connection the listener recorded, with its kind as describeTag reads it. */
const tagsOf = (conn) => conn.tags.map((t) => ({ type: t.type, timestamp: t.timestamp, body: Buffer.from(t.body) }));
const endsWith = (body, data) => body.length >= data.length && Buffer.compare(body.subarray(body.length - data.length), data) === 0;

/*
  54n-3. A realtime video encoder in the Mac's web engine set up without a bitrate and a
  frame rate outputs nothing and reports nothing (WebKit bug 264894): the stream, a
  render, the TV feed or a take would be black without a word. Today every one of the
  page's encoders is given both; this is the list of them, read from the source, so a
  new one cannot arrive without being looked at. Each site is found by what makes an
  encoder (a VideoEncoder's configuration, a MediaRecorder, a peer connection that sends)
  and must meet its row's rule; a site in no row is red until it is given one. Part 3
  then proves the stream's own encoders put frames out in the real engine.
*/
/** Each call of `.configure(…)`, `VideoEncoder.isConfigSupported(…)` or `new MediaRecorder(…)` in `t`: what it is called on and its argument, read to the paren that closes it. */
function callsIn(t) {
  const out = [];
  for (const m of t.matchAll(/(?:([\w.]+)\.configure|(Video|Audio)Encoder\.isConfigSupported|new (MediaRecorder))\(/g)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const from = i;
    for (; i < t.length && depth > 0; i++) { if (t[i] === '(') depth++; else if (t[i] === ')') depth--; }
    out.push({ on: m[1] ?? (m[2] ? `${m[2]}Encoder` : 'MediaRecorder'), arg: t.slice(from, i - 1).trim(), at: t.slice(0, m.index).split('\n').length });
  }
  return out;
}
/** A call that sets up sound, not pictures: AudioEncoder's question, or a receiver made as an AudioEncoder or AudioDecoder in the file. */
const isSound = (t, c) => c.on === 'AudioEncoder' || new RegExp(`${c.on.replace(/\./g, '\\.')}\\s*=\\s*(?:\\w+\\s*=\\s*)?new Audio(?:En|De)coder\\(`).test(t);
/** Every picture call in the file meets `ok`, and there is at least one. */
const everyVideo = (t, ok) => { const v = callsIn(t).filter((c) => c.on !== 'MediaRecorder' && !isSound(t, c)); return v.length > 0 && v.every((c) => ok(c.arg)); };
const ENCODER_SITES = [
  { file: 'src/lib/liveRate.ts', what: 'the stream\'s configuration (liveVideoConfig)', rule: (t) => /export function liveVideoConfig[\s\S]{0,400}framerate: fps, bitrate/.test(t) },
  { file: 'src/lib/liveStream.ts', what: 'the stream\'s encoders and their probe, from liveVideoConfig only',
    rule: (t) => [...t.matchAll(/\b(cfg|o\.cfg)\b\s*[:=]\s*([A-Za-z]+)\(/g)].every((m) => m[2] === 'liveVideoConfig') && everyVideo(t, (a) => a === 'cfg' || a === 'o.cfg') },
  { file: 'src/lib/render.ts', what: 'a render\'s encoder (videoConfig)', rule: (t) => /function videoConfig[\s\S]{0,200}bitrate, framerate: fps/.test(t) && everyVideo(t, (a) => a.startsWith('videoConfig(')) },
  { file: 'src/app/loopRender.ts', what: 'a loop render\'s encoder', rule: (t) => /const cfg: VideoEncoderConfig = \{[\s\S]{0,200}bitrate: vb,[\s\S]{0,40}framerate: fps/.test(t) && everyVideo(t, (a) => a === 'cfg') },
  { file: 'src/hooks/useRecorder.ts', what: 'a take (MediaRecorder on the plate)', rule: (t) => { const r = callsIn(t).filter((c) => c.on === 'MediaRecorder'); return r.length > 0 && r.every((c) => /\.\.\.recorderBitrates\(/.test(c.arg)) && /captureStream\(fps\)/.test(t) && !/captureStream\(\)/.test(t) && (!/captureStream\(0\)/.test(t) || /new TakeFrames\(fps,/.test(t)); } },
  { file: 'src/lib/tvFeed.ts', what: 'the TV feed (WebRTC sender)', rule: (t) => /maxBitrate = TV_MAX_BITRATE/.test(t) && /maxFramerate = TV_FPS/.test(t) && /captureStream\(TV_FPS\)/.test(t) },
  { file: 'src/lib/songMap.ts', what: 'sound only (no video encoder)', rule: (t) => { const r = callsIn(t).filter((c) => c.on === 'MediaRecorder'); return r.length > 0 && r.every((c) => c.arg.startsWith('audioOnly')); } },
  { file: 'src/components/TvDisplay.tsx', what: 'a TV, receiving only', rule: (t) => !/addTrack|addTransceiver\([^)]*sendonly|captureStream/.test(t) },
];
function encoderSites(root) {
  const out = spawnSync('grep', ['-rlE', 'new VideoEncoder|VideoEncoder\\.isConfigSupported|new MediaRecorder|new RTCPeerConnection', join(root, 'src')], { encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean)
    .map((f) => f.slice(root.length + 1)).sort();
  return out;
}

export async function liveCore({ check, note, PROBE, root, bridgeSource, isMac }) {
  {
    const found = encoderSites(root);
    const unlisted = found.filter((f) => !ENCODER_SITES.some((s) => s.file === f));
    const gone = ENCODER_SITES.filter((s) => s.file !== 'src/lib/liveRate.ts' && !found.includes(s.file)).map((s) => s.file);
    const broken = ENCODER_SITES.filter((s) => { try { return !s.rule(readFileSync(join(root, s.file), 'utf8')); } catch { return true; } }).map((s) => `${s.file} (${s.what})`);
    check('54n-3: every video encoder the page makes is given a bitrate and a frame rate, and every encoder in src/ is on the list',
      found.length >= 6 && unlisted.length === 0 && gone.length === 0 && broken.length === 0,
      [unlisted.length && `not on the list: ${unlisted.join(', ')}`, gone.length && `listed but gone: ${gone.join(', ')}`, broken.length && `rule not met: ${broken.join('; ')}`].filter(Boolean).join('; ') || `${found.length} files: ${found.join(', ')}`);
  }

  // ── the wire ──
  {
    const id = 'wide';
    const v = rec('v', videoHead(true, id, 33.25), [0, 0, 0, 1, 0x65]);
    const a = rec('a', Buffer.alloc(8), [1, 2]);
    const V = rec('V', Buffer.concat([Buffer.from([id.length]), Buffer.from(id)]), [1, 0x64]);
    const A = rec('A', [0], [0x12, 0x10]);
    const J = rec('J', [], Buffer.from(JSON.stringify({ id: 1, op: 'start', body: {} })));
    const page = Buffer.concat([V, A, v, a]);
    const longId = Buffer.from(v); longId[6] = 200;
    const cases = [
      ['the page\'s four kinds', page, 4],
      ['a control record alone', J, null],
      ['a control record after the page\'s', Buffer.concat([page, J]), null],
      ['a record cut short', page.subarray(0, page.length - 1), null],
      ['an output id longer than its record', longId, null],
      ['a kind nobody wrote', rec('x', [], [1, 2, 3]), null],
      ['a length past the body', Buffer.concat([Buffer.from([0xff, 0xff, 0, 0]), Buffer.from('v')]), null],
    ];
    const input = cases.map(([, b]) => `wire ${b.toString('base64')}`).join('\n') + '\n';
    const said = spawnSync(PROBE, ['live', '--root', join(root, 'desktop')], { input, encoding: 'utf8', timeout: 30_000 }).stdout.split('\n')
      .filter((l) => l.startsWith('records ')).map((l) => JSON.parse(l.slice(8)).n);
    const wrong = cases.map(([name, , want], i) => [name, want, said[i]]).filter(([, want, got]) => got !== want).map(([name, , got]) => `${name}: ${got}`);
    check('the stream\'s wire: a body of the page\'s own records is counted, and one with the app\'s control record, a record cut short or past its end, or a kind nobody wrote is refused whole',
      said.length === cases.length && wrong.length === 0, wrong.length ? wrong.join('; ') : `${cases.length} bodies`);
  }

  // ── 13-native-9c: what the app's encoder is asked, and how it frames and lays over ──
  {
    const lines = [];
    const plans = [
      ['two outputs, the page\'s own', { outputs: [{ id: 'wide', width: 1280, height: 720, fit: 'cover', videoBitrate: 4_000_000 }, { id: 'tall', width: 720, height: 1280, fit: 'contain', videoBitrate: 2_500_000 }], fps: 30, keySeconds: 2, t0Ago: 1500 }, null],
      ['no outputs', { outputs: [], fps: 30 }, /one to four outputs/],
      ['five outputs', { outputs: [1, 2, 3, 4, 5].map((n) => ({ id: `o${n}`, width: 640, height: 360, videoBitrate: 1e6 })), fps: 30 }, /one to four outputs/],
      ['an odd width', { outputs: [{ id: 'odd', width: 641, height: 360, videoBitrate: 1e6 }], fps: 30 }, /picture size/],
      ['a size past 4096', { outputs: [{ id: 'huge', width: 8192, height: 4320, videoBitrate: 1e6 }], fps: 30 }, /picture size/],
      ['two outputs of one name', { outputs: [{ id: 'a', width: 640, height: 360, videoBitrate: 1e6 }, { id: 'a', width: 640, height: 360, videoBitrate: 1e6 }], fps: 30 }, /share the name/],
      ['a bitrate of 61 Mb/s', { outputs: [{ id: 'fast', width: 640, height: 360, videoBitrate: 61e6 }], fps: 30 }, /bitrate/],
      ['a fit nobody knows', { outputs: [{ id: 'f', width: 640, height: 360, fit: 'stretch', videoBitrate: 1e6 }], fps: 30 }, /fit/],
      ['240 frames a second', { outputs: [{ id: 'f', width: 640, height: 360, videoBitrate: 1e6 }], fps: 240 }, /frame rate/],
      ['a key every 20 s', { outputs: [{ id: 'f', width: 640, height: 360, videoBitrate: 1e6 }], fps: 30, keySeconds: 20 }, /key frame/],
      ['a clock started tomorrow', { outputs: [{ id: 'f', width: 640, height: 360, videoBitrate: 1e6 }], fps: 30, t0Ago: -5 }, /clock/],
    ];
    for (const [, body] of plans) lines.push(`plan ${JSON.stringify(body)}`);
    // The page's own crops: a 16:9 plate into each of the stream's shapes, and a square one.
    const crops = [[1920, 1080, 1080, 1920, 'cover'], [1920, 1080, 1080, 1920, 'contain'], [1920, 1080, 1280, 720, 'cover'], [1024, 1024, 1280, 720, 'cover'], [1024, 1024, 1280, 720, 'contain'], [3024, 1964, 720, 1280, 'cover']];
    for (const c of crops) lines.push(`crop ${c.join(' ')}`);
    const over = (layer, id, alpha, image) => { const i = Buffer.from(id); const b = Buffer.alloc(2 + i.length + 4 + image.length); b[0] = layer; b[1] = i.length; i.copy(b, 2); b.writeFloatLE(alpha, 2 + i.length); Buffer.from(image).copy(b, 6 + i.length); return b; };
    const overs = [
      ['a caption at full strength', over(0, 'wide', 1, [0x89, 0x50, 0x4e, 0x47]), { layer: 0, output: 'wide', alpha: 1, bytes: 4 }],
      ['a warning fading, the last picture kept', over(1, 'tall', 0.5, []), { layer: 1, output: 'tall', alpha: 0.5, bytes: 0 }],
      ['a stand-by cover', over(2, 'wide', 1, [0xff, 0xd8, 0xff]), { layer: 2, output: 'wide', alpha: 1, bytes: 3 }],
      ['a layer nobody drew', over(3, 'wide', 1, [1]), null],
      ['an alpha past one', over(0, 'wide', 1.5, [1]), null],
      ['a name longer than its body', Buffer.from([0, 40, 0x41]), null],
    ];
    for (const [, b] of overs) lines.push(`over ${b.toString('base64')}`);
    lines.push('countfields');
    const said = spawnSync(PROBE, ['live', '--root', join(root, 'desktop')], { input: lines.join('\n') + '\n', encoding: 'utf8', timeout: 30_000 }).stdout.split('\n');
    const of = (kind) => said.filter((l) => l.startsWith(`${kind} `)).map((l) => JSON.parse(l.slice(kind.length + 1)));
    const planSaid = of('plan');
    const planWrong = plans.map(([name, , want], i) => {
      const got = planSaid[i];
      if (!got) return `${name}: no answer`;
      if (want) return want.test(got.error ?? '') && got.plan === null ? null : `${name}: ${JSON.stringify(got)}`;
      const p = got.plan;
      // 30 fps: frame 7 is due just past 233.33 ms, frame 8 just short of 266.67 is still 7; the key bucket turns at 2 s.
      const right = got.error === null && p?.fps === 30 && p.keySeconds === 2 && p.t0Ago === 1500 && p.outputs.length === 2
        && p.outputs[0].fit === 'cover' && p.outputs[1].fit === 'contain' && p.outputs[1].width === 720 && p.outputs[1].bitrate === 2_500_000
        && JSON.stringify(p.due) === '[0,7,7]' && JSON.stringify(p.bucket) === '[0,1]';
      return right ? null : `${name}: ${JSON.stringify(got)}`;
    }).filter(Boolean);
    check('13-native-9c: the app\'s encoder takes the page\'s plan of outputs, frame rate, key interval and clock, and refuses each one out of its range with why',
      planSaid.length === plans.length && planWrong.length === 0, planWrong.join('; ') || `${plans.length} plans`);
    const { liveCrop } = await import('../src/lib/liveCrop.ts');
    const cropSaid = of('crop');
    const cropWrong = crops.map((c, i) => {
      const want = liveCrop(...c);
      const got = cropSaid[i];
      const keys = ['sx', 'sy', 'sw', 'sh', 'dx', 'dy', 'dw', 'dh'];
      // The app draws the plate by one transform: scale, then shift. It must land the crop's corner where the page's does.
      const placed = got && Math.abs(got.sx * got.scale + got.tx - want.dx) < 1e-6 && Math.abs(got.sy * got.scale + got.ty - want.dy) < 1e-6 && Math.abs(got.scale - want.dw / want.sw) < 1e-9;
      return got && keys.every((k) => Math.abs(got[k] - want[k]) < 1e-9) && placed ? null : `${c.join(' ')}: app ${JSON.stringify(got)}, page ${JSON.stringify(want)}`;
    }).filter(Boolean);
    check('13-native-9c: the app frames each output from the plate exactly as the page does, cover and contain (the page\'s liveCrop, number for number)',
      cropSaid.length === crops.length && cropWrong.length === 0, cropWrong.join('; ') || `${crops.length} crops`);
    const overSaid = of('over');
    const overWrong = overs.map(([name, , want], i) => {
      const got = overSaid[i];
      if (!want) return got?.refused === true ? null : `${name}: ${JSON.stringify(got)}`;
      return got && got.layer === want.layer && got.output === want.output && Math.abs(got.alpha - want.alpha) < 1e-6 && got.bytes === want.bytes ? null : `${name}: ${JSON.stringify(got)}`;
    }).filter(Boolean);
    check('13-native-9c: the page\'s caption, warning and stand-by layers reach the app\'s encoder by output, with their strength, and a layer, strength or name out of range is refused',
      overSaid.length === overs.length && overWrong.length === 0, overWrong.join('; ') || `${overs.length} layers`);
    // 13-native-9c-5: the count names the app writes are the names the page reads. A row the
    // app builds holds each count at its place plus one, so a name in the wrong place, a name
    // missing on either side or a count dropped on the way reads back as the wrong number.
    const { APP_VIDEO_COUNT_FIELDS, appVideoCounts } = await import('../src/lib/liveAppCounts.ts');
    const [fieldsSaid] = of('countfields');
    const pageFields = [...APP_VIDEO_COUNT_FIELDS];
    const read = fieldsSaid ? appVideoCounts({ outputs: [fieldsSaid.row] }, 'o1') : null;
    const fieldsWrong = [];
    if (!fieldsSaid) fieldsWrong.push('no countfields line');
    else {
      if (JSON.stringify(fieldsSaid.fields) !== JSON.stringify(pageFields)) fieldsWrong.push(`app ${JSON.stringify(fieldsSaid.fields)}, page ${JSON.stringify(pageFields)}`);
      const rowKeys = Object.keys(fieldsSaid.row).sort();
      const wantKeys = [...pageFields, 'id', 'config'].sort();
      if (JSON.stringify(rowKeys) !== JSON.stringify(wantKeys)) fieldsWrong.push(`row keys ${rowKeys.join(',')}`);
      for (const [i, f] of pageFields.entries()) if (read?.[f] !== i + 1) fieldsWrong.push(`${f} read ${read?.[f]}, wrote ${i + 1}`);
    }
    check('13-native-9c-5: the app\'s stream counts carry the names the page reads, each count read back as the number the app wrote',
      fieldsWrong.length === 0, fieldsWrong.join('; ') || `${pageFields.length} counts: ${pageFields.join(', ')}`);
  }

  // ── a stream of known packets, through the real bridge, helper and client ──
  const listener = await startRtmpListener();
  const pubs = new Map();
  listener.on('publish', (st) => { pubs.set(st.key, st); });
  // What the helper says reaches the page as the app speaks to it: `__cgNativeEmit` on
  // `live-event`, the door Bridge.emit writes for (its JavaScript is part 1's to prove).
  let page = null;
  const overPosts = [];
  const probe = liveProbe(PROBE, root, ['--key', 'named=check-named-key'], (payload) => {
    if (page) vm.runInContext(`window.__cgNativeEmit && window.__cgNativeEmit('live-event', ${JSON.stringify(payload)})`, page.context);
  });
  page = bridgePage(bridgeSource, {
    postMessage: (m) => (m?.name === 'live' ? probe.ask(m.body) : Promise.reject(new Error(`not live: ${m?.name}`))),
    fetch: (url, opts) => {
      if (url === 'cgframe://frame/live') return probe.media(opts.body).then(() => ({}));
      // The overlay door (13-native-9c), held until the check lets each one go, so it can see what waits behind one in flight.
      if (url === 'cgframe://frame/liveover') return new Promise((res) => { overPosts.push({ body: Buffer.from(opts.body), done: () => res({}) }); });
      return Promise.reject(new Error(`fetch ${url}`));
    },
  });
  const live = page.api?.live;
  try {
    check('the native bridge has a live stream, member for member Electron\'s', !!live && ['start', 'config', 'packet', 'stop', 'state', 'onEvent'].every((k) => typeof live[k] === 'function') && ['set', 'list', 'remove'].every((k) => typeof live.keys?.[k] === 'function'));
    if (!live) return;
    // 13-native-9c: the members only the native app has, for its own picture under the Metal plate.
    check('13-native-9c: the native bridge can ask the app for the stream\'s picture and lay the page\'s layers over it', ['video', 'videoStop', 'overlay'].every((k) => typeof live[k] === 'function'));
    if (typeof live.overlay === 'function') {
      /*
        The overlay line. One POST in flight; behind it, one waiting entry per layer and
        output. A strength alone (a caption fading) that replaces a waiting picture keeps
        that picture: the bug this was written against sent the app a strength for a
        caption it never had, so the caption never showed. A newer picture replaces an
        older one still waiting. The body is the core's LiveOverlay layout, read here by
        hand (the core's parse is the over lines above).
      */
      const read = (b) => { const n = b[1]; return { layer: b[0], id: b.subarray(2, 2 + n).toString(), alpha: Math.round(b.readFloatLE(2 + n) * 100) / 100, image: b.subarray(6 + n).toString() }; };
      const img = (t) => new TextEncoder().encode(t);
      const pump = async () => { const p = overPosts.shift(); p?.done(); await sleep(5); return p ? read(p.body) : null; };
      live.overlay({ layer: 'cover', output: 'landscape', alpha: 1, image: img('cover-1') });
      live.overlay({ layer: 'caption', output: 'landscape', alpha: 0.2, image: img('caption-1') });
      live.overlay({ layer: 'caption', output: 'landscape', alpha: 0.6 });
      live.overlay({ layer: 'caption', output: 'portrait', alpha: 0.5, image: img('tall-old') });
      live.overlay({ layer: 'caption', output: 'portrait', alpha: 0.7, image: img('tall-new') });
      const bad = [live.overlay({ layer: 'nope', output: 'landscape', alpha: 1 }), live.overlay({ layer: 'caption', output: '', alpha: 1 })];
      const got = [];
      for (let i = 0; i < 4; i++) got.push(await pump());
      const want = [
        { layer: 2, id: 'landscape', alpha: 1, image: 'cover-1' },
        { layer: 0, id: 'landscape', alpha: 0.6, image: 'caption-1' },
        { layer: 0, id: 'portrait', alpha: 0.7, image: 'tall-new' },
        null,
      ];
      check('13-native-9c: the bridge sends one overlay at a time; a strength alone keeps the picture waiting, a newer picture replaces an older, a bad layer or output is refused',
        JSON.stringify(got) === JSON.stringify(want) && bad.every((b) => b === false), JSON.stringify({ got, bad }));
      // videoStop drops what still waits: the next stream's frames start with no layer on.
      live.overlay({ layer: 'warning', output: 'landscape', alpha: 1, image: img('warn') });
      live.overlay({ layer: 'caption', output: 'landscape', alpha: 1, image: img('late') });
      const stopSaid = await live.videoStop().catch((e) => `threw ${e.message}`);
      const afterStop = [await pump(), await pump()];
      check('13-native-9c: stopping the app\'s picture drops the overlays still waiting', afterStop[0]?.image === 'warn' && afterStop[1] === null, JSON.stringify({ afterStop, stopSaid }));
      // So does stopping the whole stream (`live.stop`), which a show ends with when the
      // app's picture was never stopped on its own.
      live.overlay({ layer: 'cover', output: 'portrait', alpha: 1, image: img('cover-2') });
      live.overlay({ layer: 'caption', output: 'portrait', alpha: 1, image: img('late-2') });
      const stopAll = await live.stop().then(() => 'stopped', (e) => `threw ${e.message}`);
      const afterAll = [await pump(), await pump()];
      check('13-native-9c: stopping the stream drops the overlays still waiting', afterAll[0]?.image === 'cover-2' && afterAll[1] === null, JSON.stringify({ afterAll, stopAll }));
    }

    // The keys.
    let keyLine;
    {
      const set = await live.keys.set('check-key', 'kept-secret').then(() => 'kept', (e) => `refused: ${e.message}`);
      const names = await live.keys.list().catch((e) => `threw ${e.message}`);
      const removed = await live.keys.remove('check-key').catch(() => null);
      const after = await live.keys.list().catch(() => null);
      if (isMac) {
        const listed = Array.isArray(names) && names.some((k) => k.name === 'check-key' && typeof k.set === 'string') && !JSON.stringify(names).includes('kept-secret');
        keyLine = set === 'kept' && listed && removed === true && Array.isArray(after) && !after.some((k) => k.name === 'check-key');
        check('the keys are kept in the login Keychain: set, listed by name and date (never the key), removed', keyLine, JSON.stringify({ set, names, removed, after }));
      } else {
        keyLine = set === 'refused: this machine has no keychain to keep a stream key in' && Array.isArray(names) && names.length === 0 && removed === false;
        check('with no Keychain (Linux), the store says so in keys.js\'s words and keeps nothing', keyLine, JSON.stringify({ set, names, removed }));
      }
    }

    const meta = (width, height) => ({ width, height, fps: 30, videoBitrate: 1_000_000, audio: { codec: 'aac', sampleRate: 48000, channels: 2, bitrate: 128000 } });
    const events = [];
    const offEvents = live.onEvent((e) => events.push(e));
    const started = await live.start({
      outputs: [{ id: 'wide', meta: meta(640, 360) }, { id: 'tall', meta: meta(360, 640) }],
      destinations: [
        { name: 'wide', url: listener.url, keyName: 'named', output: 'wide' },
        { name: 'tall', url: listener.url, key: 'check-tall-key', output: 'tall' },
      ],
    }).catch((e) => ({ ok: false, error: e.message }));
    check('the page starts a stream through the app: both destinations live', started?.ok === true && started?.state?.destinations?.every((d) => d.phase === 'live'), started?.error ?? JSON.stringify(started?.state?.destinations?.map((d) => `${d.name} ${d.phase}`)));

    // Known packets: each holds its own index, so one out of place or lost is seen.
    const avcc = (w) => Buffer.from([1, 0x42, 0, 0x1e, 0xff, 0xe1, 0, 4, 0x67, 0x42, 0, w, 1, 0, 2, 0x68, 0xce]);
    const aacConfig = Buffer.from([0x11, 0x90]);
    const configs = await Promise.all([
      live.config({ output: 'wide', video: avcc(0x1e) }),
      live.config({ output: 'tall', video: avcc(0x1f) }),
      live.config({ audio: { codec: 'aac', description: aacConfig } }),
    ]);
    // Sent at the stream's own pace, as an encoder makes them: three seconds of stream
    // written in a moment would be three seconds behind the server's acknowledgements,
    // and the client rightly lets that video go to the next keyframe (desktop/live.js).
    const FRAMES = 90;
    const AUDIO = 140;
    const sent = { wide: [], tall: [], audio: [] };
    const began = Date.now();
    for (let i = 0; i < FRAMES; i++) {
      const ms = i * (1000 / 30);
      const wait = began + ms - Date.now();
      if (wait > 0) await sleep(wait);
      for (const output of ['wide', 'tall']) {
        const data = Buffer.from([0, 0, 0, 3, output === 'wide' ? 0x65 : 0x41, i, 0xa5]);
        sent[output].push({ ms: Math.round(ms), data, key: i % 30 === 0 });
        live.packet({ kind: 'video', output, timestampMs: ms, key: i % 30 === 0, data });
      }
      while (sent.audio.length < AUDIO && sent.audio.length * (1024000 / 48000) <= ms) {
        const k = sent.audio.length;
        const data = Buffer.from([0x21, k & 0xff, k >> 8, 0x5a]);
        sent.audio.push({ ms: Math.round(k * 1024000 / 48000), data });
        live.packet({ kind: 'audio', timestampMs: k * 1024000 / 48000, data });
      }
    }
    const wanted = (pub) => summarize(pub);
    const arrive = async () => {
      const end = Date.now() + 15_000;
      while (Date.now() < end) {
        const w = pubs.get('check-named-key'); const t = pubs.get('check-tall-key');
        if (w && t && wanted(w).video.frames >= FRAMES && wanted(t).video.frames >= FRAMES && wanted(w).audio.packets >= sent.audio.length) return;
        await sleep(100);
      }
    };
    await arrive();
    const state = await live.state().catch((e) => ({ error: e.message }));
    const stopped = await live.stop().catch((e) => ({ error: e.message }));
    await sleep(300);
    offEvents();

    const judgeOutput = (name, key, width, height) => {
      const pub = pubs.get(key);
      if (!pub) return { ok: false, why: `${name}: never published` };
      const tags = tagsOf(pub);
      const video = tags.filter((t) => t.type === 9);
      const header = video.findIndex((t) => t.body[1] === 0);
      const frames = video.filter((t) => t.body[1] === 1);
      const firstFrame = video.findIndex((t) => t.body[1] === 1);
      const wrongBytes = sent[name].filter((s, i) => !frames[i] || !endsWith(frames[i].body, s.data)).length;
      const wrongTime = sent[name].filter((s, i) => frames[i] && Math.abs(frames[i].timestamp - s.ms) > 1).length;
      const wrongKey = sent[name].filter((s, i) => frames[i] && (frames[i].body[0] === 0x17) !== s.key).length;
      const headerRight = header >= 0 && header < firstFrame && endsWith(video[header].body, avcc(name === 'wide' ? 0x1e : 0x1f));
      const sized = pub.meta?.width === width && pub.meta?.height === height;
      const ok = frames.length === FRAMES && wrongBytes === 0 && wrongTime === 0 && wrongKey === 0 && headerRight && sized;
      return { ok, pub, tags, why: `${name}: ${frames.length} of ${FRAMES} frames, ${wrongBytes} wrong in their bytes or place, ${wrongTime} at another time, ${wrongKey} keyed otherwise, header ${headerRight ? 'first' : 'missing or late'}, ${pub.meta?.width}x${pub.meta?.height}` };
    };
    const wide = judgeOutput('wide', 'check-named-key', 640, 360);
    const tall = judgeOutput('tall', 'check-tall-key', 360, 640);
    check('every packet the page made arrives at the server byte for byte, in order, at its own time and keyframe, each output\'s header before its first frame and at its own size',
      wide.ok && tall.ok && configs.every((c) => c === true), `${wide.why}; ${tall.why}; configs ${JSON.stringify(configs)}`);
    {
      const audio = wide.pub ? wide.tags.filter((t) => t.type === 8) : [];
      const head = audio.findIndex((t) => t.body[1] === 0);
      const packets = audio.filter((t) => t.body[1] === 1);
      const wrong = sent.audio.filter((s, i) => !packets[i] || !endsWith(packets[i].body, s.data) || Math.abs(packets[i].timestamp - s.ms) > 1).length;
      const tallAudio = tall.pub ? tall.tags.filter((t) => t.type === 8 && t.body[1] === 1).length : 0;
      check('the sound is one encode for every destination: each packet arrives at both, whole and at its time, its header first',
        head === 0 && endsWith(audio[0].body, aacConfig) && packets.length === sent.audio.length && wrong === 0 && tallAudio === sent.audio.length,
        `${packets.length} of ${sent.audio.length} at the landscape one (${wrong} wrong), ${tallAudio} at the portrait one, header ${head === 0 ? 'first' : head}`);
    }
    const keyAsks = probe.lines.filter((l) => l.kind === 'key');
    check('a key kept by name is asked of the app once, by the helper, and the page never holds it',
      keyAsks.length === 1 && keyAsks[0].body?.name === 'named' && pubs.get('check-named-key')?.key === 'check-named-key'
        // Everything that came back to the page: answers, states, events, and every line the probe printed but the key ask itself.
        && ![started, state, stopped, events, probe.lines.filter((l) => l.kind !== 'key').map((l) => l.body)].some((x) => JSON.stringify(x ?? null).includes('check-named-key')),
      `${keyAsks.length} asks (${keyAsks.map((l) => l.body?.name).join(', ')})`);
    const sentFrames = (n) => state?.destinations?.find((d) => d.name === n)?.videoFrames;
    check('the page reads the stream\'s health through the app, as from the Electron app, and its stop is answered by the stream closing',
      sentFrames('wide') === FRAMES && sentFrames('tall') === FRAMES && state?.bridgeDropped === 0 && stopped?.destinations?.every((d) => d.phase === 'closed') && events.some((e) => e?.event === 'closed') && events.filter((e) => e?.event === 'destination').length >= 2,
      `sent ${sentFrames('wide')} and ${sentFrames('tall')}, ${state?.bridgeDropped} let go by the bridge; after stop ${JSON.stringify(stopped?.destinations?.map((d) => d.phase))}; events ${events.map((e) => e?.event).join(', ')}`);

    // A body that smuggles the app's own control record starts nothing.
    {
      const before = pubs.size;
      const smuggled = rec('J', [], Buffer.from(JSON.stringify({ id: 99, op: 'start', body: { url: listener.url, key: 'smuggled-key' } })));
      const ok = await probe.media(smuggled);
      await sleep(1500);
      const c = await probe.counts();
      check('a body from the page holding the app\'s control record is refused and starts no stream', ok === false && c?.refused === 1 && pubs.size === before && !pubs.has('smuggled-key'), `taken ${ok}, ${c?.refused} refused, ${pubs.size - before} new publishes`);
    }

    // ── 13-native-9c: the app's own picture ──
    // Under the Metal plate the page's canvas is empty, so the app encodes the plate's
    // own surfaces and writes the stream's video records itself (SurfaceStreamer, through
    // LiveHelper.appMedia), while the page still encodes the sound. Here the probe builds
    // those records with the same LiveWire builders the streamer uses, paced as a 30 fps
    // encoder makes them, beside the page's sound through the real bridge: both must reach
    // the server as one stream, byte for byte and at their times, the header first.
    {
      const APP = 60;
      const appAvcc = avcc(0x20);
      const st = await live.start({ outputs: [{ id: 'app', meta: meta(640, 360) }], destinations: [{ name: 'app', url: listener.url, key: 'check-app-key', output: 'app' }] }).catch((e) => ({ ok: false, error: e.message }));
      const appSaid = async (line) => { const from = probe.lines.length; probe.say(line); return (await probe.next('app', () => true, 5000, from))?.ok ?? null; };
      const configured = await appSaid(`appconfig app ${appAvcc.toString('base64')}`);
      const soundConfigured = await live.config({ audio: { codec: 'aac', description: aacConfig } });
      const appSent = [];
      const soundSent = [];
      const oks = [];
      const t0 = Date.now();
      for (let i = 0; i < APP; i++) {
        const ms = i * (1000 / 30);
        const wait = t0 + ms - Date.now();
        if (wait > 0) await sleep(wait);
        const data = Buffer.from([0, 0, 0, 3, 0x25, i, 0xc3]);
        appSent.push({ ms: Math.round(ms), data, key: i % 30 === 0 });
        oks.push(await appSaid(`appvideo app ${i % 30 === 0 ? 1 : 0} ${ms} ${data.toString('base64')}`));
        while (soundSent.length * (1024000 / 48000) <= ms) {
          const k = soundSent.length;
          const d = Buffer.from([0x21, k & 0xff, 0x77]);
          soundSent.push({ ms: Math.round(k * 1024000 / 48000), data: d });
          live.packet({ kind: 'audio', timestampMs: k * 1024000 / 48000, data: d });
        }
      }
      const end = Date.now() + 15_000;
      while (Date.now() < end) { const p = pubs.get('check-app-key'); if (p && summarize(p).video.frames >= APP && summarize(p).audio.packets >= soundSent.length) break; await sleep(100); }
      const pub = pubs.get('check-app-key');
      const tags = pub ? tagsOf(pub) : [];
      const video = tags.filter((t) => t.type === 9);
      const header = video.findIndex((t) => t.body[1] === 0);
      const frames = video.filter((t) => t.body[1] === 1);
      const wrongBytes = appSent.filter((s, i) => !frames[i] || !endsWith(frames[i].body, s.data)).length;
      const wrongTime = appSent.filter((s, i) => frames[i] && Math.abs(frames[i].timestamp - s.ms) > 1).length;
      const wrongKey = appSent.filter((s, i) => frames[i] && (frames[i].body[0] === 0x17) !== s.key).length;
      const headerFirst = header >= 0 && header < video.findIndex((t) => t.body[1] === 1) && endsWith(video[header].body, appAvcc);
      const sound = tags.filter((t) => t.type === 8 && t.body[1] === 1);
      const soundWrong = soundSent.filter((s, i) => !sound[i] || !endsWith(sound[i].body, s.data) || Math.abs(sound[i].timestamp - s.ms) > 1).length;
      const taken = oks.filter((o) => o === true).length;
      check('13-native-9c: the app\'s own video records (as the surface encoder writes them) and the page\'s sound reach the server as one stream, byte for byte, at their times and keyframes, the app\'s header first',
        st?.ok === true && configured === true && soundConfigured === true && taken === APP && frames.length === APP && wrongBytes === 0 && wrongTime === 0 && wrongKey === 0 && headerFirst && sound.length === soundSent.length && soundWrong === 0,
        `start ${st?.ok ?? st?.error}, config ${configured}, ${taken} of ${APP} taken; ${frames.length} frames arrived, ${wrongBytes} wrong in their bytes or place, ${wrongTime} at another time, ${wrongKey} keyed otherwise, header ${headerFirst ? 'first' : 'missing or late'}; sound ${sound.length} of ${soundSent.length} (${soundWrong} wrong)`);

      // The app's door takes only the picture records: a body holding the app's control
      // record, or sound (which the page encodes, so two encodes would fight), is refused whole.
      const before = await probe.counts();
      const refusedBodies = [
        rec('J', [], Buffer.from(JSON.stringify({ id: 98, op: 'start', body: { url: listener.url, key: 'app-smuggled-key' } }))),
        rec('a', Buffer.alloc(8), [1, 2]),
        rec('A', [0], [0x12, 0x10]),
        Buffer.concat([rec('v', videoHead(true, 'app', 5000), [0, 0, 0, 1, 0x65]), rec('a', Buffer.alloc(8), [3])]),
      ];
      const refusedSaid = [];
      for (const b of refusedBodies) refusedSaid.push(await appSaid(`appmedia ${b.toString('base64')}`));
      const after = await probe.counts();
      const wireSaid = [];
      for (const b of [Buffer.concat([rec('V', Buffer.from([3, ...Buffer.from('app')]), [1]), rec('v', videoHead(false, 'app', 1), [9])]), ...refusedBodies]) {
        const from = probe.lines.length; probe.say(`appwire ${b.toString('base64')}`); const got = await probe.next('apprecords', () => true, 5000, from); wireSaid.push(got ? got.n : 'no answer');
      }
      check('13-native-9c: the app\'s door takes its own picture records only; a body with the control record or any sound is refused whole and counted, and starts nothing',
        refusedSaid.every((o) => o === false) && after?.appRefused - before?.appRefused === refusedBodies.length && after?.appBodies === before?.appBodies && !pubs.has('app-smuggled-key')
          && wireSaid[0] === 2 && wireSaid.slice(1).every((n) => n === null) && after?.appBodies === APP + 1,
        `taken ${JSON.stringify(refusedSaid)}, refused ${after?.appRefused - before?.appRefused} of ${refusedBodies.length}, app bodies ${after?.appBodies} (want ${APP + 1}), wire ${JSON.stringify(wireSaid)}`);
      await live.stop().catch(() => null);
      await sleep(300);
    }

    // The helper killed mid-stream.
    {
      const again = await live.start({ outputs: [{ id: 'wide', meta: meta(640, 360) }], destinations: [{ name: 'again', url: listener.url, key: 'check-again-key' }] }).catch((e) => ({ ok: false, error: e.message }));
      const c = await probe.counts();
      const from = probe.lines.length;
      if (c?.pid) process.kill(c.pid, 'SIGKILL');
      const failed = await probe.next('event', (b) => b?.event === 'failed', 8000, from);
      const after = await probe.counts();
      const third = await live.start({ outputs: [{ id: 'wide', meta: meta(640, 360) }], destinations: [{ name: 'third', url: listener.url, key: 'check-third-key' }] }).catch((e) => ({ ok: false, error: e.message }));
      const last = await probe.counts();
      await live.stop().catch(() => null);
      check('the stream\'s helper killed on air: the page is told the stream failed, and the next start brings a new helper',
        again?.ok === true && !!failed && /helper stopped/.test(String(failed.detail)) && after?.running === false && third?.ok === true && last?.started === 2 && last?.pid !== c?.pid,
        `first ${again?.ok}, told ${failed ? JSON.stringify(failed.detail) : 'nothing'}, running after ${after?.running}, next ${third?.ok ?? third?.error}, helpers ${last?.started}`);
    }
  } finally {
    await probe.end();
  }

  // A packed app takes no key from the page.
  {
    const packed = liveProbe(PROBE, root, ['--packed']);
    try {
      const said = await packed.ask({ op: 'start', req: { outputs: [{ id: 'wide', meta: {} }], destinations: [{ name: 'own', url: listener.url, key: 'page-typed-key' }] } }).then((v) => v, (e) => ({ error: e.message }));
      await sleep(500);
      check('a packed app refuses a key the page hands over itself: keys come from the Keychain only', said?.ok === false && /no stream key/.test(said?.error ?? '') && !pubs.has('page-typed-key'), JSON.stringify(said));
    } finally {
      await packed.end();
    }
  }
  await listener.close();

  // The bridge's own queue, with the app taking nothing.
  {
    let release = null;
    const bodies = [];
    const stalled = bridgePage(bridgeSource, {
      postMessage: async () => ({}),
      fetch: (url, opts) => { bodies.push(Buffer.from(opts.body)); return bodies.length === 1 ? new Promise((r) => { release = () => r({}); }) : Promise.resolve({}); },
    }).api.live;
    stalled.start({});
    const big = Buffer.alloc(1 << 20, 7);
    stalled.packet({ kind: 'video', output: 'wide', key: true, timestampMs: 0, data: Buffer.from([1]) }); // in flight, and held
    for (let i = 1; i <= 20; i++) {
      stalled.packet({ kind: 'video', output: 'wide', key: false, timestampMs: i * 33, data: big });
      stalled.packet({ kind: 'audio', timestampMs: i * 33, data: Buffer.from([i]) });
    }
    const configured = stalled.config({ output: 'wide', video: Buffer.from([1, 2]) });
    stalled.packet({ kind: 'video', output: 'wide', key: false, timestampMs: 700, data: Buffer.from([2]) }); // still waiting for a key: let go
    stalled.packet({ kind: 'video', output: 'wide', key: true, timestampMs: 733, data: Buffer.from([3]) }); // the key: taken
    release?.();
    await sleep(50);
    const kinds = (b) => { const out = []; for (let at = 0; at < b.length;) { const n = b.readUInt32LE(at); out.push(String.fromCharCode(b[at + 4]) + (b[at + 4] === 0x76 ? (b[at + 5] ? 'K' : '') : '')); at += 4 + n; } return out; };
    const second = bodies[1] ? kinds(bodies[1]) : [];
    const st = await stalled.state();
    const audioKept = second.filter((k) => k === 'a').length;
    check('the bridge\'s queue, with the app taking nothing: past its limit the video waiting is let go to the next keyframe and counted, the sound and the configurations kept',
      bodies.length === 2 && audioKept === 20 && second.includes('V') && second.filter((k) => k.startsWith('v')).join() === 'vK' && (await configured) === true && st?.bridgeDropped === 21,
      `next body: ${second.length} records (${audioKept} sound, video ${second.filter((k) => k.startsWith('v')).join(' ') || 'none'}, config ${second.includes('V')}); ${st?.bridgeDropped} let go of 21 (17 queued past the limit, 4 waiting for a key)`);
  }
  note('the stream through the real page and the Mac\'s web engine, and a recorded take, are part 3\'s (the app)');
}

// ── the app (part 3) ────────────────────────────────────────────────────────

/** The question run in the real show page in the app: the encoders, a stream, a take. */
export const liveQuestion = (url, seconds) => `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  for (let i = 0; i < 100 && !window.__cgLive; i++) await sleep(200);
  const live = window.__cgLive;
  const wire = window.webkit.messageHandlers.chromaglass;
  if (!live) return JSON.stringify({ error: 'no __cgLive on the page' });
  // The plate must be drawing before anything is recorded or streamed from it: a plate
  // nobody drew would be measured as a black stream. How far it got is judged first.
  for (let i = 0; i < 240; i++) { const d = window.chromaglassDebug && window.chromaglassDebug(); out.plateFrames = (d && d.webgpu && d.webgpu.paintedFrames) || 0; if (out.plateFrames > 60) break; await sleep(250); }

  // 54n-3: every encoder the page makes, made here the page's own way, must put frames out.
  // At the stream's own two sizes (the landscape and the portrait encode below).
  out.probes = await live.probe({ width: 1280, height: 720, fps: 30 }).catch((e) => [{ error: String(e) }]);
  out.probesTall = await live.probe({ width: 720, height: 1280, fps: 30 }).catch((e) => [{ error: String(e) }]);

  // A take, by the page's own Record key, as a performer presses it.
  const made = [];
  const createObjectURL = URL.createObjectURL;
  URL.createObjectURL = function (b) { const u = createObjectURL.call(URL, b); if (b instanceof Blob && /^video\\//.test(b.type)) made.push({ url: u, type: b.type, size: b.size }); return u; };
  const press = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', bubbles: true }));
  press();
  await sleep(5000);
  press();
  for (let i = 0; i < 50 && !made.length; i++) await sleep(200);
  URL.createObjectURL = createObjectURL;
  out.take = made[0] || null;
  if (out.take) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.src = out.take.url;
    out.take.loaded = await new Promise((done) => { v.onloadedmetadata = () => done(true); v.onerror = () => done('error ' + (v.error && v.error.code)); setTimeout(() => done('timeout'), 8000); });
    out.take.duration = v.duration; out.take.width = v.videoWidth; out.take.height = v.videoHeight;
    let shown = 0;
    if (v.requestVideoFrameCallback) { const f = () => { shown++; v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); }
    out.take.played = await v.play().then(() => true, (e) => String(e));
    await sleep(2000);
    out.take.shown = shown; out.take.at = v.currentTime;
    // What the take shows, read from the playing video: the lit plate's bars (macshell's
    // part 3, scripts/desktop.mjs), so a black or one-colour take cannot pass for one.
    try {
      const c = document.createElement('canvas'); c.width = 160; c.height = Math.max(1, Math.round(160 * (v.videoHeight || 90) / (v.videoWidth || 160)));
      const g = c.getContext('2d'); g.drawImage(v, 0, 0, c.width, c.height);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      let max = 0, lit = 0, sum = 0, sum2 = 0; const n = px.length / 4;
      for (let i = 0; i < px.length; i += 4) { const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; const hi = Math.max(px[i], px[i + 1], px[i + 2]); if (hi > max) max = hi; if (hi > 8) lit++; sum += y; sum2 += y * y; }
      out.take.look = { max, lit: lit / n, spread: Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2)) };
    } catch (e) { out.take.look = { error: String(e) }; }
    v.pause();
  }
  for (let i = 0; i < 25; i++) { out.saved = await wire.postMessage({ name: 'check-saved', body: null }); if (out.saved && out.saved.length) break; await sleep(200); }

  // The stream: both destinations on keys kept in the Keychain.
  try { await live.keys.set('check', 'native-check-key'); await live.keys.set('check-tall', 'native-check-tall'); out.keychain = 'kept'; } catch (e) { out.keychain = 'refused: ' + e.message; }
  out.names = (await live.keys.list().catch(() => [])).map((k) => k.name);
  try {
    out.started = await live.start({ destinations: [{ name: 'check', url: ${JSON.stringify(url)}, keyName: 'check' }, { name: 'tall', url: ${JSON.stringify(url)}, keyName: 'check-tall', orientation: 'portrait' }], width: 1280, height: 720, portrait: { width: 720, height: 1280 }, fps: 30 });
  } catch (e) { out.startError = e.message; }
  const t0 = performance.now();
  out.samples = [];
  while (performance.now() - t0 < ${Number(seconds) * 1000}) {
    await sleep(Math.min(30000, ${Number(seconds) * 1000}));
    const st = await live.state().catch(() => null);
    const d = st && st.transport && st.transport.destinations || [];
    out.samples.push({ s: Math.round((performance.now() - t0) / 1000), frames: st && st.frames, skipped: st && st.skipped, dests: d.map((x) => ({ name: x.name, phase: x.phase, kbps: x.kbps, videoFrames: x.videoFrames, videoDropped: x.videoDropped, dropRuns: x.dropRuns, reconnects: x.reconnects, avSkewSeconds: x.avSkewSeconds, secondsBehind: x.secondsBehind })) });
  }
  out.stopped = await live.stop().catch((e) => ({ error: e.message }));
  out.removed = (await live.keys.remove('check').catch(() => null)) && (await live.keys.remove('check-tall').catch(() => null));
  out.app = await wire.postMessage({ name: 'check-live', body: null }).catch((e) => ({ error: String(e) }));
  return JSON.stringify(out);
`;

/**
 * Part 3's stream and take: a listener of this script's, the question asked in the app
 * (`ask`, macshell.mjs's), and the lines judged. `seconds` is how long the stream runs.
 */
export async function liveInTheApp({ ask, check, note, seconds }) {
  const listener = await startRtmpListener();
  const pubs = new Map();
  listener.on('publish', (st) => { pubs.set(st.key, st); });
  let got;
  try {
    got = await ask(liveQuestion(listener.url, seconds), { offline: true, keep: true, timeoutMs: 180_000 + seconds * 1000 });
  } finally {
    await listener.close();
  }
  const a = got?.answer;
  check('the stream and the take: the app opens the show, the plate draws, and the app answers', got?.code === 0 && !!a && !a.error && a.plateFrames > 60, a?.error ?? (a ? `${a.plateFrames} frames drawn before the stream and the take` : `exit ${got?.code}; the app said: ${got?.said}`));
  if (!a || a.error || !(a.plateFrames > 60)) { got?.cleanup?.(); return; }

  // 54n-3.
  // The stream's own configurations must each be supported and put frames out: the
  // default hint (what the stream runs on unless it is too slow, chooseAcceleration) at
  // both sizes, and the hint the stream itself chose. Another hint may be unsupported on
  // this Mac; one that is supported and says nothing is the bug.
  const said = (p) => `${p.acceleration}${p.source === 'buffer' ? ' on buffer frames' : ''}: ${p.supported === false ? 'unsupported' : p.msAFrame == null ? `no frame out${p.error ? ` (${p.error})` : ''}` : `${p.msAFrame.toFixed(1)} ms a frame`}`;
  const both = [...(a.probes ?? []).map((p) => ({ ...p, size: 'landscape' })), ...(a.probesTall ?? []).map((p) => ({ ...p, size: 'portrait' }))];
  const silent = both.filter((p) => p.supported !== false && !(p.msAFrame > 0));
  const chosen = a.stopped?.acceleration ?? 'no-preference';
  const own = both.filter((p) => p.source !== 'buffer' && (p.acceleration === 'no-preference' || p.acceleration === chosen));
  check('54n-3: every encoder the page makes puts frames out in the Mac\'s web engine, the stream\'s own at both its sizes (one set up there without a rate and frame rate says nothing and makes nothing)',
    both.length >= 6 && own.length >= 2 && own.every((p) => p.supported !== false && p.msAFrame > 0) && silent.length === 0,
    `stream chose ${chosen}; ${both.map((p) => `${p.size} ${said(p)}`).join('; ')}`);

  // The take.
  const t = a.take;
  const saved = (a.saved ?? []).find((s) => s.path && /\.(mp4|webm|mov)$/.test(s.path) && s.bytes > 0);
  const look = t?.look ?? {};
  check('a take recorded by the page\'s own Record key is saved by the app and plays in its web engine, showing the lit plate (brightest over 64, over half lit, not flat)',
    !!t && t.size > 100_000 && t.loaded === true && t.duration > 3 && t.width > 0 && t.played === true && t.shown > 10 && t.at > 1 && !!saved && saved.bytes === t.size
    && look.max > 64 && look.lit > 0.5 && look.spread > 4,
    t ? `${t.type}, ${(t.size / 1e6).toFixed(2)} MB; a frame playing: brightest ${look.max}, ${((look.lit ?? 0) * 100).toFixed(0)}% lit, luma spread ${Number(look.spread).toFixed(1)}${look.error ? ` (${look.error})` : ''}; ${Number(t.duration).toFixed(1)} s at ${t.width}x${t.height}; loaded ${t.loaded}, played ${t.played}: ${t.shown} frames shown in 2 s, at ${Number(t.at).toFixed(1)} s; saved ${saved ? `${saved.path.split('/').pop()} (${saved.bytes} bytes)` : JSON.stringify(a.saved)}` : 'no take was made');
  const hasFfmpeg = spawnSync('ffprobe', ['-version'], { stdio: 'ignore' }).status === 0 && spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
  check('ffmpeg and ffprobe are installed (the take and the stream are read with them, as a player would)', hasFfmpeg);
  if (hasFfmpeg) {
    const there = !!saved && existsSync(saved.path);
    const p = there ? spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,nb_read_frames:format=duration', '-of', 'json', saved.path], { encoding: 'utf8', timeout: 60_000 }) : null;
    let info = null;
    try { info = JSON.parse(p?.stdout ?? ''); } catch { /* judged below */ }
    const s = info?.streams?.[0];
    const frames = Number(s?.nb_read_frames ?? 0);
    const duration = Number(info?.format?.duration ?? 0);
    // Every frame decodes, and there are the frames a take of that length holds: at least
    // four in five of thirty a second (the recorder takes the canvas as it is drawn).
    check('the saved take is on disk and a whole video to ffprobe: every frame decodes, about thirty a second',
      there && p.status === 0 && !p.stderr.trim() && s?.width > 0 && duration > 3 && frames >= 0.8 * duration * 30,
      !there ? `no file at ${saved?.path ?? 'the path the app gave'}` : s ? `${s.codec_name} ${s.width}x${s.height}, ${frames} frames in ${duration.toFixed(1)} s${p.stderr.trim() ? `; ${p.stderr.trim().split('\n')[0]}` : ''}` : (p.stderr.trim().split('\n')[0] || 'no video stream'));
  }
  got.cleanup?.();

  // The stream.
  const sum = (key) => (pubs.get(key) ? summarize(pubs.get(key)) : null);
  const wide = sum('native-check-key');
  const tall = sum('native-check-tall');
  const dest = (name) => a.stopped?.transport?.destinations?.find((d) => d.name === name) ?? null;
  const fps = 30;
  // Half the frames the rate asks for, as scripts/desktop.mjs's line asks of the Electron
  // app: two encodes at once on a cold start. What arrived must be all the client sent.
  const want = Math.floor(seconds * fps / 2);
  // The sound is one encode for both: nine tenths of what the slowest rate the page makes
  // gives (AAC at 44.1 kHz, 43 packets a second; 48 kHz is 46.9, Opus 50), at each one.
  const sound = Math.floor(0.9 * seconds * 43);
  const ok = a.keychain === 'kept' && a.names?.includes('check') && a.removed === true && !a.startError
    && !!wide && wide.video.header && wide.video.frames >= want && wide.meta?.width === 1280 && wide.meta?.height === 720 && wide.video.frames === dest('check')?.videoFrames
    && !!tall && tall.video.header && tall.video.frames >= want && tall.meta?.width === 720 && tall.meta?.height === 1280 && tall.video.frames === dest('tall')?.videoFrames
    && wide.audio.packets >= sound && tall?.audio.packets >= sound && a.app?.helper?.refused === 0 && a.app?.helper?.bodies > 0;
  const rate = (s) => (s ? `${s.video.frames} frames (${s.video.keyframes} key, ${(s.video.frames / seconds).toFixed(1)} a second), ${s.audio.packets} sound packets (${s.audio.codec})` : 'never published');
  check(`the native app streams the plate for ${seconds} s to a landscape and a portrait destination, on keys kept in the Keychain, everything the client sent arriving`, ok,
    a.startError ?? `landscape ${rate(wide)}, ${dest('check')?.videoDropped ?? '?'} dropped; portrait ${tall?.meta?.width}x${tall?.meta?.height} ${rate(tall)}, ${dest('tall')?.videoDropped ?? '?'} dropped; page took ${a.stopped?.frames ?? '?'} frames, skipped ${a.stopped?.skipped ?? '?'}; key ${a.keychain} ${JSON.stringify(a.names)}, removed ${a.removed}; app: ${JSON.stringify(a.app?.helper)}`);

  // What the stream shows: a frame from the middle of each, as a player decodes it from the
  // .flv the server kept, held to the lit plate's bars. Frames that arrive black pass every
  // count above.
  if (hasFfmpeg) {
    const dir = mkdtempSync(join(tmpdir(), 'cg-native-live-'));
    try {
      const looks = ['native-check-key', 'native-check-tall'].map((key) => {
        const pub = pubs.get(key);
        if (!pub) return { key, error: 'never published' };
        const flv = join(dir, `${key}.flv`);
        writeFileSync(flv, listener.toFlv(pub));
        const g = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(Math.max(1, seconds / 2)), '-i', flv, '-frames:v', '1', '-vf', 'scale=160:90,format=rgb24', '-f', 'rawvideo', '-'], { timeout: 60_000, maxBuffer: 1 << 22 });
        const px = g.stdout ?? Buffer.alloc(0);
        if (g.status !== 0 || px.length !== 160 * 90 * 3) return { key, error: String(g.stderr).trim().split('\n')[0] || `${px.length} bytes` };
        let max = 0, lit = 0, sum = 0, sum2 = 0;
        for (let i = 0; i < px.length; i += 3) { const hi = Math.max(px[i], px[i + 1], px[i + 2]); const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; if (hi > max) max = hi; if (hi > 8) lit++; sum += y; sum2 += y * y; }
        const n = px.length / 3;
        return { key, max, lit: lit / n, spread: Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2)) };
      });
      check('what the stream shows, decoded from what the server kept: the lit plate at both destinations (brightest over 64, over half lit, not flat)',
        looks.every((l) => !l.error && l.max > 64 && l.lit > 0.5 && l.spread > 4),
        looks.map((l) => (l.error ? `${l.key}: ${l.error}` : `${l.key}: brightest ${l.max}, ${(l.lit * 100).toFixed(0)}% lit, spread ${l.spread.toFixed(1)}`)).join('; '));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  // The sound against the picture, by the client's own reading (desktop/live.js), at every
  // sample: within a quarter second, which is where a viewer starts to see the lips go.
  const skews = (a.samples ?? []).flatMap((x) => x.dests.map((d) => d.avSkewSeconds)).filter((v) => typeof v === 'number');
  check('the sound stays with the picture through the stream: every reading of the skew within a quarter second',
    skews.length > 0 && skews.every((v) => Math.abs(v) <= 0.25), skews.length ? `${skews.length} readings, the widest ${Math.max(...skews.map(Math.abs)).toFixed(3)} s` : 'no reading of the skew');
  for (const s of a.samples ?? []) note(`at ${s.s} s: page ${s.frames} taken, ${s.skipped} skipped; ${s.dests.map((d) => `${d.name} ${d.phase} ${d.kbps} kb/s, ${d.videoFrames} sent, ${d.videoDropped} dropped in ${d.dropRuns} runs, skew ${d.avSkewSeconds ?? '?'} s, ${d.secondsBehind} s behind, ${d.reconnects} reconnects`).join('; ')}`);
}
