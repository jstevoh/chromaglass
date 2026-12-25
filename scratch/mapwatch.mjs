// Names every buffer destroyed or unmapped while its mapAsync is pending. Load with NODE_OPTIONS=--import.
import { appendFileSync } from 'node:fs';
const OUT = process.env.MAPWATCH_OUT || '/tmp/mapwatch.log';
const seen = new Map(); let maps = 0; const t0 = Date.now();
const say = (s) => appendFileSync(OUT, `${process.pid} ${((Date.now() - t0) / 1000).toFixed(1)}s ${s}\n`);
function patch(B) {
  const p = B.prototype, pend = new WeakMap();
  const map = p.mapAsync, des = p.destroy, un = p.unmap;
  p.mapAsync = function (...a) {
    maps++; pend.set(this, new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().slice(0, 140)).join(' < '));
    const r = map.apply(this, a); const done = () => pend.delete(this); r.then(done, (e) => { done(); const k = 'reject ' + e.message; const n = (seen.get(k) || 0) + 1; seen.set(k, n); if (n === 1 || n % 50 === 0) say(`MAP REJECTED #${n} label=${this.label} size=${this.size} ${String(e.message).slice(0, 200)}`); }); return r;
  };
  const wrap = (name, f) => function (...a) {
    if (pend.has(this)) {
      const at = new Error().stack.split('\n').slice(2, 7).map((l) => l.trim().slice(0, 140)).join(' < ');
      const k = name + ' ' + at; const n = (seen.get(k) || 0) + 1; seen.set(k, n);
      if (n === 1 || n % 50 === 0) say(`${name} WITH MAP PENDING #${n} label=${this.label} size=${this.size} maps=${maps} AT ${at} MAPPED ${pend.get(this)}`);
    }
    return f.apply(this, a);
  };
  p.destroy = wrap('destroy', des); p.unmap = wrap('unmap', un); say('watching');
}
let val; Object.defineProperty(globalThis, 'GPUBuffer', { configurable: true, get: () => val, set(v) { val = v; try { patch(v); } catch (e) { say('patch failed ' + e); } } });
