/**
 * The ferrofluid drop's three dials, in reach of whoever is playing it
 * (PLAN 29f).
 *
 *   npm run dropcontrols                     every line, all of them red until built
 *   npm run dropcontrols -- --owed=bead,light,size    as CI runs it
 *
 * The item asks for calm control of the drop on the desk and the phone: how
 * much it beads up, where the light is, and how big the drop is. Two of the
 * three are settings already, and only the desk reaches them. The third is a
 * line of WGSL. So there is one id per dial, each owed until it is built:
 *
 *   bead    Relief / 3D (`macroRelief`), which is the drop's contact angle
 *           (src/gpu/wgsl/ferroDrop.ts). The phone's slider for it is
 *           `phone-drop-bead`.
 *   size    Domain Size (`phaseScale`), the radius a pour lays its drops at.
 *           The phone's slider for it is `phone-drop-size`. The setting is
 *           read when the ferrofluid is poured, and by the tension and the
 *           magnet's depth after that, so a build that wants the drop already
 *           on the plate to grow has to do more than draw the slider. This
 *           asks for the slider and the setting, not for that.
 *   light   a new setting, `dropLight`: the turn of the light round the drop
 *           in degrees, 0 to 360, away from the upper left where it is fixed
 *           today (`let key = …` in src/gpu/wgsl/plate/phaseChem.ts). 0 is
 *           today's picture exactly, so no look changes until a hand moves
 *           it. The phone's slider for it is `phone-drop-light`; the desk's
 *           is a row in the section its registry entry names (deskPins.ts).
 *
 * In reach means what a hand means by it. The phone's slider is in the Looks
 * sheet's Look controls while a ferrofluid look is on in a closeup (where a
 * drop fills the glass, and the only place the desk draws Relief / 3D), all
 * its width is on the screen, at least 44 px of it takes a touch, nothing is
 * drawn over it, and taking it from one end to the other takes the setting
 * from one end of its range to the other. The desk's is the same in Settings,
 * less the 44 px.
 *
 * For the light a slider is half of it: a setting nothing reads would pass.
 * So the drop is drawn closeup by the real plate shader with the light at
 * 0, 90 and 180, and the highlight has to go round with it. Its place is the
 * mean of the sixty brightest pixels on the drop, as `npm run ferrodrop`
 * finds it, taken from the drop's middle. The turn may go either way round.
 *
 * Controls, held today and never owed. The same probe finds the phone's Heat
 * slider and moves `heat` with it, and does not find a slider nobody has
 * made, so a missing dial is the dial's fault. The desk's Relief / 3D and
 * Domain Size are found and move their settings, which is half of the item
 * and must stay. And today's highlight sits up and to the left, and the same
 * picture turned half round reads as the other side, so the reading of the
 * light can see it move.
 *
 * An owed line prints as owed only while its dial is absent the way it is
 * absent now (no slider, and nothing in src/ that names one; for the light, no
 * setting, nothing for MIDI to learn and no change in the picture). Anything part built, or built and missing the bar, is red, and
 * so is a line that passes while it is still owed: the pull request that
 * builds a dial takes its id out of `--owed` in scripts/checks.json and
 * leaves this file alone.
 */
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { openLab } from './lab.mjs';

const IDS = ['bead', 'light', 'size'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: no such line; it is one of ${IDS.join(', ')}`); process.exit(1); }

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
/** A line that waits on its build: owed only while `absent`, main's own way of not having it. */
const owedCheck = (id, name, ok, detail, absent) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but something has been built and it still misses`);
  console.log(` owed  ${name} — ${detail}`);
};

/** A look with ferrofluid on the plate, up close: the dials have something to turn. */
const LOOK = 'ferro-paint';
const TOUCH = 44;

