/**
 * Known-answer fixtures for the JS ear (PLAN 54i-13d), so the native Swift ear
 * (54i-13b) can be held to `AudioFeatures`, its seventeen onset detectors,
 * `ChromaEar`, and the worklet hop loop (`EarHopReader`) bit for bit.
 *
 *   npm run earfixtures -- --write   regenerate scripts/fixtures/ear/*.json
 *   npm run earfixtures              remake every stream from its JSON recipe,
 *                                    rerun the ear, and compare bit for bit
 *
 * Why this runs `EarHopReader` directly rather than copying its loop: the
 * worklet (`src/lib/earWorklet.ts`) instantiates `EarHopReader` and feeds it
 * 128-sample blocks (`EAR_RENDER_QUANTUM`). Wrapping `reader.features.update`
 * on that instance captures every hop's reading and its `odf` (flux) array,
 * including the intermediate hops where `EarHopReader.push` returns null
 * because no hit landed and `sincePost < lag`, while executing the exact same
 * ring buffer, mono downmix, `AnalyserEmulator`, `AudioFeatures`, and posting
 * rule the worklet runs.
 *
 * Streams (at 48 kHz, 256-sample hop, lag 3, under 100 KB each so they clear
 * both the 200 KB fixture cap and `npm run sizes`'s 100 KB file limit, as
 * plain compact JSON with full-precision IEEE-754 numbers that JSON round-trips
 * bit for bit):
 *
 *   - `kick-hats`          120 bpm kick + noise hats + floor (`eargc.mjs`), 1.8 s
 *   - `held-chord`         held A-minor triad across octaves 4-6, 1.4 s
 *   - `sine-sweep`         log sine sweep 40 Hz -> 16 kHz, 2.2 s
 *   - `white-noise`        seeded white noise (mulberry32), 1.0 s
 *   - `silence-hit`        0.6 s digital silence, kick, high-passed hat, tail, 3.5 s
 *   - `chroma-worklet-hop` `eargcchroma.mjs` synthetic spectrum stream, 2.0 s
 *
 * Every PCM fixture stores `seed` and `recipe` instead of the raw audio so the
 * input can be reconstructed bit for bit in JS or Swift:
 *   - `mulberry32`:
 *       seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
 *       t = imul(seed ^ (seed >>> 15), 1 | seed);
 *       t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t;
 *       return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 *   - `lcg-1103515245`:
 *       seed = (seed * 1103515245 + 12345) & 0x7fffffff;
 *       return seed / 0x7fffffff;
 *
 * Note on `-0`: JSON serialises `-0` as `0`, which parses back as `+0`. The
 * writer rejects any fixture containing `-0` so `Object.is` holds strictly on
 * every round-tripped number.
 *
 * Note on Node/V8 version: the committed fixtures are pinned to CI's
 * `node-version: 22` (V8 12.4). All 58,826 doubles match bit for bit on Node 22;
 * on Node 25.8.2 (V8 14.1, macOS arm64), `sine-sweep` `bands[196][3]` differs
 * by 2 ulps (1 ulp in `Math.log10`) while the other 58,825 doubles match. */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANALYSER_FFT_SIZE, BAND_COUNT, BAND_SOURCES, SOURCE_NAMES } from '../src/lib/audioFeatures.ts';
import { ChromaEar } from '../src/lib/chroma.ts';
import { EAR_RENDER_QUANTUM } from '../src/lib/earHop.ts';
import { EarHopReader } from '../src/lib/earHopReader.ts';

const MAX_BYTES = 100_000;
const SCHEMA_VERSION = 1;
const SAMPLE_RATE = 48_000;
const CHROMA_FFT_SIZE = 4096;
const CHROMA_BINS = CHROMA_FFT_SIZE / 2 + 1;
const CHROMA_HOP = 256;
const BEAT_SOURCE_INDEX = -1;

