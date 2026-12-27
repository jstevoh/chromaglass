/**
 * Bubble Glow's own light is in the app's GPU total (PLAN 38h-16bs).
 *
 *   npm run glowtimed                  (every line has to hold)
 *   npm run glowtimed -- --owed=timed  (the red line that waits for its fix)
 *
 * The dial draws two passes of its own before the plate's: the light the bubbles bend
 * ('bubble caustic') and what they keep from the liquid under them ('bubble shade',
 * gpu/bubbleCaustic.ts). Neither asked the stage's profiler for a place, so the app's
 * list of passes, its total and the governor that reads the total were all short by them,
 * about half a millisecond a frame on the laptop, whenever the dial was up.
 *
 * What a pass took is the GPU's to say and a software one's answer is no guide, so this
 * asks the thing that is either so or not: the passes the app encodes are watched as they
 * are begun, and one is in the total when it writes its two times into the same query set
 * the plate's pass writes its own into (the profiler's), in two places nobody else in the
 * frame has. A set of the pass's own, or the plate's places over again, is not the total.
 * One pair of times across the two passes, opened on the first and closed on the last, counts
 * as well as a pair each.
 *
 * Not caught here: two pairs given the profiler under one name. Its list is kept by name
 * (`GpuProfiler.ms`), so the second would stand on the first and the total would lose
 * one. The names are only read when the times come back, and on software WebGPU none do in
 * the time this waits (`npm run passtimesapp` says the same). Each pair needs a name of its own.
 *
 * The real app, on software WebGPU, with one bubble laid by hand on a still plate. A minute.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['timed'];
for (const id of owed) if (!CAN_OWE.includes(id)) { console.error(`no owed line is called "${id}" (${CAN_OWE.join(', ')})`); process.exit(2); }

let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else { waiting += 1; console.log(`  owed ${name} — ${detail}`); }
};

const PORT = port(4335);
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, 2500));

/** The dial's two passes, by the label each is begun with. */
const GLOW = ['bubble caustic', 'bubble shade'];

const browser = await launchChromium(chromium);
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  // Every render pass, by the command encoder it was begun on: a frame's encoder is labelled 'frame' (gpu/stage.ts).
  await page.addInitScript(() => {
    if (!('GPUCommandEncoder' in window)) return;
    const frames = []; window.passFrames = frames;
    const sets = new Map();
    const begin = GPUCommandEncoder.prototype.beginRenderPass;
    GPUCommandEncoder.prototype.beginRenderPass = function (desc) {
      if (this.label === 'frame') {
        let f = frames[frames.length - 1];
        if (!f || f.encoder !== this) { f = { encoder: this, passes: [] }; frames.push(f); if (frames.length > 4) frames.shift(); }
        const t = desc.timestampWrites;
        if (t && !sets.has(t.querySet)) sets.set(t.querySet, sets.size);
        f.passes.push({ label: desc.label ?? '', set: t ? sets.get(t.querySet) : null, from: t?.beginningOfPassWriteIndex ?? null, to: t?.endOfPassWriteIndex ?? null });
      }
      return begin.call(this, desc);
    };
  });
  await page.goto(`http://localhost:${PORT}/?debug&look=classic&dpr=0.35&play=0`, { waitUntil: 'load' });
  let engine = '';
  for (let i = 0; i < 240 && !engine.startsWith('WebGPU ·'); i++) {
    await page.waitForTimeout(250);
    engine = await page.evaluate(() => window.chromaglassDebug?.().engine ?? '').catch(() => '');
  }
  // One bubble, laid by hand: the look's own come when they like. The dial opens at its default, which is up.
  const lay = () => page.evaluate(() => {
    const d = window.chromaglassDebug(); const b = d.bubbles;
    if (!b.bubbles.length) b.spawn(b.size / 2, b.size / 2, 5, 5);
    return { n: b.bubbles.length, glow: d.settings?.bubbleGlow };
  });
  let state = null; let frame = null;
  for (let i = 0; i < 80; i++) {
    state = await lay();
    await page.waitForTimeout(500);
    frame = await page.evaluate((glow) => {
      const f = [...window.passFrames].reverse().find((x) => glow.every((l) => x.passes.some((p) => p.label === l)));
      return f ? f.passes : null;
    }, GLOW);
    if (frame) break;
  }
  const last = await page.evaluate(() => window.passFrames.at(-1)?.passes.map((p) => p.label) ?? []);
  const mine = (frame ?? []).filter((p) => GLOW.includes(p.label));
  const others = (frame ?? []).filter((p) => !GLOW.includes(p.label));
  const timed = others.filter((p) => p.set !== null);
  check('the app draws the glow\'s two passes in a frame that is being timed', mine.length === 2 && timed.length > 0,
    `${engine || 'no engine'}; ${state?.n} bubble(s), Bubble Glow ${state?.glow}; ${frame ? `${frame.length} passes, ${timed.length} of the others timed (${timed.map((p) => p.label || 'no label').join(', ')})` : `never drawn (${last.join(', ')})`}`);

  const set = timed[0]?.set;
  const taken = new Set();
  let clash = 0;
  for (const p of frame ?? []) if (p.set === set && set !== undefined) for (const at of [p.from, p.to]) { if (at === null) continue; if (taken.has(at)) clash += 1; taken.add(at); }
  const counted = mine.filter((p) => p.set !== null && p.set === set);
  // One pair of times across both passes is as good as a pair each: it has to open on the first and close on the last.
  const opened = counted.filter((p) => p.from !== null).length, closed = counted.filter((p) => p.to !== null).length;
  const whole = counted.length === 2 && counted[0].from !== null && counted[1].to !== null && opened === closed;
  owedCheck('timed', 'both are in the app\'s GPU total, each at a place of its own', mine.length === 2 && whole && clash === 0,
    mine.length === 2 && mine.every((p) => p.set === null),
    `${counted.length} of ${mine.length} write their times where the plate's pass does${clash ? `, ${clash} places written twice` : ''} (${mine.map((p) => `${p.label}: ${p.set === null ? 'not timed' : `set ${p.set} at ${p.from}, ${p.to}`}`).join('; ')})`);
} finally {
  await browser.close();
  stop();
}
console.log(`\n${passed} ok, ${failed} failed, ${waiting} owed${failed ? ', FAILED' : ''}`);
process.exit(failed ? 1 : 0);
