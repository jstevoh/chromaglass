// Throwaway (50c-2q): what sets the dye probe's plate rate. One arm, one change. Deleted before the PR.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';
import { engineSide } from './engineside.mjs';
import { AUTOPLAY, untilRunning } from './recorder.mjs';
const DIST = process.argv[2], PORT = 4391, ONLY = process.argv[3];
const server = spawn('./node_modules/.bin/vite', ['preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const P = 'gpu=strong&tier=local&look=clock-glass&seed=1102';
const ARMS = {
  'worker-768': [true, `${P}&sim=768`], 'page-768': [false, `${P}&sim=768`],
  'worker-512': [true, `${P}&sim=512`], 'worker-256': [true, `${P}&sim=256`], 'page-256': [false, `${P}&sim=256`],
  'worker-768-mid': [true, `${P.replace('strong', 'mid')}&sim=768`],
  'worker-768-dpr.25': [true, `${P}&sim=768&dpr=0.25`],
  'worker-768-classic': [true, `${P.replace('clock-glass', 'classic')}&sim=768`],
  'worker-nosim': [true, P], 'page-nosim': [false, P],
  'worker-768-again': [true, `${P}&sim=768`],
};
try {
  for (const [name, [worker, q]] of Object.entries(ARMS)) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    const browser = await launchChromium(chromium, { args: [AUTOPLAY] });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
      const eng = engineSide(page, worker);
      await page.goto(`http://localhost:${PORT}/?debug&${q}${worker ? '&engine=worker' : ''}`);
      const run = await untilRunning(eng, { slowest: 3 });
      // 20 s: the app's own frames (beats), solver steps, what a bare animation frame gets, and the GPU's queue lag.
      const r = await eng.evaluate(async () => {
        const d = () => window.chromaglassDebug();
        const b0 = d().crash.beats(), t0 = performance.now(); let raf = 0, on = true; const sps = [], st = [];
        const tick = () => { raf++; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
        for (let i = 0; i < 10; i++) { await new Promise((k) => setTimeout(k, 2000)); const s = d().solver?.() ?? {}; sps.push(+(s.stepsPerSec ?? -1).toFixed(2)); st.push(+(s.simMs ?? -1).toFixed(2)); }
        on = false; const dt = (performance.now() - t0) / 1000, s = d().solver?.() ?? {}, e = d().status ?? null;
        return { fps: +((d().crash.beats() - b0) / dt).toFixed(2), raf: +(raf / dt).toFixed(2), sps, simMs: st, solver: JSON.stringify(s).slice(0, 500), status: JSON.stringify(e)?.slice(0, 900) };
      });
      console.log(JSON.stringify({ arm: name, steady: run.ok, every: run.every, ...r, errors }));
    } catch (e) { console.log(JSON.stringify({ arm: name, failed: String(e).slice(0, 300) })); }
    await browser.close();
  }
} finally { server.kill(); process.exit(0); }
