/**
 * The Physics Lens costs a show no more than it must: `npm run lenspass`
 * (PLAN 34a-rev-3, 34a-rev-5, 34a-rev-6).
 *
 * The review of the week of 2026-12-27 read three costs in the lens pass, and
 * each one lands on a projector in the middle of a show:
 *
 *  - `kept` and `own` (34a-rev-3). A lens turned off is thrown away whole, and
 *    turned on again it is made from nothing. Since 19ak-30h the built-in
 *    lenses' shaders are kept, so what a built-in one still makes again is its
 *    noise picture, 65,536 pixels worked out on the page's own thread. A
 *    person's own cartridge still compiles again every time it comes back,
 *    the same text as before, and the plate runs bare until it has.
 *  - `half` (34a-rev-5). The lens is shaded at every pixel of the picture. At
 *    4K that is 8.3 million, four times what it shades at 1080p, for optics
 *    that are smooth almost everywhere.
 *  - `noplate` (34a-rev-6). Fractal Tunnel at full strength covers the plate
 *    and never reads it, and the plate's whole display is drawn under it.
 *
 * So the app's own painter draws real frames in the lab
 * (scripts/lenspass-entry.ts) with a watch on the device, and the lines count
 * what each frame compiled, made and drew, and into what size. None of it is a
 * time: software WebGPU has no pass times worth reading, and what the fixes
 * save is `npm run framecost` on a MacBook Pro
 * (docs/plan/needs/34a-rev-lens-pass.md).
 *
 * What holds the fixes honest is the other lines, which hold today and have
 * to go on holding:
 *
 *  - half the width is only for a picture wider than HD: at 1920 every lens is
 *    whole, because a 1080p projector would show 960 lens pixels across;
 *  - the plate under a half-size lens stays whole. A lens below full strength
 *    lets the plate through, and a fix that shrinks the finished mix instead
 *    of the lens softens the liquid itself. A checkerboard one pixel fine is
 *    laid where the plate goes, and its contrast has to come through;
 *  - the half-size picture is the full-size picture, lens by lens, at each
 *    look's own strength. The pass says which it is drawing by a switch the
 *    fix brings, `export const lensSizeTest = { whole: false }` in
 *    src/gpu/cartridgePass.ts, as `groupCacheTest` does for bind groups.
 *    Until it is there these pictures cannot be taken, and the owed line says so;
 *  - which lenses read the plate is found by pictures: each is drawn at full
 *    strength over two different plates, and one that looks the same over both
 *    does not read it. Only the tunnel may come out of that, by name;
 *  - the plate is there on every frame that needs it: below full strength,
 *    under any lens that reads it, while the tunnel is still compiling (bare
 *    plate) or the lens before it is still the one drawn, and where slit-scan,
 *    feedback or a video signal remembers the plate for later frames (a cord
 *    into one counts with its dial at 0), and under a person's own cartridge. And the
 *    liquid's own passes run under a hidden plate, so it comes back current;
 *  - a plate that is hidden costs nothing and is charged nothing. Auto quality
 *    steers on the sum of the profiler's places (src/lib/gpuPasses.ts), so a
 *    place asked for and not begun goes on reading the frame that last wrote it
 *    (`PassTiming`, src/gpu/kit.ts): the plate would be skipped and still be
 *    billed. And the screen-size picture the plate keeps between two steps is
 *    let go, as it is under any other lens;
 *  - whatever draws the half-size lens onto the 4K picture is built ahead of
 *    the show with the lenses, not on the frame that first needs it;
 *  - a cartridge whose text changed is compiled, and one with a mistake in it
 *    says so every time it is loaded: keeping a failure and saying nothing
 *    would leave the designer looking at the last good one.
 *
 * `--owed=` names what main is known to miss. An owed line may miss only the
 * way written beside it; once it holds, the run fails until its name is taken
 * out. `--only=small` and `--only=large` run one half (they run side by side).
 */