// The registry the desk, MIDI and the pins all read, so a row is found by its own name.
const bundle = await build({
  stdin: { contents: "export { PIN_RANGE } from './src/lib/deskPins'; export { LEARNABLE_SETTINGS } from './src/lib/midi';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error',
});
const { PIN_RANGE, LEARNABLE_SETTINGS } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const spec = (key) => PIN_RANGE.get(key);
/**
 * Whether anything in the app names a test id. A slider drawn off the sheet, or under a condition that
 * never holds, is not found by the probe, and that is a dial half built, not one nobody has started.
 */
const source = readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');
const named = (id) => source.includes(id);

// ── The light in the picture ───────────────────────────────────────

const lab = await openLab();
let seen;
try {
  seen = await lab.page.evaluate(async (look) => {
    /* global lab */
    const N = 256, R = 0.04, SIZE = 384;
    const at = (relief, more = {}) => ({ ...lab.look(look).settings, ferroLabyrinth: 0, macroCells: 0, macroLacing: 0, macroRelief: relief, ...more });
    await lab.create(N); lab.flush();
    lab.addPhase(0.5, 0.5, R, 1);
    // No magnet, and the dye left where it is, while the drop settles round.
    await lab.step(20, { phaseSharp: 0.75, phaseDisplace: 0 });
    const cam = { zoom: 5, macroAmount: 1, cx: 0.5, cy: 0.5, magnets: [] };
    const lum = (px, i) => 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    const flat = await lab.render(SIZE, at(0), cam);
    let n = 0, sx = 0, sy = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (lum(flat, (y * SIZE + x) * 4) < 25) { n++; sx += x; sy += y; }
    const disc = { x: sx / n, y: sy / n, r: Math.sqrt(n / Math.PI) };
    /** Where the highlight is from the drop's middle: degrees round, and how far out of its radius. */
    const highlight = (px) => {
      const on = [];
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (Math.hypot(x - disc.x, y - disc.y) < 0.95 * disc.r) on.push([lum(px, (y * SIZE + x) * 4), x - disc.x, disc.y - y]);
      const top = on.sort((a, b) => b[0] - a[0]).slice(0, 60);
      const mx = top.reduce((s, p) => s + p[1], 0) / 60, my = top.reduce((s, p) => s + p[2], 0) / 60;
      return { angle: Math.atan2(my, mx) * 180 / Math.PI, out: Math.hypot(mx, my) / disc.r };
    };
    const { dropLight: _unset, ...plain } = at(0.7);
    const today = await lab.render(SIZE, plain, cam);
    const turned = new Uint8ClampedArray(today.length);
    // Half a turn about the drop's own middle, not the picture's.
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const u = Math.round(2 * disc.x - x), v = Math.round(2 * disc.y - y);
      if (u >= 0 && v >= 0 && u < SIZE && v < SIZE) for (let c = 0; c < 4; c++) turned[(y * SIZE + x) * 4 + c] = today[(v * SIZE + u) * 4 + c];
    }
    const differ = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) m++; return m; };
    const out = { disc, today: highlight(today), turned: highlight(turned), again: differ(today, await lab.render(SIZE, plain, cam)) };
    for (const deg of [0, 90, 180]) {
      const px = await lab.render(SIZE, at(0.7, { dropLight: deg }), cam);
      out[deg] = { ...highlight(px), differ: differ(today, px) };
    }
    return out;
  }, LOOK);
} finally { await lab.close(); }

const turn = (a, b) => { const d = Math.abs(a.angle - b.angle) % 360; return d > 180 ? 360 - d : d; };
const where = (h) => `${h.angle.toFixed(0)}° at ${h.out.toFixed(2)} of the radius`;

// Up and to the left is 90° to 180° with up counted positive.
check('control: today the highlight sits up and to the left of the drop, off its middle, and the same picture turned half round reads as the other side',
  seen.today.angle > 90 && seen.today.angle < 180 && seen.today.out > 0.15 && turn(seen.today, seen.turned) > 170 && seen.again === 0,
  `today ${where(seen.today)}, turned ${where(seen.turned)}; the same drawing twice differs in ${seen.again} values`);

