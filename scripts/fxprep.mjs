/**
 * The effects a look turns on are built before they are drawn: `npm run fxprep`.
 *
 * What was reported: the Mac's `npm run startup` on 2027-01-01 read seventeen
 * pipelines built on a frame across the 32 looks, where three days before it
 * read one. Fifteen of them were two new passes of the post chain, Living
 * Matter (nine: its particles, its slime mould, its crystal growth and the
 * pass that lays them over the picture) and the optics (six: the droplets'
 * surface, the photons and theirs). Each compiled every one of its shaders
 * in its constructor, and the chain makes each on the first frame a look
 * wants it, so the first frame of such a look waited for nine or six
 * compiles: the picture stops, at a look change, in front of an audience.
 * The sixteenth was the oil's wall across the gap (`oilMeniscus`, the
 * Meniscus dial, ten looks), which was on no list at all. A third pass
 * that merged the next day, the poured picture's (three pipelines: a Logo
 * Reveal, an HD pour), was made the same way, and would have stopped the
 * picture on the frame the logo comes up.
 *
 * Every other pass says what it draws with in a `static prepare`, which
 * `gpu/prepare.ts` builds before the show opens (what the opening look
 * needs) or behind it (the rest). These four now do. `npm run startup`
 * holds the whole app to it, but only on a real GPU (the app loses a
 * software device seconds after its first step), so this asks the same
 * question of the four in the lab's page, where software WebGPU holds:
 *
 *  (a) Control: made, the three passes ask the cache for eighteen pipelines.
 *      Without it a pass that kept its pipelines somewhere the ledger does
 *      not see would pass every line below by asking for nothing.
 *  (b) Every one of them is on the chain's prepare list.
 *  (c) Made after that list is built, they build nothing on a frame. With
 *      the three lines out of `WebGPUPostChain.prepare` this reads eighteen.
 *  (d) A look without them builds them behind the show; a look that opens
 *      on one waits for that one and for the finish onto the canvas, and
 *      leaves the other behind. The pour is never waited for: nothing
 *      opens on one. And the plate waits, for such a look, for the display
 *      that draws into the chain's picture, not the one onto the canvas:
 *      with the chain's passes waited for and the plate's display not, the
 *      first frame would build the display instead.
 *  (e) The oil's wall is on the solver's list, behind the show for a look
 *      without the dial and waited for by one that opens with it and oil;
 *      built from that list, the solver's own ask for it builds nothing.
 *
 * The chain's fourth pass, the lens (`src/gpu/cartridgePass.ts`, PLAN
 * 19ak-30h), was left out of that: it had no `prepare`, and it is not like
 * the three. It asks for nothing when it is made. It is handed a lens by
 * the frame that draws it, and until 19ak-30h it compiled that lens then,
 * off the thread, and drew the plate bare until the compile came back: no
 * pipeline built on a frame for the ledger to count, and a look that cut to
 * its lens some frames late. So its lines draw:
 *
 *  (f) Control: picked before it is built, a built-in lens is not in that
 *      frame's picture, and arrives some frames on. That is what every pick
 *      was before; without this line (h) could pass on a page where a lens
 *      is always there at once.
 *  (g) Every built-in lens the pass asks for, all eleven, is on the chain's
 *      prepare list under the name it is asked for by.
 *  (h) Built from that list, each of the eleven is drawn in the frame that
 *      picks it, and nothing is built then, on the frame or off it. With
 *      the lens line out of `WebGPUPostChain.prepare` this reads one of
 *      eleven (the control's).
 *  (i) A look with no lens builds all eleven behind the show; a look that
 *      opens on one waits for that one and for the finish onto the canvas,
 *      and leaves the other ten behind.
 *  (j) And the plate waits, for such a look, for the display into the
 *      chain's picture, as in (d).
 *  (k) Each is its own: what the device was asked to build under a
 *      lens's name is that lens's own source in both stages, turned as
 *      the pass draws it, in the chain's picture format. The cache knows
 *      a render pipeline by name alone, so without this a list that built
 *      one lens's shader under all eleven names read eleven of eleven in
 *      (h). And "drawn" in (f) and (h) is not the pass's word alone: the
 *      pipeline it holds carries that lens's name.
 *  (l) A driver that refuses a lens once does not leave it dark for the
 *      show: the cache remembers the failure for the page, so the pass
 *      asks again itself, as it does for a cartridge (19ak-a9d).
 *  (m) A lens rebuilt on real physics (34a-22) is the one on the list, at
 *      its own type, and not the formula it replaced.
 *
 * What it cannot see: a draw that asks for a pipeline its constructor did
 * not (none of the three has one today; the Mac's startup line would name
 * it), and a pass that draws wrongly with what was built ahead: of the
 * three nothing is drawn here, only built, and the lens is drawn but its
 * picture is not read (`npm run lensreal` reads it). Nor a person's own
 * cartridge, which is compiled when it is loaded, as before.
 * About half a minute.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const lab = await openLab({ entry: 'scripts/fxprep-entry.ts' });
let r;
try {
  r = await lab.page.evaluate(async () => {
    const { PipelineCache, WebGPUPostChain, PICTURE_FORMAT, WebGPULivingMatterPass, WebGPUOpticsPass, WebGPUPourMapPass, WebGPUFluid, WebGPUPlate, openingOf, WebGPUCartridgePass, lensPictures, lensPick, lensWatch, lensIds, lensRebuilt, lensRefused } = window.fxPrep;
    await lab.create(128); lab.flush(); await lab.step(1);
    const solver = lab.solver();
    const device = solver['device'];
    const ledger = PipelineCache.ledger();
    const errors = [];
    device.addEventListener('uncapturederror', (e) => errors.push(String(e.error?.message ?? e)));
    const ours = (key) => /^(livingMatter|opticsFX|pourMap)\//.test(key);
    const said = (list) => list.map((p) => [p.key, p.later]);
    const out = {};

    // (d) first, since it builds nothing: what each kind of opening waits for.
    const chain = (s) => WebGPUPostChain.prepare(device, 'rgba8unorm', openingOf(s));
    out.plain = said(chain({}));
    out.living = said(chain({ particleTracers: 0.5 }));
    out.optics = said(chain({ photonCaustics: 0.5 }));
    // The display each of the three openings has the plate wait for.
    const shown = (s) => WebGPUPlate.prepare(device, 'rgba8unorm', PICTURE_FORMAT, openingOf(s)).filter((p) => p.key.startsWith('plate/display ') && !p.later).map((p) => p.key);
    out.shown = { plain: shown({}), living: shown({ particleTracers: 0.5 }), optics: shown({ photonCaustics: 0.5 }) };
    // (i), (j): the same for a look that opens on a lens (Oobleck, the fourth of eleven).
    out.lensIds = lensIds;
    out.lensOpen = said(chain({ physicsLens: 0.6, physicsLensType: 3 }));
    out.lensShown = shown({ physicsLens: 0.6, physicsLensType: 3 });

    // (b), (c): the list built, then the passes made as the chain makes them.
    const list = chain({}).filter((p) => ours(p.key));
    out.built = 0;
    // `build` also says yes for a pipeline that is already there: had the
    // lab's page built these before, "nothing on a frame" would mean
    // nothing. So the three passes that lay each effect over the picture are
    // asked after by name first (none may be there), and the ledger's count
    // of what was built ahead is read beside the builds. That count is the
    // whole page's, and the lab's own builds behind its show can land in
    // the same stretch (read: 19 for these 18), so it is held to at least.
    const comps = [['livingMatter', 'livingComp'], ['opticsFX', 'opticsComp'], ['pourMap', 'pourMapComp']];
    const there = () => comps.filter(([scope, name]) => PipelineCache.for(device, scope).hasRender(`${name} ${PICTURE_FORMAT}`)).length;
    out.thereBefore = there();
    const aheadFrom = ledger.ahead;
    for (const p of list) if (await p.build()) out.built++;
    out.ahead = ledger.ahead - aheadFrom;
    out.thereAfter = there();
    ledger.asking = new Map();
    const from = ledger.onFrame.length;
    const living = new WebGPULivingMatterPass(device, PICTURE_FORMAT);
    const optics = new WebGPUOpticsPass(device, PICTURE_FORMAT);
    const pour = new WebGPUPourMapPass(device, PICTURE_FORMAT);
    out.asked = [...ledger.asking.keys()];
    out.onFrame = ledger.onFrame.slice(from).map((e) => e.name);
    living.dispose(); optics.dispose(); pour.dispose();

    // (f): a lens picked before anything built it. The last of the list, a frame every 20 ms until it is the one drawn.
    const isLens = (key) => key.startsWith('cartridge/');
    const lensCache = PipelineCache.for(device, 'cartridge');
    const lensThere = () => lensIds.filter((id) => lensCache.hasRender(`lens ${id} ${PICTURE_FORMAT}`)).length;
    const pictures = lensPictures(device);
    const watch = lensWatch(device);
    out.lensThereFirst = lensThere();
    const early = new WebGPUCartridgePass(device, PICTURE_FORMAT);
    const control = lensIds.length - 1;
    const t0 = performance.now();
    out.controlAtOnce = lensPick(device, early, pictures, control);
    out.controlFrames = 0;
    for (let i = 0; i < 1500 && !out.controlAtOnce; i++) {
      await new Promise((done) => setTimeout(done, 20));
      out.controlFrames++;
      if (lensPick(device, early, pictures, control)) break;
    }
    out.controlArrived = lensPick(device, early, pictures, control);
    out.controlMs = Math.round(performance.now() - t0);
    early.dispose();

    // (g), (h): the chain's list built, then every lens picked in turn by one pass, as a show goes from look to look. No wait between the picks, so nothing built off the frame can land among them.
    const lensList = chain({}).filter((p) => isLens(p.key));
    out.lensThereBefore = lensThere();
    out.lensBuilt = 0;
    const lensT0 = performance.now();
    for (const p of lensList) if (await p.build()) out.lensBuilt++;
    out.lensBuildMs = Math.round(performance.now() - lensT0);
    out.lensThereAfter = lensThere();
    ledger.asking = new Map();
    const lensFrom = ledger.onFrame.length, lensAheadFrom = ledger.ahead;
    const lens = new WebGPUCartridgePass(device, PICTURE_FORMAT);
    out.lensAtOnce = lensIds.map((_, kind) => lensPick(device, lens, pictures, kind));
    out.lensAsked = [...ledger.asking.keys()].filter(isLens);
    out.lensOnFrame = ledger.onFrame.slice(lensFrom).map((e) => e.name);
    out.lensAhead = ledger.ahead - lensAheadFrom;
    ledger.asking = null;
    lens.dispose();
    watch.stop();
    out.lensMade = watch.made;
    for (const t of pictures) t.destroy();

    // (e): the solver's list, and its own ask once the kernel is built from it.
    const opts = { float32Filterable: device.features.has('float32-filterable') };
    const wall = (s, oil) => WebGPUFluid.prepare(device, opts, openingOf(s, oil)).filter((p) => p.key === 'fluid/oilMeniscus:r32float');
    out.wallPlain = said(wall({}, false));
    out.wallDialNoOil = said(wall({ meniscus: 0.65 }, false));
    out.wallOpen = said(wall({ meniscus: 0.65 }, true));
    out.wallBuilt = 0;
    const wallFrom = ledger.ahead;
    for (const p of wall({}, false)) if (await p.build()) out.wallBuilt++;
    out.wallAhead = ledger.ahead - wallFrom;
    ledger.asking = new Map();
    const fromWall = ledger.onFrame.length;
    out.wallPipe = !!solver['pipeline']('oilMeniscus', 'r32float');
    out.wallAsked = [...ledger.asking.keys()];
    out.wallOnFrame = ledger.onFrame.slice(fromWall).map((e) => e.name);
    ledger.asking = null;
    // (l), last and on a device of its own.
    out.refused = await lensRefused(3);
    out.rebuilt = lensRebuilt;
    await device.queue.onSubmittedWorkDone();
    out.errors = errors;
    return out;
  });
} finally {
  await lab.close();
}

const isLiving = (k) => k.startsWith('livingMatter/'), isOptics = (k) => k.startsWith('opticsFX/'), isPour = (k) => k.startsWith('pourMap/');
const ours = (key) => isLiving(key) || isOptics(key) || isPour(key);
const asked = r.asked.filter(ours);
const nLiving = asked.filter(isLiving).length, nOptics = asked.filter(isOptics).length, nPour = asked.filter(isPour).length;
check('(a) control: made, the three passes ask the cache for eighteen pipelines', nLiving === 9 && nOptics === 6 && nPour === 3,
  `${nLiving} for Living Matter, ${nOptics} for the optics, ${nPour} for the pour`);

const listed = new Set(r.plain.map(([key]) => key));
const unlisted = asked.filter((k) => !listed.has(k));
check("(b) every pipeline they ask for is on the chain's prepare list", asked.length > 0 && unlisted.length === 0,
  unlisted.length ? `${unlisted.length} of ${asked.length} not listed: ${unlisted.join(', ')}` : `${asked.length} of ${asked.length} listed`);

check('(c) made after that list is built, they build nothing on a frame', r.built === asked.length && r.ahead >= asked.length && r.thereBefore === 0 && r.thereAfter === 3 && asked.length > 0 && r.onFrame.length === 0,
  r.onFrame.length ? `${r.onFrame.length} built on a frame: ${r.onFrame.join(', ')}` : `0 built on a frame; ${r.built} listed and built ahead (the page's count rose by ${r.ahead}), ${r.thereBefore} of their 3 render passes there before and ${r.thereAfter} after`);

const waits = (list, test) => list.filter(([key, later]) => test(key) && !later).length;
// The finish onto the canvas, not the one into a texture (a camera behind the chain), which stays behind.
const finishNow = (list) => list.some(([key, later]) => /^post\/finish\b/.test(key) && !later);
const row = (list) => [waits(list, isLiving), waits(list, isOptics), waits(list, isPour), finishNow(list)];
const d = { plain: row(r.plain), living: row(r.living), optics: row(r.optics) };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
check('(d) a look without them builds them behind the show; a look that opens on one waits for it and the finish, not the others',
  same(d.plain, [0, 0, 0, false]) && same(d.living, [9, 0, 0, true]) && same(d.optics, [0, 6, 0, true]),
  `waited for, Living Matter / optics / pour / finish: plain ${d.plain.join(' / ')}, a look of tracers ${d.living.join(' / ')}, a look of photons ${d.optics.join(' / ')}`);

const canvas = (keys) => keys.length === 1 && keys[0].startsWith('plate/display rgba8unorm') && !keys[0].includes(' flipped');
const picture = (keys) => keys.length === 1 && keys[0].startsWith('plate/display rgba16float flipped');
check("(d) and the plate waits for the display into the chain's picture for such a look, onto the canvas for a plain one",
  canvas(r.shown.plain) && picture(r.shown.living) && picture(r.shown.optics),
  `plain ${r.shown.plain.join(', ') || 'none'}; a look of tracers ${r.shown.living.join(', ') || 'none'}; a look of photons ${r.shown.optics.join(', ') || 'none'}`);

const later = (l) => (l.length === 1 ? (l[0][1] ? 'behind' : 'waited for') : `${l.length} entries`);
check("(e) the oil's wall is on the solver's list, waited for only with the dial up and oil, and built from it the solver's ask builds nothing",
  later(r.wallPlain) === 'behind' && later(r.wallDialNoOil) === 'behind' && later(r.wallOpen) === 'waited for'
    && r.wallBuilt === 1 && r.wallAhead >= 1 && r.wallPipe && r.wallAsked.includes('fluid/oilMeniscus:r32float') && r.wallOnFrame.length === 0,
  `plain ${later(r.wallPlain)}, the dial without oil ${later(r.wallDialNoOil)}, the dial with oil ${later(r.wallOpen)}; ${r.wallBuilt} built ahead, asked for ${r.wallAsked.length ? r.wallAsked.join(', ') : 'nothing'}, ${r.wallOnFrame.length} built on a frame`);

const isLens = (k) => k.startsWith('cartridge/');
const n = r.lensIds.length;
check('(f) control: picked before it is built, a built-in lens is not in that frame\'s picture, and arrives later', r.lensThereFirst === 0 && !r.controlAtOnce && r.controlFrames > 0 && r.controlArrived,
  `${r.lensThereFirst} of ${n} there when the page opened; the lens picked was ${r.controlAtOnce ? 'drawn at once' : r.controlArrived ? `drawn ${r.controlFrames} frame${r.controlFrames === 1 ? '' : 's'} on (${r.controlMs} ms here)` : 'never drawn'}`);

const lensUnlisted = r.lensAsked.filter((k) => !listed.has(k));
check("(g) every built-in lens the pass asks for is on the chain's prepare list", n === 11 && new Set(r.lensAsked).size === n && lensUnlisted.length === 0,
  lensUnlisted.length ? `${lensUnlisted.length} of ${r.lensAsked.length} not listed: ${lensUnlisted.join(', ')}` : `${r.lensAsked.length} asked for, ${r.lensAsked.length} listed, for ${n} lenses`);

const atOnce = r.lensAtOnce.filter(Boolean).length;
const late = r.lensIds.filter((_, i) => !r.lensAtOnce[i]);
check('(h) built from that list, every lens is drawn in the frame that picks it, and nothing is built then', atOnce === n && n > 0 && r.lensBuilt === n && r.lensThereAfter === n && r.lensOnFrame.length === 0 && r.lensAhead === 0,
  `${atOnce} of ${n} drawn in the frame they were picked${late.length ? ` (not ${late.join(', ')})` : ''}; ${r.lensBuilt} listed and built ahead (${r.lensBuildMs} ms here), ${r.lensThereBefore} there before (the control's) and ${r.lensThereAfter} after; ${r.lensOnFrame.length} built on a frame, ${r.lensAhead} off it`);

const lensWaited = (list) => list.filter(([key, later]) => isLens(key) && !later).map(([key]) => key);
const lensBehind = (list) => list.filter(([key, later]) => isLens(key) && later).length;
const wanted = `cartridge/lens ${r.lensIds[3]} rgba16float`;
const openOn = lensWaited(r.lensOpen);
check('(i) a look with no lens builds all eleven behind the show; a look that opens on one waits for it and the finish, not the other ten',
  lensWaited(r.plain).length === 0 && lensBehind(r.plain) === n && lensWaited(r.living).length === 0 && lensWaited(r.optics).length === 0
    && openOn.length === 1 && openOn[0] === wanted && lensBehind(r.lensOpen) === n - 1 && finishNow(r.lensOpen) && same(row(r.lensOpen).slice(0, 3), [0, 0, 0]),
  `plain waits for ${lensWaited(r.plain).length} and leaves ${lensBehind(r.plain)} behind; a look of Oobleck waits for ${openOn.join(', ') || 'none'}${finishNow(r.lensOpen) ? ' and the finish' : ', not the finish'}, and leaves ${lensBehind(r.lensOpen)} behind`);

check("(j) and the plate waits for the display into the chain's picture for a look that opens on a lens", picture(r.lensShown),
  `a look of Oobleck ${r.lensShown.join(', ') || 'none'}`);

// One build each: the control's lens by the pass itself (before the list), the other ten by the list. A lens built twice, or under a name not its own, is not in this count.
const madeIds = new Set(r.lensMade.map((m) => m.id));
const notOwn = r.lensMade.filter((m) => !(m.own && m.flip === -1 && m.format === 'rgba16float'));
check("(k) what is built under a lens's name is that lens's own shader, turned and written as the pass draws it", r.lensMade.length === n && madeIds.size === n && n > 0 && notOwn.length === 0,
  notOwn.length ? `${notOwn.length} of ${r.lensMade.length} not their own: ${notOwn.map((m) => `${m.id} (${m.own ? 'own source' : 'another source'}, FLIP_Y ${m.flip}, ${m.format})`).join(', ')}`
    : `${r.lensMade.length} built for ${madeIds.size} lenses, each from its own source in both stages, FLIP_Y -1, rgba16float`);

check('(l) a lens the driver refused once while the cache built it is asked for again by the pass, and drawn', r.refused.refused === 1 && r.refused.asks > 1 && r.refused.drew,
  `${r.refused.refused} refused, ${r.refused.asks} asks in all, ${r.refused.drew ? `drawn ${r.refused.frames} frames on` : `not drawn in ${r.refused.frames} frames`}`);

const stale = r.rebuilt.filter((l) => !l.listed).map((l) => l.id);
check('(m) every lens rebuilt on real physics is the one built ahead and drawn, not its old formula', r.rebuilt.length > 0 && stale.length === 0,
  stale.length ? `still the formula: ${stale.join(', ')}` : `${r.rebuilt.length} rebuilt, ${r.rebuilt.length} on the list (${r.rebuilt.map((l) => l.id).join(', ')})`);

check('control: the GPU raised no error', r.errors.length === 0, r.errors.length ? r.errors.slice(0, 2).join(' | ').slice(0, 300) : '0 errors');

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
