/**
 * Which Mac a check runs on, and the bars that are that Mac's own
 * (PLAN.md 50h-5).
 *
 *   node scripts/macbars.mjs            this machine, and every bar it gets
 *   node scripts/macbars.mjs --selftest the known answers (`npm run macbars`)
 *
 * Why per Mac. Every timing bar in the checks was set on one machine: the
 * owner's Air (an M4 on a 60 Hz screen) or GitHub's Mac. From 2026-12-08 the
 * owner's MacBook Pro (an M5 Max on a 120 Hz screen) runs three of the five
 * Mac shards, and on the first deploy that ran on both (19ak-43, main
 * 8e04983) two lines were red on it alone, each for a reason that is the
 * machine and not the code:
 *
 *   - `thick`: the species riding the colour's carry costs 0.89 of carrying
 *     it alone, against a bar of three quarters. The fused pass saves the
 *     second walk through the faces, and on the M5 Max the faces are a small
 *     part of a carry: its whole colour carry at 768² in 13 substeps is
 *     1.0 ms (the Air's 4.9 ms), so what is left is mostly the species' own
 *     texels, which the pair still reads and writes. The same pass on the Air
 *     saved 0.27 (0.73), on GitHub's Mac 0.50.
 *   - `jitter --control`: Chromium's canvas capture keeps at most 60 frames a
 *     second (`captureStream(60)`, the Record button's). A 120.5 Hz screen
 *     paints every 8.3 ms, and the limiter takes a paint only if a sixtieth
 *     of a second has passed since the last it took; two refreshes are
 *     16.6 ms, a hair under, so it takes every second paint or every third,
 *     and the clean take's clock wobbles by one refresh (intervals of 16.6
 *     and 24.9 ms; reelreader's cadence read calls 24.9 a gap of 8.3 ms).
 *     The clean control read 8 to 27 such gaps in 12 s, none over 9.7 ms,
 *     against a bar of one (on its own runs 0 to 49, up to 10.0 ms); and a planted miss two refreshes long can be
 *     one of those same 24.9 ms intervals, so it was found in one run of
 *     two. On the Air's 60 Hz screen a paint is a captured frame and none of
 *     this happens.
 *
 * The owner chose per-Mac bars for these (2026-12-08, over loosening the
 * Air's or leaving them red): the Air's bars are unchanged, and a Mac not in
 * the table (GitHub's, a new one) gets the Air's, which is every bar as it
 * was before this file. A bar is the owner's call; each one below says what
 * it was set from.
 *
 * Which Mac is read from the hardware, not the runner's name (a runner can
 * be moved to another machine; its chip cannot): `machdep.cpu.brand_string`
 * and `hw.model` from sysctl. `CG_MAC=air|mbp|github` names one by hand, for
 * a run that should be held to another Mac's bars and for the self-test.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** The Macs the checks know. `brand` is what sysctl says of the chip. */
export const MACS = Object.freeze({
  air: { label: "the owner's Air (M4, 60 Hz screen)", brand: /^Apple M4$/ },
  mbp: { label: "the owner's MacBook Pro (M5 Max, 120 Hz screen)", brand: /^Apple M5 Max$/ },
  github: { label: "GitHub's Mac (a virtual machine)", model: /^VirtualMac/ },
});

/**
 * Which Mac, from what the machine says of itself. `env.CG_MAC` wins; then a
 * virtual Mac (GitHub's) by its model; then the chip. Anything else (Linux, a
 * Mac not in the table) is `other`, held to the default bars.
 */
export function macOf({ platform = process.platform, brand = '', model = '', env = process.env } = {}) {
  if (env.CG_MAC) {
    if (!MACS[env.CG_MAC]) throw new Error(`CG_MAC is one of ${Object.keys(MACS).join(', ')}, not ${env.CG_MAC}`);
    return env.CG_MAC;
  }
  if (platform !== 'darwin') return 'other';
  if (MACS.github.model.test(model) || /virtual/i.test(brand)) return 'github';
  for (const [id, m] of Object.entries(MACS)) if (m.brand?.test(brand.trim())) return id;
  return 'other';
}

