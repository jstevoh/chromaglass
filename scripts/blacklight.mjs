#!/usr/bin/env node
/**
 * `npm run blacklight`: do the inks have their real spectra, and do the ones
 * that fluoresce glow the way the dye does (PLAN.md 53-19, with 47c's law and
 * 18l-1's dichromatism)?
 *
 * What a real one does. An ink is not three numbers. Fluorescein in a dish is
 * yellow by daylight, and under a blue lamp it gives off green light of its
 * own: it takes in light around 500 nm and gives back light around 520 nm,
 * the same green whatever colour excited it (Kasha's rule), and none at all
 * under a red lamp, whose light it does not take in. Quinine (tonic water) is
 * clear by daylight and glows blue under a black light, which the eye barely
 * sees: the lit liquid is brighter than its lamp. Beta-carotene is as strongly
 * coloured as either and gives back nothing. The glow is the light taken in
 * times a yield, so it follows 1 − exp(−εcL) and levels off as the layer
 * deepens, where a glow drawn in proportion to the ink's amount keeps rising
 * (47c). An ink that does not glow, mixed into one that does, takes its share
 * of the exciting light: the glow falls by the share of the absorbance that
 * is the other ink's, not by that ink's transmission. And a real spectrum
 * turns with depth: chlorophyll a is green in a thin layer and blue in a deep
 * one, because the window it leaves open between 450 and 500 nm outlasts the
 * green it lets through at first (18l-1 measured the same failure on pumpkin
 * seed oil: no three numbers can do it).
 *
 * What the reference does today (measured 2026-12-25): `src/lib/dye.ts` gives
 * each colour three absorbances, one per band, so a colour's largest channel
 * is its largest at every depth (C1, 0 turns over 625 colours), and nothing in
 * the repository gives light back: wrapped to this check's contract, the three
 * band dye fails every line below (C2).
 *
 * The contract. The lines are owed on a module that does not exist yet,
 * `src/lib/inkSpectra.ts`, the CPU reference the plate's later carry (K bands,
 * the owner's choice after the Mac's `framecost`, 18l-1) is checked against:
 *
 *   export const INKS: readonly string[]
 *     and it holds at least 'fluorescein', 'rhodamineB', 'chlorophyllA',
 *     'betaCarotene' and 'quinine'.
 *   export function inkLight(
 *     layer: Record<string, number>,            // ink → amount, ONE well mixed layer
 *     lamp: 'white' | { nm: number; width: number },  // a Gaussian line, FWHM in nm
 *   ): { through: [r, g, b]; glow: [r, g, b] }
 *
 * `through` is the lamp's light after the layer and `glow` the light the layer
 * gives off toward the viewer, both linear sRGB in one unit, in which an empty
 * layer under 'white' (the app's 5500 K lamp) is (1, 1, 1) with no glow. Every
 * narrow lamp carries the same radiant power as the white one. A narrow lamp
 * is outside sRGB, so a channel may come back negative or clamped to 0: the
 * lines read luminance and the larger channels and hold either way. An amount
 * is in the module's own unit: this check never presumes one, it finds the
 * amount that gives a transmission (or a luminance, or half the full glow) by
 * bisection, so a module may count in moles, drops or optical depths.
 *
 * The spectra are measured ones, not drawn ones. The public tables are
 * PhotochemCAD's (Du, Fuh, Li, Corkan and Lindsey, Photochem. Photobiol. 68,
 * 141 (1998); Dixon, Taniguchi and Lindsey, 81, 212 (2005)), as kept at
 * omlc.org/spectra/PhotochemCAD: 037 fluorescein in basic ethanol (yield
 * 0.97), 009 rhodamine B in ethanol (0.7), 123 chlorophyll a in diethyl ether
 * (0.32), 041 beta-carotene in hexane (absorption only: it does not
 * fluoresce), 080 quinine sulfate in 0.05 M sulfuric acid (0.546). Every bar
 * below was set from a throwaway reference that read those five tables (its
 * readings are in the line's text and in the plan log), with room for a
 * module that leaves out or keeps the glow's own re-absorption and the photon
 * energy factor. The tables themselves are not in this check.
 *
 * The lines (every amount is found, every lamp but the named ones is 20 nm wide):
 *
 *   C1  Today's dye cannot turn (control, holds): over 625 three band
 *       colours through `dyeAbsorbances`, the order of the three channels of
 *       exp(−a·depth) is the same at every depth from 0.05 to 32.
 *   C2  The lines see the old path (control, holds): today's three band dye,
 *       wrapped to the contract with a glow of zero, fails glow, uv, spectra,
 *       law, shade and turn.
 *   C3  The lines can be passed, and not by a drawn spectrum (control, holds):
 *       a set of made Gaussian inks inside this check (made, not measured:
 *       never to be copied into the module) rendered at full spectrum passes
 *       glow, uv, law, shade and turn, and misses spectra on every one of its
 *       four inks. The amount finder is exercised on a closed form beside it.
 *   C4  The glow lines see a glow that does not follow the law (control,
 *       holds): the made inks with a glow in proportion to the ink (47c's
 *       fault) miss law; with a glow that rises in proportion and stops dead
 *       they miss uv, on its bend alone (1.70 × where the law reads 1.5).
 *   C5  [glow] Blue lamp, green glow; red lamp, none. Fluorescein at the
 *       amount that passes 0.8 of a 470 nm lamp glows green (G at least 3 × R
 *       and 5 × B; the reference read G 0.355, R 0.059, B −0.039), with a
 *       luminance of 0.2 to 3 times the lamp's own (0.80), the same colour
 *       under 450 and 490 nm lamps (R/G and B/G within 0.03), and under a
 *       640 nm lamp at most 3% of it (0.8%). Rhodamine B at 0.8 of a 530 nm
 *       lamp glows orange (R > G > B, G/R 0.5 to 1.0; read 0.78) and at most
 *       3% of that under 640 nm. Beta-carotene at 0.5 of a 450 nm lamp gives
 *       at most 0.5% of the fluorescein's glow under 365, 450 and 470 nm (0).
 *       An empty layer under white is (1, 1, 1) within 0.02 and dark.
 *   C6  [uv] The black light. A 365 nm lamp through an empty layer is dark
 *       (largest channel at most 1% of the 470 nm lamp's; read 0.14%).
 *       Quinine's glow under it levels off (found by doubling the amount,
 *       then bisecting to the amount of half the full glow; at 16 × that
 *       amount it reads 1.3 to 2.6 × that half, where 1 − exp(−a) reads 2.0
 *       and a glow in proportion to amount reads 16) and bends on the way as
 *       the law does (at 2 × that amount 1.4 to 1.6 × the half: the law
 *       reads 1.5, the reference 1.48, a clamp 2.0, a/(a + c) 1.33), is blue
 *       (B at least 2 × G and 2 × R), and outshines its lamp tenfold (read
 *       80 ×). By white light that amount is clear (every channel within
 *       0.03 of 1), and under a 470 nm lamp it gives at most 5% of the
 *       365 nm glow (0.9%).
 *   C7  [spectra] The tables are the measured ones. Absorbance ratios read
 *       with 10 nm lamps at a transmission of 0.85, every one inside a two
 *       sided window (`SPECTRA` below; a wavelength the ink never darkens is
 *       a miss). The reference read, for fluorescein over A(500): 0.347 at
 *       470, 0.462 at 480, 0.737 at 490, 0.188 at 520; rhodamine B over
 *       A(540): 0.366 at 510, 0.500 at 520, 0.874 at 550, 0.444 at 560;
 *       beta-carotene over A(450): 0.801 at 480, 0.080 at 510, 0.028 at 520;
 *       chlorophyll a over A(660): 0.991 at 410, 1.248 at 430, 0.378 at 440,
 *       0.165 at 620. The drawn set of C3 reads 0.615 and 0.937 for
 *       fluorescein's 480 and 490, 1.010 and 0.624 for rhodamine B's 550 and
 *       560, 0.673 and 0.153 for beta-carotene's 480 and 510, 0.503 and 0.993
 *       for chlorophyll a's 410 and 440, and stays out of those windows
 *       whatever is done to its one free shoulder.
 *   C8  [law] The glow follows the light taken in (47c). Fluorescein under
 *       470 nm at transmissions 0.95, 0.85 and 0.70: glow/(1 − T) agrees
 *       within 10% (the reference: 3%; a glow in proportion to amount misses
 *       by 16%), and from T 0.70 to T 0.01 the glow grows 1.8 to 3.8 × (2.6
 *       with re-absorption, 3.3 by the law alone, over 12 in proportion to
 *       amount). And the light passed falls as exp(−amount): under a 10 nm
 *       lamp at 500 nm the amount that passes 0.25 is 1.96 to 2.06 × the
 *       amount that passes 0.5 (read 2.008; a light that falls as
 *       1/(1 + amount) reads 3.1).
 *   C9  [shade] An ink that does not glow takes its share. Fluorescein
 *       passing 0.9 of a 470 nm lamp, mixed with beta-carotene passing 0.3:
 *       the mix passes the product within 3%, and its glow over the bare
 *       fluorescein's is [α_f/(α_f + α_c)] (1 − T_f T_c)/(1 − T_f) within 10%
 *       (0.587; read 0.596; "its own transmission" would read 0.3 and no
 *       shading 1).
 *   C10 [turn] A real spectrum turns with depth (18l-1). Chlorophyll a under
 *       white: at the amount that leaves a luminance of 0.9 it is green (G at
 *       least 1.1 × R and 1.1 × B; read 1.31 and 1.32), and at the amount
 *       that leaves 0.08 it is blue (B at least 1.4 × G; read 1.87).
 *
 * Every answer `inkLight` gives is asked to be three finite numbers for
 * `through` and three for `glow`; anything else is a miss of the line that
 * read it.
 *
 * What this check does not ask: the plate. The UV Lamp dial, the emission
 * term in the plate's shader, how many bands the plate carries, "with the UV
 * Lamp at 0 every look is unchanged to the bit" and the phone's control are
 * the build's own lines (docs/plan/needs/53-19-blacklight-plate.md). Nor does
 * it ask a layered order: one mixed layer only.
 *
 * `--owed=<ids>` (ids: glow, uv, spectra, law, shade, turn) prints a line as
 * owed while what it is owed for is absent, and absent means one thing: there
 * is no src/lib/inkSpectra.ts. Once the file is there a line it cannot run (no
 * `inkLight`, no `INKS`, an ink missing or spelled otherwise) and a line it
 * misses are both a FAIL, owed or not, and an owed line that passes is a FAIL
 * until its id is taken out of `--owed` in scripts/checks.json. So the six
 * ids come out together, in the PR that adds the file, which edits no line,
 * bar or control.
 */
