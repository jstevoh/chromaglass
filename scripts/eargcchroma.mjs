/*
  The ear's chroma against the sort it replaced, for `npm run eargc` (PLAN
  54i-3f). eargc.mjs is past eighty kilobytes, so the streams and the old way
  live here, beside it, and the line itself stays in eargc.mjs.

  What changed. `ChromaEar` (src/lib/chroma.ts) takes, for every bin it reads,
  the median of that bin over the last quarter second of frames, and until
  2026-12-19 it found each median by insertion-sorting the window's values
  afresh on every push: some 200 bins times up to 32 values, every hop of the
  worklet's ear, 11.6% of the ear's CPU samples in `npm run onsettime`'s
  profile. 54i-3f keeps each bin's column sorted between pushes and only takes
  out the frames that left the window and opens in the one that came, which
  read 2.5%. A median does not depend on the order its values arrived in, so
  the profile it gives should be the old one bit for bit; this file holds that.

  The old way is written out below as it was (`sortedEar`): a ring of 32 frames
  with their times, the slots whose time is within the window found once a
  push, each bin's live values insertion-sorted in slot order, the middle one
  (or the mean of the middle two) taken, and the profile made from those
  medians by `chromaFromDb`, which finds the loudest median and calls the same
  peak-picking `ChromaEar.pushFrom` calls (the old class computed that loudest
  median itself, over the same bins, with the same `>`). Every output of every
  push is compared with `Object.is`, so a sign of zero or a NaN counts.

  The streams are the ways a window can move: the worklet's hop (187.5 a
  second, so the ring's 32 slots span 0.165 s, inside the window, and each
  push only the slot it overwrites leaves), the
  frame-driven ear at 30 frames a second, a jittered clock, a clock that steps
  back (the slots whose time is now ahead of it leave and come back), a NaN in
  one bin now and then (a NaN breaks a sorted column's order, so the new ear
  sorts afresh while one is live), a NaN time, quantized levels (ties), a
  reset, a sample rate that changes mid-stream, a gap in the frames longer
  than the window (every slot leaves at once), bins at -Infinity (what real
  silence gives), and bins of nothing but +0, -0 and -1 dB, where the old
  sort's order of arrival and the columns' can put a zero of the other sign
  in the middle (chroma.ts says why the profile can't see it). Each stream
  also counts the pushes that took the full sort again: none on a steady
  clock, or the columns are not what is being measured, and some where a NaN
  or a clock stepping back owes one. The control takes the
  lower of the middle two for an even window, as a median kept another way
  might, and must disagree: it shows the comparison can see a wrong median.
*/

export const CHROMA_STREAMS = ['worklet hop', '30 fps', 'jitter', 'clock back', 'NaN bins', 'NaN time', 'ties', 'reset', 'rate change', 'gap', '-Inf bins', 'signed zeros'];

/** The old sort-per-push ear, as chroma.ts had it before 54i-3f. `lower` takes the lower middle (the control). */
function sortedEar(chromaFromDb, windowSec, lower) {
  let ring = [], times = null, pos = 0, lastHz = 0, lastN = -1, first = 0, last = 0, med = null;
  const col = new Float64Array(32), live = new Int32Array(32);
  return {
    reset() { ring = []; times = null; pos = 0; lastHz = 0; lastN = -1; },
    push(db, hz, time, out, chromaRange) {
      const n = db.length;
      if (hz !== lastHz || n !== lastN) {
        lastHz = hz; lastN = n;
        ({ first, last } = chromaRange(hz, n));
        ring = Array.from({ length: 32 }, () => new Float64Array(n));
        times = new Float64Array(32).fill(-Infinity);
        pos = 0;
        med = new Float64Array(n).fill(-Infinity);
      }
      const slot = ring[pos];
      for (let k = first - 1; k <= last + 1; k++) slot[k] = db[k];
      times[pos] = time;
      pos = (pos + 1) % 32;
      let m = 0;
      for (let j = 0; j < 32; j++) if (time >= times[j] && time - times[j] < windowSec - 1e-9) live[m++] = j;
      for (let k = first - 1; k <= last + 1; k++) {
        for (let a = 0; a < m; a++) {
          const v = ring[live[a]][k];
          let b = a;
          while (b > 0 && col[b - 1] > v) { col[b] = col[b - 1]; b--; }
          col[b] = v;
        }
        const h = m >> 1;
        med[k] = m % 2 ? col[h] : lower ? col[h - 1] : 0.5 * (col[h - 1] + col[h]);
      }
      chromaFromDb(med, hz, out);
    },
  };
}