let here = null;
/** This machine (read once). */
export function whichMac() {
  if (here) return here;
  let brand = '', model = '';
  if (process.platform === 'darwin') {
    const ask = k => { try { return execFileSync('sysctl', ['-n', k], { encoding: 'utf8' }).trim(); } catch { return ''; } };
    brand = ask('machdep.cpu.brand_string'); model = ask('hw.model');
  }
  const id = macOf({ brand, model });
  here = { id, label: MACS[id]?.label ?? `not a Mac the bars know (${brand || process.platform})`, brand, model };
  return here;
}

/**
 * The bars. `default` is the bar as it was set (the Air's, or GitHub's where
 * it was set there), and any Mac without its own row gets it; a row under a
 * Mac's id is that Mac's own, with the readings it was set from.
 */
export const BARS = Object.freeze({
  /*
    scripts/thick.mjs line 7: what the species adds riding the colour's carry,
    as a share of what its own stage costs carried alone. Three quarters was
    set on GitHub's Mac (0.50 read there, #299). The MacBook Pro's readings:
    0.89 on CI (main 8e04983, 2026-12-08), and the runs listed in the PR that
    set this. Measured on the MacBook Pro itself (2026-12-08, main 0bf278f
    and this branch, seven runs): 0.85, 0.85, 0.84, 0.85, 0.85, 0.85, 0.88,
    each the quickest of three, the stage alone 1.014 to 1.018 ms. 0.95
    still asks that the pair save something (a pair that saved nothing reads
    1), 0.06 over the highest reading.
  */
  speciesShare: { default: 0.75, mbp: 0.95 },
  /*
    scripts/jitter.mjs --control, on the take's clock. `plantRefreshes`: the
    refreshes a planted miss leaves undrawn; null is the rule the run had
    before (as many as one captured frame spans: one at 60 Hz). `missMs`: a
    gap the read must find at a planted miss, and the least a clean take's
    gap counts against it; 8 is the Air's (one 60 Hz frame's half, the
    clock's own rounding). On the MacBook Pro the limiter's one-refresh
    wobble reads 8.3 to 10.0 ms, so a miss is asked to be over a refresh and
    a half (12.5 ms), and the plant is three refreshes, so the paints either
    side of it are four apart (33.2 ms) and no capture can land inside the
    hole: always a whole captured frame missing, 16.6 ms over the period.
    `wobbleMs`: a clean take's gap shorter than this is the recorder's own
    wobble, set aside (counted and printed) rather than held against the
    clean control or taken for a stray beside a plant; 0, nothing set aside,
    as it was set; only on the app's own capture (`--capture timer`). And
    `wobblePerMin`, the most it sets aside a minute: past that the recorder
    is not the one the bar was set on. `missMaxMs`, the longest gap that is
    still the planted miss (null: the look bar's 34 ms, as set).
    Measured on the MacBook Pro (2026-12-08, five runs of main and five of
    this row, timer capture): the clean take's gaps were all one refresh,
    8.3 to 10.0 ms, 0 to 49 in 12 s (the most, 250 a minute, at a 47% clock;
    the seven reports since 12-07 the same, 0 to 27); the three-refresh
    plants were found at 16.3 to 26.7 ms, and twice the plant took a wobble
    beside it and read as two captured frames (33.4, 34.5 ms), which the
    look bar's 34 ms cut off once. So a miss there may run to two captured
    frames and a half (41.6 ms: reelreader rounds a gap by the period), and
    the wobble set aside to 300 a minute. Main's own control there, two
    refreshes planted and nothing set aside, failed 5 runs of 5.
  */
  jitterControl: { default: { plantRefreshes: null, missMs: 8, missMaxMs: null, wobbleMs: 0, wobblePerMin: 0 }, mbp: { plantRefreshes: 3, missMs: 12.5, missMaxMs: 41.6, wobbleMs: 12.5, wobblePerMin: 300 } },
});

/** A bar for this Mac (or `mac`): `{ value, mac, own }`, `own` when the Mac has a row of its own. */
export function barFor(name, mac = whichMac().id) {
  const row = BARS[name];
  if (!row) throw new Error(`no bar named ${name}`);
  const own = Object.hasOwn(row, mac) && mac !== 'default';
  return { value: own ? row[mac] : row.default, mac, own };
}