import { openLab } from './lab.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const owed = new Set(arg('owed').split(',').filter(Boolean));
const CAN_OWE = ['kept', 'own', 'half', 'noplate'];
for (const id of owed) if (!CAN_OWE.includes(id)) { console.error(`no owed line is called "${id}" (${CAN_OWE.join(', ')})`); process.exit(2); }
const only = arg('only');
if (only && !['small', 'large'].includes(only)) { console.error('--only is small or large'); process.exit(2); }

/**
 * Full size against half, lens by lens, on the 0 to 255 scale: the mean change
 * and the 99th percentile of a tile's largest channel. Read with a trial fix on
 * 2027-01-02: every lens but the tunnel within 0.2 and 1.3, and the two wrong
 * ways of doing it well outside (Rheoscopic Mica 7.1 and 32 when the shader is
 * told the half size as the picture's own, because its step across the liquid is
 * counted in the picture's pixels; Star in a Jar 7.7 and 8 when the last frame it
 * then kept no longer had the plate mixed in). The tunnel read 4.1 and 11: its far
 * end is finer than a pixel at either size, so its own limits are wider.
 */
const APART = { mean: 1, p99: 4 };
const APART_TUNNEL = { mean: 6, p99: 16 };
const near = (p) => { const most = p.id === 'fractal-tunnel' ? APART_TUNNEL : APART; return p.mean <= most.mean && p.p99 <= most.p99; };
/** How far a lens has to take the picture from the plate under it to count as drawn there: two bare pictures compare as equal too. */
const SHOWN = 2;
/** Those two are read over tiles this many pixels across: see `apartBy`. */
const TILE = 8;
/** The share of a one-pixel checkerboard's contrast that has to come through a half-size lens at half strength. */
const PLATE_KEPT = 0.9;
/** The one lens that never looks at the plate. Found by pictures and held to this name, because the pictures alone could be talked round: a plate never asked to draw reads as a lens that never looked. */
const BLIND = 'fractal-tunnel';
/** The same one pixel either way is the same picture (8 bits, two renders). */
const SAME = 1;
/** A picture made for the lens and not for the size of the frame: the noise is 256 by 256, the blanks are one pixel. */
const BIG_TEXELS = 4096;

let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else { waiting += 1; console.log(`  owed ${name} — ${detail}`); }
};

const bytesOf = (p) => Buffer.from(p.rgba, 'base64');
/** Two pictures apart, pixel by pixel. */
const apart = (p, q) => apartBy(p, q, 1, 0);
/**
 * Two pictures apart, in tiles `side` pixels across and `edge` in from the
 * border (a piece of a picture at half size blends with nothing past its own
 * edge). Tiles, for the full size against half: the far end of the tunnel is
 * a wall seen at a pixel's width, drawn as speckle that is different speckle
 * at any other size, and pixel by pixel that reads as 19 of 255 between two
 * pictures the eye takes for one. Over a tile it is colour and light again.
 */
