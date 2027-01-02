#!/usr/bin/env node
/*
  The two part rolls, pressed (PLAN 10-mash):   npm run mashpress

  `npm run mashup` proves the mixing rules on every pair of built-in looks, in node, with
  no app around them. This is the other half: the built app in a browser, the buttons a
  person has, and what the app's own settings read after each press. It exists because
  the first phone version passed every node line and still put its two buttons 49 px
  below the Play sheet's fold on a 390 by 844 phone, where nobody finds them in the dark;
  that was only seen when a page was opened and the boxes read.

  What it holds, on the desk and on the phone:

    still    The settings hold still when nothing is pressed. Every line below reads
             "which settings changed", so this is the control: were the plate to wander
             its own settings, a changed key would mean nothing.
    colours  Re-roll colours changes colour settings and no other (the group `colours`
             of src/lib/mashup.ts), says so, and the dyes are among what changed.
    undo     Undo puts every setting back, after either roll.
    mash     Mash-up names a built-in look that is not the one on the plate and the parts
             it took; every setting that changed is in a part it named, and every setting
             of those parts now reads as that look's own.
    phone    The phone's two are on the Play sheet without a scroll, 44 px or more, and
             roll through the same rules.

  The show's seed is fixed in the address (`seed=7`), so the other look and the parts
  taken are the same on every run: a red here is a change in the app, not in the dice.
*/
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { build } from 'esbuild';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4961, 'MASHPRESS_PORT');
const HEADED = process.argv.includes('--head');
const SEED = 7;

let passed = 0, failed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

// The app's own tables, bundled for node: which group a setting travels in, the looks by
// name, and what a look's settings come to on a plate (the room's stay the room's).
const lib = `node_modules/.cache/mashpress-lib-${process.pid}.mjs`;
await build({
  stdin: {
    resolveDir: process.cwd(), loader: 'ts',
    contents: `
      export { MASH_GROUPS, MASH_GROUP_NAMES, MASH_KEYS, mashGroupOf } from './src/lib/mashup.ts';
      export { targetLook } from './src/lib/lookFade.ts';
      export { lookPartsShown } from './src/lib/lookParts.ts';
      export { MAX_LOOK_DYES } from './src/lib/lookBuild.ts';
      export { PRESETS } from './src/presets.ts';
    `,
  },
  bundle: true, format: 'esm', platform: 'node', outfile: lib, logLevel: 'warning',
  define: { 'import.meta.env': '{}' },
});
const { MASH_GROUPS, MASH_GROUP_NAMES, MASH_KEYS, mashGroupOf, targetLook, lookPartsShown, MAX_LOOK_DYES, PRESETS } = await import(`${process.cwd()}/${lib}`);
rmSync(lib, { force: true });

const notes = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', d => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', d => { notes.push(String(d).trim()); });
  server.on('exit', c => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
});
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stopServer);

// A small plate: no line here reads a picture, so the software renderer is spared.
const URL = `http://localhost:${PORT}/?debug&look=classic&dpr=0.35&seed=${SEED}`;
const browser = await launchChromium(chromium, { headless: !HEADED });
const pageErrors = [];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const changed = (a, b) => Object.keys({ ...a, ...b }).filter(k => !same(a[k], b[k]));
const read = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.chromaglassSettings())));
/**
 * The settings once a roll's fade has run out: four reads half a second apart
 * that agree. The fade is drawn past React and the settings are written at its
 * end, two seconds after the press, so for those two seconds they agree with
 * the old ones: `from` is what they were, and the count starts at a change.
 */
