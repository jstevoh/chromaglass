/**
 * What the January show is asked for at the picture's own sharpness: a logo or
 * a still poured crisp over the dye, and a black card cut to a logo
 * (PLAN 50l-4f, 37x-12e-k; `npm run showlogo`, or one with
 * `-- --part=pour|kept|stencil`).
 *
 * Both came with PR 2716, both are on the set list of a show on a given day,
 * and neither had a check that would notice it gone. What was measured before
 * this existed: `npm run enginehelper -- --reveal-only`, which presses Logo
 * Reveal in the Mac app's helper, passes with the sharp pass taken out of the
 * frame, because it asks whether the picture changed where the logo lies and
 * the solver's own dye, a hundred and some cells across, changes it as much.
 * `npm run cutgels` draws every arrangement of gels and none of the logo's.
 *
 * It runs where the show will: the Mac app's plate helper
 * (scripts/dawnplate-host.mjs, the app's own engine and frame loop on Dawn),
 * spoken to in the lines the page and the Swift shell send it, and read back
 * from the PNG the helper writes of the frame it drew. A cloud session runs it
 * on Mesa's software Vulkan. Every picture here is made below, of blocks and
 * stripes: no client's artwork is in this repository or needed by it.
 *
 * pour. One 1024 by 1024 picture is poured as a still and as a logo. Its top
 * half is upright stripes of red and white eight of its pixels wide, which at
 * this plate is two and a half pixels on the screen and under two cells of the
 * dye's grid: the dye cannot carry them, and the sharp pass (src/gpu/pourMapPass.ts)
 * exists to. Its corners are four blocks of four colours, so a picture upside
 * down, mirrored or turned has the wrong colour in every one. `stripes` is how
 * much greener and bluer the plate is on the red stripes than on the white ones
 * beside them, in levels of 255: a crisp picture is near -200, none is 0.
 *   1. a still lands crisp, upright and where it should be, and again on a dish
 *      laid afresh at another angle;
 *   2. a look laid over it, Clear, and the drain each take it away, all of it:
 *      what it leaves behind is on the wall for forty seconds;
 *   3. a logo lands crisp and upright, and twenty frames into its hold it has
 *      not moved;
 *   4. let go, it does move: the stripes are carried off their places while the
 *      colours are still there. A logo that stayed crisp after its hold is a
 *      sticker, which is what the pass was built not to be;
 *   5. the control: the same engine with the pass left out of the frame, the
 *      same still and the same logo, and the dye alone reads nothing of the
 *      still and far short of crisp of the logo. So 1 and 3 are the pass's own
 *      doing and can fail.
 *
 * kept. The same logo with Logo keep on, which is how the show's set list asks
 * for it: one press, and it is still there and as crisp after twenty seconds of
 * show, past where the pass fades a logo it is not told is held.
 *
 * stencil. A made logo, twice as wide as high, of a plain block on the left
 * and a red block at the top right, so that the bottom right is empty and no
 * turn or mirror of it is itself. The card is black, so what is read is which
 * places are black and which show the plate.
 *   1. with no logo loaded the card is cut to a star, not left whole: a show
 *      whose logo did not load has a picture, and it is not the logo's;
 *   2. with one loaded the card is cut to it, the right way up, black between
 *      and around its blocks;
 *   3. a coloured part of the logo colours the light through it and a plain
 *      part does not, read on bare glass over a white lamp;
 *   4. the same logo on a white ground with no transparency, which is how a
 *      client sends one, is cut to the same shape;
 *   5. Lift puts the card out of focus: its edge is a ramp, where at rest it is
 *      a step;
 *   6. with the camera on the gels are laid by another path (src/engine/frame/draw.ts:
 *      on the camera's own scene, before its lens), which is handed the logo
 *      separately: the same shape again;
 *   7. and the Logo Stencil look, laid as the desk lays one, is that card.
 *
 * What no part holds: how it looks on Metal or on the wall, which is the
 * owner's Mac's to say (docs/plan/needs/37x-12e-mbp.md), and what the sharp
 * pour's first frame costs (37x-12e-n).
 *
 *   npm run showlogo      (a cloud session needs mesa-vulkan-drivers; about three minutes)
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { helperQuery } from './helperdraws.mjs';
import { ENGINE_WIRE_VERSION } from './dawnplate-engine.ts';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';
import { bytesToB64 } from '../src/engine/messages';

const root = process.cwd();
const PARTS = ['pour', 'kept', 'stencil'];
const part = (process.argv.find((a) => a.startsWith('--part=')) ?? '').slice(7);
if (part && !PARTS.includes(part)) { console.error(`showlogo: --part is one of ${PARTS.join(', ')}`); process.exit(2); }
const wanted = (p) => !part || part === p;
/** `--keep=<dir>` leaves every picture read below there, to look at. */
const keep = (process.argv.find((a) => a.startsWith('--keep=')) ?? '').slice(7);

