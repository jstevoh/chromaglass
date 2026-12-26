#!/usr/bin/env node
/**
 * The plate's turn across a Go that changes the rotation route (PLAN 28j-5).
 *
 *   npm run rotationfade                     (builds first)
 *   node scripts/rotationfade.mjs --owed=rotation-fade
 *
 * A look's rotation route (`audioMappings.rotation`, the band that turns the
 * plates) is a name, and a name cannot be faded, so until 28j-5 a look fade
 * switched it whole at the middle: a plate turning with the bass dropped its
 * share of the turn in one frame halfway through a Go, a lurch in the spin
 * the whole room sees. 28j-5 carries both routes through the fade
 * (`rotationFade`, weights 1 − k and k, src/lib/lookFade.ts) and the frame
 * blends them (src/engine/frame/house.ts). `npm run desk` holds the weights
 * and a mirror of the frame's formula; what it cannot hold is the road from
 * the fade to the frame: the fade's ticks reach the frame through setSettings
 * and never `sanitizePatch`, which rebuilds audioMappings from its four slots
 * and would drop `rotationFade`, bringing the jump back with every line in
 * `desk` still green. This reads the frame.
 *
 * What it does: Lava Pop (classic, rotation 'none') is laid, its route put on
 * the bass, and a steady 55 Hz tone (served in place of the shelf's first
 * track, so the ear hears an unchanging bass) plays. Then a one-second Go to
 * Lava Pop itself: the only thing that changes across it is the route, bass
 * to none, so every change in the plate's turn is the route's. The front
 * plate's angle (`chromaglassDebug().rotation`) is read as often as the page
 * can, binned into 100 ms windows, and each window's turn rate taken.
 *
 *   the line     the largest change in rate between two neighbouring windows
 *                inside the Go is under 30% of the whole drop, where a fade
 *                over a second moves at most about 15% a window (a smooth
 *                ease's steepest tenth); the drop itself is at least three
 *                times the spread of the windows after the Go, so a plate
 *                the bass never turned cannot pass by having nothing to drop.
 *   the control  the same drop made by hand, the route set straight to
 *                'none' with no fade (the old switch), must put 40% or more
 *                of its drop into one neighbouring pair (a switch landing
 *                mid-window splits about half and half): if the plate's own
 *                drag smoothed a switch into a ramp the line above would
 *                pass on the old code too, and the control says so.
 *
 * Why owed in a cloud session: with `PW_WEBGPU=1` the app's frame runs at
 * about 0.4 steps a second (scripts/frame.mjs, `settlePlate`), so a
 * one-second Go is over before a second frame is drawn and no window has a
 * rate. The line is real on the Mac's Metal; `--owed=rotation-fade` prints it
 * owed until it reads green there (docs/plan/needs/28j-5-rotation-fade-plate.md),
 * and a pass while it is owed is a FAIL that says to take it out.
 */
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import { engineQuery, settlePlate, waitForEngine } from './frame.mjs';

const PORT = port(4347);
let bad = 0;
const check = (name, ok, detail = '') => {
  if (!ok) bad++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const IDS = ['rotation-fade'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  console.log(` owed  ${name} — ${detail}`);
};

// A steady 55 Hz sine, 20 s of 16-bit mono WAV: the bass the route turns on.
const wav = (() => {
  const rate = 22050, secs = 20, n = rate * secs, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 55 * i / rate) * 0.6 * 32767), 44 + i * 2);
  return b;
})();

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
await new Promise(r => setTimeout(r, 2500));

