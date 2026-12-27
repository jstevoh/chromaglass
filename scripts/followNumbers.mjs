/**
 * Two runs' numbers, frame by frame, against each other: the verdict
 * `npm run samelookapp` gives on what a frame was drawn from, and the one
 * `npm run digestclocks` asks whether a slow clock would reach. It stood in
 * samelook-app.mjs, whose file runs as it is read, so a second check could only
 * have kept a copy of it; and a copy of a bar is a bar that drifts.
 */

/*
  The numbers' bar: one percent of how far a number travels over the render,
  or of its size when it stands still. How far, and not how large, because a
  clock that starts at a thousand seconds and runs three percent slow is one
  part in a hundred thousand off its own size.
*/
export const DRIFT = 0.01;
/** Two numbers closer than this are the same one: what is left of a sum that should be nought has no size to be a percent of. */
const NOUGHT = 1e-9;
/** What the plate answers, not what it was asked; and the settings' hash, which a new setting moves by existing (`handed` reads the settings themselves). */
const ANSWERS = /^(meanDensity|rb[A-Z]\w*|settings)$/;
/** Fewer numbers than this in common is a digest that was gutted, not a comparison. */
const ENOUGH = 20;

/** The names a frame's record holds, an object inside it (a map of settings) taken as more names. */
const named = (d, under = '') => Object.entries(d ?? {}).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
  ? named(v, `${under}${k}.`) : [[`${under}${k}`, v]]));
/** A value's parts, so each has its own bar: a list, or a list the digest wrote as text ("0.5,0.5,1"). */
const parts = (v) => {
  if (Array.isArray(v)) return v.flatMap((x) => parts(x && typeof x === 'object' && !Array.isArray(x) ? JSON.stringify(x) : x));
  if (typeof v !== 'string' || !v.includes(',') || v.startsWith('{')) return [v];
  return v.split(',').map((p) => (p !== '' && Number.isFinite(Number(p)) ? Number(p) : p));
};
/** Whether two values are written alike: as many parts, and a list in both or in neither. A magnet's place that became 'none' is not. */
const alike = (v, w) => parts(v).length === parts(w).length
  && (Array.isArray(v) || (typeof v === 'string' && v.includes(','))) === (Array.isArray(w) || (typeof w === 'string' && w.includes(',')));

/**
 * Every number of `b`'s frames against its twin in `a`'s, `a` the tree that is
 * the reference. A name `b` lost fails: nothing says any more what it did. A
 * name only `b` has is a new one, and is said but not judged.
 */
export function follow(a, b, { leave = ANSWERS, enough = ENOUGH, what = 'numbers' } = {}) {
  const [A, B] = [a, b].map((l) => (l ?? []).map((d) => new Map(named(d).filter(([k]) => !leave.test(k)))));
  if (!A.length || A.length !== B.length) return { ok: false, off: [], moving: [], still: [], text: `${A.length} frames of ${what} against ${B.length}` };
  const names = (l) => [...new Set(l.flatMap((d) => [...d.keys()]))];
  const na = names(A), nb = names(B), added = nb.filter((k) => !na.includes(k));
  const off = [], moving = [], still = [];
  let both = 0;
  for (const k of na) {
    if (!nb.includes(k)) { off.push({ k, at: 0, worst: Infinity, was: A[0].get(k), is: 'gone' }); continue; }
    both++;
    const reform = A.findIndex((d, i) => d.has(k) !== B[i].has(k) || !alike(d.get(k), B[i].get(k)));
    if (reform >= 0) { off.push({ k, at: reform, worst: Infinity, was: A[reform].get(k), is: B[reform].get(k) }); continue; }
    const pa = A.map((d) => parts(d.get(k))), pb = B.map((d) => parts(d.get(k)));
    // A list that grows and shrinks over the frames, alike in both trees, is compared as far as each frame has it.
    const wide = Math.max(...pa.map((l) => l.length));
    let moved = false;
    for (let c = 0; c < wide; c++) {
      const va = pa.map((l) => l[c]), vb = pb.map((l) => l[c]);
      let worst = 0, at = -1;
      if ([...va, ...vb].every((v) => typeof v === 'number' && Number.isFinite(v))) {
        const size = Math.max(...va.map(Math.abs), ...vb.map(Math.abs));
        const went = Math.max(Math.max(...va) - Math.min(...va), Math.max(...vb) - Math.min(...vb));
        // A number that moved by less than a millionth of itself stood still, and is held to its size.
        const scale = went > size * 1e-6 ? went : size;
        if (scale === went && went > NOUGHT) moved = true;
        va.forEach((v, i) => { const d = Math.abs(v - vb[i]), part = d > NOUGHT ? d / scale : 0; if (part > worst) worst = part; if (part > DRIFT && at < 0) at = i; });
      } else {
        at = va.findIndex((v, i) => !Object.is(v, vb[i]));
        if (at >= 0) worst = Infinity;
        if (va.some((v) => !Object.is(v, va[0]))) moved = true;
      }
      if (at >= 0) off.push({ k: wide > 1 ? `${k}.${c}` : k, at, worst, was: va[at], is: vb[at] });
    }
    (moved ? moving : still).push(k);
  }
  off.sort((x, y) => x.at - y.at || y.worst - x.worst);
  const ok = off.length === 0 && both >= enough;
  return { ok, off, moving, still, text: `${both} ${what} over ${A.length} frames, ${moving.length} of them moving${off.length
    ? `, ${off.length} apart: ${off.slice(0, 5).map((o) => `${o.k} at frame ${o.at + 1} ${o.was} / ${o.is}${Number.isFinite(o.worst) ? ` (${(o.worst * 100).toFixed(1)} % at worst)` : ''}`).join('; ')}${off.length > 5 ? '; …' : ''}`
    : `, all within ${DRIFT * 100} %`}${both < enough ? `, fewer than the ${enough} it takes` : ''}${added.length ? ` (new in this tree, not judged: ${added.slice(0, 5).join(', ')}${added.length > 5 ? ', …' : ''})` : ''}` };
}