import { existsSync } from 'node:fs';
import { build } from 'esbuild';

const IDS = ['glow', 'uv', 'spectra', 'law', 'shade', 'turn'];
const MODULE = 'src/lib/inkSpectra.ts';
const NEEDS = {
  glow: ['fluorescein', 'rhodamineB', 'betaCarotene'],
  uv: ['quinine'],
  spectra: ['fluorescein', 'rhodamineB', 'betaCarotene', 'chlorophyllA'],
  law: ['fluorescein'],
  shade: ['fluorescein', 'betaCarotene'],
  turn: ['chlorophyllA'],
};
/* Lamps. 20 nm is a coloured LED's width; the spectra line reads with 10 nm
 * so a ratio between two wavelengths 30 nm apart is not smeared together. */
const FWHM = 20, FWHM_FINE = 10, BLUE = 470, RED = 640, UV = 365;
const lampAt = (nm, width = FWHM) => ({ nm, width });
/* The finder's reach: amounts from 1e-6 doubling 50 times (to about 1e9), so
 * a module's unit may sit nine decades either side of an optical depth. */
const FIRST = 1e-6, DOUBLINGS = 50, BISECTIONS = 50;

/* The uv line's bend and the law line's Beer–Lambert reading (see the lines). */
const BEND_LO = 1.4, BEND_HI = 1.6, BEER_LO = 1.96, BEER_HI = 2.06;
/* The spectra line's windows: ink, its name in the line, the wavelength every
 * ratio is over, then [wavelength, least, most] for A(wavelength)/A(base).
 * Each window is centred on what the throwaway reference read from the
 * PhotochemCAD table (in the header) with about a fifth of room either side,
 * for a module that samples the table more coarsely than the reference's
 * 1 nm. They were placed where a drawn band and the measured one part: a
 * Gaussian has no vibronic shoulder of the right height (fluorescein's at
 * 480, rhodamine B's at 520), falls off the same on both sides where the
 * real bands are steeper to the red (490 and 520 over 500, 550 and 560 over
 * 540), and gives beta-carotene one hump where it has three (480 and 510
 * over 450) and chlorophyll a's Soret band one width where it is broad to
 * the violet and sharp to the blue (410 and 440 over 660). */
