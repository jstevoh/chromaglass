#!/usr/bin/env node
/**
 * The Logo Reveal holds a logo to be read and then lets the liquid carry it
 * off on the beat (PLAN 37x-12, src/lib/logoReveal.ts).
 *
 *   npm run logoreveal              (any adapter that computes: scripts/lab.mjs)
 *   npm run logoreveal -- --png DIR  also writes the plate at each reading, for the eye
 *
 * What was asked (the owner, 2026-12-08): a client's logo in the light show,
 * poured as ink, held a beat so it reads, then let the real flow take it, as
 * the concept film the owner approved did. The claims, and how each is read:
 *
 *  - The logo splits into inks a dark plate can show. A test logo drawn here
 *    (black letters and a red disc on a clear ground, nothing of any real
 *    client's) gives two inks: the letters as a pale ink (every band let
 *    through, absorbances under 0.15 a unit: 86% or more of each band) and the disc as a red one (green
 *    and blue taken, red let through). A black ink would be poured as black
 *    and vanish on the dark glass.
 *  - It holds. On the lab's thin gap under a lively look's flow (the title
 *    check's: eddies an eighth of the plate, turning), through the app's own
 *    stepInkTitle, the logo lands reading 0.8 or better and still reads 0.7
 *    at the end of its hold. "Reads" is the best normalised correlation of
 *    the plate's dye against the logo's own coverage over every shift (the
 *    melt check's: a logo slid whole is still the logo).
 *  - The kick, not the look, takes it: rods drawn through the logo (the
 *    Finger's solid, which the target's fingerDrag lays as the app's plate
 *    does). Three seconds after the release it reads 0.45 or less, under
 *    what the landed logo turned upside down reads (0.48: the same inks in
 *    the same blobs, not the logo; printed beside it), and at least 0.2 less than a control that is the
 *    same plate held longer (32 beats, so no release in the window): without
 *    that control a plate that smeared the logo anyway would pass.
 *  - It is let go on a kick: the hold ends on the first kick after its beats,
 *    not before them.
 *  - The dye stays: 90% of what was poured is on the plate at the end. The
 *    logo becomes colour in the show; nothing fades it.
 *  - Kept until the next look (Logo keep, PLAN 37x-12d; the owner, 2026-12-23:
 *    "pop up between songs when I press a button ... then I hit the next
 *    visual when the next song starts and the logo is swept away in the
 *    transition"). A third arm pours the same logo for 4 beats with keep on
 *    and changes the look playing at 6.25 s, off the kick: it is not let go
 *    on any of the kicks past its beats, still reads 0.7 the frame before the
 *    change, is let go on the change's own frame (not a kick), and three
 *    seconds on reads 0.45 or less, under the turned logo and 0.2 under its
 *    own read before the change; 90% of its dye stays. Without a browser: what
 *    counts as the next look (a new id, or a handoff begun after the pour;
 *    one already running, or ending, is not), five seconds of kicks on a
 *    kept run leave it held, and a cut (the lay) ends it.
 *
 * Without a browser: the setting (8 beats, the show's not a look's), the song
 * show's action (parsed, clamped, described), the MIDI pad, and the wiring
 * (the frame takes the ask, the desk, the phone and the remote press it).
 */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { frameLoopSource } from './frameloop-source.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
const src = (p) => readFileSync(p, 'utf8');
const pngAt = process.argv.indexOf('--png');
const pngDir = pngAt > 0 ? process.argv[pngAt + 1] : null;
// `--keep` runs the kept arm alone (its own entry in scripts/checks.json, its own shard): the
// first two arms already read up to 14 minutes on main's runners, and a third of 9.5 s of
// plate beside them would pass the job's bound. Without it, the release and its control.
const keepOnly = process.argv.includes('--keep');

const reveal = await bundle('src/lib/logoReveal.ts');
const { DEFAULT_SETTINGS } = await bundle('src/types.ts');
const { RIG_KEYS } = await bundle('src/lib/lookFade.ts');
const songs = await bundle('src/lib/songShows.ts');
const midi = await bundle('src/lib/midi.ts');

