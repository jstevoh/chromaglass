#!/usr/bin/env node
/**
 * Does picking an input change what the show hears, at once?
 *
 *   npm run inputpick        # builds, then about half a minute
 *
 * PLAN.md 14s, measured 2026-09-28 with Chromium's fake devices: picking
 * Input 1 and then Input 2 in the settings made three `getUserMedia` calls,
 * none with a `deviceId`, and all three tracks stayed live. The input picker
 * (`chooseAudioInput`, App.tsx) was memoised on the source alone and called
 * the `handleSourceChange` of the render in which the source last changed,
 * when the stream was still `null` and the input the old one. So the
 * interface picked at soundcheck was not the one the show heard until a
 * reload, and each pick left another microphone open.
 *
 * So this goes the way a hand does: the app on the microphone (as a visitor
 * who chose it comes back to it), the Mic dot on the desk, the settings'
 * input list, Input 1 and then Input 2 picked from it. And asks, of every
 * call the page makes to `getUserMedia` and every stream it was handed:
 *
 *   - that each pick opened the input picked, by its id
 *   - that one microphone is open at the end, and it is the one picked last:
 *     the earlier ones' tracks ended
 *   - and the same for two picks back to back, the second made before the
 *     first has answered
 *
 * Then a stereo feed (PLAN 14g-1). An audio interface hands over two inputs,
 * and the app used to ask for one channel, which leaves it to the driver
 * whether input 2 is folded in or thrown away. The fake devices make the same
 * beep on every channel, so they cannot show the difference; a stand-in does,
 * a tone on input 1 alone or input 2 alone, handing over what the strictest
 * driver would: ask it for one channel and it gives input 1 and nothing of
 * input 2. It is a stub, so this proves what the app asks for and that it
 * hears both sides of what it is given. What a real interface gives WebKit
 * for the same ask is read on the hardware
 * (docs/plan/needs/14g-1-interface-mac.md).
 *
 * And at its full level (PLAN 14g-1a). The app took the mean of the two sides,
 * so a feed on one input was heard at half (this tone, 0.354 RMS as played, read
 * 0.177), and two sides of opposite polarity, a balanced lead split across the
 * pair, cancelled to nothing. The tone is played on one side, on both alike (the
 * control: that one is at 0.354 by the mean already, and must stay there) and on
 * both with the right turned over, and is asked for at its full level from both
 * of the app's ears: the analyser's samples, and the bass and note levels in
 * decibels that the worklet posts, which would still be 6 dB down, or silent, if
 * only the analyser had been put right.
 *
 * "As loudly" is read from the samples the app's analyser hands it, not from
 * the volume it plays by: that one goes through an auto gain that follows the
 * last minute's loudness, and the same tone read 8, 28 and 51 on it depending
 * only on when it was asked (measured 2026-12-24).
 *
 * The control: the app opened the microphone on load (else the picks have
 * nothing to change), and the fake devices offer two inputs besides the
 * default (else picking "two" is picking one twice and could pass on it).
 *
 * No GPU: it reads the page's media, not the plate.
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4193, 'INPUTPICK_PORT');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// On CI an earlier step has built dist/; anywhere else build it, so a stale
// build is never what is measured.
if (!process.env.CI) {
  const b = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (b.status !== 0) { check('the site builds', false, `exit ${b.status}`); process.exit(1); }
}

const notes = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', (d) => { notes.push(String(d).trim()); });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
});

const browser = await launchChromium(chromium);
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  await page.addInitScript(() => {
    sessionStorage.setItem('chromaglass-audio-source', 'microphone');
    localStorage.setItem('chromaglass-desk-mode', 'perform');
    // Every ask and every stream it was answered with, in order.
    window.__asks = [];
    window.__streams = [];
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const audio = c && typeof c.audio === 'object' ? c.audio : null;
      const n = audio?.channelCount;
      const channels = (n && typeof n === 'object' ? n.exact ?? n.ideal : n) ?? null;
      window.__asks.push({ deviceId: audio?.deviceId?.exact ?? audio?.deviceId ?? null, channels });
      const s = window.__side && audio ? await window.__oneSided(window.__side, channels) : await gum(c);
      window.__streams.push(s);
      return s;
    };
  });
  // The stand-in interface for the last part (see the header): a tone on one of
  // its two inputs, handed over as the strictest driver would, so that an ask
  // for one channel gets input 1 and nothing of input 2.
  await page.addInitScript(() => {
    window.__side = null;
    // How loud the samples the app itself reads are, before its own auto gain
    // (see the header): the RMS of the last block its analyser handed over.
    const read = AnalyserNode.prototype.getByteTimeDomainData;
    AnalyserNode.prototype.getByteTimeDomainData = function (block) {
      read.call(this, block);
      let sum = 0;
      for (const v of block) sum += ((v - 128) / 128) ** 2;
      window.__heardRms = Math.sqrt(sum / block.length);
    };
    // And what its other ear, the worklet, says of the same sound: the loudest
    // of its sources, in dBFS, in the last reading it posted.
    const Node = window.AudioWorkletNode;
    window.AudioWorkletNode = class extends Node {
      constructor(...a) {
        super(...a);
        this.port.addEventListener('message', (e) => {
          const db = e.data?.reading?.db;
          if (db) window.__workletDb = Math.max(...db);
        });
      }
    };
    window.__oneSided = async (side, channels) => {
      const ctx = new AudioContext();
      await ctx.resume();
      const tone = new OscillatorNode(ctx, { frequency: 440 });
      const level = new GainNode(ctx, { gain: 0.5 });
      const inputs = new ChannelMergerNode(ctx, { numberOfInputs: 2 });
      tone.connect(level);
      if (side === 'left' || side === 'both' || side === 'opposite') level.connect(inputs, 0, 0);
      if (side === 'right' || side === 'both') level.connect(inputs, 0, 1);
      if (side === 'opposite') level.connect(new GainNode(ctx, { gain: -1 })).connect(inputs, 0, 1);
      const out = new MediaStreamAudioDestinationNode(ctx, { channelCount: channels === 1 ? 1 : 2, channelCountMode: 'explicit' });
      if (channels === 1) inputs.connect(new ChannelSplitterNode(ctx, { numberOfOutputs: 2 })).connect(out, 0);
      else inputs.connect(out);
      tone.start();
      return out.stream;
    };
  });
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__streams.length > 0, null, { timeout: 30_000 }).catch(() => {});
  const media = () => page.evaluate(() => ({
    asks: window.__asks.slice(),
    live: window.__streams.flatMap((s) => s.getAudioTracks()).filter((t) => t.readyState === 'live')
      .map((t) => t.getSettings().deviceId ?? '?'),
  }));
  const onLoad = await media();
  check('the app opened the microphone on load', onLoad.asks.length >= 1 && onLoad.live.length === 1,
    `${onLoad.asks.length} asks, ${onLoad.live.length} live`);

  const inputs = await page.evaluate(async () => (await navigator.mediaDevices.enumerateDevices())
    .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
    .map((d) => ({ id: d.deviceId, label: d.label })));
  check('the fake devices offer two inputs besides the default', inputs.length >= 2,
    inputs.map((d) => d.label || d.id.slice(0, 8)).join(', ') || 'none');
  if (inputs.length < 2) throw new Error('nothing to pick between');
  const [one, two] = inputs;

  // The way a hand gets there: the desk's Mic dot opens the settings at the input.
  await page.click('[data-testid="dot-sound"]');
  const picker = page.locator('[data-testid="audio-input"]');
  await picker.waitFor({ state: 'visible' });
  await page.waitForFunction((ids) => ids.every((id) => [...document.querySelectorAll('[data-testid="audio-input"] option')].some((o) => o.value === id)),
    [one.id, two.id], { timeout: 10_000 });

  const before = (await media()).asks.length;
  await picker.selectOption(one.id);
  await page.waitForTimeout(1500);
  const afterOne = await media();
  await picker.selectOption(two.id);
  await page.waitForTimeout(1500);
  const afterTwo = await media();

  const asked = (m, from) => m.asks.slice(from).map((a) => a.deviceId);
  const short = (id) => (id ? (id === one.id ? 'Input 1' : id === two.id ? 'Input 2' : id.slice(0, 8)) : 'no id');
  const firstPick = asked(afterOne, before);
  check('picking Input 1 opens Input 1, by its id', firstPick.length >= 1 && firstPick.every((id) => id === one.id),
    `asked for ${firstPick.map(short).join(', ') || 'nothing'}`);
  const secondPick = asked(afterTwo, afterOne.asks.length);
  check('then picking Input 2 opens Input 2, by its id', secondPick.length >= 1 && secondPick.every((id) => id === two.id),
    `asked for ${secondPick.map(short).join(', ') || 'nothing'}`);
  check('and one microphone is open, the one picked last: the earlier inputs closed',
    afterTwo.live.length === 1 && afterTwo.live[0] === two.id,
    `${afterTwo.live.length} live track${afterTwo.live.length === 1 ? '' : 's'}: ${afterTwo.live.map(short).join(', ') || 'none'}; `
    + `${afterTwo.asks.length} asks in all`);

  // And two picks back to back, the second before the first has answered,
  // the way a hand runs down the list: what is heard is the one picked last,
  // and the one between, opened or not, is closed.
  await picker.selectOption(one.id);
  await picker.selectOption(two.id);
  await page.waitForTimeout(1500);
  const quick = await media();
  check('two picks back to back: one microphone open, the one picked last',
    quick.live.length === 1 && quick.live[0] === two.id,
    `${quick.live.length} live: ${quick.live.map(short).join(', ') || 'none'}; asked for ${asked(quick, afterTwo.asks.length).map(short).join(', ') || 'nothing'}`);

  // A stereo feed, one side at a time (PLAN 14g-1). See the header for what is stood in.
  check('every input is asked for both its channels', quick.asks.every((a) => a.channels === 2),
    `asked for ${[...new Set(quick.asks.map((a) => a.channels ?? 'no number of'))].join(', ')} channel(s)`);
  const loudest = async (side, input) => {
    await page.evaluate((s) => { window.__side = s; }, side);
    await picker.selectOption(input.id);
    await page.waitForTimeout(2500);   // past the last input's own fade out of the smoothed level
    // The last input's readings go with it: an ear that has stopped posting reads as nothing, not as the pick before.
    await page.evaluate(() => { window.__heardRms = 0; window.__workletDb = -Infinity; });
    let volume = 0, rms = 0, db = -Infinity;
    for (let i = 0; i < 15; i++) {
      const now = await page.evaluate(() => ({ volume: window.chromaglassCastState?.().audio?.volume ?? 0, rms: window.__heardRms ?? 0, db: window.__workletDb ?? -Infinity }));
      volume = Math.max(volume, now.volume);
      rms = Math.max(rms, now.rms);
      db = Math.max(db, now.db);
      await page.waitForTimeout(100);
    }
    return { volume, rms, db, said: `volume ${volume.toFixed(1)}, samples ${rms.toFixed(3)} RMS, worklet ${db.toFixed(1)} dB` };
  };
  const silent = await loudest('silent', one);
  const left = await loudest('left', two);
  const right = await loudest('right', one);
  const both = await loudest('both', two);
  const opposite = await loudest('opposite', one);
  // The stand-in's opposite sides, measured before the app touches them: each a full tone, their sum nothing.
  const wiring = await page.evaluate(async () => {
    const ctx = new AudioContext();
    await ctx.resume();
    const split = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
    const [l, r] = [0, 1].map((i) => { const a = new AnalyserNode(ctx, { fftSize: 4096 }); split.connect(a, i); return a; });
    ctx.createMediaStreamSource(await window.__oneSided('opposite', 2)).connect(split);
    await new Promise((done) => setTimeout(done, 500));
    const a = new Float32Array(4096), b = new Float32Array(4096);
    l.getFloatTimeDomainData(a); r.getFloatTimeDomainData(b);
    await ctx.close();
    const rms = (f) => Math.sqrt(a.reduce((sum, _, i) => sum + f(i) ** 2, 0) / a.length);
    return { left: rms((i) => a[i]), right: rms((i) => b[i]), mean: rms((i) => (a[i] + b[i]) / 2) };
  });
  const heard = (x) => x.volume > 5 && x.volume > 5 * silent.volume;
  check('control: the stand-in with nothing on either input reads as silence', silent.volume < 1 && silent.rms < 0.01, silent.said);
  check('sound on input 1 alone is heard', heard(left), left.said);
  check('sound on input 2 alone is heard', heard(right), right.said);
  check('and as loudly as on input 1, before the auto gain', left.rms > 0.05 && Math.abs(right.rms - left.rms) <= 0.1 * left.rms,
    `${right.rms.toFixed(3)} RMS against ${left.rms.toFixed(3)}`);
  // The tone as played: a sine of peak 0.5.
  const FULL = 0.5 / Math.SQRT2;
  const full = (x) => Math.abs(x.rms - FULL) <= 0.05 * FULL;
  const agree = (x) => Math.abs(x.db - both.db) <= 0.5;
  check('control: the tone on both inputs alike is heard at the level it is played', full(both) && both.db > -60, `${both.said}; played at ${FULL.toFixed(3)}`);
  check('on input 1 alone it is heard at that level too, not half', full(left), left.said);
  check('on input 2 alone as well', full(right), right.said);
  check('control: the stand-in\'s opposite sides are each a full tone, and their mean is nothing',
    Math.min(wiring.left, wiring.right) > 0.9 * FULL && wiring.mean < 0.01 * FULL,
    `left ${wiring.left.toFixed(3)}, right ${wiring.right.toFixed(3)}, mean ${wiring.mean.toFixed(4)}`);
  check('two sides of opposite polarity do not cancel', full(opposite), opposite.said);
  check('and the worklet, the ear that finds the hits, hears all three as it hears both sides alike', agree(left) && agree(right) && agree(opposite),
    `${[left, right, opposite].map((x) => x.db.toFixed(1)).join(', ')} dB against ${both.db.toFixed(1)}`);
} catch (err) {
  check('the run completed', false, String(err).split('\n')[0]);
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} input-picker checks passed`);
process.exit(failed.length ? 1 : 0);