let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };

// ─── The helper, and one run of it ─────────────────────────────

const cache = join(root, 'node_modules', '.cache', 'dawnplate');
// The npm dawn.node `npm run dawnplate` pins and installs (its DAWN_NPM).
const dir = join(cache, 'npm-0.6.2'), index = join(dir, 'node_modules', 'webgpu', 'index.js');
mkdirSync(cache, { recursive: true });
if (!existsSync(index)) {
  const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', 'webgpu@0.6.2'], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('npm could not install webgpu');
}
const shots = keep || mkdtempSync(join(tmpdir(), 'showlogo-'));
mkdirSync(shots, { recursive: true });

/**
 * The control's edit: the one place the frame asks whether a pour is on the
 * plate, answered no. Found exactly once or this stops, because a control
 * whose edit was not applied is the shipped engine passing as its own control.
 */
const PASS_ASKED = '      const wantPourMap = pourMapActive();\n';
const passOut = {
  name: 'the sharp pass left out',
  setup(b) {
    b.onLoad({ filter: /src\/engine\/frame\/draw\.ts$/ }, (a) => {
      const text = readFileSync(a.path, 'utf8');
      if (text.split(PASS_ASKED).length !== 2) throw new Error('showlogo: the control cannot find where draw.ts asks for the sharp pass; write its edit again');
      return { contents: text.replace(PASS_ASKED, '      const wantPourMap = false;\n'), loader: 'ts' };
    });
  },
};
const bundle = async (name, plugins = []) => {
  const outfile = join(cache, `showlogo-${name}.mjs`);
  await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'warning', absWorkingDir: root, plugins });
  return outfile;
};

/*
 * 384 pixels of plate: at 256 the eight-pixel stripe is under two pixels of
 * the screen and is averaged away by the screen itself, and every pixel more
 * is time on a software GPU. 256 cells of grid is what a show runs at most on
 * a laptop, and the finer the grid the nearer the dye comes to carrying the
 * stripes, so it is the side to err on.
 */
const SIZE = 384, GRID = 256;
const classic = { ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === 'classic').settings, simResolution: GRID };
const desk = { activeLayer: 0, selectedLiquid: 'oil', activeTool: 'finger', toolAmount: 0.5, isActive: true, isAutomated: false, output: null, soundBindings: [] };
const command = (c) => ({ type: 'command', source: 'desk', command: c });
const settings = (patch) => ({ type: 'settings', source: 'desk', patch });
const picture = (use, p) => ({ type: 'picture', use, picture: p });