const SPECTRA = [
  ['fluorescein', 'fluorescein', 500, [[470, 0.26, 0.43], [480, 0.38, 0.54], [490, 0.63, 0.84], [520, 0, 1]]],
  ['rhodamineB', 'rhodamine B', 540, [[510, 0.27, 0.46], [520, 0, 1], [550, 0.78, 0.96], [560, 0.35, 0.54]]],
  ['betaCarotene', 'beta-carotene', 450, [[480, 0.72, 0.88], [510, 0.05, 0.115], [520, 0.01, 0.08]]],
  ['chlorophyllA', 'chlorophyll a', 660, [[410, 0.8, 1.2], [430, 0.95, 1.6], [440, 0.28, 0.5], [620, 0.08, 0.3]]],
];

const present = existsSync(MODULE);
const out = 'node_modules/.cache/blacklight.mjs';
await build({
  stdin: {
    contents: `export * as dye from './src/lib/dye.ts'; export * as film from './src/lib/filmTable.ts';${present ? ` export * as ink from './${MODULE}';` : ''}`,
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const M = await import(process.cwd() + '/' + out + '?t=' + Date.now());

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const has = M.ink && typeof M.ink.inkLight === 'function' && Array.isArray(M.ink.INKS);
/* Owed means the file is not there, and nothing else. The first cut of this
 * check also called a line owed while the module lacked `inkLight`, `INKS` or
 * one of the line's inks, and a review found what that let through: a module
 * with `INKS` spelled 'Fluorescein' and 'RhodamineB' printed six owed lines
 * and a green run, for ever. A module that is there and does not meet the
 * contract is a miss by name, owed or not. */
const absent = !present;
const lacks = (id) => (has ? NEEDS[id].filter((n) => !M.ink.INKS.includes(n)) : []);
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : String(x));
const f3 = (x) => (Number.isFinite(x) ? x.toFixed(3) : String(x));
const pct = (x) => (Number.isFinite(x) ? `${(100 * x).toFixed(1)}%` : String(x));
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const within = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi;

/**
 * The smallest amount at which `f` has fallen to `target`. `f` starts above
 * the target at no amount and falls as the amount grows (a transmission, a
 * luminance). Doubling brackets it, bisection closes it; an `f` that never
 * gets there in 50 doublings returns null and the line that asked misses.
 */
function find(f, target) {
  let lo = 0, hi = FIRST, n = 0;
  while (f(hi) > target) {
    lo = hi; hi *= 2;
    if (++n > DOUBLINGS) return null;
  }
  for (let i = 0; i < BISECTIONS; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The reads every line shares, over one `inkLight`. */
function reads(light) {
  const seen = new Map();
  const empty = (lamp) => {
    const key = lamp === 'white' ? 'white' : `${lamp.nm}/${lamp.width}`;
    if (!seen.has(key)) seen.set(key, light({}, lamp).through);
    return seen.get(key);
  };
  /* A lamp's transmission is read in the channel the bare lamp is brightest
   * in: a narrow lamp's other channels are small, negative or clamped. */
  const channel = (lamp) => { const e = empty(lamp); return e.indexOf(Math.max(...e)); };
  const T = (layer, lamp) => { const c = channel(lamp); return light(layer, lamp).through[c] / empty(lamp)[c]; };
  const amountAtT = (ink, lamp, target) => find((a) => T({ [ink]: a }, lamp), target);
  const amountAtY = (ink, target) => find((a) => lum(light({ [ink]: a }, 'white').through), target);
  const glow = (layer, lamp) => light(layer, lamp).glow;
  return { empty, T, amountAtT, amountAtY, glow, light };
}

/* Each line is a function of an `inkLight`, so the controls can put the old
 * path and the made inks through the very lines the module is owed. A line
 * returns what failed, by name, and the readings. */
const LINES = {
  glow(light) {
    const r = reads(light), bad = [];
    const e = light({}, 'white');
    if (!e.through.every((v) => Math.abs(v - 1) <= 0.02) || !e.glow.every((v) => Math.abs(v) <= 1e-6)) bad.push('an empty layer under white is not (1, 1, 1) and dark');
    const af = r.amountAtT('fluorescein', lampAt(BLUE), 0.8);
    const g = af === null ? [NaN, NaN, NaN] : r.glow({ fluorescein: af }, lampAt(BLUE));
    const yg = lum(g), ratio = yg / lum(r.empty(lampAt(BLUE)));
    if (!(g[1] > 0 && g[1] >= 3 * g[0] && g[1] >= 5 * g[2])) bad.push('fluorescein under blue is not green');
    if (!within(ratio, 0.2, 3)) bad.push('its glow is not 0.2 to 3 of the lamp');
    const red = af === null ? NaN : lum(r.glow({ fluorescein: af }, lampAt(RED))) / yg;
    if (!(Math.abs(red) <= 0.03)) bad.push('it glows under red');
    let kasha = 0;
    for (const nm of [450, 490]) {
      const k = af === null ? [NaN, NaN, NaN] : r.glow({ fluorescein: af }, lampAt(nm));
      kasha = Math.max(kasha, Math.abs(k[0] / k[1] - g[0] / g[1]), Math.abs(k[2] / k[1] - g[2] / g[1]));
      if (!(k[1] > 0)) kasha = NaN;
    }
    if (!(kasha <= 0.03)) bad.push('its colour moves with the lamp');
    const ar = r.amountAtT('rhodamineB', lampAt(530), 0.8);
    const o = ar === null ? [NaN, NaN, NaN] : r.glow({ rhodamineB: ar }, lampAt(530));
    if (!(o[0] > o[1] && o[1] > o[2] && within(o[1] / o[0], 0.5, 1.0))) bad.push('rhodamine B under green is not orange');
    const ored = ar === null ? NaN : lum(r.glow({ rhodamineB: ar }, lampAt(RED))) / lum(o);
    if (!(Math.abs(ored) <= 0.03)) bad.push('rhodamine B glows under red');
    const ac = r.amountAtT('betaCarotene', lampAt(450), 0.5);
    const car = ac === null ? NaN : Math.max(...[UV, 450, BLUE].map((nm) => Math.abs(lum(r.glow({ betaCarotene: ac }, lampAt(nm)))))) / yg;
    if (!(car <= 0.005)) bad.push('beta-carotene glows');
    return { bad, detail: `fluorescein under ${BLUE} nm glows R ${f3(g[0])} G ${f3(g[1])} B ${f3(g[2])}, ${f2(ratio)} of the lamp's luminance, ${pct(red)} of it under ${RED} nm, colour moves ${f3(kasha)} from 450 to 490 nm; rhodamine B G/R ${f2(o[1] / o[0])}, ${pct(ored)} under ${RED} nm; beta-carotene ${pct(car)}` };
  },
  uv(light) {
    const r = reads(light), bad = [];
    const dark = Math.max(...r.empty(lampAt(UV)).map(Math.abs)) / Math.max(...r.empty(lampAt(BLUE)).map(Math.abs));
    if (!(dark <= 0.01)) bad.push('the 365 nm lamp is not dark');
    /* Half the full glow: the full glow is the most the layer gives at any
     * amount of the doubling ladder (with re-absorption it peaks and falls
     * back, without it it levels off), and the amount asked for is the one
     * that gives half of it, found by bisection between the first rung at or
     * over half and the rung below it. The bisection is what makes the
     * reading the module's and not the ladder's: on 1 − exp(−a) the first
     * rung over half lands anywhere from 0.50 to 0.75 of the full glow, by
     * where the module's unit happens to put the rungs, so sixteen times a
     * bare rung reads anywhere from 1.33 to 2.0 and the reference's first
     * reading, 1.33, sat on the bar by that accident alone. At the half
     * itself the law reads 2.0 whatever the unit. A glow that never levels
     * reads its most on the last rung, and its sixteenfold then reads
     * sixteen. */
    const ladder = Array.from({ length: DOUBLINGS + 1 }, (_, k) => FIRST * 2 ** k);
    const uvGlow = (a) => lum(r.glow({ quinine: a }, lampAt(UV)));
    const ys = ladder.map(uvGlow);
    const most = Math.max(...ys);
    let at = NaN;
    if (most > 0) {
      const k = ys.findIndex((y) => y >= most / 2);
      let lo = k > 0 ? ladder[k - 1] : 0, hi = ladder[k];
      for (let i = 0; i < BISECTIONS; i++) {
        const mid = (lo + hi) / 2;
        if (uvGlow(mid) >= most / 2) hi = mid; else lo = mid;
      }
      at = hi;
    }
    const g = Number.isFinite(at) ? r.glow({ quinine: at }, lampAt(UV)) : [NaN, NaN, NaN];
    const level = Number.isFinite(at) ? lum(r.glow({ quinine: 16 * at }, lampAt(UV))) / lum(g) : NaN;
    if (!within(level, 1.3, 2.6)) bad.push('the glow does not level off');
    /* Levelling off is not yet the law: a glow that rises in proportion to
     * the amount and then stops dead (full × min(1, 0.9 × amount), the
     * review's fake) reads exactly 2.0 at sixteen times the half amount too.
     * What tells them apart is the bend on the way: at twice the half amount
     * 1 − exp(−a) has reached 0.75 of full, 1.5 × the half, where the clamp
     * is already at full, 2.0 ×, and a/(a + c) is at 1.33 ×. */
    const bend = Number.isFinite(at) ? lum(r.glow({ quinine: 2 * at }, lampAt(UV))) / lum(g) : NaN;
    if (!within(bend, BEND_LO, BEND_HI)) bad.push('the glow does not bend as 1 − exp(−a)');
    if (!(g[2] > 0 && g[2] >= 2 * g[1] && g[2] >= 2 * g[0])) bad.push('quinine under 365 nm is not blue');
    const shine = Number.isFinite(at) ? Math.max(...g) / Math.max(...light({ quinine: at }, lampAt(UV)).through.map(Math.abs)) : NaN;
    if (!(shine >= 10)) bad.push('the glow does not outshine its lamp');
    const clear = Number.isFinite(at) ? Math.max(...light({ quinine: at }, 'white').through.map((v) => Math.abs(v - 1))) : NaN;
    if (!(clear <= 0.03)) bad.push('quinine is not clear by white light');
    const blue = Number.isFinite(at) ? lum(r.glow({ quinine: at }, lampAt(BLUE))) / lum(g) : NaN;
    if (!(Math.abs(blue) <= 0.05)) bad.push('quinine glows under blue');
    return { bad, detail: `the 365 nm lamp reads ${pct(dark)} of the 470 nm one; quinine glows R ${f3(g[0])} G ${f3(g[1])} B ${f3(g[2])}, ${f2(level)} × at 16 × the amount and ${f3(bend)} × at 2 × (the law 1.5, bar ${BEND_LO} to ${BEND_HI}), ${f2(shine)} × its lamp, ${f3(clear)} off clear by white, ${pct(blue)} under ${BLUE} nm` };
  },
  spectra(light) {
    const r = reads(light), bad = [];
    /* A(a)/A(b) is the amount that passes 0.85 at b over the amount that
     * passes 0.85 at a. A wavelength the ink never darkens has no reading
     * and is a miss: the first cut read it as 0, which every "at most" bar
     * then passed, so an ink that was clear where the real one is merely
     * weak passed its tail. Every window is two sided for the same reason. */
    const A = (ink, a, b) => {
      const xa = r.amountAtT(ink, lampAt(a, FWHM_FINE), 0.85), xb = r.amountAtT(ink, lampAt(b, FWHM_FINE), 0.85);
      return xa === null || xb === null ? NaN : xb / xa;
    };
    const out = [];
    for (const [ink, name, base, windows] of SPECTRA) {
      const got = windows.map(([nm, lo, hi]) => { const v = A(ink, nm, base); return { nm, v, ok: within(v, lo, hi) }; });
      if (!got.every((g) => g.ok)) bad.push(name);
      out.push(`${name} over A(${base}): ${got.map((g) => `${g.nm} nm ${f3(g.v)}${g.ok ? '' : ' (out)'}`).join(', ')}`);
    }
    return { bad, detail: out.join('; ') };
  },
  law(light) {
    const r = reads(light), bad = [];
    const at = (t) => {
      const a = r.amountAtT('fluorescein', lampAt(BLUE), t);
      if (a === null) return { y: NaN, q: NaN };
      const y = lum(r.glow({ fluorescein: a }, lampAt(BLUE)));
      return { y, q: y / (1 - r.T({ fluorescein: a }, lampAt(BLUE))) };
    };
    /* The light passed falls as exp(−amount): the amount that passes a
     * quarter is twice the amount that passes a half. Nothing else in this
     * check reads a transmission against the amount itself (every other line
     * finds its amount from the transmission), so an ink whose light fell as
     * 1/(1 + amount) passed glow, uv, law and shade before this reading; it
     * reads 3 here. Read at the band's peak with the narrow lamp, where the
     * absorbance is nearly one number across the lamp: a lamp over a slope
     * mixes exponentials and reads above 2 honestly. */
    const half = r.amountAtT('fluorescein', lampAt(500, FWHM_FINE), 0.5), quarter = r.amountAtT('fluorescein', lampAt(500, FWHM_FINE), 0.25);
    const beer = half === null || quarter === null ? NaN : quarter / half;
    if (!within(beer, BEER_LO, BEER_HI)) bad.push('the light passed does not fall as exp(−amount)');
    const thin = [0.95, 0.85, 0.7].map(at), deep = at(0.01);
    const qs = thin.map((p) => p.q), spread = Math.max(...qs) / Math.min(...qs);
    if (!(thin.every((p) => p.y > 0) && spread <= 1.1)) bad.push('glow/(1 − T) is not one number');
    const grow = deep.y / thin[2].y;
    if (!within(grow, 1.8, 3.8)) bad.push('the glow does not level off');
    return { bad, detail: `fluorescein under ${BLUE} nm: glow/(1 − T) spreads ${f3(spread)} × over T 0.95, 0.85, 0.70 (bar 1.10); from T 0.70 to 0.01 the glow grows ${f2(grow)} × (bar 1.8 to 3.8); under 500 nm the amount passing 0.25 is ${f3(beer)} × the amount passing 0.5 (exp(−amount) reads 2, bar ${BEER_LO} to ${BEER_HI})` };
  },
  shade(light) {
    const r = reads(light), bad = [];
    const af = r.amountAtT('fluorescein', lampAt(BLUE), 0.9), ac = r.amountAtT('betaCarotene', lampAt(BLUE), 0.3);
    if (af === null || ac === null) return { bad: ['an ink never darkens the blue lamp'], detail: 'no amount found' };
    const tf = r.T({ fluorescein: af }, lampAt(BLUE)), tc = r.T({ betaCarotene: ac }, lampAt(BLUE));
    const tm = r.T({ fluorescein: af, betaCarotene: ac }, lampAt(BLUE));
    if (!(Math.abs(tm / (tf * tc) - 1) <= 0.03)) bad.push('the mix does not pass the product');
    const bare = lum(r.glow({ fluorescein: af }, lampAt(BLUE))), mixed = lum(r.glow({ fluorescein: af, betaCarotene: ac }, lampAt(BLUE)));
    const law = (Math.log(tf) / (Math.log(tf) + Math.log(tc))) * (1 - tf * tc) / (1 - tf);
    const read = mixed / bare;
    if (!(bare > 0 && Math.abs(read / law - 1) <= 0.1)) bad.push('the glow does not fall by the share');
    return { bad, detail: `fluorescein passing ${f2(tf)} with beta-carotene passing ${f2(tc)}: the mix passes ${f3(tm)} (product ${f3(tf * tc)}), its glow is ${f3(read)} of the bare one's (the share law ${f3(law)}, bar 10%)` };
  },
  turn(light) {
    const r = reads(light), bad = [];
    const thinAt = r.amountAtY('chlorophyllA', 0.9), deepAt = r.amountAtY('chlorophyllA', 0.08);
    if (thinAt === null || deepAt === null) return { bad: ['chlorophyll a never darkens white light'], detail: 'no amount found' };
    const a = light({ chlorophyllA: thinAt }, 'white').through, b = light({ chlorophyllA: deepAt }, 'white').through;
    if (!(a[1] >= 1.1 * a[0] && a[1] >= 1.1 * a[2])) bad.push('thin chlorophyll a is not green');
    if (!(b[2] > 0 && b[2] >= 1.4 * b[1] && b[2] > b[0])) bad.push('deep chlorophyll a is not blue');
    return { bad, detail: `chlorophyll a under white: at luminance 0.9 R ${f3(a[0])} G ${f3(a[1])} B ${f3(a[2])}; at 0.08 R ${f3(b[0])} G ${f3(b[1])} B ${f3(b[2])} (B/G ${f2(b[2] / b[1])}, bar 1.4)` };
  },
};
/** A line run so that a throw inside the module is a miss with its message, not a crash of the check. */
const three = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
function run(id, light) {
  /* `[].every` is true, so an `inkLight` that returned empty arrays passed
   * the empty layer's "every channel is 1" (the review's finding); and a NaN
   * compares false both ways, which some bars read as a miss and a `<= bar`
   * written the other way round would not. So the shape is asked once, here,
   * of every answer every line reads. */
  const strict = (layer, lamp) => {
    const o = light(layer, lamp);
    if (!o || !three(o.through) || !three(o.glow)) throw new Error(`inkLight did not return { through, glow } of three finite numbers each for ${JSON.stringify(layer)} under ${JSON.stringify(lamp)}`);
    return o;
  };
  try { return LINES[id](strict); } catch (err) { return { bad: ['it threw'], detail: String(err && err.message ? err.message : err).slice(0, 160) }; }
}

/* ---- the old path, wrapped to the contract ------------------------------
 * Today a colour is three absorbances (`dyeAbsorbances`), a lamp is three
 * bands and nothing gives light back. The colours are what a person would
 * pick for each ink on today's desk; the lamps fall in the band their
 * wavelength is in, and a 365 nm lamp in none. */
const OLD_COLOUR = {
  fluorescein: [0.95, 0.9, 0.1], rhodamineB: [0.9, 0.15, 0.55], chlorophyllA: [0.2, 0.75, 0.25],
  betaCarotene: [0.95, 0.6, 0.08], quinine: [0.96, 0.96, 0.96],
};
function oldLight(layer, lamp) {
  const bare = lamp === 'white' ? [1, 1, 1] : lamp.nm < 400 ? [0, 0, 0] : lamp.nm < 490 ? [0, 0, 1] : lamp.nm < 580 ? [0, 1, 0] : [1, 0, 0];
  const a = [0, 0, 0];
  for (const [ink, amount] of Object.entries(layer)) {
    const k = M.dye.dyeAbsorbances(...OLD_COLOUR[ink]);
    for (let c = 0; c < 3; c++) a[c] += k[c] * amount;
  }
  return { through: bare.map((v, c) => v * Math.exp(-a[c])), glow: [0, 0, 0] };
}

/* ---- the made inks -------------------------------------------------------
 * MADE, NOT MEASURED. Gaussian bands placed roughly where the real inks'
 * are, so that the lines above can be shown passable without the tables in
 * this file. They are not the inks: C3 requires that they FAIL the spectra
 * line. A module built from these numbers is red by that line.
 *
 * The render is the plain full spectrum one, 300 to 780 nm in 2 nm steps:
 * Beer–Lambert through the summed absorbance; each ink's share of the light
 * taken in, times its yield, given back with its emission shape, half of it
 * toward the viewer; the app's 5500 K lamp from 380 nm, white balanced the
 * way `lampLinear` is (src/lib/filmTable.ts). No re-absorption of the glow
 * and no photon energy factor, where the throwaway reference had both: the
 * bars pass either way. */
const band = (l, at, sigma) => Math.exp(-0.5 * ((l - at) / sigma) ** 2);
const MADE = {
  fluorescein: { abs: (l) => band(l, 497, 13) + 0.35 * band(l, 466, 14), ems: (l) => band(l, 524, 17), q: 0.9 },
  rhodamineB: { abs: (l) => band(l, 546, 13) + 0.35 * band(l, 512, 14), ems: (l) => band(l, 578, 18), q: 0.7 },
  chlorophyllA: { abs: (l) => band(l, 430, 12) + 0.7 * band(l, 662, 11) + 0.15 * band(l, 590, 50), ems: (l) => band(l, 672, 11), q: 0.3 },
  betaCarotene: { abs: (l) => band(l, 452, 30), ems: null, q: 0 },
  quinine: { abs: (l) => band(l, 345, 20), ems: (l) => band(l, 455, 35), q: 0.55 },
};
function madeRender(glowBy = 'law') {
  const { cie, planck } = M.film;
  const nm = []; for (let l = 300; l <= 780; l += 2) nm.push(l);
  const xyz = nm.map((l) => cie(l));
  const white = nm.map((l) => (l >= 380 ? planck(l, 5500) : 0));
  const sum = (s) => s.reduce((p, v) => p + v, 0);
  const tri = (s) => [0, 1, 2].map((c) => sum(s.map((v, i) => v * xyz[i][c])));
  const [xw, yw, zw] = tri(white), power = sum(white);
  const SRGB = [[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.204, 1.057]];
  const rgb = (s) => { const [x, y, z] = tri(s); const w = [x * 0.9505 / xw, y / yw, z * 1.089 / zw]; return SRGB.map((row) => row[0] * w[0] + row[1] * w[1] + row[2] * w[2]); };
  const inks = Object.fromEntries(Object.entries(MADE).map(([k, v]) => {
    const ems = v.ems ? nm.map(v.ems) : null;
    return [k, { abs: nm.map(v.abs), ems: ems && ems.map((e) => e / sum(ems)), q: v.q }];
  }));
  return (layer, lamp) => {
    let L = white;
    if (lamp !== 'white') { const s = lamp.width / 2.3548; const g = nm.map((l) => band(l, lamp.nm, s)); L = g.map((v) => v * power / sum(g)); }
    const A = nm.map((_, i) => sum(Object.entries(layer).map(([k, amount]) => inks[k].abs[i] * amount)));
    const through = rgb(L.map((v, i) => v * Math.exp(-A[i])));
    const given = nm.map(() => 0);
    for (const [k, amount] of Object.entries(layer)) {
      const ink = inks[k];
      if (!ink.ems || !(amount > 0)) continue;
      /* 'law' is the light taken in; 'amount' is the 47c fault, a glow in
       * proportion to the ink; 'clamp' rises in proportion and stops dead. */
      const part = (a) => (glowBy === 'amount' ? a : glowBy === 'clamp' ? Math.min(1, a) : 1 - Math.exp(-a));
      const taken = sum(L.map((v, i) => (A[i] > 0 ? v * part(A[i]) * ink.abs[i] * amount / A[i] : 0)));
      for (let j = 0; j < nm.length; j++) given[j] += 0.5 * ink.q * taken * ink.ems[j];
    }
    return { through, glow: rgb(given) };
  };
}

console.log('The inks have their real spectra and the fluorescent ones glow (PLAN.md 53-19, 47c, 18l-1)\n');

/* C1 */
{
  const steps = [0.1, 0.3, 0.5, 0.7, 0.9], depths = [0.05, 0.5, 2, 8, 32];
  let colours = 0, turns = 0;
  for (const r of steps) for (const g of steps) for (const b of steps) for (const dim of steps) {
    const k = M.dye.dyeAbsorbances(r * dim, g * dim, b * dim);
    const order = (d) => k.map((a, c) => [Math.exp(-a * d), c]).sort((p, q) => q[0] - p[0] || p[1] - q[1]).map((p) => p[1]).join('');
    colours++;
    if (new Set(depths.map(order)).size > 1) turns++;
  }
  check("today's three band dye cannot turn with depth (control: the order of its channels never changes)", colours === 625 && turns === 0, `${turns} of ${colours} colours change their channels' order between depths ${depths[0]} and ${depths[depths.length - 1]}`);
}

/* C2 */
{
  const got = IDS.map((id) => [id, run(id, oldLight)]);
  const passed = got.filter(([, r]) => r.bad.length === 0).map(([id]) => id);
  check("the lines see the old path (control: today's dye wrapped to the contract fails every one)", passed.length === 0, passed.length ? `the three band dye passes ${passed.join(', ')}` : got.map(([id, r]) => `${id}: ${r.bad[0]}`).join('; '));
}

/* C3 */
{
  const made = madeRender();
  const closed = find((a) => Math.exp(-3 * a), 0.5), never = find(() => 1, 0.5);
  const got = IDS.map((id) => [id, run(id, made)]);
  const wrong = got.filter(([id, r]) => (id === 'spectra') === (r.bad.length === 0));
  /* Every ink, not one. The first cut's made set missed spectra on
   * fluorescein alone, by 0.05, and a review passed all of it by lowering
   * one drawn shoulder from 0.35 to 0.27: so a drawn set that misses on
   * fewer than all four inks means a window has gone slack. */
  const missed = got.find(([id]) => id === 'spectra')[1].bad, all = SPECTRA.map((row) => row[1]);
  const slack = all.filter((name) => !missed.includes(name));
  check('the lines can be passed, and not by a drawn spectrum (control: made Gaussian inks pass all but spectra, and miss it on every ink)', wrong.length === 0 && slack.length === 0 && Math.abs(closed - Math.LN2 / 3) < 1e-9 && never === null,
    wrong.length ? wrong.map(([id, r]) => `${id}: ${r.bad.length ? r.bad.join(', ') : 'passes'} (${r.detail})`).join('; ')
      : slack.length ? `the drawn set passes the windows of ${slack.join(', ')}`
        : `made inks pass glow, uv, law, shade, turn and miss spectra on ${missed.join(', ')}; the finder reads ${closed.toFixed(6)} for ln 2/3 and null for a light that never dims`);
}

/* C4: the made inks again, with only the way the glow follows the amount
 * changed. Today's dye (C2) has no glow at all, so its failing law and uv
 * says little about those lines' bars; these two are the faults the bars are
 * for. A glow in proportion to the ink is 47c's fault as the plan states it
 * and must miss law; a glow that rises in proportion and stops dead is the
 * fake a review passed the first cut's uv line with, and must miss uv on its
 * bend and on nothing else there. */
{
  const byAmount = run('law', madeRender('amount')), clamp = run('uv', madeRender('clamp'));
  const sawAmount = byAmount.bad.some((b) => b.includes('one number') || b.includes('level'));
  const sawClamp = clamp.bad.length === 1 && clamp.bad[0].includes('bend');
  check('the glow lines see a glow that does not follow the law (control: a glow in proportion to the ink misses law, a clamped one misses uv on its bend)', sawAmount && sawClamp,
    `in proportion: ${byAmount.bad.length ? byAmount.bad.join(', ') : 'passes law'}; clamped: ${clamp.bad.length ? clamp.bad.join(', ') : 'passes uv'} (${clamp.detail})`);
}

/* C5 to C10 */
const NAMES = {
  glow: 'blue lamp, green glow; red lamp, none (fluorescein, rhodamine B; beta-carotene gives nothing)',
  uv: 'the black light: quinine is clear by white, glows blue under 365 nm and outshines its lamp',
  spectra: 'the spectra are the measured tables (absorbance ratios of four inks)',
  law: 'the glow follows the light taken in, 1 − exp(−εcL), and levels off (47c)',
  shade: 'an ink that does not glow takes its share of the exciting light',
  turn: 'a real spectrum turns with depth: chlorophyll a green thin, blue deep (18l-1)',
};
for (const id of IDS) {
  if (absent) { owedCheck(id, NAMES[id], false, `no ${MODULE}`); continue; }
  if (!has) { check(NAMES[id], false, `${MODULE} is there and does not export an inkLight function and an INKS array (a module that is there is never owed)`); continue; }
  if (lacks(id).length) { check(NAMES[id], false, `${MODULE} is there and its INKS lacks ${lacks(id).join(', ')} (a module that is there is never owed)`); continue; }
  const r = run(id, M.ink.inkLight);
  owedCheck(id, NAMES[id], r.bad.length === 0, r.bad.length ? `${r.bad.join('; ')}: ${r.detail}` : r.detail);
}

const failed = checks.filter((c) => !c).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
