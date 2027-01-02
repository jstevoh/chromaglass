/**
 * The lens, Living Matter, the optics, the pour map and the nematic field are in the
 * app's GPU total (the 2027-01-02 review of the week's merges, item A9).
 *
 *   npm run posttimed
 *
 * What was found. The week's new effects brought about twenty GPU passes with them: the
 * lens's one draw ('cartridge', gpu/cartridgePass.ts), Living Matter's ten compute passes
 * and its composite (gpu/livingMatterPass.ts), the optics' six compute passes and their
 * composite (gpu/opticsPass.ts), the pour map's two compute passes and its composite
 * (gpu/pourMapPass.ts) and, inside a solver step, the nematic field's two
 * (gpu/nematicPlate.ts). None of them asked a profiler for a place. The app's frame cost
 * is the sum of what the profilers hold (lib/gpuPasses.ts, `frameGpuMs`), so on every look
 * that runs one of these the `?debug` list, its total and the Auto quality governor that
 * reads the total were all short by the most expensive thing in the frame: a lens that
 * marches 68 steps a pixel at the wall's full size read as free, and the governor held a
 * grid the GPU could not afford.
 *
 * What a pass took is the GPU's to say and a software one's answer is no guide, so this
 * asks the thing that is either so or not, the way `npm run glowtimed` does for Bubble
 * Glow: every pass the app begins is watched as it is begun, and a pass is in the total
 * when it writes its two times into the query set its profiler owns, at two places nobody
 * else in that frame or step has. For a pass of the drawing that set is the one the
 * plate's own pass writes into (the stage's); for the nematic field it is the one the
 * solver's step pass writes into. The set also says how many places it has
 * (`GPUQuerySet.count`), so the fullest frame is held against that: a profiler with no
 * place left hands back nothing and the pass goes untimed without a word, which is the
 * same fault by another road.
 *
 * Each effect is turned on the way a person would: by opening a look that carries it
 * (Slime Veins, Frost Garden), by its dial through the app's own settings handle on a plain
 * plate (the lens, the nematic field), and the pour map by pouring a picture through the
 * wall's handle. A line first says the effect's passes were begun at all: a look that lost
 * its effect would otherwise leave nothing to find untimed and pass.
 *
 * The lens was judged on a Mac only until 19ak-a9b: on software WebGPU the GPU process ended
 * soon after any lens was turned on. The cause was the plate's whole display, which that
 * renderer cannot compile (`wholeDisplayTooBig`, src/gpu/displayLean.ts), and the plate no
 * longer asks it to, so the lens draws here and its run is judged like the others.
 *
 * Not caught here: two places given under one name. The profiler's list is kept by name
 * (`GpuProfiler.ms`), so the second would stand on the first; the names are only read when
 * the times come back, and on software WebGPU none do in the time this waits
 * (`npm run passtimesapp` says the same). Every pass here is given its own label as its
 * name, and a label is begun once a frame. And what the passes cost: that is
 * `npm run framecost` on a Mac.
 *
 * One line more is judged by reading, before any page is opened: every pass the five files
 * begin asks for a place under its own label (see TIMED_FILES below for why the runs alone
 * are not enough).
 *
 * At the end it lists, without failing, the older passes of the frame that are still
 * untimed, so the next one to time is not a search.
 *
 * The real app, on software WebGPU, five page loads. About four minutes.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { launchChromium, port, untilServing } from './chromium.mjs';

let passed = 0; let failed = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};

const PORT = port(4348);
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
// Waited for, not slept for, and then looked at once more: with `--strictPort` a preview that
// finds its port held exits, and the page would load whatever build the other server has and
// could read all ok on it (the check's review, 2027-01-02).
await untilServing(PORT, { child: server });
await new Promise((r) => setTimeout(r, 1500));
if (server.exitCode !== null) throw new Error(`the preview server exited (${server.exitCode}): port ${PORT} is held by another program, so this run would have read its build, not this one`);

/** How many more frames (or steps) are watched once every wanted pass has been seen. */
const MORE_GROUPS = 12;