/** The helper's picture: 8 bits a channel, every row stored as it is (no PNG filter), which is how it writes them. */
function readPng(file) {
  const b = readFileSync(file);
  let at = 8, w = 0, h = 0, ch = 4;
  const data = [];
  while (at < b.length) {
    const n = b.readUInt32BE(at), kind = b.toString('latin1', at + 4, at + 8), body = b.subarray(at + 8, at + 8 + n);
    if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); ch = body[9] === 6 ? 4 : 3; }
    if (kind === 'IDAT') data.push(body);
    at += 12 + n;
  }
  const raw = inflateSync(Buffer.concat(data)), row = w * ch + 1;
  for (let y = 0; y < h; y++) if (raw[y * row] !== 0) throw new Error(`showlogo: ${file} has a filtered row, which this reader does not undo`);
  const px = (x, y) => { const k = Math.min(h - 1, Math.max(0, y)) * row + 1 + Math.min(w - 1, Math.max(0, x)) * ch; return [raw[k], raw[k + 1], raw[k + 2]]; };
  return { w, h, px };
}

/**
 * One helper taken through `stages`, each `{ name, send, frames, until? }`:
 * its lines are sent, that many frames are drawn, and the frame is written out
 * and handed back under the stage's name.
 *
 * `until` is for the first time a part's own pass is asked for. The engine
 * builds a pass's pipelines beside the show and draws the frame without it
 * until they are there (src/gpu/kit.ts), so how many frames that is depends on
 * the machine: the stage is drawn on, ten frames at a time, until `until` says
 * the pass is in the picture or a hundred have gone by, and is judged on what
 * it then has. A pass that never comes fails its line; it does not hang.
 *
 * One helper at a time, and every stage of a part in the same one: the
 * pipelines are some fifteen seconds of a software GPU, paid once. Two helpers
 * side by side were tried, and the first pour then waited 130 s behind the
 * other's builds, where alone the whole part takes about fifty.
 */
function run(name, plate, stages, opening = classic, capSecs = 200) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), plate], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: helperQuery('&steps=60') }, stdio: ['pipe', 'pipe', 'pipe'] });
    const at = () => performance.now(), t0 = at();
    const send = (o) => { if (child.stdin.writable) child.stdin.write(`${JSON.stringify(o)}\n`); };
    child.stdin.on('error', () => {});
    const shot = {}, faults = [];
    let held = 0;
    let buf = '', k = -1, left = 0, more = 0, asked = 0;
    const file = () => join(shots, `${name}-${stages[k].name}.png`);
    const draw = () => send({ draw: asked++ % 2 });
    const end = () => { send({ type: 'close' }); child.stdin.end(); };
    const stage = () => {
      if (++k >= stages.length) { end(); return; }
      for (const m of stages[k].send) send({ at: at(), ...m });
      left = stages[k].frames; more = 10;
      draw();
    };
    const timer = setTimeout(() => { faults.push(`stopped after ${capSecs} s at "${stages[k]?.name ?? 'the opening'}"`); child.kill('SIGKILL'); }, capSecs * 1000);
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let n;
      while ((n = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, n); buf = buf.slice(n + 1);
        // Mesa prints a shader it cannot take to this same pipe, under the helper's own lines (scripts/enginehelper.mjs says more).
        let m;
        try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
        if (m.type === 'fault' || m.error || m.gpuError) { faults.push(String(m.message ?? m.error ?? m.gpuError).slice(0, 300)); if (m.grab === undefined && m.drawn === undefined) { end(); return; } }
        if (m.type === 'ready') stage();
        else if (m.drawn !== undefined) { if (m.drew === false) held++; if (--left > 0) draw(); else send({ grab: file() }); }
        else if (m.grab !== undefined) {
          const im = readPng(file()), s = stages[k];
          if (s.until && more-- > 0 && !s.until(im)) { left = 10; draw(); continue; }
          shot[s.name] = im;
          stage();
        }
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      const secs = (at() - t0) / 1000;
      line(code === 0 && faults.length === 0 && stages.every((s) => shot[s.name]),
        `${name}: the helper drew its ${stages.length} pictures in ${secs.toFixed(0)} s and ended clean (${Object.keys(shot).length} read, ${held} frames not drawn, exit ${code}${faults.length ? `, ${faults.join('; ')}` : ''})`);
      done(shot);
    });
    send({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
    send({ type: 'open', width: SIZE, height: SIZE, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: opening, desk });
  });
}