function apartBy(p, q, side, edge) {
  const a = bytesOf(p), b = bytesOf(q), all = [];
  for (let y = edge; y + side <= p.h - edge; y += side) for (let x = edge; x + side <= p.w - edge; x += side) {
    const d = [0, 0, 0];
    for (let v = 0; v < side; v++) for (let u = 0; u < side; u++) {
      const i = ((y + v) * p.w + x + u) * 4;
      for (let c = 0; c < 3; c++) d[c] += a[i + c] - b[i + c];
    }
    all.push(Math.max(...d.map(Math.abs)) / (side * side));
  }
  all.sort((m, n) => m - n);
  return { mean: all.reduce((m, n) => m + n, 0) / all.length, p99: all[Math.floor(all.length * 0.99)], most: all[all.length - 1] };
}
/** The mean step from a pixel to the one beside it: what a one-pixel checkerboard is made of. */
function checker(p, edge = 8) {
  const a = bytesOf(p);
  let sum = 0, n = 0;
  for (let y = edge; y < p.h - edge; y++) for (let x = edge; x < p.w - edge - 1; x++) {
    const i = (y * p.w + x) * 4;
    for (let c = 0; c < 3; c++) { sum += Math.abs(a[i + c] - a[i + 4 + c]); n++; }
  }
  return sum / n;
}
/** How much of a picture is not one flat colour: the spread of its brightest channel. */
function spread(p) {
  const a = bytesOf(p);
  let lo = 255, hi = 0;
  for (let i = 0; i < a.length; i += 4) { const v = Math.max(a[i], a[i + 1], a[i + 2]); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return hi - lo;
}

const count = (seen, label) => seen.passes.filter((p) => p.label === label).length;
/** What a lens coming back may not do: compile, or make a picture of its own again. Chain and last-frame textures are the frame's size, and are let go on purpose. */
const madeBig = (seen, frame) => seen.textures.filter((t) => {
  const [w, h] = t.slice(t.lastIndexOf(' ') + 1).split('x').map(Number);
  return w * h >= BIG_TEXELS && w !== frame[0] && w !== Math.ceil(frame[0] / 2);
});
/** Pictures sent over from the page in a frame and big enough to have cost it: the noise is one. */
const sentBig = (seen) => seen.uploads.filter((t) => { const [w, h] = t.slice(t.lastIndexOf(' ') + 1).split('x').map(Number); return w * h >= BIG_TEXELS; });
const compiled = (seen) => seen.modules.length + seen.pipelines.length;
const errorsOf = (...seens) => seens.flatMap((s) => s.errors).slice(0, 2).join(' | ');

const LIQUID = async () => {
  await lab.create(128);
  for (const [x, y, c] of [[0.46, 0.53, [1, 0.3, 0.1]], [0.54, 0.47, [0.1, 0.4, 1]], [0.5, 0.5, [0.2, 1, 0.3]]]) lab.dyeDisc(x, y, 0.2, c, 0.6);
  // Two whirls that turn the same way, side by side: between them, in the middle of the picture, the liquid is sheared, which is what most of the lenses draw.
  for (const x of [0.45, 0.55]) lab.whirl(x, 0.5, 0.05, 1.5);
  lab.flush();
  /*
    `nematicSeen` is what the app's own step is told while the nematic lens is up: the solver then keeps a liquid
    crystal, which that lens draws and without which it shows the plate as it is. Living Silk was rebuilt on it
    (34a-22-nematics) the night this check was written, and from then on the lens stood 0 of 255 from the bare plate
    here: a lens that was not drawing was being compared with itself at two sizes.
  */
  await lab.step(8, { nematicSeen: true });
};
/** A frame, drawn to the end and with no compile of its own left running. */
const frame = (page, ask) => page.evaluate((a) => lensPass.frame(a), ask);
const settle = (page, ask) => page.evaluate((a) => lensPass.settle(a), ask);
const picture = (page) => page.evaluate(() => lensPass.picture());
const lens = (kind, mix = 1, more = {}) => ({ physicsLens: mix, physicsLensType: kind, ...more });

const OWN = (tint) => `fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv.x, uv.y, ${tint}, 1.0); }`;
const BROKEN = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(notAName, uv, 1.0); }';

