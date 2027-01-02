#!/usr/bin/env node
/**
 * Foam Light: the meniscus's wall and the foam that holds through the music.
 *
 *   npm run foamlight      (any adapter that computes: scripts/lab.mjs)
 *   npm run foamlight -- --part=look   (A-D: the wall, with its control)
 *   npm run foamlight -- --part=cords  (A, B, E: the cords keep the foam)
 *
 * PLAN 47b-6, 47b-7, 47z-9. The owner's macro films of soap foam
 * (2026-11-28, "ours look like sad illustrated versions") draw every border
 * as a thick glassy band; ours drew a hairline each side of a film. The
 * Meniscus dial gives each drop's edge the half-round wall it is in the gap
 * (wgsl/fluid/meniscus.ts says why and how), and Foam Light lays Foam Cells'
 * crowd clear, under Dark Field. Separately, Foam Cells lost its foam to the
 * music within seconds on the Mac (2026-11-13: merging from 13 s, no polygons
 * by 20 s), while the lab without sound kept every cell. Asked:
 *
 *   A. The law (the CPU twin, meniscusShare; the shader's own copy averages
 *      it over the cell and is read through D): the wall's share is 0 at the outline, 1 at half the gap,
 *      sqrt(3)/2 halfway, never falling.
 *   B. The foam looks pour nothing and press nowhere on the music: every
 *      house cord (lib/musicCords.ts) that pours, presses or heats rides a
 *      master the look holds at 0 (Sound Drive, Kick Bloom); and Foam Light is Foam Cells' plate (same lay) under Dark Field
 *      and Meniscus 1.
 *   C. Meniscus 0 is the plate to the byte as it was before the dial was
 *      built (a control with packView's read of the phase field taken out; the
 *      derive pass's tap test it also put back is gone since 18e-13), on
 *      Foam Light's own plate.
 *   C and D on the app's own grid, 384². D. Meniscus 1 lights the borders across their width: under Dark Field the
 *      share of the plate lit at least LIT_GAIN of Meniscus 0's, and not by
 *      the dial elsewhere (the dial up on a view the wall never
 *      touched gains under 5%); the near-black share falls by 5 points or
 *      more, into the reelreader read's band for the owner's film (20% to
 *      60%).
 *   E. The cords that are left keep the foam: Foam Light as it ships (at NK², for time)
 *      stepped SECONDS with its own stir and each of its own cords at full depth (a hit two a
 *      second, a sixth of a second each; a band half of every second) keeps
 *      at least KEPT of the cells it kept without them, and the cords moved
 *      the oil (the two runs' fields differ, a control that they reached the
 *      solver). What this cannot show: Plate Pressure is the gain on a hand's
 *      or a sheet's press of the glass (squeezeGain, gpu/fluid/passes.ts), and
 *      the lab lays no press, so the kick's cord is driven and moves nothing
 *      here: E measures the mids' cord on Oil Tension. And the cords B quiets
 *      were the Mac's merging (13 s in, with a band), which the lab does not
 *      lay; both are the Mac film's to judge (docs/judging.md).
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const LIT_GAIN = 1.1, KEPT = 0.9, SECONDS = 6, N = 384, NK = 256;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

/*
  The looks as the app opens them, over the defaults with every pass laid, in a
  bundle of their own: the passes change a look in place, so in one bundle with
  them B would read presetsFoam.ts's two looks after the passes and not as they
  are written. B's claim is the module's; what ships is E's, and `npm run foamlife`'s.
*/
const shipOut = 'node_modules/.cache/foamlight-ship.mjs';
await build({
  stdin: { contents: "export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { stirOf } from './src/lib/stir.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: shipOut, logLevel: 'warning',
});
const SHIP = await import(pathToFileURL(`${process.cwd()}/${shipOut}`).href);
const shipped = (id) => ({ ...SHIP.DEFAULT_SETTINGS, ...SHIP.PRESETS.find((p) => p.id === id).settings });

// ── A, B. The law and the looks ────────────────────────────────────
const lawsOut = 'node_modules/.cache/foamlight-laws.mjs';
await build({
  stdin: { contents: "export * from './src/gpu/wgsl/fluid/meniscus.ts'; export { musicCordsFor } from './src/lib/musicCords.ts'; export { PRESET_AREAS } from './src/lib/plateAreas.ts'; export { FOAM_CELLS, FOAM_LIGHT } from './src/presetsFoam.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
{
  const R = 5.76;
  let mono = true;
  for (let s = 0, last = -1; s <= R + 1; s += 0.01) { const v = L.meniscusShare(s, R); if (v < last - 1e-12) mono = false; last = v; }
  check('the wall: 0 at the outline, 1 at half the gap, sqrt(3)/2 halfway, never falling',
    L.meniscusShare(0, R) === 0 && L.meniscusShare(R, R) === 1 && Math.abs(L.meniscusShare(R / 2, R) - Math.sqrt(0.75)) < 1e-9 && mono);
  /*
    Every house cord that pours, presses or heats, laid as presets.ts lays
    them (on the look's areas, if it has any), is live only while all its
    masters are up: the stream on the mids and the swell on the energy are
    laid whatever the routes say (lib/musicCords.ts), so routes alone could
    never quiet them (the check-skeptic's).
  */
  for (const look of [L.FOAM_CELLS, L.FOAM_LIGHT]) {
    const cords = L.musicCordsFor(look.settings, L.PRESET_AREAS[look.id] ?? null);
    const acts = cords.filter((c) => c.setting === 'areaPour' || c.setting === 'areaPress' || c.setting === 'areaHeat');
    const live = acts.filter((c) => (c.masters ?? []).every((m) => (look.settings[m] ?? 1) > 0));
    check(`${look.name} pours nothing and presses nowhere on the music`, acts.length > 0 && live.length === 0,
      `${acts.length} pour/press/heat cords laid, ${live.length} live (Sound Drive ${look.settings.audioImpact}, Kick Bloom ${look.settings.kickBloom})`);
  }
  const s = L.FOAM_LIGHT.settings, c = L.FOAM_CELLS.settings;
  /*
    Foam Light alone drops soap on the snare (57-21, #2590), and Sound Drive
    is that cord's only master: at the look's own 0 it pours nothing, which
    the lines above hold for both looks. So that one cord is set aside, and
    only while it is exactly that; any other difference is still red. E runs
    Foam Light, the look with the more cords of the two.
  */
  const snareSoap = (m) => m.feature === 'snareHit' && m.setting === 'areaPour' && m.liquid === 'soap' && JSON.stringify(m.masters) === '["audioImpact"]';
  const heldCords = s.sceneMappings.filter((m) => !snareSoap(m));
  check('Foam Light is Foam Cells\' plate under Dark Field and Meniscus 1, on the same cords (E runs Foam Light\'s)', s.darkField === 1 && s.meniscus === 1
    && ['oilTension', 'filmHold', 'oilBodies', 'platePressure'].every((k) => s[k] === c[k])
    && JSON.stringify(heldCords) === JSON.stringify(c.sceneMappings));
}

// ── C-F. The real solver and plate ─────────────────────────────────
const BEFORE = {
  name: 'before-meniscus',
  setup(b) {
    /*
      A swap whose file the build never loads changes nothing, and the
      control is then the shipped build, so a dial-0 hash held against it
      passes on anything. The plate pass split (#1206) moved plate.ts's
      shader into plate/*.ts and left exactly that: so every swap's file
      must be loaded, and the build fails naming the one that was not.
    */
    const wanted = [], loaded = new Set();
    b.onEnd(() => { const missed = wanted.filter((f) => !loaded.has(f)); if (missed.length) throw new Error(`foamlight: the control's swap matched no file the build loads: ${missed.join(', ')}`); });
    const swap = (filter, swaps) => { wanted.push(filter); b.onLoad({ filter }, async (a) => {
      loaded.add(filter);
      const { readFileSync } = await import('node:fs');
      let src = readFileSync(a.path, 'utf8');
      for (const [from, to] of swaps) {
        if (src.split(from).length !== 2) throw new Error(`foamlight: the control found ${src.split(from).length - 1} of 1 "${from.trim()}"`);
        src = src.replace(from, to);
      }
      return { contents: src, loader: 'ts' };
    }); };
    /*
      The dial once had a second hand in the plate: the derive pass read
      each tap's own view only where the middle cell had oil, a film or a
      pour, or the Meniscus dial was up, and this control took the dial's
      term back out of that test. Since 18e-13 (#1319) the pass reads every
      tap's own view always, on every plate, so the dial has no hand there
      left to take out, and the derive pass the control builds is the
      shipped one. What the control holds against Meniscus 0 is now the
      one place the dial still reaches the plate's inputs, packView's read
      of the phase field below. Since 38h-16ck (#2468) that read is made
      twice, the second beside a bubble, and both ask `seen`, so the control
      answers `seen` no and takes the pair out together.
    */
    swap(/src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]fields\.ts$/, [['let seen = textureDimensions(oilSeen).x > 1u;', 'let seen = false;']]);
  },
};
const scene = async ({ N, NK, SECONDS, full, cords, look, kick, stirSrc }) => {
  const stir = stirSrc ? new Function(`return (${stirSrc})`)() : () => 0;
  const SIZE = 480;
  const lay = async (n = N) => {
    await lab.create(n, n);
    const { settings: s, dyes } = lab.look('foam-light');
    const seeds = lab.foamSeeds(7, dyes.length, n);
    lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
    lab.flush();
    /*
      Foam Light draws its foam by Foam Optics since 47b-12, which replaces
      the dark-field picture this check measures (the meniscus's lit wall).
      The wall still ships under it (Foam Optics 0 brings it back, and Foam
      Cells' plate draws it), so it is measured with the optics off; the
      optics have their own check, `npm run foamoptics`. The look's bloom and
      fringe came up with the optics; this check's black-share band was set
      on Foam Cells' finish, so that finish is put back with them.
    */
    const cells = lab.look('foam-cells').settings;
    return { ...s, foamOptics: 0, bloom: cells.bloom, chromaticAberration: cells.chromaticAberration };
  };
  const over = (s, extra = {}) => ({ thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
    platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, meniscus: s.meniscus,
    filmStick: s.filmStick ?? 0, filmPop: s.filmPop ?? 0, ...extra });
  const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  const lum = (p) => { const l = new Float32Array(SIZE * SIZE); for (let i = 0; i < l.length; i++) l[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2]; return l; };
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const share = (l, f) => { let n = 0; for (const v of l) if (f(v)) n++; return n / l.length; };
  // Cells: connected regions of oil past a half, at least 30 cells big.
  const cells = async (N) => {
    const m = (await lab.chemistry('mix')).data, seen = new Uint8Array(N * N);
    let count = 0;
    for (let q = 0; q < N * N; q++) {
      if (seen[q] || m[q * 4] <= 0.5) continue;
      let size = 0; const st = [q]; seen[q] = 1;
      while (st.length) { const k = st.pop(); size++; const x = k % N, y = (k / N) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy, kk = xx + yy * N;
          if (xx >= 0 && yy >= 0 && xx < N && yy < N && !seen[kk] && m[kk * 4] > 0.5) { seen[kk] = 1; st.push(kk); } } }
      if (size >= 30) count++;
    }
    let h = 2166136261;
    for (let q = 0; q < N * N; q++) h = Math.imul(h ^ Math.round(m[q * 4] * 1e4), 16777619) >>> 0;
    return { count, h };
  };
  // C, D: one plate, two seconds on with the dial at 0, then rendered both ways.
  let seen = {};
  if (look) {
    const s = await lay();
    await lab.step(1, over(s, { meniscus: 0 }), true); await lab.step(119, over(s, { meniscus: 0 }));
    const off0 = new Uint8ClampedArray(await lab.render(SIZE, { ...s, lightModel: 0, meniscus: 0 }, plain));
    const off1 = new Uint8ClampedArray(await lab.render(SIZE, { ...s, lightModel: 1, meniscus: 0 }, plain));
    if (!full) return { light0: { offHash: hash(off0) }, light1: { offHash: hash(off1) } };
    // The dial alone, apart from the wall: up on the view the wall never touched (once the derive pass's tap switch, gone since 18e-13).
    const taps0 = lum(new Uint8ClampedArray(await lab.render(SIZE, { ...s, lightModel: 0 }, plain)));
    const taps1 = lum(new Uint8ClampedArray(await lab.render(SIZE, { ...s, lightModel: 1 }, plain)));
    await lab.step(1, over(s));
    const on0 = lum(new Uint8ClampedArray(await lab.render(SIZE, { ...s, lightModel: 0 }, plain)));
    const on1 = lum(new Uint8ClampedArray(await lab.render(SIZE, { ...s, lightModel: 1 }, plain)));
    const pack = (off, tapsOnly, on) => {
      const offL = lum(off);
      return { offHash: hash(off), offLit: share(offL, (v) => v > 40), offBlack: share(offL, (v) => v < 16), tapsLit: share(tapsOnly, (v) => v > 40), onLit: share(on, (v) => v > 40), onBlack: share(on, (v) => v < 16) };
    };
    seen = { light0: pack(off0, taps0, on0), light1: pack(off1, taps1, on1) };
  }
  if (!kick) return seen;
  /*
    E: the look's own cords, each at its full depth, against none, each run
    from the lay. A hit is up a sixth of a second twice a second (a kick at
    120 bpm); a band is up half of every second (the mids of a verse).
  */
  const run = async (kicks) => {
    const t = await lay(NK);
    for (const c of cords) if (c.setting !== 'turbulenceScale' && !(c.setting in over(t))) throw new Error(`foamlight: the lab's step does not carry ${c.setting}`);
    await lab.step(1, over(t), true);
    for (let f = 1; f < SECONDS * 60; f++) {
      const dial = { ...t };
      for (const c of kicks ? cords : []) if (c.source === 'hits' ? f % 30 < 10 : f % 60 < 30) dial[c.setting] = Math.max(0, Math.min(1, (t[c.setting] ?? 0) + c.depth));
      // The stir is the look's own hand on the plate too, at rest as well as on the mids: off in the still run, as the cords are.
      await lab.step(1, over(dial, { turbScale: kicks ? stir(dial.turbulenceScale) : 0, turbDetail: t.turbulenceDetail }));
    }
    return cells(NK);
  };
  const a = await run(false), b = await run(true);
  const still = a.count, kicked = b.count, moved = a.h !== b.h;
  return { ...seen, still, kicked, moved };
};

/*
  The parts, for CI's bound (PLAN 19ak-40c): `--part=look` is C and D with
  their control (two labs, the plate at 384²), `--part=cords` is E (two runs
  of SECONDS at NK²). Together they took 12.6 minutes on the faster of main's
  runners and past 20 on the slower, before the control had even built; apart,
  each sits in its own entry. No flag runs both, as before.
*/
const PARTS = (process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? 'look,cords').split(',');
for (const p of PARTS) if (p !== 'look' && p !== 'cords') throw new Error(`foamlight: no part "${p}" (look, cords)`);
const look = PARTS.includes('look'), kick = PARTS.includes('cords');
/*
  E plays the look that ships, not the module it is written in. Until PLAN
  47z-7b it played the two cords of presetsFoam.ts, and the passes after it
  (presetsLay.ts) had since put the stirring stick back: at rest, because a
  look that leaves Turbulence out takes the default, and on the sound's mids,
  because every look was given that cord (57-2). E kept every cell, and on a
  Mac with a song the shipped foam was gone in half a minute. So the cords are
  the shipped look's, and the stir is played in the run with the cords.
  The hands (area*) need the app's plate and the lamp's focus moves no liquid;
  a cord on anything else the step does not carry throws.
*/
const plateCords = shipped('foam-light').sceneMappings.filter((c) => !c.setting.startsWith('area') && c.setting !== 'projectorFocus');
const { page, close } = await openLab();
let out;
try { out = await page.evaluate(scene, { N, NK, SECONDS, full: true, cords: plateCords, look, kick, stirSrc: SHIP.stirOf.toString() }); } finally { await close(); }
if (look) {
  const ctl = await openLab({ plugins: [BEFORE], tag: 'before-meniscus' });
  let before;
  try { before = await ctl.page.evaluate(scene, { N, NK, SECONDS, full: false, cords: [], look: true, kick: false }); } finally { await ctl.close(); }

  const rawCheck = check;
  const lookPairs = [['Light 0', out.light0, before.light0], ['Light 1', out.light1, before.light1]];
  for (const [tag, out, before] of lookPairs) {
    const check = (name, ok, detail = '') => rawCheck(`[${tag}] ${name}`, ok, detail);
    check('Meniscus 0 is the plate to the byte as before the dial', out.offHash === before.offHash, `${out.offHash} against ${before.offHash}`);
    check(`Meniscus 1 lights the borders across their width: lit share at least ${LIT_GAIN}× Meniscus 0's`, out.onLit >= LIT_GAIN * out.offLit, `${(100 * out.offLit).toFixed(1)}% → ${(100 * out.onLit).toFixed(1)}%`);
    check('and not by the dial elsewhere: the dial up on the view stepped without the wall gains under 1.05×', out.tapsLit < 1.05 * out.offLit, `${(100 * out.offLit).toFixed(1)}% → ${(100 * out.tapsLit).toFixed(1)}%`);
    check('the near-black share falls by at least 5 points, into the owner\'s film\'s band, 20% to 60%', out.onBlack <= out.offBlack - 0.05 && out.onBlack >= 0.2 && out.onBlack <= 0.6, `${(100 * out.offBlack).toFixed(1)}% → ${(100 * out.onBlack).toFixed(1)}%`);
  }
}
if (kick) {
  check(`the look's cords keep the foam: at least ${KEPT} of the cells kept without them, ${SECONDS} s, and the cords moved the oil`,
    plateCords.length >= 2 && out.moved && out.still > 10 && out.kicked >= KEPT * out.still,
    `${out.still} cells still, ${out.kicked} with ${plateCords.map((c) => `${c.feature} on ${c.setting} ${c.depth}`).join(', ')} and a stir of ${shipped('foam-light').turbulenceScale}; the fields ${out.moved ? 'differ' : 'are the same'}`);
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