const RED = [216, 30, 40, 255], WHITE = [255, 255, 255, 255], BLACK = [10, 10, 10, 255], NONE = [0, 0, 0, 0];
/** A picture of `w` by `h` from what each place is, rows from the top, or from the bottom as the app hands over a still it has turned upright (`uprightPicture`). */
function made(w, h, at, bottomFirst = false) {
  const b = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.set(at(x, y), ((bottomFirst ? h - 1 - y : y) * w + x) * 4);
  return { kind: 'pixels', width: w, height: h, rgba: bytesToB64(b) };
}

// ─── pour ──────────────────────────────────────────────────────

if (wanted('pour') || wanted('kept')) {
  const P = 1024, EDGE = 64, BLOCK = 128, STRIPE = 8;
  const CORNERS = [[20, 90, 220, 255], [20, 160, 60, 255], [240, 200, 20, 255], [150, 40, 200, 255]];
  const art = (x, y) => {
    if (x < EDGE || x >= P - EDGE || y < EDGE || y >= P - EDGE) return NONE;
    const l = x < EDGE + BLOCK, r = x >= P - EDGE - BLOCK, t = y < EDGE + BLOCK, b = y >= P - EDGE - BLOCK;
    if ((l || r) && (t || b)) return CORNERS[(t ? 0 : 2) + (l ? 0 : 1)];
    if (y < P / 2) return Math.floor(x / STRIPE) % 2 ? RED : WHITE;
    return (Math.floor(x / 64) + Math.floor(y / 64)) % 2 ? RED : WHITE;
  };
  const still = picture('image', made(P, P, art, true)), mark = picture('mark', made(P, P, art));
  /*
   * The bars. The stripes as sent are 220 levels apart. Crisp reads 190 to 206
   * of them, a still's dye alone under 2, so 120 and 30 stand well clear of both.
   * A logo's dye alone is another matter: it is laid twelve deep and read where
   * it lies it carries about 50 (a stripe is 1.1 cells of the grid, which a dye
   * can just hold). It read 10 here until 37x-12e-l only because the dye lay in
   * a box 0.56 wide and was read in the sharp mark's, 0.54, so the places read
   * slid across the stripes and the two colours cancelled; read at 0.56 the same
   * picture gave -54.9. With both in one box it reads -48.5. So the logo's dye is
   * held to 80, which is still a third short of the bar a crisp one must pass. A
   * corner as sent is within 23 levels; with no picture there, or the wrong
   * one of the four, it is 150 or more off.
   */
  const CRISP = -120, GONE = 30, LOGO_DYE = 80, AS_SENT = 60;
  /*
   * How much of the screen the picture's side covers: its share of the plate
   * (src/lib/pourMapBridge.ts `fitBox`, 0.56 for a still and 0.54 for a logo,
   * a square one) times the 1.5 a plate is drawn at. A box that changed size
   * puts these places on the wrong stripe and reads as no stripes, which is
   * meant: where the two boxes are is `npm run pouredge`'s.
   */
  const STILL = 0.56 * 1.5, LOGO = 0.54 * 1.5;
  const read = (im, box) => {
    if (!im) return { stripes: NaN, off: NaN, inks: NaN, marks: NaN, corners: 'no picture' };
    const at = (x, y) => im.px(Math.floor((0.5 + (x / P - 0.5) * box) * im.w), Math.floor((0.5 + (y / P - 0.5) * box) * im.h));
    let sum = 0, n = 0;
    for (let y = 230; y < 500; y += 20) for (let x = 200; x < 820; x += 2 * STRIPE) {
      const red = at(x + STRIPE / 2, y), white = at(x + STRIPE * 1.5, y);
      sum += (red[1] + red[2] - white[1] - white[2]) / 2; n++;
    }
    const mid = EDGE + BLOCK / 2;
    const seen = [[mid, mid], [P - mid, mid], [mid, P - mid], [P - mid, P - mid]].map((p) => at(...p));
    // The worst channel of the worst corner, in levels off the colour that was sent.
    const off = Math.max(...seen.map((c, i) => Math.max(...c.map((v, j) => Math.abs(v - CORNERS[i][j])))));
    // How many pixels of the whole frame are one of the four blocks' colours, wherever they have gone.
    // `marks` leaves the yellow one out: Classic's own dish is yellow in places, and it has none of the other three.
    let inks = 0, marks = 0;
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const c = im.px(x, y), k = CORNERS.findIndex((q) => c.every((v, j) => Math.abs(v - q[j]) < AS_SENT));
      if (k >= 0) inks++;
      if (k >= 0 && k !== 2) marks++;
    }
    return { stripes: sum / n, off, inks, marks, corners: seen.map((c) => c.join('/')).join(' ') };
  };
  // Whether the pass is in the picture yet, for the wait on its pipelines.
  const landed = (box) => (im) => read(im, box).stripes < -60;
  const crisp = (x) => x.stripes < CRISP && x.off < AS_SENT;

  if (wanted('kept')) {
    /*
     * Logo keep, which is how the show's set list asks for it: one press and the
     * logo stays between songs until the next Go. The pass fades a logo out from
     * 17.7 s and has dropped it at 26, and only the hold stops that clock, so a
     * hold that never reached the pass is a logo gone in the middle of the
     * interval, and twenty frames cannot see it. This draws twenty seconds of
     * show at twenty frames a second, which is as far as the pass lets one frame
     * carry its clock, on a coarse grid because nothing here is read from the dye.
     */
    const kept = await run('kept', await bundle('plate'), [
      { name: 'pressed', send: [settings({ markMix: 0 }), mark, command({ op: 'logoReveal' })], frames: 8, until: landed(LOGO) },
      { name: 'later', send: [{ stepped: 20 }], frames: 400 },
    ], { ...classic, simResolution: 64, logoRevealKeep: true });
    const was = read(kept.pressed, LOGO), is = read(kept.later, LOGO);
    line(crisp(was) && crisp(is) && Math.abs(is.stripes - was.stripes) < 10, `with Logo keep on it is still there and as crisp twenty seconds of show later: stripes ${was.stripes.toFixed(1)} then ${is.stripes.toFixed(1)} (bar within 10), corners ${is.off} off`);
  }

  if (wanted('pour')) {
    const reveal = command({ op: 'logoReveal', beats: 1 });
    // The watermark is a layer of its own and would lie over the pour: off.
    const bare = { name: 'bare', send: [settings({ markMix: 0 })], frames: 4 };
    const shot = await run('pour', await bundle('plate'), [
      bare,
      { name: 'still', send: [still], frames: 8, until: landed(STILL) },
      { name: 'newlook', send: [command({ op: 'applyPreset', presetId: 'classic' })], frames: 6 },
      { name: 'turned', send: [still], frames: 8 },
      { name: 'drained', send: [command({ op: 'drain' })], frames: 56 },
      { name: 'again', send: [still], frames: 6 },
      { name: 'cleared', send: [command({ op: 'clear' })], frames: 4 },
      { name: 'logo', send: [mark, reveal], frames: 8 },
      { name: 'held', send: [], frames: 20 },
      { name: 'letgo', send: [], frames: 60 },
    ]);
    const say = (r) => `stripes ${r.stripes.toFixed(1)}, corners ${r.off} levels off at most (${r.corners})`;
    const r = {};
    for (const [k, box] of [['bare', STILL], ['still', STILL], ['newlook', STILL], ['turned', STILL], ['cleared', STILL], ['logo', LOGO], ['held', LOGO], ['letgo', LOGO], ['again', STILL], ['drained', STILL]]) r[k] = read(shot[k], box);
    line(Math.abs(r.bare.stripes) < GONE, `before any pour there are no stripes to find: ${r.bare.stripes.toFixed(1)} (bar under ${GONE})`);
    line(crisp(r.still), `a still lands crisp and the right way up: ${say(r.still)} (bars under ${CRISP}, under ${AS_SENT})`);
    line(crisp(r.turned), `and again on a dish laid afresh at another angle: ${say(r.turned)}`);
    line(crisp(r.again), `and again on a plate that has just been drained: ${say(r.again)}`);
    /*
     * Gone is gone from the whole frame, not from where it was poured. A look
     * turns the dish as it lays (src/engine/lay.ts), and a picture left on it
     * turns with it: read only at the places it was poured to, the whole crisp
     * picture a quarter turn round read as no stripes and passed.
     */
    for (const [k, what] of [['newlook', 'a look laid over a crisp still'], ['cleared', 'Clear on a crisp still'], ['drained', 'the drain on a crisp still']]) {
      line(Math.abs(r[k].stripes) < GONE && r[k].off > AS_SENT && r[k].marks < 100, `${what} takes all of it away: ${say(r[k])}, and ${r[k].marks} pixels anywhere of its blue, green and purple where a crisp one has ${r.turned.marks} (bars under ${GONE}, over ${AS_SENT}, under 100)`);
  }
  line(crisp(r.logo), `a logo lands crisp and the right way up: ${say(r.logo)} (bars under ${CRISP}, under ${AS_SENT})`);
  line(crisp(r.held) && Math.abs(r.held.stripes - r.logo.stripes) < 10, `twenty frames into its hold it has not moved: stripes ${r.logo.stripes.toFixed(1)} then ${r.held.stripes.toFixed(1)} (bar within 10), corners ${r.held.off} off`);
  line(Math.abs(r.letgo.stripes) < Math.abs(r.held.stripes) / 2 && r.letgo.off > AS_SENT && r.letgo.inks > r.held.inks / 2, `let go, it is carried off by the flow and not rubbed out: stripes ${r.letgo.stripes.toFixed(1)} (bar under half of ${Math.abs(r.held.stripes).toFixed(1)}), a corner ${r.letgo.off} levels off what was there (bar over ${AS_SENT}), and ${r.letgo.inks} pixels of its corners' four colours where ${r.held.inks} were (bar over half)`);

  const dye = await run('dyeonly', await bundle('dyeonly', [passOut]), [
    bare,
    { name: 'still', send: [still], frames: 8 },
    { name: 'cleared', send: [command({ op: 'clear' })], frames: 4 },
    { name: 'logo', send: [mark, reveal], frames: 8 },
  ]);
  const d = { still: read(dye.still, STILL), logo: read(dye.logo, LOGO) };
  line(Math.abs(d.still.stripes) < GONE && Math.abs(d.logo.stripes) < LOGO_DYE, `control, the pass left out of the frame: the dye alone is far short of crisp, still ${d.still.stripes.toFixed(1)}, logo ${d.logo.stripes.toFixed(1)} (bars under ${GONE}, under ${LOGO_DYE})`);
  // And the dye is there: a control whose pour did not arrive would read no stripes as well.
  const poured = (a, b) => { let n = 0; for (let y = 96; y < SIZE - 96; y += 8) for (let x = 96; x < SIZE - 96; x += 8) { const p = a.px(x, y), q = b.px(x, y); n += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); } return n / (24 * 24 * 3); };
  const moved = dye.still && dye.bare ? poured(dye.still, dye.bare) : NaN;
  line(moved > 15, `and the pour did reach that plate as dye: ${moved.toFixed(1)} levels from the bare one where it lies (bar over 15)`);
  }
}

