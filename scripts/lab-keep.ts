/**
 * The lab, with what `npm run keepliquid`'s lab half needs beside it (PLAN
 * 54r-4): the liquid kept small and read back to plain memory the way the
 * show keeps it (`handOver(KEEP_GRID)` and `readKept`, gpu/fluid/keep.ts),
 * the device then destroyed as a driver would take it, and a solver on a new
 * device opened on what was kept (`uploadKept`, `takeOver`). Its own entry
 * so that the lab every other check opens is not changed by it.
 */
import '../scripts/lab-entry';
import type { WebGPUFluid } from '../src/gpu/fluid';
import { KEEP_GRID, keptFinite, readKept, uploadKept, type KeptLiquid } from '../src/gpu/fluid/keep';
import { keepLiquid, makeLiquidRing, ringLay, ringReport } from '../src/engine/liquidRing';
import type { FluidSimulation } from '../src/sim/fluidSimulation';

const lab = (window as unknown as { lab: { solver: () => WebGPUFluid; create: (N: number) => Promise<unknown>; step: (n: number, params: object) => Promise<unknown> } }).lab;
let kept: KeptLiquid | null = null;
const sameBytes = (a?: ArrayBuffer, b?: ArrayBuffer) => {
  if (!a || !b || a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
};
/**
 * The solver's next keep makes new scratch (the old set stays its disposer's,
 * and goes with it), so what that keep gives cannot be left over from the
 * last one's buffers or read through the last one's bind groups.
 */
const freshScratch = (s: WebGPUFluid) => { (s as unknown as { keepPool?: unknown }).keepPool = undefined; };
/**
 * Turn the fields every keep of this check's plate copies to their other
 * ping-pong side. A step on this plate swaps each an even number of times,
 * so stepping alone always finds a field where it was (measured: eight
 * stepped keeps made no group the first had not); other looks swap an odd
 * number, so both sides must be met.
 */
const otherSide = (s: WebGPUFluid) => {
  const f = s as unknown as Record<'mix' | 'dye' | 'vel' | 'phase', { swap(): void }>;
  f.mix.swap(); f.dye.swap(); f.vel.swap(); f.phase.swap();
};
const deviceOf = (s: WebGPUFluid) => (s as unknown as { device: GPUDevice }).device;
/**
 * A keep takes only kernels already built and gives null until they are
 * (gpu/fluid/keep.ts, PLAN 53-12d): the show's ring then keeps again 3 s
 * later. The lab asks again every 50 ms instead, for as long as SwiftShader
 * takes to build them off the frame (bounded at 60 s, then null as before),
 * so this check still reads a keep, the first one included.
 */
async function handOverBuilt(at: number) {
  const until = performance.now() + 60_000;
  for (;;) {
    const carry = lab.solver().handOver(at);
    if (carry || performance.now() > until) return carry;
    await new Promise((r) => setTimeout(r, 50));
  }
}

(window as unknown as { keepLab: unknown }).keepLab = {
  grid: KEEP_GRID,
  /** Keep the plate as the show does; what was kept, or null. */
  async keep(at = KEEP_GRID) {
    const carry = await handOverBuilt(at);
    kept = carry ? await readKept(carry, performance.now()) : null;
    return kept && { n: kept.n, fields: Object.keys(kept.fields), bytes: kept.bytes, finite: keptFinite(kept), mixBeads: kept.scalars.mixBeads ?? null, folded: carry?.mixBeads ?? null };
  },
  /**
   * Destroy the lab's device and open a new lab (its own adapter's device)
   * at `N`; with `lay`, the kept liquid uploaded to it and taken over by its
   * solver. The new lab is what is left open.
   */
  async lose(N: number, lay = true) {
    const dev = deviceOf(lab.solver());
    dev.destroy();
    const info = await dev.lost;
    await lab.create(N);
    const s = lab.solver();
    const fresh = deviceOf(s);
    if (!lay || !kept) return { reason: info.reason, taken: false, other: fresh !== dev };
    const carry = uploadKept(fresh, kept);
    const taken = s.takeOver(carry);
    await fresh.queue.onSubmittedWorkDone();
    carry.destroy();
    return { reason: info.reason, taken, other: fresh !== dev, mixBeads: carry.mixBeads ?? null, keptBeads: kept.scalars.mixBeads ?? null };
  },
  /**
   * How many textures and buffers each of `n` keeps in a row asks the device
   * for (PLAN 54r-1n-i). The show keeps every 3 s for as long as Lava Lamp
   * plays, and each keep used to make ~9 textures and ~9 read buffers and
   * destroy them again; WebKit holds on to what a page makes, so that churn
   * grew the native app's memory by tens of MB a look. The keep now draws on
   * the solver's own scratch (KeepPool, gpu/fluid/keep.ts), so only the first
   * keep should make anything. The control is a move's carry (`handOver(0)`),
   * which still makes its own textures every time: if it counted 0 too, the
   * count would be blind.
   *
   * Bind groups are counted beside them (PLAN 54r-1n-j): not GPU memory, but
   * a proxy WebKit may keep all the same, and the bead fold's was made by
   * every keep. `folded` says the plate had beads to fold at each keep, or
   * the count would be of a pass that never ran. With `steps`, the solver
   * steps once between keeps at those settings and its fields are turned to
   * their other ping-pong side (`otherSide`), so the first such keep must
   * make groups and, once both sides have been met, none may.
   */
  async creates(n = 3, steps: object | null = null) {
    const dev = deviceOf(lab.solver());
    const count = { tex: 0, buf: 0, group: 0 };
    const group = dev.createBindGroup.bind(dev);
    const tex = dev.createTexture.bind(dev);
    const buf = dev.createBuffer.bind(dev);
    dev.createTexture = (d: GPUTextureDescriptor) => { count.tex++; return tex(d); };
    dev.createBuffer = (d: GPUBufferDescriptor) => { count.buf++; return buf(d); };
    dev.createBindGroup = (d: GPUBindGroupDescriptor) => { count.group++; return group(d); };
    try {
      const keeps: { tex: number; buf: number; group: number; read: boolean; folded: boolean }[] = [];
      for (let i = 0; i < n; i++) {
        if (steps) { await lab.step(1, steps); otherSide(lab.solver()); }
        count.tex = count.buf = count.group = 0;
        const carry = await handOverBuilt(KEEP_GRID);
        const read = carry ? await readKept(carry, performance.now()) : null;
        keeps.push({ ...count, read: !!read, folded: !!carry?.mixBeads });
      }
      count.tex = count.buf = count.group = 0;
      const move = await handOverBuilt(0);
      const control = { ...count, given: !!move };
      move?.destroy();
      return { keeps, control };
    } finally {
      dev.createTexture = tex;
      dev.createBuffer = buf;
      dev.createBindGroup = group;
    }
  },
  /**
   * Whether a keep through held bind groups reads the side the fields are on
   * now (PLAN 54r-1n-j): a held group is a held source, and one matched
   * wrongly would hand over the last side's liquid with every count above
   * still 0. A keep on each side, so both sides' groups are held; then on
   * each again, against a keep of the same side through new scratch, byte for
   * byte. `differ` is how many fields the two sides hold different bytes in:
   * with none, the wrong side would read the same and nothing was asked.
   */
  async sides() {
    const s = lab.solver();
    const pool = s as unknown as { keepPool?: unknown };
    const keep = () => handOverBuilt(KEEP_GRID).then((c) => c && readKept(c, 1));
    const names = (k: KeptLiquid) => Object.keys(k.fields) as (keyof KeptLiquid['fields'])[];
    const equal = (a: KeptLiquid, b: KeptLiquid) => names(a).filter((f) => sameBytes(a.fields[f]?.bytes, b.fields[f]?.bytes)).length;
    await keep(); otherSide(s); await keep(); otherSide(s);
    const held = pool.keepPool;
    const a = await keep(); otherSide(s);
    const b = await keep(); otherSide(s);
    if (!a || !b || pool.keepPool !== held) return null;
    freshScratch(s);
    const a2 = await keep(); otherSide(s);
    freshScratch(s);
    const b2 = await keep(); otherSide(s);
    if (!a2 || !b2) return null;
    return { fields: names(a).length, same: [equal(a, a2), equal(b, b2)], differ: names(a).length - equal(a, b) };
  },
  /**
   * A keep whose solver goes while its read is in flight (PLAN 54r-1n-k): a
   * grid move disposes the solver it moved from, and the keep it had started
   * must still come back whole. First a keep read alone, then the same plate
   * kept again through new scratch (so the first one's bytes are not what is
   * read) and, with that read's maps still pending, `how` done to it:
   * the solver disposed, or (the control) the device destroyed, which is the
   * one loss a keep cannot survive. Every scratch texture and read buffer
   * the solver's keeps made is counted, and how many of them were destroyed
   * by the end: a read allowed to finish must not leave its buffers behind.
   * What the device itself objected to is counted too.
   */
  async goneMidRead(how: 'solver' | 'device') {
    const s = lab.solver(), dev = deviceOf(s);
    const made: { label: string; gone: boolean; mapState?: () => string }[] = [];
    const watch = <T extends { destroy(): undefined | void; label: string }>(o: T): T => {
      if (!o.label.startsWith('kept ')) return o;
      const m: (typeof made)[number] = { label: o.label, gone: false };
      if ('mapState' in o) m.mapState = () => (o as unknown as GPUBuffer).mapState;
      made.push(m);
      const destroy = o.destroy.bind(o);
      (o as { destroy: () => void }).destroy = () => { m.gone = true; destroy(); };
      return o;
    };
    const tex = dev.createTexture.bind(dev);
    const buf = dev.createBuffer.bind(dev);
    dev.createTexture = (d: GPUTextureDescriptor) => watch(tex(d));
    dev.createBuffer = (d: GPUBufferDescriptor) => watch(buf(d));
    let errors = 0;
    const onError = () => { errors++; };
    dev.addEventListener('uncapturederror', onError);
    try {
      const alone = await handOverBuilt(KEEP_GRID).then((c) => c && readKept(c, 1));
      freshScratch(s);
      const carry = await handOverBuilt(KEEP_GRID);
      if (!alone || !carry) return null;
      const reading = readKept(carry, 2);
      const pending = made.filter((m) => m.mapState?.() === 'pending').length;
      if (how === 'solver') s.dispose(); else dev.destroy();
      const got = await reading;
      if (how === 'solver') await dev.queue.onSubmittedWorkDone(); else s.dispose();
      await new Promise((r) => setTimeout(r, 50));
      const names = Object.keys(alone.fields) as (keyof KeptLiquid['fields'])[];
      return {
        pending, errors, kept: !!got, fields: names.length,
        same: got ? names.filter((f) => sameBytes(alone.fields[f]?.bytes, got.fields[f]?.bytes)).length : 0,
        made: made.length, left: made.filter((m) => !m.gone).map((m) => m.label),
      };
    } finally {
      dev.createTexture = tex;
      dev.createBuffer = buf;
      dev.removeEventListener('uncapturederror', onError);
    }
  },
  /**
   * How much fresh plain memory each of `n` keeps in a row makes when the
   * show's own ring keeps them (`keepLiquid`, PLAN 54r-1n-l): the ArrayBuffers
   * of the newest moment that no earlier keep had made. The ring holds
   * `RING_SIZE` moments and hands what falls off its end to the next keep,
   * so the first four keeps make their own and every later one makes none.
   * Then the newest moment's dye against a keep read on its own at the same
   * plate, byte for byte (memory written over must hold the new moment, not
   * the old one), and the control: two plain keeps (`readKept` with no
   * `take`), each of which must make its own, or a count of 0 above would
   * be counting nothing.
   */
  async recycles(n = 7) {
    const s = lab.solver();
    await handOverBuilt(KEEP_GRID).then((c) => c?.destroy());
    const ring = makeLiquidRing();
    ring.every = 1;
    const fluids = [{ gpu: s } as unknown as FluidSimulation];
    const seen = new Set<ArrayBuffer>();
    const keeps: { fresh: number; fields: number }[] = [];
    for (let i = 0; i < n; i++) {
      const before = ring.kept[0]?.[0];
      keepLiquid(ring, fluids, performance.now() + 10 * (i + 1), false);
      const until = performance.now() + 30_000;
      while (ring.busy[0] && performance.now() < until) await new Promise((r) => setTimeout(r, 5));
      const k = ring.kept[0]?.[0];
      if (!k || k === before) { keeps.push({ fresh: -1, fields: 0 }); continue; }
      const bufs = Object.values(k.fields).map((f) => f!.bytes);
      keeps.push({ fresh: bufs.filter((b) => !seen.has(b)).length, fields: bufs.length });
      for (const b of bufs) seen.add(b);
    }
    const newest = ring.kept[0]?.[0];
    const own = await handOverBuilt(KEEP_GRID).then((c) => c && readKept(c, performance.now()));
    const same = sameBytes(newest?.fields.dye?.bytes, own?.fields.dye?.bytes);
    const plain: number[] = [];
    const prior = new Set(seen);
    for (let i = 0; i < 2; i++) {
      const c = await handOverBuilt(KEEP_GRID);
      const k = c ? await readKept(c, performance.now()) : null;
      plain.push(k ? Object.values(k.fields).filter((f) => !prior.has(f!.bytes)).length : -1);
      if (k) for (const f of Object.values(k.fields)) prior.add(f!.bytes);
    }
    return { keeps, same, held: ring.kept[0]?.length ?? 0, spareBytes: ringReport(ring, 0).spareBytes, plain };
  },
  /**
   * The show's own ring through a keep that throws (PLAN 54r-1n-t): four
   * keeps asked in a row, the second of which finds no memory for its third
   * field. `ArrayBuffer.prototype.slice` is what a keep copies a mapped range
   * out with while the ring is filling, so throwing there, the engine's own
   * RangeError, is the failure as a show would meet it: two fields copied and
   * unmapped, the third still mapped. For each keep, whether it was read
   * (the layer not still marked busy by an earlier one) and whether it
   * landed; then the newest moment against a keep read alone at the same
   * plate, every field byte for byte, since a keep that lands on scratch the
   * thrown one left mapped would hold nothing worth laying. Rejections no
   * one caught are counted over the whole of it.
   */
  async throwsOnce() {
    const s = lab.solver();
    await handOverBuilt(KEEP_GRID).then((c) => c?.destroy());
    const ring = makeLiquidRing();
    ring.every = 1;
    const fluids = [{ gpu: s } as unknown as FluidSimulation];
    const slice = ArrayBuffer.prototype.slice;
    let copies = 0, threw = 0, loose = 0;
    const onLoose = (e: PromiseRejectionEvent) => { loose++; e.preventDefault(); };
    window.addEventListener('unhandledrejection', onLoose);
    const keeps: { asked: boolean; landed: boolean; freed: boolean }[] = [];
    try {
      for (let i = 0; i < 4; i++) {
        const before = ring.kept[0]?.[0];
        const asked = !ring.busy[0];
        copies = 0;
        if (i === 1) {
          ArrayBuffer.prototype.slice = function (this: ArrayBuffer, ...a: [number, number?]) {
            if (++copies === 3) { threw++; throw new RangeError('Array buffer allocation failed'); }
            return slice.apply(this, a);
          };
        }
        keepLiquid(ring, fluids, performance.now() + 10 * (i + 1), false);
        // A keep that never frees its layer is waited on for as long as it takes to throw and a second more, not for ever.
        let until = performance.now() + 30_000;
        while (ring.busy[0] && performance.now() < until) {
          if (!asked || (threw && i === 1)) until = Math.min(until, performance.now() + 1000);
          await new Promise((r) => setTimeout(r, 5));
        }
        ArrayBuffer.prototype.slice = slice;
        const k = ring.kept[0]?.[0];
        keeps.push({ asked, landed: !!k && k !== before, freed: !ring.busy[0] });
      }
      // The browser tells of an uncaught rejection in a task of its own.
      await new Promise((r) => setTimeout(r, 50));
    } finally {
      ArrayBuffer.prototype.slice = slice;
      window.removeEventListener('unhandledrejection', onLoose);
    }
    const newest = ring.kept[0]?.[0];
    const own = await handOverBuilt(KEEP_GRID).then((c) => c && readKept(c, performance.now()));
    const names = own ? Object.keys(own.fields) as (keyof KeptLiquid['fields'])[] : [];
    const { failed, failedWith } = ringReport(ring, 0);
    return {
      keeps, threw, loose, held: ring.kept[0]?.length ?? 0, fields: names.length,
      same: names.filter((f) => sameBytes(newest?.fields[f]?.bytes, own?.fields[f]?.bytes)).length,
      failed, failedWith,
    };
  },
  /** The dye at the solver's own grid (rgba, N²). */
  async dye() { const s = lab.solver(); return { n: s.N, data: Array.from(await s.readField('dye', 'gpu')) }; },
  /**
   * The show's own choice between kept moments (`ringLay`): a ring whose
   * newest moment has one NaN written into its `name` field and whose older
   * one is clean, laid on a stand-in layer. What `keptFinite` says of each,
   * and which one the layer was given (by its age: the poisoned one is 1 ms
   * old, the clean one 2 ms), and that a carry was given at all.
   */
  async passOver(name: keyof KeptLiquid['fields']) {
    const clean = kept;
    const carry = await handOverBuilt(KEEP_GRID);
    const bad = carry ? await readKept(carry, performance.now()) : null;
    const f = bad?.fields[name];
    if (!clean || !bad || !f) return null;
    new Float32Array(f.bytes)[5] = NaN;
    bad.at = 999; clean.at = 998;
    const ring = makeLiquidRing();
    ring.kept = [[bad, clean]];
    const layer = { carry: null } as unknown as FluidSimulation;
    const laid = ringLay(ring, deviceOf(lab.solver()), [layer], 1000);
    const given = !!layer.carry;
    layer.carry?.destroy();
    return { badFinite: keptFinite(bad), cleanFinite: keptFinite(clean), laid, given, last: ring.last };
  },
};