/** The labels the new passes are begun with: anything of these families has to be timed. */
const FAMILY = /^(cartridge|livingMatter |living |opticsFX |pourMap |nematic )/;

const LIVING_TRACERS = ['living tracer clear', 'living tracer step', 'living tracer resolve'];
const OPTICS_ALL = ['opticsFX extract', 'opticsFX curvature 0', 'opticsFX curvature 1', 'opticsFX photon clear', 'opticsFX photon splat', 'opticsFX photon resolve', 'opticsFX composite'];

/**
 * Each run: the look that carries the effect, and the passes it has to begin. `anchor` is
 * the pass whose query set is the right profiler's: the plate's for the drawing (encoder
 * 'frame'), the solver's step for what a step encodes (encoder 'step').
 */
const RUNS = [
  { name: 'the lens', look: 'classic', set: { physicsLens: 1, physicsLensType: 1 }, encoder: 'frame', anchor: 'plate', want: ['cartridge'],
    // Its shader is built once it is asked for, and on software WebGPU that waits behind every frame already queued: the queue is held to two (lib/framesAhead.ts, `aheadWaitAsked`).
    // In a browser of its own with a window to present into: headless, SwiftShader refuses to say when a frame is done, so nothing could be held.
    query: '&ahead=2&aheadwait=60000', present: true },
  {
    name: 'Living Matter (tracers, slime mould)', look: 'slime-veins', encoder: 'frame', anchor: 'plate',
    want: ['livingMatter init', ...LIVING_TRACERS, 'living physarum clear', 'living physarum step', 'living physarum diffuse', 'livingMatter composite', 'opticsFX extract', 'opticsFX composite'],
  },
  {
    name: 'Living Matter (crystal walkers) and the optics', look: 'frost-garden', encoder: 'frame', anchor: 'plate',
    want: [...LIVING_TRACERS, 'living dla clear', 'living dla walk', 'living dla evolve', 'livingMatter composite', ...OPTICS_ALL],
  },
  { name: 'the nematic field', look: 'classic', set: { activeNematic: 0.92 }, encoder: 'step', anchor: 'step', want: ['nematic init', 'nematic step'] },
  { name: 'the pour map', look: 'classic', encoder: 'frame', anchor: 'plate', want: ['pourMap init', 'pourMap advect', 'pourMap composite'], pour: true },
];

// `--only=<part of a run's name>` runs that one alone, for the rerun while fixing it; CI runs them all.
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const runs = only ? RUNS.filter((r) => r.name.includes(only)) : RUNS;
if (!runs.length) { console.error(`no run is named like "${only}": ${RUNS.map((r) => r.name).join('; ')}`); process.exit(2); }

/**
 * By reading, before anything is drawn. The runs below judge the passes a look happens to
 * begin, by their labels: a pass added to one of these files with no label, or with a label
 * of a new family, on a branch no run reaches, would only turn up in the unjudged list at the
 * end (the check's review, 2027-01-02). So every `beginRenderPass(` and `beginComputePass(`
 * in the seven files has to ask `timing` for a place, under the label it is begun with: two
 * passes asking under one label would be summed as one, and a pass asking under another's
 * would be charged to it. This line does not depend on what runs.
 */
