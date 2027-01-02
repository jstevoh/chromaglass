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
 * What it cannot see: a draw that asks for a pipeline its constructor did
 * not (none of the three has one today; the Mac's startup line would name
 * it), and a pass that draws wrongly with what was built ahead: nothing is
 * drawn here, only built.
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
    const { PipelineCache, WebGPUPostChain, PICTURE_FORMAT, WebGPULivingMatterPass, WebGPUOpticsPass, WebGPUPourMapPass, WebGPUFluid, WebGPUPlate, openingOf } = window.fxPrep;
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

check('control: the GPU raised no error', r.errors.length === 0, r.errors.length ? r.errors.slice(0, 2).join(' | ').slice(0, 300) : '0 errors');

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
