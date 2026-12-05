#!/usr/bin/env node
/**
 * A recorded take has a length (PLAN 13-native-5, src/lib/webmDuration.ts).
 *
 *   npm run takeduration                 # node: made WebMs with known answers, and the recorder's wiring
 *   npm run takeduration -- --browser    # Chromium: a real MediaRecorder take, before and after
 *
 * What was reported: the native Mac app's take (the Record button, 2026-12-04 on
 * the Air) played and was lit, and `video.duration` and ffprobe's
 * `format.duration` both read 0, because MediaRecorder's WebM carries no Duration.
 *
 * The node half builds WebMs the way MediaRecorder writes them (an unknown-size
 * Segment, an Info with no Duration, unknown-size Clusters, video in
 * SimpleBlocks and audio in BlockGroups, as Chromium's take has them) with block
 * times chosen so the answer is known before the code runs: 91 video frames
 * 33 ticks apart end at 3003, 150 audio frames 20 apart end at 3000, so the take
 * is 3.003 s, and not the 3.4 s the wall clock is handed. Then the cases where
 * the file must be left as it is, because writing a Duration would break a byte
 * position or because the file already knows its length. It also reads the hook:
 * a fixed module that the recorder does not call has fixed nothing.
 *
 * The browser half is the bug itself: Chromium records a canvas and a tone for
 * three seconds; the take as MediaRecorder wrote it reads Infinity in Chromium's
 * own player (and N/A in ffprobe, where ffprobe is installed), and the same take
 * through withTakeDuration reads about three seconds in both, with every frame
 * still there. No GPU: a 2D canvas.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  readWebmHead, BlockClock, WebmWalkError, headWithDuration, withTakeDuration, HEAD_BYTES,
} from '../src/lib/webmDuration.ts';
import { WEBM_IDS as ID, vint } from '../src/lib/muxWebm.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

// ── A WebM as MediaRecorder writes it, built byte by byte ──
const idB = (id) => { const o = []; for (let v = id; v > 0; v = Math.floor(v / 256)) o.unshift(v & 0xff); return o; };
const UNKNOWN = [0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
const el = (id, body) => [...idB(id), ...vint(body.length), ...body];
const uintB = (n, w = 1) => { const o = []; for (let i = w - 1; i >= 0; i--) o.push(Math.floor(n / 256 ** i) % 256); return o; };
const strB = (s) => Array.from(s, (c) => c.charCodeAt(0));
const f32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, v); return [...b]; };
const f64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v); return [...b]; };

function makeTake({ segmentKnown = false, seekHead = false, duration = null, scale = 1_000_000, blocks = true, stall = false, stray = false, unknownTag = false } = {}) {
  const ebml = el(ID.EBML, [...el(ID.EBMLVersion, [1]), ...el(ID.DocType, strB('webm')), ...el(ID.DocTypeVersion, [4])]);
  const infoBody = [...el(ID.TimestampScale, uintB(scale, 3)), ...el(ID.MuxingApp, strB('Chrome')), ...el(ID.WritingApp, strB('Chrome'))];
  if (duration) infoBody.push(...el(ID.Duration, duration.width === 4 ? f32(duration.value) : f64(duration.value)));
  const info = el(ID.Info, infoBody);
  const tracks = el(ID.Tracks, [
    ...el(ID.TrackEntry, [...el(ID.TrackNumber, [1]), ...el(ID.TrackType, [1]), ...el(ID.CodecID, strB('V_VP9'))]),
    ...el(ID.TrackEntry, [...el(ID.TrackNumber, [2]), ...el(ID.TrackType, [2]), ...el(ID.CodecID, strB('A_OPUS'))]),
  ]);
  // Frames: video every 33 ticks (0..2970), audio every 20 (0..2980), in time order, in clusters of 1000 ticks.
  const frames = [];
  if (stall) {
    // A plate that held still for a second before its last frame: captureStream sent nothing in between.
    for (let i = 0; i <= 59; i++) frames.push({ t: i * 33, track: 1, size: 300 });
    frames.push({ t: 2947, track: 1, size: 300 });
  } else if (blocks) {
    for (let i = 0; i <= 90; i++) frames.push({ t: i * 33, track: 1, size: 300 + (i * 37) % 900 });
    for (let i = 0; i < 150; i++) frames.push({ t: i * 20, track: 2, size: 80 });
  }
  frames.sort((a, b) => a.t - b.t || a.track - b.track);
  const clusters = [];
  for (let c = 0; c * 1000 <= 3000; c++) {
    const inside = frames.filter((f) => Math.floor(f.t / 1000) === c);
    if (!inside.length) continue;
    const body = [...el(ID.Timestamp, uintB(c * 1000, 2))];
    if (c === 1 && stray) body.push(0x00); // one byte that is not an element, inside the second cluster
    if (c === 1 && unknownTag) body.push(0xec, ...UNKNOWN); // a Void of unknown size: nothing can step over it
    for (const f of inside) {
      const rel = f.t - c * 1000;
      const block = [0x80 | f.track, (rel >> 8) & 0xff, rel & 0xff, f.track === 1 ? 0x80 : 0x00, ...new Array(f.size).fill(f.track * 17)];
      // Chromium writes the audio in BlockGroups (a Block, 0xa1, inside 0xa0) and the video as SimpleBlocks.
      body.push(...(f.track === 1 ? el(ID.SimpleBlock, block) : el(0xa0, el(0xa1, block))));
    }
    clusters.push(...idB(ID.Cluster), ...UNKNOWN, ...body);
  }
  const seek = seekHead ? el(ID.SeekHead, el(ID.Seek, [...el(ID.SeekID, idB(ID.Info)), ...el(ID.SeekPosition, uintB(20, 2))])) : [];
  const segBody = [...seek, ...info, ...tracks, ...clusters];
  const seg = [...idB(ID.Segment), ...(segmentKnown ? vint(segBody.length, 8) : UNKNOWN), ...segBody];
  return new Uint8Array([...ebml, ...seg]);
}
const webm = (bytes) => new Blob([bytes], { type: 'video/webm' });
const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());

// ── The known answers ──
{
  const take = makeTake();
  const head = readWebmHead(take);
  check('a take as MediaRecorder writes it: an Info with no Duration and a Segment of unknown size (the bug, as built)',
    head !== null && head.duration === null && head.segmentSize.value === null && head.scale === 1_000_000);

  const r = await withTakeDuration(webm(take), 3.4);
  const out = await bytesOf(r.blob);
  const after = readWebmHead(out);
  check('its length is read from its own blocks: 3.003 s (the last video frame at 2970 ticks and its 33-tick gap), not the 3.4 s of the wall clock',
    r.how === 'measured' && Math.abs(r.seconds - 3.003) < 1e-9, `${r.how}, ${r.seconds} s`);
  check('the file now says so: a 64-bit Duration of 3003 ticks in the Info', after?.duration?.width === 8 && after.duration.value === 3003, JSON.stringify(after?.duration));
  check('the Info grew by eleven bytes and nothing else moved: every byte after it is the old file\'s',
    out.length === take.length + 11 && Buffer.compare(Buffer.from(out.subarray(after.info.end)), Buffer.from(take.subarray(head.info.end))) === 0
    && Buffer.compare(Buffer.from(out.subarray(0, head.info.end)), Buffer.from(take.subarray(0, head.info.end))) !== 0);
  check('the new file walks to the same end: its blocks are where they were', (() => { const c = new BlockClock(); c.feed(out); return c.endTicks() === 3003 && c.blocks === 241; })());

  const ends = [1, 3, 7, 64, 4096].map((n) => { const c = new BlockClock(); for (let i = 0; i < take.length; i += n) c.feed(take.subarray(i, i + n)); return `${c.endTicks()}/${c.blocks}`; });
  check('the walk gives the same end whatever slices the file comes in (1, 3, 7, 64 and 4096 bytes)', ends.every((e) => e === '3003/241'), ends.join(' '));

  const known = makeTake({ segmentKnown: true });
  const kh = readWebmHead(known);
  const kOut = await bytesOf((await withTakeDuration(webm(known), 3.4)).blob);
  check('a Segment whose size is known grows by the same eleven bytes', readWebmHead(kOut)?.segmentSize.value === kh.segmentSize.value + 11);

  const tenth = await withTakeDuration(webm(makeTake({ scale: 100_000 })), 3.4);
  check('the ticks are the file\'s own: at a tenth of a millisecond a tick the same blocks are 0.3003 s', Math.abs(tenth.seconds - 0.3003) < 1e-9, `${tenth.seconds} s`);
}

// ── Left as it was, and why ──
{
  const sk = makeTake({ seekHead: true });
  const r = await withTakeDuration(webm(sk), 3.4);
  check('a file with a SeekHead and no Duration is left as it was (an insert would move what it points at)', r.how === 'left' && r.blob.size === sk.length);

  const has = makeTake({ duration: { width: 8, value: 2500 } });
  const k = await withTakeDuration(webm(has), 3.4);
  check('a file that already has a length keeps it', k.how === 'kept' && k.seconds === 2.5 && k.blob.size === has.length);

  const zero = makeTake({ duration: { width: 4, value: 0 } });
  const z = await withTakeDuration(webm(zero), 3.4);
  const zOut = await bytesOf(z.blob);
  check('a Duration of 0 (what the native app\'s player read) is written over in place, at its own four bytes',
    z.how === 'measured' && zOut.length === zero.length && readWebmHead(zOut)?.duration?.value === 3003);

  const none = await withTakeDuration(webm(makeTake({ blocks: false })), 3.4);
  check('a file with no blocks at all falls back to the wall clock', none.how === 'clock' && Math.abs(none.seconds - 3.4) < 1e-9, `${none.how} ${none.seconds}`);

  // A real WebM labelled MP4: only the type can turn it away, so this line holds the type's gate.
  const mp4 = new Blob([makeTake()], { type: 'video/mp4' });
  check('an MP4 take passes through untouched (the type decides, not the bytes)', (await withTakeDuration(mp4, 3.4)).blob === mp4);

  const st = await withTakeDuration(webm(makeTake({ stray: true })), 3.4);
  check('a take with a byte the walk cannot read is left as it came, not given the length of the part before it', st.how === 'left' && st.seconds === 3.4, `${st.how} ${st.seconds}`);
  const uk = await withTakeDuration(webm(makeTake({ unknownTag: true })), 3.4);
  check('so is one with an element of unknown size the walk cannot step over', uk.how === 'left', uk.how);
  const sl = makeTake({ stray: true });
  let threw = 0;
  for (const n of [1, 5, 4096]) { const c = new BlockClock(); try { for (let i = 0; i < sl.length; i += n) c.feed(sl.subarray(i, i + n)); c.finish(); } catch (e) { if (e instanceof WebmWalkError) threw++; } }
  check('and the walk says so in any slicing (1, 5 and 4096 bytes)', threw === 3, `${threw} of 3`);

  const stall = await withTakeDuration(webm(makeTake({ stall: true })), 3.4);
  check('a plate that held still before its last frame does not add the stall: the last frame lasts the usual 33 ticks (2.980 s, not 3.947)',
    stall.how === 'measured' && Math.abs(stall.seconds - 2.98) < 1e-9, `${stall.seconds} s`);
  check('headWithDuration refuses a length of 0 or less', headWithDuration(makeTake(), readWebmHead(makeTake()), 0) === null);
}

// ── The recorder calls it, before the file is saved or shown ──
{
  const hook = fs.readFileSync('src/hooks/useRecorder.ts', 'utf8');
  const call = hook.indexOf('withTakeDuration(');
  const after = hook.slice(call);
  const handler = after.slice(after.indexOf('.then('));
  check('useRecorder writes the length before it downloads the take and before Last take shows it',
    call > 0 && after.indexOf('a.click()') > 0 && after.indexOf('setLastTake(') > 0 && !/a\.click\(\)/.test(hook.slice(hook.indexOf('rec.onstop'), call)));
  // And what it saves and shows is the file the call gave back, not the one MediaRecorder made:
  // a recorder that wrote the length and then downloaded `raw` would have fixed nothing.
  check('the take it downloads and shows is the one with the length: the .then\'s blob, and the raw take only in the .catch',
    /\.then\(\(\{ blob, seconds: fileSec \}\)/.test(handler) && /URL\.createObjectURL\(blob\)/.test(handler) && /setLastTake\(\{\s*blob,/.test(handler)
    && !/\braw\b/.test(handler) && /\.catch\(\(\) => \(\{ blob: raw/.test(after));
}

// ── The bug itself, in Chromium ──
if (process.argv.includes('--browser')) {
  const { chromium } = await import('playwright');
  const { launchChromium } = await import('./chromium.mjs');
  const browser = await launchChromium(chromium, { headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<canvas id=c width=320 height=180></canvas>');
    const record = (mime) => page.evaluate(async (mime) => {
      if (!MediaRecorder.isTypeSupported(mime)) return null;
      const c = document.getElementById('c'); const g = c.getContext('2d');
      let f = 0; const paint = setInterval(() => { g.fillStyle = `hsl(${(f++ * 7) % 360},80%,50%)`; g.fillRect(0, 0, 320, 180); }, 33);
      const ac = new AudioContext(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination(); o.connect(d); o.start();
      const s = c.captureStream(30); s.addTrack(d.stream.getAudioTracks()[0]);
      const r = new MediaRecorder(s, { mimeType: mime }); const chunks = [];
      r.ondataavailable = (e) => chunks.push(e.data); r.start(1000);
      await new Promise((res) => setTimeout(res, 3000)); r.stop(); await new Promise((res) => { r.onstop = res; });
      clearInterval(paint); o.stop(); await ac.close();
      return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
    }, mime);
    const played = (bytes, type) => page.evaluate(async ({ bytes, type }) => {
      const v = document.createElement('video'); v.muted = true;
      v.src = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
      await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('no metadata')); });
      return v.duration;
    }, { bytes: Array.from(bytes), type });
    const probe = (bytes, ext) => {
      try {
        const f = path.join(os.tmpdir(), `takeduration-${process.pid}.${ext}`);
        fs.writeFileSync(f, bytes);
        const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).trim();
        const frames = execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f], { encoding: 'utf8' }).trim();
        fs.rmSync(f);
        return { dur, frames: Number(frames) };
      } catch (e) {
        if (e && e.code === 'ENOENT') return null; // no ffprobe here (CI's browser shard has none)
        throw e; // ffprobe could not read the file: that is a failure, not a skip
      }
    };

    const raw = await record('video/webm;codecs=vp9,opus');
    check('Chromium records a VP9 and Opus WebM take', raw && raw.length > 1000, raw ? `${raw.length} bytes` : 'not supported');
    if (raw) {
      const rawBytes = new Uint8Array(raw);
      const before = await played(rawBytes, 'video/webm');
      const fixed = await withTakeDuration(webm(rawBytes), 3);
      const out = await bytesOf(fixed.blob);
      const after = await played(out, 'video/webm');
      const head = readWebmHead(rawBytes.subarray(0, HEAD_BYTES));
      check('the real take\'s Info lies inside the head the module reads', head !== null && head.info.end < HEAD_BYTES && head.duration === null && !head.positions,
        head ? `Info ends at byte ${head.info.end} of ${HEAD_BYTES}` : 'no head');
      const count = (b) => { const c = new BlockClock(); c.feed(b); c.finish(); return c.blocks; };
      check('every block is still there, read from both files', count(out) === count(rawBytes) && count(rawBytes) > 100, `${count(rawBytes)} and ${count(out)}`);
      const end = await page.evaluate(async ({ bytes, at }) => {
        const v = document.createElement('video'); v.muted = true;
        v.src = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'video/webm' }));
        await new Promise((res) => { v.onloadedmetadata = res; });
        v.currentTime = at;
        await new Promise((res, rej) => { v.onseeked = res; setTimeout(() => rej(new Error('no seek')), 5000); });
        return v.currentTime;
      }, { bytes: Array.from(out), at: after - 0.2 }).catch((e) => String(e));
      check('and the player can be sent to its last fifth of a second, which a take of no length cannot', typeof end === 'number' && Math.abs(end - (after - 0.2)) < 0.1, `${end}`);
      check('before: the take as MediaRecorder wrote it has no length in Chromium\'s player (the bug)', !Number.isFinite(before) || before === 0, `${before}`);
      check('after: the same take reads its own length, about the three seconds recorded', fixed.how === 'measured' && Math.abs(after - fixed.seconds) < 0.05 && Math.abs(after - 3) < 0.5,
        `${fixed.how}, player ${after.toFixed(3)} s, blocks ${fixed.seconds.toFixed(3)} s`);
      const pb = probe(rawBytes, 'webm'), pa = probe(out, 'webm');
      if (pb && pa) {
        check('ffprobe agrees: N/A before, the same length after, and every frame still there', pb.dur === 'N/A' && Math.abs(Number(pa.dur) - fixed.seconds) < 0.002 && pa.frames === pb.frames && pa.frames > 10,
          `before ${pb.dur} (${pb.frames} frames), after ${pa.dur} (${pa.frames} frames)`);
      } else console.log(' ..   ffprobe not installed: its line is skipped (the player line above is the app\'s own reading)');
    }
    const mp4 = await record('video/mp4');
    if (mp4) {
      const d = await played(new Uint8Array(mp4), 'video/mp4');
      check('an MP4 take from the same recorder has its own length, which is why only WebM is rewritten', Number.isFinite(d) && Math.abs(d - 3) < 0.5, `${d}`);
    } else console.log(' ..   this Chromium has no MP4 recorder: the MP4 line is skipped');
  } finally { await browser.close(); }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