function findRepoRoot() {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

const FIXTURE_DIR = path.join(findRepoRoot(), 'scripts', 'fixtures', 'ear');

function mulberry32(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lcg1103515245(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function nudgeUlp(x) {
  const buf = new ArrayBuffer(8);
  const f64 = new Float64Array(buf);
  const u64 = new BigUint64Array(buf);
  f64[0] = x;
  u64[0] = x < 0 ? u64[0] - 1n : u64[0] + 1n;
  return f64[0];
}

function makePcm(sampleRate, durationS, seed, recipe) {
  const n = Math.round(sampleRate * durationS);
  const pcm = new Float32Array(n);
  const r = mulberry32(seed);
  switch (recipe.type) {
    case 'kick-hats': {
      // Exact 120 bpm kick-with-hats recipe from scripts/eargc.mjs (~l.1199).
      const beatS = 60 / recipe.bpm;
      for (let b = 0; b * beatS < durationS; b++) {
        const k0 = Math.round(b * beatS * sampleRate);
        const kLen = recipe.kickDurS * sampleRate;
        for (let i = 0; i < kLen && k0 + i < n; i++) {
          pcm[k0 + i] +=
            recipe.kickAmp *
            Math.sin((2 * Math.PI * (recipe.kickBaseHz + recipe.kickSweepHz * Math.exp(-i / recipe.kickSweepTauSamples)) * i) / sampleRate) *
            Math.exp(-i / (recipe.kickDecayS * sampleRate));
        }
        const h0 = Math.round((b * beatS + beatS * 0.5) * sampleRate);
        const hLen = recipe.hatDurS * sampleRate;
        for (let i = 0; i < hLen && h0 + i < n; i++) {
          pcm[h0 + i] += recipe.hatAmp * (r() * 2 - 1) * Math.exp(-i / (recipe.hatDecayS * sampleRate));
        }
      }
      for (let i = 0; i < n; i++) pcm[i] += recipe.noiseAmp * (r() * 2 - 1);
      return pcm;
    }
    case 'held-chord': {
      const gain = recipe.totalAmp / recipe.freqsHz.length;
      for (let i = 0; i < n; i++) {
        const t = i / sampleRate;
        let s = 0;
        for (let f = 0; f < recipe.freqsHz.length; f++) {
          s += Math.sin(2 * Math.PI * recipe.freqsHz[f] * t);
        }
        pcm[i] = gain * s;
      }
      return pcm;
    }
    case 'sine-sweep': {
      const k = Math.log(recipe.endHz / recipe.startHz) / durationS;
      for (let i = 0; i < n; i++) {
        const t = i / sampleRate;
        pcm[i] = recipe.amp * Math.sin((2 * Math.PI * recipe.startHz * (Math.exp(k * t) - 1)) / k);
      }
      return pcm;
    }
    case 'white-noise': {
      for (let i = 0; i < n; i++) pcm[i] = recipe.amp * (r() * 2 - 1);
      return pcm;
    }
    case 'silence-hit': {
      const k0 = Math.round(recipe.kickAtS * sampleRate);
      const kLen = recipe.kickDurS * sampleRate;
      for (let i = 0; i < kLen && k0 + i < n; i++) {
        pcm[k0 + i] +=
          recipe.kickAmp *
          Math.sin((2 * Math.PI * (recipe.kickBaseHz + recipe.kickSweepHz * Math.exp(-i / recipe.kickSweepTauSamples)) * i) / sampleRate) *
          Math.exp(-i / (recipe.kickDecayS * sampleRate));
      }
      // Second-difference high-passed closed hat matching scripts/onsettime.mjs.
      const h0 = Math.round(recipe.hatAtS * sampleRate);
      const hLen = recipe.hatDurS * sampleRate;
      let x1 = 0;
      let x2 = 0;
      for (let i = 0; i < hLen && h0 + i < n; i++) {
        const x = r() * 2 - 1;
        pcm[h0 + i] += recipe.hatAmp * (x - 2 * x1 + x2) * Math.exp(-(i / sampleRate) / recipe.hatDecayS);
        x2 = x1;
        x1 = x;
      }
      return pcm;
    }
    default:
      throw new Error(`unknown pcm recipe type: ${recipe.type}`);
  }
}

function runPcmEar(spec) {
  const pcm = makePcm(spec.sampleRate, spec.durationS, spec.seed, spec.recipe);
  const reader = new EarHopReader(spec.sampleRate);
  const features = reader.features;
  const origUpdate = features.update.bind(features);

  const bands = [];
  const flux = [];
  const chroma = [];
  const onsets = [];
  let hop = 0;
  let badTime = 0;
  let negZero = 0;

  const trackVal = (v) => {
    if (Object.is(v, -0)) negZero++;
    return v;
  };

  features.update = (...args) => {
    const rd = origUpdate(...args);
    const expectedTime = ((hop + 1) * reader.hop) / spec.sampleRate;
    if (!Object.is(rd.time, expectedTime)) badTime++;

    const b = new Array(BAND_COUNT);
    for (let i = 0; i < BAND_COUNT; i++) b[i] = trackVal(rd.bands[i]);
    bands.push(b);

    // `odf` is private in TypeScript but live on the instance at runtime;
    // reading it here avoids copying any of AudioFeatures' flux math.
    const odf = features.odf;
    const f = new Array(SOURCE_NAMES.length);
    for (let i = 0; i < SOURCE_NAMES.length; i++) f[i] = trackVal(odf[i]);
    flux.push(f);

    if (hop % reader.lag === 0) {
      const c = new Array(12);
      for (let i = 0; i < 12; i++) c[i] = trackVal(rd.chroma[i]);
      chroma.push(c);
    }

    for (let r = 0; r < SOURCE_NAMES.length; r++) {
      const o = rd.onsets[SOURCE_NAMES[r]];
      if (o.hit) onsets.push([hop, r, trackVal(o.strength), trackVal(o.at)]);
    }
    if (rd.beat?.hit) onsets.push([hop, BEAT_SOURCE_INDEX, trackVal(rd.beat.strength), trackVal(rd.beat.at)]);

    hop++;
    return rd;
  };

  let posts = 0;
  for (let i = 0; i + EAR_RENDER_QUANTUM <= pcm.length; i += EAR_RENDER_QUANTUM) {
    if (reader.push([pcm.subarray(i, i + EAR_RENDER_QUANTUM)], i) !== null) posts++;
  }

  return {
    data: {
      schema: SCHEMA_VERSION,
      name: spec.name,
      kind: 'pcm',
      sampleRate: spec.sampleRate,
      fftSize: ANALYSER_FFT_SIZE,
      hopSize: reader.hop,
      renderQuantum: EAR_RENDER_QUANTUM,
      lag: reader.lag,
      durationS: spec.durationS,
      samples: pcm.length,
      hops: hop,
      seed: spec.seed,
      recipe: spec.recipe,
      sourceNames: [...SOURCE_NAMES],
      bandNames: [...BAND_SOURCES],
      onsetFormat: ['hop', 'sourceIndex_or_neg1_for_beat', 'strength', 'at'],
      chromaEveryHops: reader.lag,
      bands,
      flux,
      chroma,
      onsets,
    },
    meta: { readerHops: reader.hops, posts, badTime, negZero },
  };
}

function runChromaEar(spec) {
  // Exact spectrum generator from scripts/eargcchroma.mjs (`worklet hop` stream).
  const r = spec.recipe;
  const rand = lcg1103515245(spec.seed);
  const ear = new ChromaEar();
  const db = new Float64Array(spec.bins);
  const out = new Float64Array(12);
  const hzPerBin = spec.sampleRate / spec.fftSize;
  const fps = spec.sampleRate / spec.hopSize;
  const chroma = [];
  let negZero = 0;

  for (let i = 0; i < spec.frames; i++) {
    for (let k = 0; k < spec.bins; k++) {
      db[k] = r.baseDb + rand() * r.spanDb + (k % r.partialEvery === 0 ? r.partialDb : 0);
    }
    ear.push(db, hzPerBin, i / fps, out);
    const row = new Array(12);
    for (let c = 0; c < 12; c++) {
      if (Object.is(out[c], -0)) negZero++;
      row[c] = out[c];
    }
    chroma.push(row);
  }

  return {
    data: {
      schema: SCHEMA_VERSION,
      name: spec.name,
      kind: 'chroma',
      sampleRate: spec.sampleRate,
      fftSize: spec.fftSize,
      hopSize: spec.hopSize,
      hzPerBin,
      bins: spec.bins,
      frames: spec.frames,
      seed: spec.seed,
      recipe: spec.recipe,
      chroma,
    },
    meta: { rebuilds: ear.rebuilds, negZero },
  };
}

const STREAM_SPECS = [
  {
    name: 'kick-hats',
    kind: 'pcm',
    sampleRate: SAMPLE_RATE,
    durationS: 1.8,
    seed: 29,
    recipe: {
      type: 'kick-hats',
      source: 'scripts/eargc.mjs',
      rng: 'mulberry32',
      bpm: 120,
      kickDurS: 0.15,
      kickAmp: 0.9,
      kickBaseHz: 55,
      kickSweepHz: 60,
      kickSweepTauSamples: 800,
      kickDecayS: 0.05,
      hatDurS: 0.03,
      hatAmp: 0.25,
      hatDecayS: 0.006,
      noiseAmp: 0.001,
    },
  },
  {
    name: 'held-chord',
    kind: 'pcm',
    sampleRate: SAMPLE_RATE,
    durationS: 1.4,
    seed: 1,
    recipe: {
      type: 'held-chord',
      rng: 'mulberry32',
      totalAmp: 0.6,
      // A-minor triad across octaves 4-6 so every tone sits above chroma's 2-semitone cutoff.
      freqsHz: [440, 523.2511306011972, 659.2551138257398, 880, 1046.5022612023945, 1318.5102276514797],
    },
  },
  {
    name: 'sine-sweep',
    kind: 'pcm',
    sampleRate: SAMPLE_RATE,
    durationS: 2.2,
    seed: 2,
    recipe: {
      type: 'sine-sweep',
      rng: 'mulberry32',
      startHz: 40,
      endHz: 16000,
      amp: 0.5,
    },
  },
  {
    name: 'white-noise',
    kind: 'pcm',
    sampleRate: SAMPLE_RATE,
    durationS: 1.0,
    seed: 42,
    recipe: {
      type: 'white-noise',
      rng: 'mulberry32',
      amp: 0.2,
    },
  },
  {
    name: 'silence-hit',
    kind: 'pcm',
    sampleRate: SAMPLE_RATE,
    durationS: 3.5,
    seed: 7,
    recipe: {
      type: 'silence-hit',
      rng: 'mulberry32',
      kickAtS: 0.6,
      kickDurS: 0.15,
      kickAmp: 0.9,
      kickBaseHz: 55,
      kickSweepHz: 60,
      kickSweepTauSamples: 800,
      kickDecayS: 0.05,
      hatAtS: 1.1,
      hatDurS: 0.03,
      hatAmp: 0.12,
      hatDecayS: 0.008,
    },
  },
  {
    name: 'chroma-worklet-hop',
    kind: 'chroma',
    sampleRate: SAMPLE_RATE,
    fftSize: CHROMA_FFT_SIZE,
    hopSize: CHROMA_HOP,
    bins: CHROMA_BINS,
    frames: 375,
    seed: 5,
    recipe: {
      type: 'worklet-hop',
      source: 'scripts/eargcchroma.mjs',
      rng: 'lcg-1103515245',
      baseDb: -90,
      spanDb: 80,
      partialEvery: 37,
      partialDb: 30,
    },
  },
];

function diffMatrix(actual, expected, label) {
  if (!Array.isArray(actual) || !Array.isArray(expected)) return { diffs: 1, first: `${label}: not an array` };
  let diffs = 0;
  let first = '';
  const rows = Math.max(actual.length, expected.length);
  for (let i = 0; i < rows; i++) {
    const a = actual[i];
    const b = expected[i];
    if (!Array.isArray(a) || !Array.isArray(b)) {
      diffs++;
      if (!first) first = `${label}[${i}]: row missing`;
      continue;
    }
    const cols = Math.max(a.length, b.length);
    for (let j = 0; j < cols; j++) {
      if (!Object.is(a[j], b[j])) {
        diffs++;
        if (!first) first = `${label}[${i}][${j}]: ${a[j]} !== ${b[j]}`;
      }
    }
  }
  return { diffs, first };
}

function compareFixture(actual, expected) {
  let diffs = 0;
  let first = '';
  const note = (d) => {
    diffs += d.diffs;
    if (!first && d.first) first = d.first;
  };
  const scalarKeys =
    expected.kind === 'chroma'
      ? ['schema', 'name', 'kind', 'sampleRate', 'fftSize', 'hopSize', 'hzPerBin', 'bins', 'frames', 'seed']
      : ['schema', 'name', 'kind', 'sampleRate', 'fftSize', 'hopSize', 'renderQuantum', 'lag', 'durationS', 'samples', 'hops', 'seed', 'chromaEveryHops'];

  for (const k of scalarKeys) {
    if (!Object.is(actual[k], expected[k])) {
      diffs++;
      if (!first) first = `${k}: ${actual[k]} !== ${expected[k]}`;
    }
  }

  if (expected.kind === 'chroma') {
    note(diffMatrix(actual.chroma, expected.chroma, 'chroma'));
  } else {
    note(diffMatrix(actual.bands, expected.bands, 'bands'));
    note(diffMatrix(actual.flux, expected.flux, 'flux'));
    note(diffMatrix(actual.chroma, expected.chroma, 'chroma'));
    note(diffMatrix(actual.onsets, expected.onsets, 'onsets'));
  }
  return { diffs, first };
}

function runSpec(spec) {
  return spec.kind === 'chroma' ? runChromaEar(spec) : runPcmEar(spec);
}

const WRITE = process.argv.includes('--write');

if (WRITE) {
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });
  let failed = 0;
  for (const spec of STREAM_SPECS) {
    const { data, meta } = runSpec(spec);
    if (meta.negZero > 0) {
      console.log(`FAIL ${spec.name} — ${meta.negZero} negative zero value(s) cannot round-trip -0 in JSON`);
      failed++;
      continue;
    }
    const text = `${JSON.stringify(data)}\n`;
    const bytes = Buffer.byteLength(text, 'utf8');
    const outPath = path.join(FIXTURE_DIR, `${spec.name}.json`);
    if (bytes >= MAX_BYTES) {
      console.log(`FAIL ${spec.name} — ${bytes} B >= ${MAX_BYTES} B limit`);
      failed++;
      continue;
    }
    fs.writeFileSync(outPath, text, 'utf8');
    const summary =
      data.kind === 'chroma'
        ? `${data.frames} frames, ${bytes} B`
        : `${data.hops} hops, ${data.onsets.length} onsets, ${data.chroma.length} chroma rows, ${bytes} B`;
    console.log(`wrote scripts/fixtures/ear/${spec.name}.json — ${summary}`);
  }
  if (failed > 0) process.exit(1);
} else {
  let passed = 0;
  let failed = 0;
  const check = (name, ok, detail = '') => {
    if (ok) passed++;
    else failed++;
    console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  };

  const expectedFiles = STREAM_SPECS.map((s) => `${s.name}.json`).sort();
  const actualFiles = fs.existsSync(FIXTURE_DIR)
    ? fs.readdirSync(FIXTURE_DIR).filter((f) => f.endsWith('.json')).sort()
    : [];
  check(
    'fixture directory holds the exact stream set',
    JSON.stringify(actualFiles) === JSON.stringify(expectedFiles),
    `${actualFiles.length}/${expectedFiles.length} files`,
  );

  let controlTarget = null;
  for (const name of expectedFiles) {
    const filePath = path.join(FIXTURE_DIR, name);
    if (!fs.existsSync(filePath)) {
      check(name, false, 'missing fixture file (run npm run earfixtures -- --write)');
      continue;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const bytes = Buffer.byteLength(raw, 'utf8');
    const expected = JSON.parse(raw);
    const { data: actual, meta } = runSpec(expected);
    const cmp = compareFixture(actual, expected);
    const extraOk =
      expected.kind === 'chroma'
        ? meta.rebuilds === 0 && meta.negZero === 0
        : meta.readerHops === expected.hops && meta.posts > 0 && meta.badTime === 0 && meta.negZero === 0;
    const detail =
      expected.kind === 'chroma'
        ? `${cmp.diffs} differing values over ${expected.frames} frames (${meta.rebuilds} rebuilds), ${bytes} B`
        : `${cmp.diffs} differing values over ${expected.hops} hops, ${expected.onsets.length} onsets, ${expected.chroma.length} chroma rows, ${bytes} B`;
    check(
      `${expected.name} matches fixture bit for bit and fits under 100 KB`,
      cmp.diffs === 0 && bytes < MAX_BYTES && extraOk,
      cmp.first ? `${detail}; first: ${cmp.first}` : detail,
    );
    if (!controlTarget && expected.kind === 'pcm') controlTarget = { actual, expected };
  }

  // Control: nudge one non-zero band value by exactly 1 ulp in memory and verify the comparator catches it.
  if (controlTarget) {
    const { actual, expected } = controlTarget;
    const mutated = { ...expected, bands: expected.bands.map((row) => row.slice()) };
    let h = -1;
    let b = -1;
    for (let i = 0; i < mutated.bands.length && h < 0; i++) {
      for (let j = 0; j < mutated.bands[i].length; j++) {
        const v = mutated.bands[i][j];
        if (Number.isFinite(v) && v !== 0 && v !== 1) {
          h = i;
          b = j;
          break;
        }
      }
    }
    const before = mutated.bands[h][b];
    const after = nudgeUlp(before);
    mutated.bands[h][b] = after;
    const ctrl = compareFixture(actual, mutated);
    check(
      'control: one band nudged by 1 ulp in memory reads as a difference',
      h >= 0 && after !== before && ctrl.diffs === 1,
      `${expected.name} bands[${h}][${b}]: ${before} -> ${after}, ${ctrl.diffs} differing value`,
    );
  } else {
    check('control: one band nudged by 1 ulp in memory reads as a difference', false, 'no pcm fixture loaded');
  }

  console.log(`${failed === 0 ? 'ok' : 'FAIL'} ${passed}/${passed + failed} ear fixture checks passed`);
  if (failed > 0) process.exit(1);
}