/** One line a check prints beside its result: whose bar it was held to. */
export function barLine(name, mac = whichMac()) {
  const b = barFor(name, mac.id);
  return `${name} held to ${b.own ? `${mac.label}'s own bar` : 'the default bar'} (${JSON.stringify(b.value)}; this machine: ${mac.label})`;
}

function selftest() {
  let failed = 0;
  const check = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };
  const none = {};
  check(macOf({ platform: 'darwin', brand: 'Apple M4', model: 'Mac16,12', env: none }) === 'air', 'an M4 is the Air');
  check(macOf({ platform: 'darwin', brand: 'Apple M5 Max', model: 'Mac17,7', env: none }) === 'mbp', 'an M5 Max is the MacBook Pro');
  check(macOf({ platform: 'darwin', brand: 'Apple M1 (Virtual)', model: 'VirtualMac2,1', env: none }) === 'github', "a virtual Mac is GitHub's");
  check(macOf({ platform: 'darwin', brand: 'Apple M5', model: 'Mac17,1', env: none }) === 'other', 'another M5 is not the MacBook Pro (its bars are its own readings, not its family)');
  check(macOf({ platform: 'linux', brand: '', model: '', env: none }) === 'other', 'a Linux box is other');
  check(macOf({ platform: 'linux', env: { CG_MAC: 'mbp' } }) === 'mbp', 'CG_MAC names one by hand');
  let threw = false; try { macOf({ env: { CG_MAC: 'pc' } }); } catch { threw = true; }
  check(threw, 'CG_MAC that names no Mac stops the run');
  // The Air's bars are what they were before this file, and every Mac without a row gets them.
  for (const mac of ['air', 'github', 'other']) {
    check(barFor('speciesShare', mac).value === 0.75 && !barFor('speciesShare', mac).own, `${mac}: the species share bar is three quarters, as set`);
    const j = barFor('jitterControl', mac).value;
    check(j.plantRefreshes === null && j.missMs === 8 && j.missMaxMs === null && j.wobbleMs === 0 && j.wobblePerMin === 0, `${mac}: the jitter control plants, finds and sets aside as before`, JSON.stringify(j));
  }
  check(barFor('speciesShare', 'mbp').own && barFor('speciesShare', 'mbp').value < 1, "the MacBook Pro's own species bar still asks the pair to save something", barFor('speciesShare', 'mbp').value);
  // The MacBook Pro's jitter row against its screen: the wobble is a refresh
  // (8.3 ms at 120.5 Hz), a planted miss must be found above it and below a
  // whole captured frame's 16.6 ms, and the plant must leave a captured frame
  // missing whatever the limiter took (paints either side four refreshes apart, over two sixtieths).
  const j = barFor('jitterControl', 'mbp').value, refresh = 1000 / 120.5, frame = 1000 / 60;
  check(j.missMs > 10 && j.missMs < frame - 1, 'the MacBook Pro finds a miss above its recorder\'s worst wobble (10.0 ms) and below a captured frame', j.missMs);
  check(j.missMaxMs >= 34.5 && j.missMaxMs <= 2.5 * frame, 'a plant read with a wobble beside it (34.5 ms measured) is still found, and nothing past two captured frames and a half is', j.missMaxMs);
  check(j.wobbleMs <= j.missMs && j.wobbleMs > refresh + 1.4, 'what it sets aside as wobble is a refresh and its slop, never a gap it would call a miss', j.wobbleMs);
  check((j.plantRefreshes + 1) * refresh >= 2 * frame - 0.5, "its plant leaves a whole captured frame missing at 120.5 Hz", `${((j.plantRefreshes + 1) * refresh).toFixed(1)} ms between paints`);
  let unknown = false; try { barFor('nothing'); } catch { unknown = true; }
  check(unknown, 'a bar not in the table stops the run');
  console.log(failed ? `\n${failed} failed` : '\nall passed');
  process.exit(failed ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--selftest')) selftest();
  else {
    const m = whichMac();
    console.log(`${m.label} [${m.id}] (${m.brand || 'no chip read'}, ${m.model || 'no model read'})`);
    for (const name of Object.keys(BARS)) console.log(`  ${barLine(name, m)}`);
  }
}
