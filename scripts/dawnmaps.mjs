/**
 * Does a dawn.node outlive a buffer let go of while its map is still waiting (PLAN 13-native-9e)?
 *
 *   npm run dawnmaps                       the stock package, which must still die here
 *   CG_DAWN_NODE=<path> npm run dawnmaps   that build must live, and the stock package must die
 *   ... -- --only-built                    that build alone (mac/dawn/build.sh's last step)
 *
 * The Mac app's plate helper ended with exit 11, in most app runs on some days and one of eleven
 * on another, five to seventy-three seconds in. The cause is Dawn's Node binding, not the engine: a page may destroy or unmap a
 * buffer whose `mapAsync` has not come back, the binding rejects the promise at once, a garbage
 * collection takes the promise and frees the binding's record of it, and Dawn's own answer for
 * the map then arrives and reads that freed record. `mac/dawn/apply.mjs` carries the repair and
 * says why it is the right one. `npm run surfaceports` holds the repair's text; this holds that
 * it works, which only a compiled dawn.node can say.
 *
 * Four arms, each in its own Node so a death is an exit code and not the end of this script:
 *
 *   control   keeps each buffer, waits for its map, then unmaps and destroys it: an ordinary
 *             readback. Every map must resolve.
 *   destroy   destroys each buffer with its map waiting. Every map must reject.
 *   unmap     unmaps it instead. Every map must reject.
 *   drop      lets go of the buffer altogether, its map waiting. Every map must reject: the
 *             collector takes the JavaScript wrapper, and the wrapper takes Dawn's buffer with it.
 *
 * The collection between the reject and Dawn's answer is what made the fault come and go, so
 * each arm forces one (`--expose-gc`) every turn. The freed record can still be intact when it is
 * read, and then the fault passes unseen (the published package lived through two or three of its
 * ten runs), so each run also asks the platform's allocator to overwrite memory as it is freed.
 * With that, builds without the repair died in 34 of 36 destroy and unmap runs on
 * software Vulkan.
 *
 * The drop arm is for the repair's other half, the wrapper freed while its map waits. A build
 * with only the promise mended died in eight of eight drop runs and lived through every destroy
 * and unmap run, so without this arm half a repair reads green. The published package mostly
 * lives through it, so its control is made of the other two: it must die at least once across its
 * destroy and unmap runs. If it ever stops dying, either Dawn has mended this upstream (and the
 * repair can go when the pinned version moves) or this script has stopped reaching the fault, and
 * in both cases a green line for the built one means nothing.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TURNS = 300;
const PER_TURN = 8;
const RUNS = 5;
const ARMS = ['control', 'destroy', 'unmap', 'drop'];
const WHAT = {
  control: 'a buffer mapped and waited for',
  destroy: 'a buffer destroyed with its map waiting',
  unmap: 'a buffer unmapped with its map waiting',
  drop: 'a buffer let go of with its map waiting',
};
/** Each platform's own word to its allocator (macOS, glibc) to overwrite memory as it is freed. */
const SPOILED = { MallocScribble: '1', MALLOC_PERTURB_: '85' };
const DAWN_NPM = '0.6.2';
const CACHE = join(fileURLToPath(new URL('..', import.meta.url)), 'node_modules', '.cache', 'dawnplate');
const NO_ADAPTER = 9;
/** A run is about two seconds on a real GPU and under ten on software Vulkan. */
const RUN_LIMIT_MS = 120_000;

