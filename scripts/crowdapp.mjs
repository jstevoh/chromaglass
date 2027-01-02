/**
 * Does Lava Pop's crowd of drops last with the music playing (PLAN 38h-16al)?
 *
 *   npm run crowdapp                          the check, on a real GPU
 *   npm run crowdapp -- --arm=shipped [--at=0,30,60,120] [--no-build]
 *
 * `crowdlife` asks it of the solver with the look's own hand and passes on a
 * dish that, in the app with the band on, was one slab half a minute later.
 * The lab has no music, and the music had hands in the dish: every kick let go
 * a slug of drops and a dose of oil near the middle, and the snare paddled
 * there. So this opens the built app on Lava Pop, plays the
 * band in a box, and counts the bodies of oil on the plate at the lay and a
 * minute later, by the same count.
 *
 * Its control is the look as it shipped before: the default bowl, the pull to
 * the middle, the kick's pours open, the snare's paddle and the kick's Press
 * back, the glass pressed straight down (Glass Roll 0), no side lamp and the mids at
 * their old depth. It must fail. And
 * the band must have been heard working: a run whose music never started
 * would keep its crowd for the wrong reason, so each arm also asks that the
 * band's kicks were played on time.
 *
 * Needs a real GPU: a minute of the app on a software one is not a minute of
 * the dish. It holds the grid at 384² (`?sim=384`), what the app settles on
 * for this look on the owner's Mac.
 */
import { execSync } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { bodies, rims } from './crowdbodies.mjs';
import { engineQuery } from './frame.mjs';
import { AUTOPLAY, withBand } from './recorder.mjs';
import { resolveChromium, startPreviewServer } from './stutter.mjs';

const args = process.argv.slice(2);
const flag = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const ONE = flag('arm');
const AT = (flag('at') ?? '0,60').split(',').map(Number);
/*
 * A probe (one arm asked for by name) may also ask for another grid
 * (`--sim=512`, or `--sim=app` for the one the app picks), another oil
 * (`--oil=0.5663`, the Oil Thickness dial) and a folder for what it saw
 * (`--out=`: the oil's field as a grey picture and the page as drawn, at each
 * time). It also says how round the drops' rims are (PLAN 38h-16dq). The
 * check itself takes none of these: it is 384² and the look's own oil.
 */
const SIM = ONE ? flag('sim') ?? '384' : '384', OIL = ONE && flag('oil') ? Number(flag('oil')) : null, OUT = ONE ? flag('out') : null;
if (OUT) mkdirSync(OUT, { recursive: true });

/*
 * The bars. At 60 s the shipped look read 129 of 140 drops (92%) with the
 * widest 9.3% of the dish; every arm with the pours or the paddle left in read
 * 66 to 85 (47 to 61%) and 23.5 to 47%. Two runs of one arm can differ by ten
 * points in the widest, so each bar stands about halfway.
 */
const KEPT = 0.72, WIDEST = 19;
/** The band is 122 bpm with a kick on most beats; a minute has well over this many, and nearly all on time. */
const KICKS_A_MINUTE = 60, LATE = 0.1;

/** Lava Pop's paddle on the snare as it shipped before (its cord in presets.ts). */
const PADDLE = { source: 'hits', feature: 'snareHit', setting: 'areaStir', depth: 0.45, mode: 'gate', threshold: 0.3, attack: 0.02, release: 0.25, size: 0.25, wander: 0.6, masters: ['audioImpact'] };
/** The kick's Press, as it shipped before one hand rolled the glass (PLAN 38w-36). */
const PRESS = { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.3 };
/** The mids' stir: 0.38 on both, as it was before PLAN 38h-16al deepened it and is again since the glass rolls (38w-36). */
const MIDS = 0.38;
const ARMS = {
  shipped: { set: {}, paddles: [] },
  before: { set: { plateCurve: 0.5, centerGravity: 0.05, kickBloom: 1, glassRoll: 0 }, paddles: [PADDLE, PRESS] },
};
if (ONE && !ARMS[ONE]) { console.error(`crowdapp: no arm called ${ONE}; there are ${Object.keys(ARMS).join(', ')}`); process.exit(2); }

const chromium = await resolveChromium();
if (!chromium) { console.error('playwright is not installed.'); process.exit(2); }
if (!args.includes('--no-build')) execSync('npm run build', { stdio: ['ignore', 'ignore', 'inherit'] });
const PORT = port(4387, 'CROWDAPP_PORT');
const { stop } = await startPreviewServer(PORT);
const browser = await launchChromium(chromium, { args: [AUTOPLAY] });