// ── setting, song show, pad ──
check('Logo hold is 8 beats by default and is the show\'s, not a look\'s',
  DEFAULT_SETTINGS.logoRevealBeats === 8 && RIG_KEYS.has('logoRevealBeats'),
  `default ${DEFAULT_SETTINGS.logoRevealBeats}, in RIG_KEYS ${RIG_KEYS.has('logoRevealBeats')}`);
{
  const parse = (what) => songs.parseSongAction({ when: { at: 'start' }, what })?.what;
  const got = [parse({ do: 'logo', beats: 4 }), parse({ do: 'logo', beats: 99 }), parse({ do: 'logo' })];
  const said = songs.describeWhat({ do: 'logo', beats: 4 });
  const ok = got[0]?.beats === 4 && got[1]?.beats === 32 && got[2]?.beats === 8 && /logo/i.test(said);
  check('a song show\'s Reveal the logo keeps its beats, held to 1..32, 8 when left out', ok,
    `${JSON.stringify(got)}; "${said}"`);
}
check('a MIDI pad can be taught Reveal Logo, and a fader Logo Hold',
  midi.ACTION_LABELS['logo-reveal'] === 'Reveal Logo' && /key: 'logoRevealBeats'/.test(src('src/lib/midi.ts')),
  `label ${JSON.stringify(midi.ACTION_LABELS['logo-reveal'])}`);
{
  reveal.askLogoReveal(); const a = reveal.takeLogoReveal(), b = reveal.takeLogoReveal();
  reveal.askLogoReveal(5); const c = reveal.takeLogoReveal();
  check('a press is a moment: taken once, with the song show\'s beats when it names them', a && b === null && c?.beats === 5, JSON.stringify({ a, b, c }));
}
/*
  37x-12e: a press on a page whose plate runs elsewhere (a web worker, the Mac
  app's helper). Reveal logo did nothing in the native app (the owner,
  2026-12-23), and the first of its three reasons was that the press above
  is module state the page set and another realm's frame never read. So the
  page's half of such a plate registers a carrier, and a press made while one
  is registered goes to it and is not kept on the page; with none registered
  (the control, and every plate on the page) the press is kept for the frame
  as it always was. Read here on the module itself; that the carrier's
  command reaches a real worker's frame is `npm run engineworker`'s line.
*/
{
  const got = [];
  const end = reveal.carryLogoReveal((beats) => got.push(beats === undefined ? 'press' : beats));
  reveal.askLogoReveal(); reveal.askLogoReveal(7);
  const keptWhileCarried = reveal.takeLogoReveal();
  end();
  reveal.askLogoReveal(3);
  const keptAfter = reveal.takeLogoReveal();
  check('37x-12e: a press on a page whose plate runs elsewhere is carried there, not kept (control: with no carrier it is kept)',
    got.length === 2 && got[0] === 'press' && got[1] === 7 && keptWhileCarried === null && keptAfter?.beats === 3,
    `carried ${JSON.stringify(got)}; kept on the page while carried ${JSON.stringify(keptWhileCarried)}; after the carrier ended ${JSON.stringify(keptAfter)}`);
  const bad = [];
  const proxy = src('src/components/plateWorker.ts');
  if (!/const unReveal = carryLogoReveal\(\(beats\) => command\(beats === undefined \? \{ op: 'logoReveal' \} : \{ op: 'logoReveal', beats \}\)\);/.test(proxy)) bad.push('the page\'s half of a worker\'s plate does not carry the press as the logoReveal command');
  if (!/const stop = \(\) => \{\s+live = null;\s+unReveal\(\);/.test(proxy)) bad.push('the carrier outlives its thread');
  if (!/case 'logoReveal': askLogoReveal\(c\.beats\); break;/.test(src('src/engine/workerHost.ts'))) bad.push('the engine\'s host does not ask the reveal in its own realm');
  check('37x-12e: the page\'s half of a worker\'s plate carries the press as a command, and the engine\'s host asks it again in its own realm', bad.length === 0, bad.join('; ') || 'wired');
}
{
  const bad = [];
  const step = src('src/engine/frame/step.ts');
  if (!/takeLogoReveal\(\)/.test(step) || !/queueLogoReveal\(inkTitleRef\.current\.reveal \?\?= newLogoRevealRun\(\), markRef\.current/.test(step)) bad.push('the frame loop does not take the ask and queue the loaded logo');
  if (!/kick: kickNow && simStep === 0/.test(step)) bad.push('the frame loop does not hand the kick to the reveal');
  if (!/if \(run\.reveal\) stepLogoReveal\(/.test(src('src/lib/inkTitleRun.ts'))) bad.push('stepInkTitle does not step the reveal');
  // The steps' make moved with the effect's body into the engine's mount (src/engine/mount.ts, PLAN 50d-5c): read the loop wherever it lives.
  if (!/inkTitleRef, markRef,/.test(frameLoopSource())) bad.push('the visualizer does not give the frame its mark');
  if (!/onClick=\{\(\) => askLogoReveal\(\)\}/.test(src('src/components/settings/StageSections.tsx'))) bad.push('no desk Reveal logo');
  if (!/onUpdate\(\{ logoRevealBeats: v \}\)/.test(src('src/components/settings/StageSections.tsx'))) bad.push('no desk Logo hold');
  if (!/onSetting\(\{ logoRevealBeats: x \}\)/.test(src('src/components/phone/PhoneInkTitle.tsx'))) bad.push('no phone Logo hold');
  if (!/hasMark=\{p\.mixer\.hasMark\}/.test(src('src/components/phone/PhoneStage.tsx'))) bad.push('the phone\'s Reveal logo does not know whether a logo is loaded');
  if (!/onReveal=\{\(\) => action\('logo-reveal'\)\}/.test(src('src/components/RemoteControl.tsx'))) bad.push('the remote\'s Reveal logo does not send its action');
  if (!/case 'logo-reveal':\s+askLogoReveal\(\)/.test(src('src/app/useRemote.ts'))) bad.push('the display does not take the remote\'s action');
  // A pad's action falls through the switch to its default, which since #1462 (31f-2) asks the
  // mixer's actions first and then the moments (`!askMixAction(…) && !askMoment(a)`): read that
  // the default still reaches askMoment, whatever it asks before it (PLAN 19ak-59).
  if (!/default: if \([^\n]*!askMoment\(a\)\)/.test(src('src/App.tsx')) || !/'logo-reveal': \(\) => askLogoReveal\(\)/.test(src('src/lib/moments.ts'))) bad.push('a MIDI pad\'s Reveal Logo does nothing');
  if (!/case 'logo': askLogoReveal\(a\.beats\)/.test(src('src/app/useSongScore.ts'))) bad.push('a song show\'s Reveal the logo does nothing');
  check('the frame, the desk, the phone, the remote, a pad and a song show all reach the reveal', bad.length === 0, bad.join('; ') || 'all wired');
}

// ── kept until the next look (PLAN 37x-12d) ──
check('Logo keep is off by default (today\'s beat hold) and is the show\'s, not a look\'s',
  DEFAULT_SETTINGS.logoRevealKeep === false && RIG_KEYS.has('logoRevealKeep'),
  `default ${JSON.stringify(DEFAULT_SETTINGS.logoRevealKeep)}, in RIG_KEYS ${RIG_KEYS.has('logoRevealKeep')}`);
{
  // What counts as the next look: a new look id, or a handoff that starts after the pour. A handoff
  // already running at the pour, or one that ends while the logo is held (handoffRef back to null),
  // is the same look; a cut is handled apart, by the lay.
  const at = { id: 'a', turn: null }, mid = { id: 'a', turn: 1000 };
  const got = {
    same: reveal.nextLook(at, at), handoffEnds: reveal.nextLook(mid, at), runningOn: reveal.nextLook(mid, mid),
    go: reveal.nextLook(at, { id: 'b', turn: 5000 }), adopt: reveal.nextLook(at, { id: 'b', turn: null }),
    goSameLook: reveal.nextLook(at, { id: 'a', turn: 5000 }), goAfterRunning: reveal.nextLook(mid, { id: 'a', turn: 5000 }),
  };
  check('the next look is a new id or a handoff begun after the pour; one running at the pour, or ending, is not',
    !got.same && !got.handoffEnds && !got.runningOn && got.go && got.adopt && got.goSameLook && got.goAfterRunning, JSON.stringify(got));
}
{
  // The hold with no fluid and no look: never let go by beats, let go by a look, ended by a cut.
  const r = reveal.newLogoRevealRun();
  r.phase = 'hold'; r.box = { x0: 0, y0: 0, x1: 1, y1: 1 }; r.kept = { id: 'a', turn: null }; r.hold = 1;
  const kick = { periodMs: 500, kick: true }, fake = { size: 8, addDensity() {}, addVelocity() {} };
  for (let i = 0; i < 300; i++) reveal.stepLogoReveal(r, fake, 0.45, 1 / 60, 0, kick, { id: 'a', turn: null });
  const held = r.phase;
  reveal.stepLogoReveal(r, fake, 0.45, 1 / 60, 0, kick, { id: 'b', turn: null });
  const gone = r.phase;
  const c = reveal.newLogoRevealRun(); c.phase = 'hold'; c.box = r.box; c.kept = r.kept;
  reveal.endLogoReveal(c);
  check('kept, five seconds of kicks leave it held; the next look lets it go; a cut ends it',
    held === 'hold' && gone === 'kick' && c.phase === null && c.box === null && c.kept === null, `after kicks ${held}, after the look ${gone}, after a cut ${c.phase}`);
}
{
  const bad = [];
  const step = src('src/engine/frame/step.ts');
  if (!/reveal\.beats === undefined && !!currentSettings\.logoRevealKeep/.test(step)) bad.push('a press does not ask for a kept reveal when Logo keep is on (or a song show\'s beats do not win)');
  if (!/id: livePresetRef\.current, turn: handoffRef\.current\?\.start \?\? null/.test(step)) bad.push('the frame loop does not hand the reveal the look playing');
  if (!/endLogoReveal\(inkTitleRef\.current\.reveal\)/.test(src('src/engine/lay.ts'))) bad.push('a cut does not end a kept reveal');
  if (!/onUpdate\(\{ logoRevealKeep: v \}\)/.test(src('src/components/settings/StageSections.tsx'))) bad.push('no desk Logo keep');
  if (!/onSetting\(\{ logoRevealKeep: !keep \}\)/.test(src('src/components/phone/PhoneInkTitle.tsx'))) bad.push('no phone Logo keep');
  check('the frame, the cut, the desk and the phone reach Logo keep', bad.length === 0, bad.join('; ') || 'all wired');
}

// ── the lab ──
{
  const { openLab } = await import('./lab.mjs');
  mkdirSync('node_modules/.cache', { recursive: true });
  const entry = 'node_modules/.cache/logoreveal-entry.ts';
  writeFileSync(entry, [
    "import '../../scripts/lab-entry.ts';",
    "import * as reveal from '../../src/lib/logoReveal.ts';",
    "import * as inkRun from '../../src/lib/inkTitleRun.ts';",
    '(window as unknown as { reveal: typeof reveal; inkRun: typeof inkRun }).reveal = reveal;',
    '(window as unknown as { reveal: typeof reveal; inkRun: typeof inkRun }).inkRun = inkRun;',
    '',
  ].join('\n'));
  const { page, close } = await openLab({ entry });
  try {
    // `flipAt`, for an arm kept until the next look (PLAN 37x-12d): the second at which the look
    // playing changes, as a Go on the Perform desk changes it (adoptPreset's new id and handoff's
    // start, which step.ts hands the reveal as a RevealLook). Null for a hold of beats.
    const arm = (beats, png, keep = false, flipAt = null) => page.evaluate(async ({ beats, png, keep, flipAt }) => {
      // A test logo: black letters over a red disc, on a clear ground, twice as wide as tall.
      const art = new OffscreenCanvas(400, 200), g = art.getContext('2d');
      g.fillStyle = '#d81e28'; g.beginPath(); g.arc(300, 100, 70, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#000'; g.font = '900 110px sans-serif'; g.textBaseline = 'middle'; g.fillText('LOGO', 8, 104);
      const logo = { source: art, aspect: 2 };
      const { L, N } = await lab.create(256, 192);
      const over = { magnetSeconds: 1 / 60, thinGap: 1, gapThickness: 0.45 };
      const total = async () => { const d = await lab.field('dye'); let t = 0; for (let i = 3; i < d.length; i += 4) t += d[i]; return t; };
      lab.dye(0.12, 0.12, 0.08, [0.2, 0.4, 0.8], 1); lab.flush(); await lab.step(1, over, true);
      const before = await total();
      const split = reveal.logoRevealInks(logo, reveal.LOGO_REVEAL_WIDTH, N);
      const inks = split.inks.map((k) => ({ rgb: k.rgb.map((v) => +v.toFixed(3)), share: +k.share.toFixed(3) }));
      const mL = reveal.logoRevealInks(logo, reveal.LOGO_REVEAL_WIDTH, L).union;
      const vel = new Float32Array(L * L * 4);
      const solver = lab.solver();
      let cpu = false;
      const target = {
        size: L, gpu: solver, meanColor: [0, 0, 0], meanDensity: 0,
        addDensity() { cpu = true; },
        addVelocity(i, j, vx, vy) { const o = (i + j * L) * 4; vel[o] += vx; vel[o + 1] += vy; },
        // The app's FluidSimulation.fingerDrag on a thin gap: a solid laid for the solve (lib/handSolid.ts), radius in 128-cell units.
        fingerDrag(x, y, radius, strength, dx, dy, phase, moved) { rods++; lab.finger(x, y, Math.round(radius * L / 128), moved.x, moved.y); },
      };
      let rods = 0;
      const run = inkRun.newInkTitleRun();
      run.reveal = reveal.newLogoRevealRun();
      reveal.queueLogoReveal(run.reveal, logo, beats, keep);
      // The logo's own box, from its coverage, and the correlation over shifts (the melt check's read).
      let x0 = L, x1 = 0, y0 = L, y1 = 0;
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (mL[i + j * L] > 0.3) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(L - 1, x1 + 2); y1 = Math.min(L - 1, y1 + 2);
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, mm = new Float32Array(bw * bh);
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) mm[i + j * bw] = mL[x0 + i + (y0 + j) * L];
      let mu = 0; for (const v of mm) mu += v; mu /= mm.length;
      let ms = 0; for (const v of mm) ms += (v - mu) ** 2; ms = Math.sqrt(ms);
      const ncc = (d, dx, dy) => {
        let s = 0, sv = 0, svv = 0;
        for (let j = 0; j < bh; j++) {
          const yy = y0 + j + dy; if (yy < 0 || yy >= L) return -1;
          for (let i = 0; i < bw; i++) {
            const xx = x0 + i + dx; if (xx < 0 || xx >= L) return -1;
            const v = d[xx + yy * L]; sv += v; svv += v * v; s += (mm[i + j * bw] - mu) * v;
          }
        }
        const n = bw * bh, vs = Math.sqrt(Math.max(0, svv - sv * sv / n));
        return vs > 0 ? s / (ms * vs) : 0;
      };
      const read = async (turned = false) => {
        const f = await lab.field('dye');
        const d = new Float32Array(L * L);
        for (let i = 0; i < L * L; i++) { d[i] = f[(turned ? L * L - 1 - i : i) * 4 + 3]; if (!Number.isFinite(d[i])) throw new Error(`the dye is not finite at cell ${i}: a broken plate, not a revealed logo`); }
        let best = -1, bx = 0, by = 0;
        for (let dy = -y0; dy <= L - bh - y0; dy += 3) for (let dx = -x0; dx <= L - bw - x0; dx += 3) { const v = ncc(d, dx, dy); if (v > best) { best = v; bx = dx; by = dy; } }
        for (let dy = by - 2; dy <= by + 2; dy++) for (let dx = bx - 2; dx <= bx + 2; dx++) { const v = ncc(d, dx, dy); if (v > best) best = v; }
        return best;
      };
      const shot = async () => {
        if (!png) return null;
        const px = await lab.render(320, {}, { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 });
        const c = new OffscreenCanvas(320, 320); c.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(px), 320, 320), 0, 0);
        const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
        let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        return btoa(s);
      };
      // A beat of 500 ms (120 bpm), a kick on each; the hold's beats from there.
      const SEC = 1 / 60, PERIOD = 500, KICK_EVERY = 30;
      const k = Math.PI / (L / 8), lively = 10;
      const reads = [], shots = [];
      let poured = 0, releasedAt = null, landed = null, turned = null, releasedOnKick = null, preFlip = null, postFlip = null;
      const holdS = beats * PERIOD / 1000;
      const end = flipAt === null ? 4 * PERIOD / 1000 + 3.2 : flipAt + 3.2;
      for (let s = 1; s <= Math.round(end / SEC); s++) {
        vel.fill(0);
        const kick = s % KICK_EVERY === 0;
        const wasHold = run.reveal.phase === 'hold';
        // The look playing, as step.ts reads it: the id and the handoff's start; a Go at flipAt changes both.
        const t0 = s * SEC, look = !keep ? undefined : flipAt === null || t0 < flipAt - 1e-9 ? { id: 'the song', turn: null } : { id: 'the next song', turn: flipAt * 1000 };
        inkRun.stepInkTitle(run, target, { gapThickness: 0.45 }, SEC, [], 0, { periodMs: PERIOD, kick }, look);
        if (wasHold && run.reveal.phase === 'kick') { releasedAt = s * SEC; releasedOnKick = kick; }
        const ph = 0.7 * s * SEC, c = Math.cos(ph), sn = Math.sin(ph), amp = lively * SEC;
        for (let j = 0; j < L; j++) {
          const yy = j + 0.5, sy = Math.sin(k * yy), cy = Math.cos(k * yy);
          for (let i = 0; i < L; i++) {
            const xx = i + 3.5, sx = Math.sin(k * xx), cx = Math.cos(k * xx), o = (i + j * L) * 4;
            vel[o] += amp * (c * sx * cy - sn * cx * sy);
            vel[o + 1] -= amp * (c * cx * sy - sn * sx * cy);
          }
        }
        lab.addVel(vel); lab.flush();
        await lab.step(1, over, true);
        if (s === 1) { poured = (await total()) - before; landed = await read(); turned = await read(true); shots.push(['landed', await shot()]); }
        const t = s * SEC;
        if (s % 30 === 0) reads.push({ t: +t.toFixed(2), r: +(await read()).toFixed(3) });
        // The kept arm's own reads: the frame before the look changes, and three seconds into the next.
        if (flipAt !== null && s === Math.round(flipAt / SEC) - 1) preFlip = +(await read()).toFixed(3);
        if (flipAt !== null && s === Math.round((flipAt + 3) / SEC)) postFlip = +(await read()).toFixed(3);
        const go = flipAt ?? 4 * PERIOD / 1000;
        if (s === Math.round((go + 0.5) / SEC) || s === Math.round((go + 3) / SEC) || (flipAt !== null && s === Math.round(flipAt / SEC) - 1)) shots.push([`t${t.toFixed(1)}`, await shot()]);
      }
      const after = await total();
      return { rods, turned, cpu, inks, landed, reads, holdS, releasedAt, releasedOnKick, preFlip, postFlip, kept: (after - before) / Math.max(1e-6, poured), poured, shots };
    }, { beats, png, keep, flipAt });
    /*
      The split with no canvas against the split with one (PLAN 37x-12e). The Mac app's helper
      has no 2D canvas, so there the logo arrives as its pixels and `logoRaster` samples them
      itself; the page draws the picture with the browser's canvas. They are two rasterisers and
      will not agree to the cell: the browser's filter and the sampler's sub-samples weigh an
      edge differently. What the pour needs is that they are the same logo: the same inks in the
      same colours, each with the same share, in the same box, covering the same cells but for
      the rim. Measured here 2026-12-24 at 192 cells: shares within 0.008 upright and turned a quarter and 0.017 turned 0.4 rad, the union differing
      by 3.8% of its cover upright, 3.7% turned 0.4 rad and 3.8% turned a quarter. The line
      holds 0.02 and 6%. The control is the same pixels mirrored left to right, which is another
      logo and must read as one (the disc and the letters swap sides).
    */
    const two = await page.evaluate(() => {
      const art = new OffscreenCanvas(400, 200), g = art.getContext('2d');
      g.fillStyle = '#d81e28'; g.beginPath(); g.arc(300, 100, 70, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#000'; g.font = '900 110px sans-serif'; g.textBaseline = 'middle'; g.fillText('LOGO', 8, 104);
      const data = g.getImageData(0, 0, 400, 200).data;
      const mirrored = new Uint8ClampedArray(data.length);
      for (let y = 0; y < 200; y++) for (let x = 0; x < 400; x++) mirrored.set(data.subarray((y * 400 + x) * 4, (y * 400 + x) * 4 + 4), (y * 400 + 399 - x) * 4);
      const N = 192, W = reveal.LOGO_REVEAL_WIDTH;
      const drawn = (angle) => reveal.logoRevealInks({ source: art, aspect: 2 }, W, N, angle);
      const sampled = (angle, d = data) => reveal.logoRevealInks({ source: null, aspect: 2, pixels: { width: 400, height: 200, data: d } }, W, N, angle);
      const apart = (a, b) => { let d = 0, c = 0; for (let i = 0; i < a.union.length; i++) { d += Math.abs(a.union[i] - b.union[i]); c += a.union[i]; } return d / Math.max(1e-6, c); };
      const pair = (angle) => {
        const a = drawn(angle), b = sampled(angle);
        return {
          angle, inks: [a.inks.length, b.inks.length], union: +apart(a, b).toFixed(4),
          share: +Math.max(0, ...a.inks.map((k, i) => Math.abs(k.share - (b.inks[i]?.share ?? 9)))).toFixed(4),
          colour: +Math.max(0, ...a.inks.map((k, i) => Math.max(...k.rgb.map((v, c) => Math.abs(v - (b.inks[i]?.rgb[c] ?? 9)))))).toFixed(4),
          box: +(Math.max(...a.box.map((v, i) => Math.abs(v - b.box[i]))) * N).toFixed(2),
        };
      };
      return { pairs: [0, 0.4, Math.PI / 2].map(pair), control: +apart(drawn(0), sampled(0, mirrored)).toFixed(4) };
    });
    check('37x-12e: sampled from its pixels with no canvas, the logo splits into the same inks as drawn by one: the same colours and shares, the same box, the same cells but for the rim (upright, turned, and on end)',
      two.pairs.every((q) => q.inks[0] === 2 && q.inks[1] === 2 && q.share <= 0.02 && q.colour <= 0.01 && q.box <= 1 && q.union <= 0.06),
      two.pairs.map((q) => `at ${q.angle.toFixed(2)} rad: ${q.inks.join(' and ')} inks, shares within ${q.share}, colours within ${q.colour}, box within ${q.box} cells, cover differs ${(q.union * 100).toFixed(1)}%`).join('; '));
    check('control: the same pixels mirrored are another logo, and the measure says so', two.control >= 0.5, `cover differs ${(two.control * 100).toFixed(1)}%`);

    const A = keepOnly ? null : await arm(4, !!pngDir);
    const B = keepOnly ? null : await arm(32, !!pngDir);
    // Kept until the next look (PLAN 37x-12d): 4 beats, so a hold of beats would let go at 2 s,
    // and the look changes at 6.25 s, three times that and eight kicks past it. Off the kick (a kick
    // every half second): a release on a kick there could not tell the look's change from the beat's.
    const FLIP = 6.25;
    const K = keepOnly ? await arm(4, !!pngDir, true, FLIP) : null;
    if (pngDir) {
      mkdirSync(pngDir, { recursive: true });
      for (const [arm, r] of [['release', A], ['control', B], ['keep', K]].filter(([, r]) => r)) for (const [n, b] of r.shots) if (b) writeFileSync(join(pngDir, `${arm}-${n}.png`), Buffer.from(b, 'base64'));
    }
    const at = (r, t) => (r.reads.find((x) => Math.abs(x.t - t) < 0.01) ?? { r: NaN }).r;
    const trace = (r) => r.reads.map((x) => `${x.t}:${x.r}`).join(' ');
    if (A) {
    const [pale, red] = A.inks;
    check('the logo splits into a pale ink for its black letters and a red one for its disc',
      A.inks.length === 2 && pale.rgb.every((v) => v < 0.15) && red.rgb[0] < 0.2 && red.rgb[1] > 1 && red.rgb[2] > 1,
      JSON.stringify(A.inks));
    check('it is poured at the solver\'s grid (pourInk), not through the CPU\'s arrays', !A.cpu && A.poured > 0, `cpu ${A.cpu}, poured ${A.poured.toFixed(1)}`);
    check('it lands reading 0.8 or better', A.landed >= 0.8, A.landed.toFixed(3));
    const holdEnd = A.holdS; // 2 s
    check('it still reads 0.7 at the end of its hold, under a lively look\'s flow', at(A, holdEnd) >= 0.7, `${at(A, holdEnd)} at ${holdEnd} s; ${trace(A)}`);
    check('the hold lets go on a kick, after its beats', A.releasedAt !== null && A.releasedAt >= holdEnd - 1e-6 && A.releasedOnKick === true,
      `released at ${A.releasedAt?.toFixed(2)} s on a kick ${A.releasedOnKick}`);
    const t3 = +(holdEnd + 3).toFixed(2);
    check('three seconds after the release it reads 0.45 or less, under the logo turned upside down, and 0.2 under the control held on',
      at(A, t3) <= 0.45 && at(A, t3) < A.turned && at(B, t3) - at(A, t3) >= 0.2, `release ${at(A, t3)}, control ${at(B, t3)} at ${t3} s (the landed logo turned upside down, the same inks in the same blobs, reads ${A.turned.toFixed(3)}); release ${trace(A)}; control ${trace(B)}`);
    check('the control is never let go in the window', B.releasedAt === null, `released at ${B.releasedAt}`);
    check('90% of the poured dye is still on the plate: carried off, never faded', A.kept >= 0.9, A.kept.toFixed(3));
    }
    if (K) {
    // Kept until the next look: no kick lets it go, the look's change does, at once, and the rods take it.
    const before = K.preFlip, k3 = K.postFlip;
    check('kept, it is not let go when its beats are up, nor on any kick after', K.releasedAt !== null && K.releasedAt >= FLIP - 1e-6,
      `released at ${K.releasedAt?.toFixed(2)} s, the look changed at ${FLIP} s (its beats were up at ${K.holdS} s)`);
    check('kept, it still reads 0.7 when the next look starts, three times its beats later', before >= 0.7, `${before} at ${FLIP} s; ${trace(K)}`);
    check('the next look lets it go at once, not on a kick', K.releasedAt !== null && K.releasedAt - FLIP < 2 / 60 + 1e-6 && K.releasedOnKick === false,
      `released at ${K.releasedAt?.toFixed(3)} s on a kick ${K.releasedOnKick}`);
    check('three seconds into the next look it reads 0.45 or less, 0.2 under itself at the change, under the logo turned upside down',
      k3 <= 0.45 && before - k3 >= 0.2 && k3 < K.turned, `${k3} at ${FLIP + 3} s, ${before} at the change, turned ${K.turned.toFixed(3)}`);
    check('kept, it lands reading 0.8 or better', K.landed >= 0.8, K.landed.toFixed(3));
    check('kept, 90% of the poured dye is still on the plate', K.kept >= 0.9, K.kept.toFixed(3));
    }
  } finally {
    await close();
  }
}

const bad = checks.filter((c) => !c.ok);
console.log(`\nlogoreveal: ${checks.length - bad.length}/${checks.length} ok`);
process.exit(bad.length ? 1 : 0);