const TIMED_FILES = ['src/gpu/cartridgePass.ts', 'src/gpu/livingMatterPass.ts', 'src/gpu/opticsPass.ts', 'src/gpu/pourMapPass.ts', 'src/gpu/nematicPlate.ts', 'src/gpu/polymerPlate.ts', 'src/gpu/sonoPlate.ts'];
if (!only) {
  const unasked = []; let begun = 0;
  for (const file of TIMED_FILES) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/\.begin(?:Render|Compute)Pass\(/g)) {
      // The call's own arguments: from its opening bracket to the one that closes it.
      let depth = 1; let at = m.index + m[0].length;
      while (at < src.length && depth > 0) { const c = src[at++]; if (c === '(') depth += 1; else if (c === ')') depth -= 1; }
      const args = src.slice(m.index + m[0].length, at - 1);
      const line = src.slice(0, m.index).split('\n').length;
      begun += 1;
      const label = /\blabel:\s*([^,\n]+?)\s*(?:,|\n|$)/.exec(args)?.[1];
      const asked = /\btimestampWrites:\s*timing\?\.\(([^)]*)\)/.exec(args)?.[1];
      if (!label) unasked.push(`${file}:${line} has no label`);
      else if (asked === undefined) unasked.push(`${file}:${line} (${label}) asks for no place`);
      else if (asked.trim() !== label) unasked.push(`${file}:${line} is labelled ${label} and asks as ${asked.trim()}`);
    }
  }
  console.log('\nby reading the five files');
  check('every pass they begin asks the profiler for a place, under its own label', begun >= 23 && unasked.length === 0,
    `${begun} passes begun in ${TIMED_FILES.length} files, ${unasked.length} that do not${unasked.length ? `: ${unasked.join('; ')}` : ''}`);
}

/** Older passes found untimed on the way, by label: printed, not judged. */
const olderUntimed = new Set();