/** One arm played: the bodies on the plate at every time asked, and what the band played by the last. */
async function play(label) {
  const { set: dish, paddles } = ARMS[label], set = OIL == null ? dish : { ...dish, oilThickness: OIL };
  const page = await browser.newPage({ viewport: { width: 1536, height: 960 } });
  try {
    await withBand(page);
    /*
     * The arm's dish and cords go on as soon as the app has settings, which is
     * before the plate is laid; a list of cords cannot go in the address
     * (`?set=` takes numbers and words). `asked` says it was done, and the
     * read below says it held.
     */
    await page.addInitScript(({ set, paddles, mids }) => {
      const id = setInterval(() => {
        const s = window.chromaglassSettings?.();
        if (!s?.sceneMappings?.length) return;
        clearInterval(id);
        const cords = !paddles.length ? s.sceneMappings : s.sceneMappings
          .filter((m) => m.setting !== 'sideLight')
          .map((m) => (m.setting === 'turbulenceScale' ? { ...m, depth: mids } : m));
        window.chromaglassSettings({ ...set, sceneMappings: [...cords, ...paddles] });
      }, 5);
    }, { set, paddles, mids: MIDS });
    await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic&seed=7${SIM === 'app' ? '' : `&sim=${SIM}`}${engineQuery()}`, { waitUntil: 'load' });
    await page.waitForFunction(() => { const f = window.chromaglassDebug?.()?.fluids?.[0]; return !!(f?.gpu && f.lastStep); }, null, { timeout: 90_000, polling: 100 });
    const t0 = Date.now(), read = [];
    for (const at of AT) {
      await page.waitForTimeout(Math.max(0, at * 1000 - (Date.now() - t0)));
      const got = await page.evaluate(async () => {
        const f = window.chromaglassDebug().fluids[0];
        const m = await f.gpu.readChemistry('mix');
        const oil = new Array(m.n * m.n);
        for (let i = 0; i < oil.length; i++) oil[i] = +m.data[i * 4].toFixed(3);
        return { n: m.n, oil, curve: f.lastStep.plateCurve, rate: 1 / f.lastStep.magnetSeconds };
      });
      const b = bodies(got.oil, got.n, (v) => v >= 0.5);
      read.push(b);
      console.log(`${label} t=${at}s ${got.n}², Plate Shape ${got.curve}: ${b.text}`);
      if (ONE) console.log(`${label} t=${at}s the last step was ${got.rate.toFixed(0)} to the second`);
      if (ONE) console.log(`${label} t=${at}s ${rims(got.oil, got.n, (v) => v >= 0.5, { least: Number(flag('least')) || 8 }).text}`);
      if (OUT) {
        const name = `${OUT}/${label}-${String(at).padStart(3, '0')}`, grey = Buffer.alloc(got.n * got.n);
        for (let i = 0; i < grey.length; i++) grey[i] = Math.round(255 * Math.min(1, Math.max(0, got.oil[i])));
        writeFileSync(`${name}.pgm`, Buffer.concat([Buffer.from(`P5 ${got.n} ${got.n} 255\n`), grey]));
        await page.screenshot({ path: `${name}.jpg`, quality: 85 });
      }
    }
    const end = await page.evaluate(() => {
      const s = window.chromaglassSettings();
      return { band: window.__band?.() ?? null, dish: { plateCurve: s.plateCurve, centerGravity: s.centerGravity, kickBloom: s.kickBloom, glassRoll: s.glassRoll, oilThickness: s.oilThickness }, paddles: s.sceneMappings.filter((m) => m.setting === 'areaStir').length,
        presses: s.sceneMappings.filter((m) => m.setting === 'areaPress' || m.setting === 'platePressure').length, roll: s.glassRoll, mids: s.sceneMappings.find((m) => m.setting === 'turbulenceScale')?.depth };
    });
    // The arm really was this arm: its dish on the solver's step is printed above, its dials and cords are held here.
    for (const [k, v] of Object.entries(set)) if (end.dish[k] !== v) throw new Error(`crowdapp: the ${label} arm asked for ${k} ${v} and the app has ${end.dish[k]}`);
    const [stirs, presses, mids, roll] = paddles.length ? [1, 2, MIDS, 0] : [0, 1, MIDS, 1];
    if (end.paddles !== stirs || end.presses !== presses || end.mids !== mids || end.roll !== roll) throw new Error(`crowdapp: the ${label} arm should carry ${stirs} paddle(s), ${presses} press cords, the mids at ${mids} and Glass Roll ${roll}, and the app has ${end.paddles}, ${end.presses}, ${end.mids} and ${end.roll}`);
    return { read, band: end.band, secs: AT.at(-1) };
  } finally { await page.close(); }
}

let code = 0;
try {
  if (ONE) await play(ONE);
  else {
    const judge = ({ read: [laid, last] }) => ({ kept: last.n / laid.n, widest: last.widest, ok: last.n >= KEPT * laid.n && last.widest <= WIDEST });
    const say = (r) => `${(100 * r.kept).toFixed(0)}% of the drops laid are left (at least ${100 * KEPT}), the widest ${r.widest.toFixed(1)}% of the dish (at most ${WIDEST})`;
    const heard = ({ band, secs }) => !!band && band.kicks >= KICKS_A_MINUTE * secs / 60 && band.late <= LATE * band.kicks;
    const shipped = await play('shipped'), before = await play('before');
    const a = judge(shipped), b = judge(before);
    const line = (ok, text) => { if (!ok) code = 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
    line(shipped.read[0].n >= 100 && before.read[0].n >= 100, `both plates are laid with a crowd: ${shipped.read[0].n} and ${before.read[0].n} drops (at least 100)`);
    line(heard(shipped) && heard(before), `the band played to both: ${[shipped, before].map((r) => `${r.band?.kicks ?? 0} kicks, ${r.band?.late ?? '-'} late`).join('; ')} (at least ${KICKS_A_MINUTE} a minute, at most ${100 * LATE}% late)`);
    line(a.ok, `Lava Pop's crowd is still a crowd after a minute of music: ${say(a)}`);
    line(!b.ok, `the control, the look as it was, runs together and fails it: ${say(b)}`);
  }
} finally { await browser.close(); stop(); }
process.exit(code);