/** The frames of one stream: `{ t }`, `{ reset: true }`, with `nan`, `ties`, `inf`, `zeros` or `hz` set where the stream asks. */
function framesOf(name, rand) {
  const seq = (fps, sec, t0 = 0) => Array.from({ length: Math.round(fps * sec) }, (_, i) => ({ t: t0 + i / fps }));
  switch (name) {
    case 'worklet hop': return seq(48000 / 256, 5);
    case '30 fps': return seq(30, 10);
    case 'jitter': { let t = 0; return Array.from({ length: 900 }, () => ({ t: (t += 0.004 + rand() * 0.03) })); }
    case 'clock back': return [...seq(60, 3), ...seq(60, 3, 2.8), ...seq(60, 3, 1.2)];
    case 'NaN bins': return seq(60, 6).map((f, i) => ({ ...f, nan: i % 97 === 5 }));
    case 'NaN time': return seq(60, 3).map((f, i) => (i === 50 ? { t: NaN } : f));
    case 'ties': return seq(120, 4).map((f) => ({ ...f, ties: true }));
    case 'reset': return [...seq(60, 2), { reset: true }, ...seq(60, 2)];
    case 'rate change': return [...seq(60, 2), ...seq(60, 2, 2).map((f) => ({ ...f, hz: 44100 / 4096 }))];
    case 'gap': return [...seq(60, 2), ...seq(60, 2, 3)];
    case '-Inf bins': return seq(60, 4).map((f) => ({ ...f, inf: true }));
    case 'signed zeros': return seq(90, 4).map((f) => ({ ...f, zeros: true }));
  }
  throw new Error(`no stream ${name}`);
}

/**
 * Pushes every stream into `ChromaEar` and into the old sort, and into the
 * control; returns, per stream, how many frames were pushed, how many gave a
 * profile that is not silent, how many differed in any of the twelve
 * outputs (`Object.is`) and how many took the full sort again, and the
 * control's disagreements over all streams.
 */
export function chromaAgainstSort({ ChromaEar, chromaFromDb, chromaRange, CHROMA_MEDIAN_SEC }) {
  let seed = 5;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const rows = [];
  let control = 0;
  for (const name of CHROMA_STREAMS) {
    const ear = new ChromaEar(), old = sortedEar(chromaFromDb, CHROMA_MEDIAN_SEC, false), low = sortedEar(chromaFromDb, CHROMA_MEDIAN_SEC, true);
    const a = new Float64Array(12), b = new Float64Array(12), c = new Float64Array(12);
    const n = 2049, db = new Float64Array(n);
    let frames = 0, sounding = 0, diff = 0;
    const rebuilt0 = ear.rebuilds;
    for (const f of framesOf(name, rand)) {
      if (f.reset) { ear.reset(); old.reset(); low.reset(); continue; }
      // A spectrum with a partial every 37 bins standing 30 dB over a noise
      // floor that moves from frame to frame, so each bin's median moves too.
      for (let k = 0; k < n; k++) db[k] = -90 + rand() * 80 + (k % 37 === 0 ? 30 : 0);
      if (f.nan) db[200] = NaN;
      if (f.ties) for (let k = 0; k < n; k++) db[k] = Math.round(db[k] / 10) * 10;
      if (f.inf) for (let k = 0; k < n; k++) if (rand() < 0.3) db[k] = -Infinity;
      if (f.zeros) for (let k = 0; k < n; k++) { const r = rand(); db[k] = r < 0.4 ? 0 : r < 0.8 ? -0 : -1; }
      const hz = f.hz ?? 48000 / 4096;
      ear.push(db, hz, f.t, a); old.push(db, hz, f.t, b, chromaRange); low.push(db, hz, f.t, c, chromaRange);
      frames++;
      if (b.some((v) => v !== 0)) sounding++;
      for (let i = 0; i < 12; i++) if (!Object.is(a[i], b[i])) { diff++; break; }
      for (let i = 0; i < 12; i++) if (!Object.is(c[i], b[i])) { control++; break; }
    }
    rows.push({ name, frames, sounding, diff, rebuilds: ear.rebuilds - rebuilt0 });
  }
  return { rows, control };
}