const browser = await launchChromium(chromium, { present: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', e => console.log('  [pageerror]', e.message.slice(0, 200)));
  await page.route(/\/music\/[^?]+\.mp3(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: 'audio/wav', body: wav }));
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic${engineQuery()}`, { waitUntil: 'load' });
  await settlePlate(page, 8000);
  await waitForEngine(page);

  /*
    The motor reads the `role: 'spin'` cord and not `audioMappings.rotation`
    (38x-2), so the route is moved as the Driven by select moves it: setting
    and cord together. Writing the setting alone left the plate on no band.
  */
  const drive = (feature) => page.evaluate((feature) => {
    const s = window.chromaglassSettings();
    const rest = (s.sceneMappings ?? []).filter((m) => m.role !== 'spin');
    const cord = { source: 'sound', feature, setting: 'rotationSpeed', depth: 1, mode: 'follow', role: 'spin' };
    window.chromaglassSettings({ audioMappings: { ...s.audioMappings, rotation: feature }, sceneMappings: [...rest, cord] });
  }, feature);
  const onBass = async () => {
    await page.evaluate(() => window.chromaglassApplyPreset('classic'));
    await page.waitForTimeout(600);
    await drive('bass');
    await page.waitForTimeout(2500);
  };
  // The angle, read as often as the page can for `ms`, with `act` run at `at` ms.
  const record = (ms, at, act) => page.evaluate(async ([ms, at, act]) => {
    const out = [];
    const t0 = performance.now();
    let done = false;
    while (performance.now() - t0 < ms) {
      const t = performance.now() - t0;
      if (!done && t >= at) {
        done = true;
        if (act === 'go') window.chromaglassGo('classic', 1);
        else {
          // None as the select leaves it: the cords kept, reading nothing.
          const s = window.chromaglassSettings();
          window.chromaglassSettings({
            audioMappings: { ...s.audioMappings, rotation: 'none' },
            sceneMappings: (s.sceneMappings ?? []).map((m) => (m.role === 'spin' ? { ...m, feature: 'none' } : m)),
          });
        }
      }
      const a = window.chromaglassDebug?.().rotation?.current?.[0];
      if (Number.isFinite(a) && (!out.length || out[out.length - 1][1] !== a)) out.push([t, a]);
      await new Promise(r => requestAnimationFrame(r));
    }
    return out;
  }, [ms, at, act]);
  // 100 ms windows, each window's rate in rad/s from its first and last reading.
  const rates = (samples, ms) => {
    const out = [];
    for (let w = 0; w < ms / 100; w++) {
      const s = samples.filter(([t]) => t >= w * 100 && t < (w + 1) * 100);
      out.push(s.length >= 2 ? (s[s.length - 1][1] - s[0][1]) / ((s[s.length - 1][0] - s[0][0]) / 1000) : NaN);
    }
    return out;
  };
  const read = (r, from, to) => r.slice(from, to).filter(Number.isFinite);
  const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const spread = (a) => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
  // Pairs of neighbouring windows from `from` to `to`: the biggest step in rate between them.
  const worstStep = (r, from, to) => {
    let w = 0;
    for (let i = from; i < to; i++) if (Number.isFinite(r[i]) && Number.isFinite(r[i + 1])) w = Math.max(w, Math.abs(r[i + 1] - r[i]));
    return w;
  };

  const music = await page.evaluate(async () => {
    window.chromaglassMusic();
    for (let k = 0; k < 100; k++) { const a = document.querySelector('audio'); if (a && !a.paused) return true; await new Promise(r => setTimeout(r, 100)); }
    return false;
  });
  check('the steady bass plays in place of the shelf\'s first track', music);

  // The Go: 1 s before, the 1 s fade, 1.5 s after (windows 0-9, 10-19, 20-34).
  await onBass();
  const goRates = rates(await record(3500, 1000, 'go'), 3500);
  const goBefore = read(goRates, 2, 10), goAfter = read(goRates, 22, 35);
  const goDrop = Math.abs(mean(goBefore) - mean(goAfter));
  const goStep = worstStep(goRates, 9, 21);
  const goFade = await page.evaluate(() => window.chromaglassSettings().audioMappings);

  // The control: the same drop as a switch.
  await onBass();
  const swRates = rates(await record(3500, 1000, 'switch'), 3500);
  const swDrop = Math.abs(mean(read(swRates, 2, 10)) - mean(read(swRates, 15, 35)));
  const swStep = worstStep(swRates, 8, 14);

  const counted = goRates.filter(Number.isFinite).length;
  // Every window across the fade must read, not only most of them: worstStep
  // skips a pair with a gap in it, so a Go whose one big step fell in an
  // unread window would pass on the windows either side (the skeptic's find).
  const whole = (r, from, to) => r.slice(from, to + 1).every(Number.isFinite);
  const fadeRead = whole(goRates, 9, 21) && whole(swRates, 8, 14);
  // On a Mac the plate turns at sixty, so a run that read too few windows is
  // a broken recorder, not an owed line: there it fails on its own, outside
  // the owed bar, so --owed can never hide it.
  if (process.platform === 'darwin') check('the plate\'s turn reads in 30 or more of the Go\'s 35 windows, and in every window across both fades', counted >= 30 && fadeRead, `${counted} of 35; across the fades ${fadeRead ? 'all read' : 'a gap'}`);
  const say = (r) => r.map(v => (Number.isFinite(v) ? v.toFixed(3) : '·')).join(' ');
  owedCheck('rotation-fade',
    'a Go from the bass to no rotation route eases the plate\'s turn to its own over the second: no 100 ms step past 30% of the drop, and a switch made by hand puts 40% or more in one',
    counted >= 30 && fadeRead && goDrop > 3 * spread(goAfter) && goStep < 0.3 * goDrop && swDrop > 0 && swStep >= 0.4 * swDrop
      && goFade?.rotation === 'none' && !goFade?.rotationFade,
    `${counted} of 35 windows read${fadeRead ? '' : ' (a gap across a fade)'}; Go: drop ${goDrop.toFixed(4)} rad/s (after spread ${spread(goAfter).toFixed(4)}), biggest step ${goStep.toFixed(4)} (${goDrop > 0 ? (100 * goStep / goDrop).toFixed(0) : '–'}%), ends on ${goFade?.rotation}${goFade?.rotationFade ? ' with a fade left on' : ''}; switch: drop ${swDrop.toFixed(4)}, biggest step ${swStep.toFixed(4)} (${swDrop > 0 ? (100 * swStep / swDrop).toFixed(0) : '–'}%); Go rates ${say(goRates)}`);
} finally { await browser.close(); stop(); }
console.log(bad ? `\n${bad} failed` : '\nall rotationfade checks passed');
process.exit(bad ? 1 : 0);