const settled = async (page, from = null) => {
  let prev = await read(page), still = 0;
  for (const t0 = Date.now(); from && same(prev, from); prev = await read(page)) {
    if (Date.now() - t0 > 20_000) throw new Error('a roll changed nothing in 20 s');
    await page.waitForTimeout(100);
  }
  for (const t0 = Date.now(); Date.now() - t0 < 90_000 && still < 4;) {
    await page.waitForTimeout(500);
    const now = await read(page);
    still = same(prev, now) ? still + 1 : 0;
    prev = now;
  }
  return prev;
};
/** The toast as the person reads it: its title, its second line, and whether it offers Undo. */
const toast = async (page) => {
  const el = page.getByTestId('toast').first();
  await el.waitFor({ timeout: 15_000 });
  const lines = (await el.innerText()).split('\n').map(s => s.trim()).filter(Boolean);
  return { title: lines[0] ?? '', meta: lines.slice(1).filter(l => l !== 'Undo').join(' '), undo: await page.getByTestId('toast-undo').count() > 0 };
};
const box = (page, id) => page.getByTestId(id).first().boundingBox();
const open = async (ctxOptions, query = '') => {
  const ctx = await browser.newContext(ctxOptions);
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (e) => { pageErrors.push(e.message); console.log('  [pageerror]', e.message.slice(0, 200)); });
  await page.goto(`${URL}${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.chromaglassSettings === 'function', null, { timeout: 60_000 });
  await page.waitForTimeout(2500);
  return { ctx, page };
};
/** The parts a mash-up's second line names ("Its liquid, colours and light"), as groups. */
const partsSaid = (meta) => {
  const names = meta.replace(/^Its /, '').split(/, | and /).map(s => s.trim()).filter(Boolean);
  return names.map(n => MASH_GROUPS.find(g => MASH_GROUP_NAMES[g] === n) ?? `?${n}`);
};
const colourKeys = new Set(MASH_KEYS.colours);

try {
  // ── The desk ───────────────────────────────────────────────────────
  console.log('\n The desk, 1440 by 900');
  {
    const { ctx, page } = await open({ viewport: { width: 1440, height: 900 } }, '&play=0');
    const [rand, mash, recolour] = await Promise.all(['randomise-button', 'mash-button', 'recolour-button'].map(id => box(page, id)));
    check('Mash-up and Re-roll colours are on the Recipe panel, under Randomise',
      !!rand && !!mash && !!recolour && mash.y >= rand.y + rand.height - 0.5 && recolour.y === mash.y && recolour.x > mash.x,
      rand && mash && recolour ? `Randomise ends at ${Math.round(rand.y + rand.height)}, the two start at ${Math.round(mash.y)}` : 'a button is missing');

    const start = await read(page);
    await page.waitForTimeout(2000);
    const rest = await read(page);
    check('control: with nothing pressed the settings hold still for two seconds', changed(start, rest).length === 0,
      `${Object.keys(rest).length} settings, ${changed(start, rest).length} moved`);

    await page.getByTestId('recolour-button').click();
    const said = await toast(page);
    const after = await settled(page, rest);
    const moved = changed(rest, after);
    check('Re-roll colours says so, names the palette and offers Undo', said.title === 'Colours re-rolled' && said.meta.length > 0 && said.undo,
      `"${said.title}", "${said.meta}"`);
    check('and changes colour settings and no other, the dyes among them',
      moved.length > 0 && moved.every(k => colourKeys.has(k)) && moved.includes('lookDyes'),
      `changed: ${moved.join(', ') || 'nothing'}${moved.some(k => !colourKeys.has(k)) ? `; not colour: ${moved.filter(k => !colourKeys.has(k)).join(', ')}` : ''}`);

    await page.getByTestId('toast-undo').first().click();
    await page.waitForTimeout(500);
    const undone = await settled(page);
    check('Undo puts every setting back', changed(rest, undone).length === 0, `${changed(rest, undone).length} still differ${changed(rest, undone).length ? `: ${changed(rest, undone).slice(0, 6).join(', ')}` : ''}`);

    await page.getByTestId('mash-button').click();
    const mashed = await toast(page);
    const name = /^Mashed with “(.+)”$/.exec(mashed.title)?.[1];
    const other = PRESETS.find(p => p.name === name);
    const parts = partsSaid(mashed.meta);
    check('Mash-up names another built-in look and the parts it took, between one and four, and offers Undo',
      !!other && other.id !== 'classic' && parts.length >= 1 && parts.length <= 4 && parts.every(g => MASH_GROUPS.includes(g)) && mashed.undo,
      `"${mashed.title}", "${mashed.meta}"`);
    const mix = await settled(page, undone);
    const mixMoved = changed(undone, mix);
    const stray = mixMoved.filter(k => !parts.includes(mashGroupOf(k)));
    check('every setting that changed is in a part it named', mixMoved.length > 0 && stray.length === 0,
      `${mixMoved.length} changed${stray.length ? `; outside the parts: ${stray.slice(0, 8).join(', ')}` : ''}`);
    const theirs = other ? targetLook(undone, other.settings) : {};
    const keys = parts.flatMap(g => MASH_KEYS[g] ?? []);
    const notTheirs = keys.filter(k => k !== 'lookDyes' && !same(mix[k], theirs[k]));
    const had = keys.filter(k => k !== 'lookDyes' && !same(undone[k], theirs[k]));
    check('and every setting of those parts reads as the other look\'s own', had.length > 0 && notTheirs.length === 0,
      `${keys.length} settings in ${parts.length} part${parts.length === 1 ? '' : 's'}, ${had.length} of them different before the press${notTheirs.length ? `; not theirs: ${notTheirs.slice(0, 8).join(', ')}` : ''}`);
    // The dyes are named by hand when the colours and the dish are from different looks (src/lib/mashup.ts):
    // this seed's mash takes the colours and leaves the liquid, which is that case.
    const dyesOf = (id, s) => lookPartsShown(id, s).dyes.slice(0, MAX_LOOK_DYES).join(',');
    const [c, d] = ['colours', 'dish'].map(g => parts.includes(g));
    const wantDyes = c === d ? (c ? theirs.lookDyes : undone.lookDyes) : c ? dyesOf(other?.id, theirs) : dyesOf('classic', undone);
    check('and the dyes are the look\'s whose colours they are', wantDyes !== undefined && mix.lookDyes === wantDyes && (!c || d || wantDyes !== dyesOf('classic', undone)),
      `"${mix.lookDyes}", wanted "${wantDyes}"`);

    await page.getByTestId('toast-undo').first().click();
    await page.waitForTimeout(500);
    const back = await settled(page);
    check('Undo puts every setting back after a mash-up too', changed(undone, back).length === 0, `${changed(undone, back).length} still differ`);

    // At once, while the fade runs: its last tick used to write the mash over what the Undo had put back.
    await page.getByTestId('mash-button').click();
    await page.getByTestId('toast-undo').first().click();
    await page.waitForTimeout(5000);
    const early = changed(back, await read(page));
    check('Undo pressed while the fade still runs holds, five seconds on', early.length === 0, `${early.length} differ${early.length ? `: ${early.slice(0, 6).join(', ')}` : ''}`);
    await ctx.close();
  }

  // ── The phone ──────────────────────────────────────────────────────
  console.log('\n The phone, 390 by 844');
  {
    const w = 390, h = 844;
    const { ctx, page } = await open({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.getByTestId('play-handle').first().tap();
    await page.getByTestId('play-sheet').first().waitFor();
    await page.waitForTimeout(800);
    const ids = ['play-stage-mode', 'play-mash', 'play-recolour', 'play-sheet-shuffle'];
    const [stage, mash, recolour, shuffle] = await Promise.all(ids.map(id => box(page, id)));
    const onScreen = (b) => b && b.x >= 0 && b.y >= 0 && b.x + b.width <= w + 0.5 && b.y + b.height <= h + 0.5;
    check('the two are on the Play sheet without a scroll, beside Stage mode and above Randomise, each 44 px or more',
      [stage, mash, recolour, shuffle].every(onScreen) && mash.height >= 43.5 && recolour.height >= 43.5
      && Math.abs(mash.y - stage.y) < 1 && Math.abs(recolour.y - stage.y) < 1 && mash.y + mash.height <= shuffle.y,
      [stage, mash, recolour, shuffle].map((b, i) => (b ? `${ids[i]} ${Math.round(b.y)}..${Math.round(b.y + b.height)}` : `${ids[i]} missing`)).join(', '));
    check('and Stage mode keeps its words beside them', !!stage && stage.width >= 110, stage ? `${Math.round(stage.width)} px wide` : 'missing');

    const rest = await settled(page);
    await page.getByTestId('play-recolour').first().tap();
    const said = await toast(page);
    const after = await settled(page, rest);
    const moved = changed(rest, after);
    check('a tap on New colours re-rolls the colours and no other setting', said.title === 'Colours re-rolled' && moved.length > 0 && moved.every(k => colourKeys.has(k)),
      `"${said.title}"; changed: ${moved.join(', ') || 'nothing'}`);

    await page.getByTestId('play-mash').first().tap();
    const t0 = Date.now();
    let mashed = await toast(page);
    while (!/^Mashed with/.test(mashed.title) && Date.now() - t0 < 10_000) { await page.waitForTimeout(250); mashed = await toast(page); }
    const mix = await settled(page, after);
    const mixMoved = changed(after, mix);
    const name = /^Mashed with “(.+)”$/.exec(mashed.title)?.[1];
    check('a tap on Mash-up takes parts of another built-in look and leaves the room and the stack alone',
      PRESETS.some(p => p.name === name) && mixMoved.length > 0 && mixMoved.every(k => MASH_GROUPS.includes(mashGroupOf(k))),
      `"${mashed.title}"; ${mixMoved.length} changed${mixMoved.some(k => !MASH_GROUPS.includes(mashGroupOf(k))) ? `; not a look's: ${mixMoved.filter(k => !MASH_GROUPS.includes(mashGroupOf(k))).slice(0, 6).join(', ')}` : ''}`);
    await ctx.close();
  }

  check('no page error on either page', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | ').slice(0, 200) || 'none');
} catch (e) {
  check('the run finishes', false, String(e?.message ?? e).slice(0, 300));
}

await browser.close();
stopServer();
console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed ? 1 : 0);