// ─── stencil ───────────────────────────────────────────────────

if (wanted('stencil')) {
  const W = 1024, H = 512, SIZE_DIAL = 0.72;
  const logo = (ground, plain, mirrored = false) => made(W, H, (px, y) => {
    const x = mirrored ? W - 1 - px : px;
    if (x >= 64 && x < 384 && y >= 64 && y < 448) return plain;
    if (x >= 512 && x < 960 && y >= 64 && y < 224) return RED;
    return ground;
  });
  // The one on a white ground is the other way round, so that a logo which never replaced the one before it is not read as having arrived.
  const clear = picture('mark', logo(NONE, WHITE)), onWhite = picture('mark', logo(WHITE, BLACK, true));
  /*
   * Where a place of the logo is on a square plate, as the shader lays it
   * (GEL_LOGO_WGSL, src/gpu/wgsl/cutGels.ts): as wide as 0.92 of the frame
   * for one this shape, times the size dial's own law and the 1.15 that lets
   * it reach the edge.
   */
  const wide = 0.92 * Math.min(1.15, (0.42 + 0.54 * SIZE_DIAL) * 1.15);
  const place = (im, x, y) => [Math.round((0.5 + (x / W - 0.5) * wide) * im.w), Math.round((0.5 + (y / H - 0.5) * wide * (H / W)) * im.h)];
  const level = (c) => Math.max(...c);
  /*
   * Nine places in each block and nine in each place that must be black, kept
   * off the edges by more than the card drifts (cutGels.ts `logoStencil`: an
   * hundredth of the plate). `lit` is the darkest of the places that should
   * show the plate, `dark` the brightest of those that should not.
   */
  const around = (x0, x1, y0, y1) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => [x0 + (x1 - x0) * i / 2, y0 + (y1 - y0) * j / 2]));
  const PLAIN = around(120, 330, 120, 390), ACCENT = around(570, 900, 110, 180);
  const CARD = [...around(570, 900, 300, 440), ...around(435, 465, 120, 390), ...around(100, 900, -260, -60), ...around(100, 900, 570, 770)];
  const read = (im, mirrored = false) => {
    if (!im) return { lit: NaN, dark: NaN, plain: [NaN, NaN, NaN], accent: [NaN, NaN, NaN] };
    const at = ([x, y]) => im.px(...place(im, mirrored ? W - x : x, y));
    const mean = (ps) => ps.map(at).reduce((a, c) => a.map((v, i) => v + c[i] / ps.length), [0, 0, 0]);
    return { lit: Math.min(...[...PLAIN, ...ACCENT].map((p) => level(at(p)))), dark: Math.max(...CARD.map((p) => level(at(p)))), plain: mean(PLAIN), accent: mean(ACCENT) };
  };
  /*
   * How many pixels the plain block's left edge takes to go from black to lit,
   * on the row through its middle: between a tenth and nine tenths of the
   * light inside. Read on bare glass, where the light inside is one colour.
   */
  const edge = (im) => {
    if (!im) return NaN;
    const [x0, y] = place(im, 0, 256), [x1] = place(im, 200, 256), full = level(im.px(x1, y));
    let n = 0;
    for (let x = x0; x <= x1; x++) { const v = level(im.px(x, y)) / full; if (v > 0.1 && v < 0.9) n++; }
    return n;
  };
  // The corner of the frame is card whatever the card is cut to.
  const cardUp = (im) => level(im.px(12, 12)) < 40;
  const gels = (more = {}) => settings({ cutGels: 1, cutKind: 'logo', cutSpeed: 0.25, cutSize: SIZE_DIAL, cutSpread: 1, cutLiquid: 1, cutLift: 0.02, camera: 0, ...more });
  const look = PRESETS.find((p) => p.id === 'logo-stencil');
  const shot = await run('stencil', await bundle('plate'), [
    { name: 'bare', send: [settings({ markMix: 0 })], frames: 4 },
    { name: 'nologo', send: [gels()], frames: 4, until: cardUp },
    { name: 'cut', send: [clear], frames: 4 },
    { name: 'glass', send: [command({ op: 'clear' })], frames: 4 },
    { name: 'lifted', send: [settings({ cutLift: 0.8 })], frames: 4 },
    { name: 'onwhite', send: [onWhite, gels()], frames: 4 },
    { name: 'camera', send: [clear, gels({ camera: 0.5 })], frames: 6, until: cardUp },
    { name: 'off', send: [settings({ cutGels: 0, cutKind: 'card', camera: 0 })], frames: 4 },
    { name: 'look', send: [command({ op: 'applyPreset', presetId: 'logo-stencil' }), settings({ ...look?.settings, simResolution: GRID })], frames: 8 },
  ]);
  /*
   * The bars. The card reads 5 of 255 at most with the soft grain on it; the
   * darkest the plate is through the logo is 118, the red accent over a wine
   * red dye. 40 and 60 stand clear of both.
   */
  const DARK = 40, LIT = 60;
  const r = {};
  for (const s of ['bare', 'nologo', 'cut', 'glass', 'onwhite', 'lifted', 'camera', 'off', 'look']) r[s] = read(shot[s], s === 'onwhite');
  const say = (x) => `darkest through the logo ${x.lit.toFixed(0)}, brightest on the card ${x.dark.toFixed(0)}`;
  const isLogo = (x) => x.lit > LIT && x.dark < DARK;
  const bars = `(bars over ${LIT}, under ${DARK})`;
  const rgb = (c) => c.map((v) => v.toFixed(0)).join('/');
  line(r.bare.dark > LIT && r.off.dark > LIT, `with the gels off there is no card: ${r.bare.dark.toFixed(0)} before, ${r.off.dark.toFixed(0)} after, where the card would be (bar over ${LIT})`);
  const star = shot.nologo ? { middle: level(shot.nologo.px(SIZE / 2, SIZE / 2)), block: level(shot.nologo.px(...place(shot.nologo, 120, 120))), corner: level(shot.nologo.px(12, 12)), right: level(shot.nologo.px(Math.round(SIZE * 0.72), SIZE / 2)), left: level(shot.nologo.px(Math.round(SIZE * 0.28), SIZE / 2)) } : { middle: NaN, block: NaN, corner: NaN, right: NaN, left: NaN };
  line(star.middle > LIT && star.block < DARK && star.corner < DARK && star.right > LIT && star.left < DARK, `with no logo loaded the card is cut to a star: the middle ${star.middle}, its arm to the right ${star.right} and no arm to the left ${star.left}, a corner ${star.corner}, a place the logo would open ${star.block} ${bars}`);
  line(isLogo(r.cut), `with one loaded the card is cut to it, the right way up: ${say(r.cut)} ${bars}`);
  const white = Math.min(...r.glass.plain), tint = r.glass.accent[0] - Math.max(r.glass.accent[1], r.glass.accent[2]);
  line(isLogo(r.glass) && white > 230 && tint > 80, `on bare glass a plain part of it is clear and a red part is a red gel: ${rgb(r.glass.plain)} and ${rgb(r.glass.accent)} (bars over 230, red over the others by 80)`);
  line(isLogo(r.onwhite), `a logo sent on a white ground is cut to the same shape: ${say(r.onwhite)} ${bars}`);
  const sharp = edge(shot.glass), soft = edge(shot.lifted);
  line(sharp <= 2 && soft >= 5, `its edge is a step, and with Lift at 0.8 a ramp: ${sharp} pixels then ${soft} (bars 2 at most, 5 at least)`);
  // The camera's own lens softens the card's edge, which is how this knows that the camera was on.
  const lens = edge(shot.camera);
  line(isLogo(r.camera) && lens >= 4, `and with the camera on, whose gels are laid by another path: ${say(r.camera)} ${bars}, its edge ${lens} pixels through the lens (bar 4 at least)`);
  line(look?.settings.cutKind === 'logo' && isLogo(r.look), `the Logo Stencil look is that card: ${say(r.look)} ${bars}`);
}

if (!keep) rmSync(shots, { recursive: true, force: true });
console.log(failed ? `\n${failed} line(s) failed` : '\nall lines passed');
process.exit(failed ? 1 : 0);