async function small() {
  const { page, close } = await openLab({ entry: 'scripts/lenspass-entry.ts' });
  const lines = [];
  const say = (fn) => lines.push(fn);
  try {
    await page.evaluate(LIQUID);
    const facts = await page.evaluate(() => lensPass.facts());
    const { lenses } = facts;
    const S = [320, 180];
    const CHAIN = { stock: 0.5 };
    await page.evaluate(([w, h]) => lensPass.open(w, h), S);

    // ── A lens not built yet, then the tunnel picked while another lens is the one drawn ──
    const tunnel = lenses.findIndex((l) => l.id === 'fractal-tunnel');
    const other = 0;
    const firstOther = await settle(page, { settings: lens(other) });
    const overOther = await frame(page, { settings: lens(tunnel) });
    const firstTunnel = await settle(page, { settings: lens(tunnel) });
    say(() => check('the first lens of the page is made on its first frames, so a count of nothing later means something', firstOther.built && compiled(firstOther) > 0 && firstOther.modules.length > 0 && madeBig(firstOther, S).length > 0,
      `${firstOther.modules.length} shaders, ${firstOther.pipelines.length} pipelines, ${madeBig(firstOther, S).join(', ') || 'no picture of its own'}; ${errorsOf(firstOther, firstTunnel) || 'no GPU error'}`));
    say(() => check('the plate is drawn while the lens over it is still being built, and while the lens before it is still the one drawn',
      count(firstOther.first, 'plate') === 1 && count(firstOther.first, 'cartridge') === 0 && count(overOther, 'plate') === 1 && count(overOther, 'cartridge') === 1 && firstTunnel.built && firstOther.waits > 0 && firstTunnel.waits > 0 && firstOther.bare === 0 && firstTunnel.bare === 0,
      `no lens yet: ${count(firstOther.first, 'plate')} plate, ${count(firstOther.first, 'cartridge')} lens; ${lenses[tunnel].id} asked for with ${lenses[other].id} up: ${count(overOther, 'plate')} plate, ${count(overOther, 'cartridge')} lens; ${firstOther.bare} of ${firstOther.waits} and ${firstTunnel.bare} of ${firstTunnel.waits} waiting frames had no plate`));

    // ── Off and on again ──
    const back = [];
    for (const [how, off] of [['the whole chain let go', {}], ['the film stock left on', CHAIN]]) {
      for (const kind of [other, tunnel]) {
        // Built and up, then off, then on. Off is two frames, so anything let go a frame late has gone.
        await settle(page, { settings: { ...off, ...lens(kind) } });
        await frame(page, { settings: off });
        const offSeen = await frame(page, { settings: off });
        const held = await page.evaluate(() => lensPass.held('cartridge prevFrame'));
        const on = await frame(page, { settings: { ...off, ...lens(kind) } });
        back.push({ how, id: lenses[kind].id, off: offSeen, held, on, drew: count(on, 'cartridge') === 1, shaders: on.modules.length, pipes: on.pipelines.length, big: madeBig(on, S), sent: sentBig(on) });
      }
    }
    const told = (b) => `${b.id} with ${b.how}: ${b.shaders} shaders, ${b.pipes} pipelines, ${b.big.join(', ') || 'no picture'}, ${b.sent.join(', ') || 'nothing'} sent over`;
    say(() => owedCheck('kept', 'a built-in lens turned off and on again makes nothing of its own twice, and is drawn on that frame',
      back.every((b) => b.drew && !b.shaders && !b.pipes && !b.big.length && !b.sent.length),
      back.every((b) => b.drew && !b.shaders && !b.pipes && b.big.length === 1 && b.big[0].endsWith(' 256x256') && b.sent.length === 1 && b.sent[0].endsWith(' 256x256')),
      back.map(told).join('; ')));
    say(() => check('a lens that is off draws nothing and holds no last frame', back.every((b) => count(b.off, 'cartridge') === 0 && !b.held.length),
      back.map((b) => `${b.id} with ${b.how}: ${count(b.off, 'cartridge')} passes, ${b.held.join(', ') || 'nothing held'}`).join('; ')));

    // ── A person's own cartridge ──
    const own = async (wgsl, id) => {
      await page.evaluate(([w, i]) => { lensPass.load(w, i); }, [wgsl, id]);
      const seen = await settle(page, { settings: CHAIN });
      // The film stock's grain moves by the frame, so the picture is taken at one moment for all of them.
      await frame(page, { settings: CHAIN, seconds: 50, n: 7 });
      const pic = await picture(page);
      const status = await page.evaluate(() => lensPass.status());
      await page.evaluate(() => lensPass.unload());
      await frame(page, { settings: CHAIN });
      await frame(page, { settings: CHAIN });
      return { seen, pic, status };
    };
    const o1 = await own(OWN('0.1'), 'mine');
    const o2 = await own(OWN('0.1'), 'mine');
    const o3 = await own(OWN('0.9'), 'mine');
    const sameOwn = apart(o1.pic, o2.pic), otherOwn = apart(o1.pic, o3.pic);
    say(() => owedCheck('own', 'a cartridge of your own, loaded again with the same text, is drawn on that frame from the shader it had',
      o2.seen.built && compiled(o2.seen) === 0 && count(o2.seen.first, 'cartridge') === 1 && sameOwn.mean <= SAME,
      o2.seen.built && o2.seen.modules.length === 1 && o2.seen.pipelines.length === 1 && count(o2.seen.first, 'cartridge') === 0 && sameOwn.mean <= SAME,
      `first time ${o1.seen.modules.length} shaders and ${o1.seen.pipelines.length} pipelines, again ${o2.seen.modules.length} and ${o2.seen.pipelines.length}, ${count(o2.seen.first, 'cartridge') ? 'up on its first frame' : 'bare plate on its first frame'}; the two pictures ${sameOwn.mean.toFixed(2)} of 255 apart`));
    say(() => check('a cartridge of your own whose text changed is compiled, and the change is what is drawn', o1.seen.built && compiled(o1.seen) > 0 && o3.seen.built && compiled(o3.seen) > 0 && otherOwn.mean > 20,
      `${o3.seen.modules.length} shaders and ${o3.seen.pipelines.length} pipelines, ${otherOwn.mean.toFixed(1)} of 255 from the picture before`));
    const wrong = [];
    for (let i = 0; i < 2; i++) {
      await page.evaluate((w) => { lensPass.load(w, 'wrong'); }, BROKEN);
      let status = {};
      for (let n = 0; n < 40; n++) {
        await frame(page, { settings: CHAIN });
        await page.waitForTimeout(50);
        status = await page.evaluate(() => lensPass.status());
        if (status.error) break;
      }
      wrong.push(status);
      await page.evaluate(() => lensPass.unload());
      await frame(page, { settings: CHAIN });
    }
    say(() => check('a cartridge with a mistake in it says so each time it is loaded', wrong.every((s) => s.ok === false && /notAName/.test(s.error ?? '')) && wrong[0].revision !== wrong[1].revision,
      wrong.map((s, i) => `load ${i + 1}: ${s.ok ? 'says it compiled' : (s.error || 'says nothing').split('\n')[0].slice(0, 80)}`).join('; ')));

    // ── Which lenses read the plate, by pictures ──
    await page.evaluate(() => lensPass.open(160, 90));
    const reads = [];
    for (let kind = 0; kind < lenses.length; kind++) {
      const shots = [];
      let seen = null;
      // A flat dark plate and a bright one of one-pixel squares, so a lens that only reads how the plate changes from place to place is a reader too, and seen from far enough back that its edge is in the picture: past it a lens drawn from the liquid's surface shows the plate.
      for (const under of [[0.05, 0.1, 0.3, 0], [0.9, 0.6, 0.2, 0.4]]) {
        await page.evaluate((u) => { lensPass.drop(); lensPass.under(u); }, under);
        const made = await settle(page, { settings: lens(kind), seconds: 30, n: 5, zoom: 0.5 });
        await page.evaluate(() => lensPass.drop());
        seen = await frame(page, { settings: lens(kind), seconds: 30, n: 5, zoom: 0.5 });
        shots.push(made.built ? await picture(page) : null);
      }
      await page.evaluate(() => lensPass.under(null));
      const drew = shots.every(Boolean) && count(seen, 'cartridge') === 1;
      reads.push({ kind, id: lenses[kind].id, drew, change: drew ? apart(shots[0], shots[1]).most : 0, flat: drew ? spread(shots[0]) : 0, plates: count(seen, 'plate') });
    }
    const readers = reads.filter((r) => r.change > SAME), blind = reads.filter((r) => r.change <= SAME);
    say(() => check('every built-in lens draws at full strength over two plates, and the two say that all but the tunnel read it', blind.map((r) => r.id).join() === BLIND && reads.length === lenses.length && reads.every((r) => r.drew) && readers.length > 0 && blind.length > 0 && blind.every((r) => r.flat > 20),
      `read it: ${readers.map((r) => `${r.id} ${r.change}`).join(', ') || 'none'}; do not: ${blind.map((r) => `${r.id} (${r.flat} from dark to bright)`).join(', ') || 'none'}`));
    say(() => owedCheck('noplate', 'under a lens at full strength that does not read the plate, the plate is not drawn',
      blind.length > 0 && blind.every((r) => r.plates === 0), blind.length > 0 && blind.every((r) => r.plates === 1),
      blind.map((r) => `${r.id}: ${r.plates} plate display in the frame`).join('; ')));
    say(() => check('under every lens that reads the plate, the plate is drawn', readers.length > 0 && readers.every((r) => r.plates === 1), readers.map((r) => `${r.id} ${r.plates}`).join(', ')));

    // ── The frames where the plate is needed under a lens that hides it ──
    const hider = blind[0]?.kind ?? tunnel;
    const needs = [];
    for (const [what, more, mix] of [['at 0.99', {}, 0.99], ['at half', {}, 0.5], ['with slit-scan', { slitScan: 0.5 }, 1], ['with feedback', { feedback: 0.5 }, 1], ['with the tape', { tape: 0.5 }, 1],
      // A cord can open either from 0 on any frame, so both keep their memory of the plate while it is there, with the dial at 0.
      ['with a cord into feedback at 0', { feedback: 0, sceneMappings: [{ setting: 'feedback', feature: 'motion', depth: 1 }] }, 1],
      ['with a cord into the tape at 0', { tape: 0, sceneMappings: [{ setting: 'tape', feature: 'motion', depth: 1 }] }, 1]]) {
      const made = await settle(page, { settings: lens(hider, mix, more) });
      needs.push({ what, built: made.built, n: count(await frame(page, { settings: lens(hider, mix, more) }), 'plate') });
    }
    // A cartridge of a person's own, loaded over a look that wears the tunnel at full strength, is the one drawn, and nobody knows what it reads.
    await page.evaluate((w) => { lensPass.load(w, 'over the tunnel'); }, OWN('0.5'));
    const over = await settle(page, { settings: lens(hider) });
    needs.push({ what: 'under a cartridge of your own', built: over.built && over.bare === 0, n: count(await frame(page, { settings: lens(hider) }), 'plate') });
    await page.evaluate(() => lensPass.unload());
    say(() => check('the plate is drawn under that lens below full strength, and where an effect remembers the plate for later frames', needs.every((n) => n.built && n.n === 1), needs.map((n) => `${n.what} ${n.n}`).join(', ')));
    // The liquid steps before each of the two, as it does in the app: with nothing new in it there is nothing to work out again.
    await page.evaluate(async () => { await lab.step(1, {}); });
    const shown = await frame(page, { settings: lens(hider, 0.99), seconds: 40, n: 9 });
    await page.evaluate(async () => { await lab.step(1, {}); });
    const full = await frame(page, { settings: lens(hider, 1), seconds: 40, n: 9 });
    // The liquid moves on under the lens, then the lens goes: the plate that comes back against the same frame on a stage that never had a lens.
    await page.evaluate(async () => { await lab.step(3, {}); });
    for (let i = 0; i < 3; i++) await frame(page, { settings: { ...CHAIN, ...lens(hider, 1) }, seconds: 40, n: 9 });
    await frame(page, { settings: CHAIN, seconds: 41, n: 11 });
    const after = await picture(page);
    await page.evaluate(() => lensPass.open(160, 90));
    await frame(page, { settings: CHAIN, seconds: 41, n: 11 });
    const clean = await picture(page);
    const stale = apart(after, clean);
    say(() => check('the liquid\'s own passes run under a hidden plate, and the plate that comes back is current', shown.compute.length > 0 && full.compute.length === shown.compute.length && count(full, 'derive 0') === count(shown, 'derive 0') && stale.most <= SAME && spread(clean) > 20,
      `${full.compute.length} compute passes at full strength and ${shown.compute.length} at 0.99; the plate after the lens is ${stale.most} of 255 from one never covered (${spread(clean)} from dark to bright)`));
    // ── A plate kept from before the lens ──
    // With nothing after it the plate is drawn to the screen, and its picture is kept for the frames the liquid does not step on. The tunnel comes on in one frame, with no frame of plate under a lens between, which is where the picture could be forgotten.
    await page.evaluate(() => lensPass.open(160, 90));
    const ready = await page.evaluate(() => lensPass.prepare());
    for (let i = 0; i < 3; i++) await frame(page, { settings: {}, seconds: 42, n: 12 });
    const keptBare = await page.evaluate(() => lensPass.held('plate kept'));
    const under1 = [];
    for (let i = 0; i < 2; i++) under1.push(await frame(page, { settings: lens(hider, 1), seconds: 42, n: 12 }));
    const keptUnder = await page.evaluate(() => lensPass.held('plate kept'));
    say(() => check('the picture the plate keeps between steps is let go under a lens, hidden or not', ready && keptBare.length === 1 && under1.every((s) => count(s, 'cartridge') === 1) && !keptUnder.length,
      `${keptBare.join(', ') || 'nothing'} kept with no lens; under ${lenses[hider].id} ${keptUnder.join(', ') || 'nothing'}`));

    // ── The profiler ──
    const timed = await page.evaluate(() => lensPass.places());
    say(() => check('no pass is given a place in the profiler and then left out of the frame', timed.asked > 100 && !timed.empty.length,
      `${timed.asked} places asked for; ${timed.empty.length ? `asked for and never begun: ${timed.empty.join(', ')}` : 'every one begun'}`));
    const wrongs = await page.evaluate(() => lensPass.errors());
    say(() => check('the GPU refused nothing in the small frames', !wrongs.length, wrongs.length ? `${wrongs.length} errors, the first: ${wrongs[0]}` : 'no error'));
  } finally { await close(); }
  return lines;
}