// ── The dials on the glass ─────────────────────────────────────────

const PORT = port(4397, 'DROPCONTROLS_PORT');
const URL = `http://localhost:${PORT}/?debug&look=classic&dpr=0.35&play=0`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stopServer);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}`)); });
});
const browser = await launchChromium(chromium, { headless: true });

/** A page with the ferrofluid look on, once its settings have landed. */
async function open(options, ready) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(URL, { waitUntil: 'load' });
  await page.getByTestId(ready).first().waitFor();
  await page.waitForFunction(() => typeof window.chromaglassGo === 'function' && typeof window.chromaglassSettings === 'function');
  await page.evaluate((id) => window.chromaglassGo(id, 0), LOOK);
  await page.waitForFunction(() => (window.chromaglassSettings().phaseAmount ?? 0) > 0.3);
  // Up close, where the drop is a drop: the desk draws Relief / 3D only there.
  await page.evaluate(() => window.chromaglassSettings({ macroZoom: 3 }));
  await page.waitForFunction(() => window.chromaglassSettings().macroZoom === 3);
  await page.waitForTimeout(800);
  return { ctx, page };
}

/**
 * One slider, asked as a hand asks: is it there, is it on the screen with
 * nothing over it, how much of it takes a touch, and where does the setting
 * go when it is taken to each end. The ends are reached by key, which is what
 * the native range under every slider here answers to, so a slow software
 * plate cannot turn a drag into a miss.
 */
async function dial(page, row, key) {
  if (!(await row.count())) return { there: false };
  const input = row.first().locator('input[type="range"]');
  if (!(await input.count())) return { there: true, why: 'no slider in it' };
  await input.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  const at = await input.first().evaluate((el) => {
    const b = el.getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, height: b.height, drawn: !!top && (top === el || el.contains(top) || (el.parentElement?.contains(top) ?? false)), w: innerWidth, h: innerHeight };
  });
  const read = () => page.evaluate((k) => window.chromaglassSettings()[k], key);
  const ends = [];
  for (const press of ['Home', 'End']) {
    await input.first().focus();
    await page.keyboard.press(press);
    await page.waitForTimeout(250);
    ends.push(await read());
  }
  return { there: true, ...at, onScreen: at.left >= 0 && at.right <= at.w && at.top >= 0 && at.bottom <= at.h, ends };
}
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 1e-3;
/** In reach, and it takes `key` from one end of the registry's range to the other. */
const reaches = (d, key, touch) => {
  const s = spec(key);
  return !!(d.there && s && d.onScreen && d.drawn && d.height >= touch && near(d.ends[0], s.min) && near(d.ends[1], s.max));
};
const say = (d) => !d.there ? 'not there'
  : d.why ?? `${d.height.toFixed(0)} px tall, ${d.onScreen ? 'on the screen' : 'off the screen'}${d.drawn ? '' : ', something drawn over it'}, end to end the setting goes ${d.ends.join(' to ')}`;

const phone = {}, desk = {};
{
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, 'phone-stage');
  await page.getByTestId('phone-open-looks').first().tap();
  await page.waitForTimeout(250);
  const fold = page.getByTestId('phone-look-controls-toggle').first();
  if ((await fold.getAttribute('aria-expanded')) !== 'true') { await fold.tap(); await page.waitForTimeout(250); }
  const within = page.getByTestId('phone-look-controls').first();
  phone.setting = await page.evaluate(() => 'dropLight' in window.chromaglassSettings() ? window.chromaglassSettings().dropLight : null);
  for (const [name, id, key] of [['known', 'phone-heat', 'heat'], ['made', 'phone-drop-nobody-made-this', 'heat'],
    ['bead', 'phone-drop-bead', 'macroRelief'], ['size', 'phone-drop-size', 'phaseScale'], ['light', 'phone-drop-light', 'dropLight']]) {
    phone[name] = await dial(page, within.getByTestId(id), key);
  }
  await ctx.close();
}
{
  const { ctx, page } = await open({ viewport: { width: 1440, height: 900 } }, 'open-all-settings');
  await page.getByTestId('open-all-settings').first().click();
  for (const [name, key] of [['bead', 'macroRelief'], ['size', 'phaseScale'], ['light', 'dropLight']]) {
    const s = spec(key);
    if (!s) { desk[name] = { there: false }; continue; }
    await page.getByTestId(`settings-nav-${s.section}`).first().click();
    await page.waitForTimeout(250);
    const row = page.locator(`[data-testid="settings-panel"] section[data-section="${s.section}"] [data-slider]`)
      .filter({ has: page.getByText(s.label, { exact: true }) });
    desk[name] = await dial(page, row, key);
  }
  await ctx.close();
}
await browser.close();
stopServer();

check('control: the probe finds the phone\'s Heat slider in reach and moves its setting end to end, and does not find a slider nobody has made',
  reaches(phone.known, 'heat', TOUCH) && !phone.made.there,
  `Heat: ${say(phone.known)}; the other: ${say(phone.made)}`);
check('control: the desk has Relief / 3D and Domain Size in Settings on a ferrofluid look, each moving its setting end to end',
  reaches(desk.bead, 'macroRelief', 0) && reaches(desk.size, 'phaseScale', 0),
  `Relief / 3D: ${say(desk.bead)}; Domain Size: ${say(desk.size)}`);

owedCheck('bead', 'how much the drop beads up is in reach on the phone: Relief / 3D in Look controls (phone-drop-bead)',
  reaches(phone.bead, 'macroRelief', TOUCH), say(phone.bead), !phone.bead.there && !named('phone-drop-bead'));
owedCheck('size', 'how big the drop is is in reach on the phone: Domain Size in Look controls (phone-drop-size)',
  reaches(phone.size, 'phaseScale', TOUCH), say(phone.size), !phone.size.there && !named('phone-drop-size'));

const s = spec('dropLight');
const still = [90, 180].every((d) => seen[d].differ === 0);
const learn = LEARNABLE_SETTINGS.find((l) => l.key === 'dropLight');
const unbuilt = !s && !learn && phone.setting === null && !phone.light.there && !named('phone-drop-light') && still;
owedCheck('light', 'where the light is is in reach on the desk and the phone: dropLight, 0 to 360 degrees and MIDI learnable, at 0 until it is moved (phone-drop-light)',
  s?.min === 0 && s?.max === 360 && learn?.min === 0 && learn?.max === 360 && phone.setting === 0 && reaches(phone.light, 'dropLight', TOUCH) && reaches(desk.light, 'dropLight', 0),
  `${s ? `registered ${s.min} to ${s.max} in ${s.section}` : 'not a setting'}, ${learn ? `MIDI ${learn.min} to ${learn.max}` : 'not MIDI learnable'}; phone: ${say(phone.light)}; desk: ${say(desk.light)}`, unbuilt);
owedCheck('light', 'and the drop\'s highlight goes round with it: at 0 today\'s picture exactly, at 90 a quarter turn, at 180 the other side, as far out as today',
  seen[0].differ === 0 && turn(seen.today, seen[90]) > 60 && turn(seen.today, seen[90]) < 120 && turn(seen.today, seen[180]) > 150
    && [90, 180].every((d) => seen[d].out > 0.5 * seen.today.out),
  still ? 'the picture is the same at 0, 90 and 180'
    : `at 0 ${seen[0].differ} values differ from today; at 90 ${where(seen[90])}, turned ${turn(seen.today, seen[90]).toFixed(0)}°; at 180 ${where(seen[180])}, turned ${turn(seen.today, seen[180]).toFixed(0)}°`,
  unbuilt);

const bad = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - bad}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(bad ? 1 : 0);