/** One arm, in a Node of its own: prints how its maps settled, or dies trying. */
async function runArm(arm, dawnFile) {
  const dawn = dawnFile.endsWith('.node') ? createRequire(import.meta.url)(dawnFile) : await import(pathToFileURL(dawnFile).href);
  Object.assign(globalThis, dawn.globals);
  const gpu = dawn.create([]);
  const adapter = await gpu.requestAdapter();
  if (!adapter) process.exit(NO_ADAPTER);
  const device = await adapter.requestDevice();
  // Held for the whole run, as the plate's host holds them. Dawn's event pump keeps a bare pointer
  // to its instance, so a `gpu` nothing holds is collected under it and every arm dies, the
  // control too; and a device let go of rejects the last turn's maps. Neither is what is read here.
  const held = new Set([gpu, device]);
  const SIZE = 65536;
  const source = device.createBuffer({ size: SIZE, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
  const settled = { resolved: 0, rejected: 0 };
  const turn = () => new Promise((r) => setImmediate(r));
  // The drop arm's handlers are made out here and never name the buffer. A handler written inside
  // `one` holds the buffer until its map has settled, so nothing was ever let go of: counted, none
  // of 2400 wrappers was gone when its map came back that way, and all 2400 are this way.
  const count = [() => { settled.resolved++; }, () => { settled.rejected++; }];
  const keep = (buffer, mapped) => {
    held.add(buffer);
    mapped.then(() => { count[0](); held.delete(buffer); buffer.unmap(); buffer.destroy(); }, count[1]);
  };
  const one = () => {
    const buffer = device.createBuffer({ size: SIZE, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const encoder = device.createCommandEncoder();
    encoder.copyBufferToBuffer(source, 0, buffer, 0, SIZE);
    device.queue.submit([encoder.finish()]);
    // Nothing keeps the promise, as nothing in the engine does once its handlers are on it.
    const mapped = buffer.mapAsync(GPUMapMode.READ);
    if (arm === 'control') keep(buffer, mapped); else mapped.then(...count);
    if (arm === 'destroy') buffer.destroy();
    if (arm === 'unmap') buffer.unmap();
  };
  for (let i = 0; i < TURNS; i++) {
    for (let k = 0; k < PER_TURN; k++) one();
    // The handlers run first, so that nothing holds the settled promises when the collector comes.
    await null;
    globalThis.gc();
    await turn();
  }
  // The last turns' maps are still with the GPU: wait for what is owed, not for a fixed time.
  const until = Date.now() + 10_000;
  while (settled.resolved + settled.rejected < TURNS * PER_TURN && Date.now() < until) await turn();
  console.log(JSON.stringify(settled));
  held.clear();
  process.exit(0);
}

/** Runs an arm and says how it ended: `{ code, signal, settled }`. */
function play(arm, dawnFile) {
  return new Promise((done) => {
    const child = spawn(process.execPath, ['--expose-gc', fileURLToPath(import.meta.url), '--arm', arm, dawnFile], { env: { ...process.env, ...SPOILED }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), RUN_LIMIT_MS);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      let settled = null;
      try { settled = JSON.parse(out.trim().split('\n').pop()); } catch { /* it died before it could say */ }
      done({ code, signal, settled, err: err.trim().split('\n').pop() ?? '' });
    });
  });
}

/** What killed a run, or null if it said its piece and left. A timeout's own SIGKILL is not a crash. */
const crash = (r) => (r.signal && r.signal !== 'SIGKILL' ? r.signal : r.code > 128 ? `exit ${r.code}` : null);

/** The published package, in the same cache `scripts/dawnplate.mjs` fills: the Dawn with no repair in it. */
function stockDawn() {
  const dir = join(CACHE, `npm-${DAWN_NPM}`);
  const index = join(dir, 'node_modules', 'webgpu', 'index.js');
  if (!existsSync(index)) {
    const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', `webgpu@${DAWN_NPM}`], { stdio: ['ignore', 2, 'inherit'] });
    if (r.status !== 0) throw new Error('npm could not install webgpu');
  }
  return index;
}

let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };

/** Every arm `RUNS` times, one after another: side by side they would share the GPU and change each other's timing. */
async function readArms(dawnFile, arms) {
  const runs = {};
  for (const arm of arms) {
    runs[arm] = [];
    for (let i = 0; i < RUNS; i++) {
      const r = await play(arm, dawnFile);
      if (r.code === NO_ADAPTER) {
        console.log('FAIL no WebGPU adapter here, so nothing was read. In the cloud: apt-get install mesa-vulkan-drivers');
        process.exit(1);
      }
      runs[arm].push(r);
    }
  }
  return runs;
}

const told = (runs) => runs.map((r) => crash(r) ?? (r.settled ? `${r.settled.resolved} resolved, ${r.settled.rejected} rejected` : `no answer (exit ${r.code ?? r.signal}) ${r.err}`)).join('; ');

const at = process.argv.indexOf('--arm');
if (at > 0) await runArm(process.argv[at + 1], process.argv[at + 2]);

const onlyBuilt = process.argv.includes('--only-built');
const built = process.env.CG_DAWN_NODE ? resolve(process.env.CG_DAWN_NODE) : null;
if (onlyBuilt && !built) throw new Error('--only-built needs CG_DAWN_NODE, the dawn.node to read');

if (built) {
  const all = TURNS * PER_TURN;
  const runs = await readArms(built, ARMS);
  for (const arm of ARMS) {
    const rejects = arm !== 'control';
    const want = rejects ? { resolved: 0, rejected: all } : { resolved: all, rejected: 0 };
    const good = runs[arm].filter((r) => r.code === 0 && r.settled?.resolved === want.resolved && r.settled?.rejected === want.rejected).length;
    line(good === RUNS, `${WHAT[arm]}: the built dawn.node lives and all ${all} maps ${rejects ? 'reject' : 'resolve'} in ${good} of ${RUNS} runs${good === RUNS ? '' : ` (${told(runs[arm])})`}`);
  }
}

if (!onlyBuilt) {
  const runs = await readArms(stockDawn(), ['control', 'destroy', 'unmap']);
  const died = [...runs.destroy, ...runs.unmap].filter(crash).length;
  // The control arm shows that the deaths come from the early let-go: Dawn on this machine maps and reads back without dying.
  line(runs.control.every((r) => r.code === 0 && r.settled?.resolved === TURNS * PER_TURN), `control: the stock package maps and waits without harm (${told(runs.control)})`);
  line(died > 0, `control: the stock package, without the repair, still dies of it: ${died} of ${2 * RUNS} runs (destroy: ${told(runs.destroy)}. unmap: ${told(runs.unmap)})`);
}

process.exit(failed ? 1 : 0);