async function large() {
  const { page, close } = await openLab({ entry: 'scripts/lenspass-entry.ts' });
  const lines = [];
  const say = (fn) => lines.push(fn);
  try {
    await page.evaluate(LIQUID);
    const { lenses, looks, sizeTest } = await page.evaluate(() => lensPass.facts());
    // Every lens built first on a small picture: a 4K frame is two seconds on the software renderer, and a build takes several.
    await page.evaluate(() => lensPass.open(160, 90));
    const built = [];
    for (let kind = 0; kind < lenses.length; kind++) built.push((await settle(page, { settings: lens(kind) })).built);

    /** The lens's own pass, by the label the profiler and `npm run framecost` know it by, and how wide it is. */
    const sizes = async (w, h, piece = 1 / 32) => {
      await page.evaluate(([a, b, piece]) => lensPass.open(a, b, piece), [w, h, piece]);
      const out = [];
      for (let kind = 0; kind < lenses.length; kind++) {
        const seen = await frame(page, { settings: lens(kind, 0.9) });
        const own = seen.passes.filter((p) => p.label === 'cartridge');
        out.push({ id: lenses[kind].id, made: [...seen.modules, ...seen.pipelines], n: own.length, w: own[0]?.w ?? 0, h: own[0]?.h ?? 0, errors: seen.errors });
      }
      // The frames are drawn out before the errors are read: a refused one is told of late.
      await picture(page);
      out[0].errors.push(...(await page.evaluate(() => lensPass.taken())).errors);
      return out;
    };
    // What the app builds behind the show is built, as it is by the time a look with a lens comes round, and the first lens on a 4K picture then finds all it draws with.
    const ahead = await page.evaluate(() => lensPass.prepare());
    const hd = await sizes(1920, 1080);
    say(() => check('on a picture 1920 wide every lens is drawn whole', built.every(Boolean) && hd.every((s) => s.n === 1 && s.w === 1920 && s.h === 1080),
      `${hd.filter((s) => s.w === 1920 && s.h === 1080).length} of ${lenses.length} at 1920x1080; ${hd.flatMap((s) => s.errors)[0] ?? 'no GPU error'}`));
    const uhd = await sizes(3840, 2160);
    const late = uhd.flatMap((s) => s.made.map((m) => `${m} (${s.id})`));
    say(() => check('on a 4K picture every lens is drawn from what was built ahead of the show', ahead && built.every(Boolean) && !late.length, late.length ? `built on the frame: ${late.slice(0, 4).join(', ')}` : `nothing built on the first frame of any of ${uhd.length}`));
    const halved = uhd.every((s) => s.n === 1 && s.w === 1920 && s.h === 1080);
    const wholeStill = uhd.every((s) => s.n === 1 && s.w === 3840 && s.h === 2160);

    const pairs = [];
    let fine = null;
    if (sizeTest) {
      // A piece of the picture big enough to hold some of each lens's own shapes, over pools of colour like a liquid's.
      await page.evaluate(() => lensPass.open(3840, 2160, 1 / 8));
      const POOLS = 0.35, UNDER = [0.5, 0.45, 0.55, 0];
      const pair = async (kind, settings, under, pools) => {
        const two = [];
        for (const whole of [true, false]) {
          await page.evaluate(([w, u, p]) => { lensPass.drop(); lensPass.whole(w); lensPass.under(u, p); }, [whole, under, pools]);
          // Two frames: the second has the first as its last frame, which is where a lens that keeps one could drift from its full-size self.
          let seen = null;
          for (const n of [1, 2]) seen = await frame(page, { settings, seconds: 20 + n / 60, n });
          two.push({ ...(await picture(page)), wide: seen.passes.find((p) => p.label === 'cartridge')?.w });
        }
        await page.evaluate(() => { lensPass.whole(false); lensPass.under(null); });
        return two;
      };
      // The same pools with no lens over them, through the same finish: the least film stock there is, which keeps the chain up and changes nothing.
      await page.evaluate(([u, p]) => lensPass.under(u, p), [UNDER, POOLS]);
      await frame(page, { settings: { stock: 0.0011 }, seconds: 20, n: 2 });
      const bare = await picture(page);
      for (let kind = 0; kind < lenses.length; kind++) {
        const look = looks.find((l) => l.kind === kind);
        const [a, b] = await pair(kind, lens(kind, look?.mix ?? 0.95, { physicsLensDetail: look?.settings.physicsLensDetail ?? 0.5 }), UNDER, POOLS);
        pairs.push({ id: lenses[kind].id, ...apartBy(a, b, TILE, 8), shown: apart(a, bare).mean, wide: [a.wide, b.wide] });
      }
      const board = [];
      for (const id of ['fractal-tunnel', 'oobleck-fingers']) {
        const kind = lenses.findIndex((l) => l.id === id);
        const [a, b] = await pair(kind, lens(kind, 0.5), [0.2, 0.3, 0.4, 0.4], 0);
        board.push({ id, whole: checker(a), half: checker(b), ...apartBy(a, b, TILE, 8) });
      }
      fine = board;
    }
    const closeBy = pairs.every((p) => near(p) && p.shown > SHOWN && p.wide[0] === 3840 && p.wide[1] === 1920);
    const sharp = !!fine && fine.every((f) => f.whole > 5 && f.half >= PLATE_KEPT * f.whole && near(f));
    const widths = [...new Set(uhd.map((s) => `${s.w}x${s.h}`))].join(', ');
    say(() => owedCheck('half', 'on a 4K picture every lens is drawn at half width and height, looks as it does whole, and leaves the plate under it sharp',
      built.every(Boolean) && halved && sizeTest && closeBy && sharp, built.every(Boolean) && wholeStill && !sizeTest,
      `the lenses' own pass is ${widths}; ${sizeTest ? `whole against half: ${pairs.map((p) => `${p.id} mean ${p.mean.toFixed(1)} and 99% within ${p.p99.toFixed(1)}, ${p.shown.toFixed(0)} from the bare plate`).join(', ')}; a one-pixel checkerboard under half strength: ${fine.map((f) => `${f.id} keeps ${Math.round((100 * f.half) / f.whole)}%, mean ${f.mean.toFixed(1)} apart`).join(', ')}` : 'no lensSizeTest to compare the two with yet'}`));
    const wrongs = await page.evaluate(() => lensPass.errors());
    say(() => check('the GPU refused nothing in the large frames', !wrongs.length, wrongs.length ? `${wrongs.length} errors, the first: ${wrongs[0]}` : 'no error'));
  } finally { await close(); }
  return lines;
}

// Two pages, each on its own software renderer: neither waits for the other, and the lines are printed in one order.
const halves = await Promise.all([only !== 'large' ? small() : [], only !== 'small' ? large() : []]);
for (const lines of halves) for (const line of lines) line();
console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