const browser = await launchChromium(chromium);
try {
  for (const run of runs) {
    const own = run.present ? await launchChromium(chromium, { present: true }) : null;
    const page = await (own ?? browser).newPage({ viewport: { width: 640, height: 480 } });
    // Every pass, compute or render, by the command encoder it was begun on: a frame's is labelled 'frame' (gpu/stage.ts), a solver step's 'step' (gpu/fluid.ts).
    await page.addInitScript(() => {
      if (!('GPUCommandEncoder' in window)) return;
      const groups = []; window.passGroups = groups;
      const sets = new Map();
      for (const kind of ['beginRenderPass', 'beginComputePass']) {
        const begin = GPUCommandEncoder.prototype[kind];
        GPUCommandEncoder.prototype[kind] = function (desc) {
          let g = groups[groups.length - 1];
          if (!g || g.encoder !== this) {
            g = groups.findLast((x) => x.encoder === this);
            if (!g) { g = { encoder: this, label: this.label, passes: [] }; groups.push(g); if (groups.length > 2000) groups.shift(); }
          }
          const t = desc?.timestampWrites;
          if (t && !sets.has(t.querySet)) sets.set(t.querySet, { id: sets.size, count: t.querySet.count });
          const s = t ? sets.get(t.querySet) : null;
          g.passes.push({ label: desc?.label ?? '', set: s ? s.id : null, places: s ? s.count : null, from: t?.beginningOfPassWriteIndex ?? null, to: t?.endOfPassWriteIndex ?? null });
          return begin.call(this, desc);
        };
      }
      // And what the encoder resolves: a place is only in the total if the profiler resolves it on the same encoder, after the pass.
      const resolve = GPUCommandEncoder.prototype.resolveQuerySet;
      GPUCommandEncoder.prototype.resolveQuerySet = function (set, first, count, ...rest) {
        const g = groups.findLast((x) => x.encoder === this);
        const s = sets.get(set);
        if (g && s) g.passes.push({ label: '', resolve: true, set: s.id, first, count });
        return resolve.call(this, set, first, count, ...rest);
      };
    });
    const lost = [], opened = Date.now();
    page.on('console', (m) => { if (/device (was |is )?lost|GPU process|external Instance/i.test(m.text())) lost.push(`${((Date.now() - opened) / 1000).toFixed(0)} s: ${m.text().slice(0, 160)}`); });
    await page.goto(`http://localhost:${PORT}/?debug&look=${run.look}&dpr=0.35&play=0${run.query ?? ''}`, { waitUntil: 'load' });
    let engine = '';
    for (let i = 0; i < 240 && !engine.startsWith('WebGPU ·'); i++) {
      await page.waitForTimeout(250);
      engine = await page.evaluate(() => window.chromaglassDebug?.().engine ?? '').catch(() => '');
    }
    if (run.set) {
      // Turned on once the plate is drawing, through the app's own settings handle, as a desk's dial would.
      for (let i = 0; i < 120 && !(await page.evaluate(() => (window.passGroups ?? []).filter((g) => g.label === 'frame').length > 5)); i++) await page.waitForTimeout(250);
      const had = await page.evaluate((patch) => { if (!window.chromaglassSettings) return false; window.chromaglassSettings(patch); return true; }, run.set);
      if (!had) throw new Error(`${run.name}: the page has no settings handle (window.chromaglassSettings), so the effect was never turned on`);
    }
    if (run.pour) {
      // A picture poured through the wall's own handle, as the desk's Pour does: a grey card with a bright square, so there is something to carry.
      // Once the plate is drawing, and asked again until the handle is there: poured into a page that has no wall yet it is a silent nothing.
      for (let i = 0; i < 120 && !(await page.evaluate(() => (window.passGroups ?? []).filter((g) => g.label === 'frame').length > 5)); i++) await page.waitForTimeout(250);
      let poured = false;
      for (let i = 0; i < 40 && !poured; i++) {
        poured = await page.evaluate(() => {
        const wall = window.chromaglassWall?.();
        if (!wall) return false;
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = '#334'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#fc6'; g.fillRect(40, 40, 48, 48);
        wall.injectImage(g.getImageData(0, 0, 128, 128));
        return true;
        });
        if (!poured) await page.waitForTimeout(250);
      }
      if (!poured) throw new Error(`${run.name}: the page has no wall handle (window.chromaglassWall), so nothing was poured`);
    }
    // The newest group (a frame, or a step) in which each wanted pass was begun, and every pass of the families seen untimed anywhere.
    const read = () => page.evaluate(({ want, encoder }) => {
      const groups = window.passGroups ?? [];
      const found = {};
      for (const label of want) {
        const g = groups.findLast((x) => x.label === encoder && x.passes.some((p) => p.label === label));
        found[label] = g ? g.passes : null;
      }
      const all = new Map();
      let fullest = null;
      for (const g of groups) {
        for (const p of g.passes) {
          if (p.resolve) continue;
          const was = all.get(p.label);
          all.set(p.label, { label: p.label, encoder: g.label, untimed: (was?.untimed ?? 0) + (p.set === null ? 1 : 0), seen: (was?.seen ?? 0) + 1 });
        }
        if (g.label !== encoder) continue;
        const timed = g.passes.filter((p) => !p.resolve && p.set !== null);
        if (timed.length && (!fullest || timed.length > fullest.used)) fullest = { used: timed.length, places: timed[0].places / 2 };
      }
      return { found, all: [...all.values()], fullest, groups: groups.length, mine: groups.filter((g) => g.label === encoder).length };
    }, { want: run.want, encoder: run.encoder });
    // Ninety seconds for the passes to begin (they do within a few once the effect is on), so five red runs still end inside the check's timeout with their lines printed.
    let got = null;
    for (let i = 0; i < 180; i++) {
      await page.waitForTimeout(500);
      got = await read();
      if (run.want.every((l) => got.found[l])) break;
    }
    // Then MORE_GROUPS more frames (or steps), counted and not slept for, so a pass that is only untimed now and then is seen: software WebGPU can take a second over one step.
    const sofar = got.mine;
    for (let i = 0; i < 80 && got.mine < sofar + MORE_GROUPS; i++) { await page.waitForTimeout(500); got = await read(); }
    const more = got.mine - sofar;
    const missing = run.want.filter((l) => !got.found[l]);
    console.log(`\n${run.name} (look ${run.look}${run.set ? `, with ${Object.entries(run.set).map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}${run.pour ? ', a picture poured' : ''})`);
    check(`the app begins ${run.want.length === 1 ? 'its pass' : `its ${run.want.length} passes`}`, engine.startsWith('WebGPU ·') && missing.length === 0,
      `${engine || 'no engine'}; ${got.groups} frames and steps watched${missing.length ? `; never begun: ${missing.join(', ')}` : ''}`);

    // In the total: each wanted pass writes both its times into the anchor's set, and no place in its frame is written twice.
    const bad = [];
    for (const label of run.want) {
      const passes = got.found[label];
      if (!passes) continue;
      const anchor = passes.find((p) => !p.resolve && p.label === run.anchor);
      const mine = passes.find((p) => !p.resolve && p.label === label);
      if (!anchor || anchor.set === null) { bad.push(`${label}: its ${run.encoder} has no timed '${run.anchor}' pass to share a set with`); continue; }
      if (mine.set === null) { bad.push(`${label}: not timed`); continue; }
      if (mine.set !== anchor.set) { bad.push(`${label}: timed into a set of its own, not the one '${run.anchor}' writes into`); continue; }
      if (mine.from === null || mine.to === null) { bad.push(`${label}: only ${mine.from === null ? 'its end' : 'its start'} is written`); continue; }
      // Resolved after it, on its own encoder: a place the profiler never resolves, or resolves before the pass is begun, is not in this frame's total.
      const after = passes.slice(passes.indexOf(mine) + 1).find((p) => p.resolve && p.set === mine.set);
      if (!after || mine.from < after.first || mine.to >= after.first + after.count) { bad.push(`${label}: its places (${mine.from}, ${mine.to}) are ${after ? `outside what is resolved (${after.first} to ${after.first + after.count - 1})` : 'never resolved on its encoder after it'}`); continue; }
      const taken = new Map();
      for (const p of passes) if (!p.resolve && p.set === anchor.set) for (const at of [p.from, p.to]) if (at !== null) taken.set(at, (taken.get(at) ?? 0) + 1);
      if (taken.get(mine.from) > 1 || taken.get(mine.to) > 1) bad.push(`${label}: its places (${mine.from}, ${mine.to}) are written by another pass too`);
    }
    const timedCount = run.want.filter((l) => got.found[l]).length - bad.length;
    check('each is in the GPU total, at a place of its own', missing.length === 0 && bad.length === 0,
      `${timedCount} of ${run.want.length} write their times where '${run.anchor}' does${bad.length ? `; ${bad.join('; ')}` : ''}`);

    const family = got.all.filter((p) => FAMILY.test(p.label));
    const familyUntimed = family.filter((p) => p.untimed > 0);
    check('no pass of the new effects is begun untimed', family.length > 0 && familyUntimed.length === 0,
      family.length ? `${family.length} kinds begun, ${familyUntimed.length} untimed${familyUntimed.length ? ` (${familyUntimed.map((p) => `${p.label} ${p.untimed} of ${p.seen}`).join(', ')})` : ''}` : 'none of them was begun');

    check('the profiler has a place for every pass of the fullest frame', !!got.fullest && got.fullest.used < got.fullest.places,
      got.fullest ? `${got.fullest.used} timed passes in the fullest ${run.encoder}, ${got.fullest.places} places` : `no timed ${run.encoder} seen`);

    // These lines read what the page asks for, and a page goes on asking after its GPU process has ended: that is how the lens failed here before 19ak-a9b.
    // Only where the browser has a window: a headless one on a server loses its device as it presents whatever is drawn, and the app makes another (scripts/chromium.mjs, "a window to present into").
    if (run.present) check('the page kept its GPU device and went on drawing', lost.length === 0 && more >= MORE_GROUPS,
      lost.length ? lost.slice(0, 2).join(' | ') : `${more} more ${run.encoder}s of ${MORE_GROUPS} after the passes were seen`);

    for (const p of got.all) if (p.untimed > 0 && !FAMILY.test(p.label) && (p.encoder === 'frame' || p.encoder === 'step')) olderUntimed.add(`${p.label || 'no label'} (${p.encoder})`);
    await page.close();
    await own?.close();
  }
} finally {
  await browser.close();
  stop();
}
if (olderUntimed.size) console.log(`\nnot judged here, older passes still untimed: ${[...olderUntimed].sort().join(', ')}`);
console.log(`\n${passed} ok, ${failed} failed${failed ? ', FAILED' : ''}`);
process.exit(failed ? 1 : 0);
