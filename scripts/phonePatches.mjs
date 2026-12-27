/*
  The phone's patch list (PLAN 38x-6), a module beside `npm run phone`
  (scripts/phone.mjs is past 100 KB, so its new lines live here).

  `PhonePatches` put every cord of the look on the Sound sheet. Before it the
  sheet had three music-hand sliders (Kick Pour, Bass Pulse, Bass Press), so
  a look's other cords (the mid's Stream, the energy's Swell, an area's pour)
  had no Depth, Size or Volume under a thumb. What has to hold, at 390×844:

  1. Every cord the show plays is a row, on two looks whose cords differ in
     number and kind: Bass Drop (18) and Classic (8). The count is read three
     ways and all must agree: the rows drawn, the show's own `sceneMappings`
     (the debug hook, so a list that dropped a cord, or drew one twice, is
     caught against what the plate actually plays) and the number the plan
     wrote down when the list was built. A look that changes its cords will
     turn this red on purpose: the number is then changed by hand, with the
     reason, never relaxed to "some rows".
  2. Each row has the controls its cord's kind calls for, worked out here
     from the cord itself and not from the row: Depth always; Size for a
     hand (Heat, Stir, Pour, Press), never for Bottle, which has no reach;
     Volume for a pour of dye, never for a pour of a reagent liquid (its
     drop is the dropper's own). A row with a control its cord does not
     have is as wrong as a row without one, so both are counted.
     And no two rows are the same cord (19ak-82): as many rows as cords is
     also what a sheet reads with one cord left out and another drawn twice,
     so the rows' indices have to be all different, and each index must find a
     cord in the show's list. The index is only the row's place in the list,
     so what the row draws is read as well: its Depth number is its own cord's,
     and two cords that differ in where they listen or what they move never
     wear the same label. A row that draws its neighbour's cord passes the
     first half and fails the second.
  3. Each row lies inside the screen's width: a list that runs off the
     right edge is a list whose sliders cannot be reached.
  4. Depth turned on the phone is the desk's Depth: the phone's slider is
     moved from the keyboard (End, or Home when the cord is already at full),
     and the value is read three places: the phone's own number, the show's
     cord, and the desk's patch bay (the phone's Settings is the desk's
     sheet), both its slider and the number beside it. A phone slider that
     changed only its own number, or wrote a copy of the cords the desk does
     not read, fails here.

  The cord moved is the first without a music role, since the desk folds
  music cords away (MusicHandsFold) and a folded row has nothing to read.
*/
// Bass Drop was 16 until its second plate got cords of its own (PLAN 59-40: a
// kick pour and an LFO sweep with `layer: 1`, src/presetsBass.ts). The count
// here is the look's own cord count, so it follows the look to 18; what the
// line asks is unchanged: every cord the show plays is a row with its sliders.
// 19 and Classic's 9 since the kick's bubbles are a cord of their own (PLAN
// 38x-1, `areaAir`): one more row on each look.
const LOOKS = [['bass-drop', 'Bass Drop', 19], ['classic', 'Classic', 9]];
const HANDS = new Set(['areaHeat', 'areaStir', 'areaPour', 'areaHue', 'areaPress', 'areaBlow', 'areaAir', 'areaStone', 'areaNeedle']);

/** Close whatever phone sheet is open, by its scrim, near the corner: the sheet covers the scrim's middle. */
export const closeSheet = async (page) => {
  await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });
  await page.waitForTimeout(250);
};

export async function patchListLines(page, tap, visible, check) {
  const W = page.viewportSize()?.width ?? 0;
  const cords = () => page.evaluate(() => window.chromaglassDebug?.().settings?.sceneMappings ?? null);
  let moveOn = null;
  for (const [id, name, want] of LOOKS) {
    await tap(page, 'phone-open-looks');
    await tap(page, `phone-look-${id}`);
    // A Go crossfades the two looks' cords, so for its length the show plays
    // both lists (Classic after Bass Drop read 23 cords, its own 8 plus the
    // fading 16 less one shared): the look's own list is the one left when the
    // fade is done. Wait for it (up to 12 s) rather than read mid-fade; a fade
    // that never ends leaves the count wrong and the line red.
    for (let t = 0; t < 48; t++) {
      await page.waitForTimeout(250);
      if ((await cords())?.length === want) break;
    }
    if (await visible(page, 'phone-sheet-looks')) await closeSheet(page);
    const plays = await cords();
    await tap(page, 'phone-open-sound');
    const rows = await page.evaluate((W) => [...document.querySelectorAll('[data-testid^="phone-patch-"]')]
      .filter((e) => /^phone-patch-\d+$/.test(e.dataset.testid))
      .map((e) => {
        const i = Number(e.dataset.testid.slice('phone-patch-'.length));
        const r = e.getBoundingClientRect();
        const has = (k) => !!e.querySelector(`[data-testid="phone-patch-${k}-${i}"]`);
        return {
          i, inside: r.width > 0 && r.left >= 0 && r.right <= W + 0.5,
          label: e.querySelector(`[data-testid="phone-patch-label-${i}"]`)?.textContent?.trim() ?? '',
          depth: has('depth'), size: has('size'), volume: has('volume'),
          depthSays: e.querySelector(`[data-testid="phone-patch-depth-${i}"]`)?.innerText ?? '',
        };
      }), W);
    await closeSheet(page);
    const wrong = [];
    const seen = new Set();
    const labelOf = new Map();
    for (const r of rows) {
      if (seen.has(r.i)) wrong.push(`row ${r.i} is drawn twice`);
      seen.add(r.i);
      const m = plays?.[r.i];
      if (!m) { wrong.push(`row ${r.i} has no cord`); continue; }
      const size = HANDS.has(m.setting) && m.setting !== 'areaHue';
      const volume = m.setting === 'areaPour' && !m.liquid;
      const says = [];
      if (!r.depth) says.push('no Depth');
      if (r.size !== size) says.push(r.size ? 'a Size it has no use for' : 'no Size');
      if (r.volume !== volume) says.push(r.volume ? 'a Volume it has no use for' : 'no Volume');
      if (!r.inside) says.push('off the screen');
      if (!/ → /.test(r.label)) says.push(`label "${r.label}"`);
      // The number beside the slider, as a whole word: "0.50" is inside "-0.50".
      if (r.depth && !r.depthSays.split(/\s+/).includes(m.depth?.toFixed(2))) {
        says.push(`Depth reads "${r.depthSays.replace(/\s+/g, ' ').trim()}", the cord's is ${m.depth?.toFixed(2)}`);
      }
      // What the label is made of. A second plate's hand is not named apart
      // from the first's (targetLabel), so the layer counts only off a hand.
      const what = JSON.stringify([m.source ?? 'room', m.band ?? null, m.feature ?? null, m.setting,
        m.area ?? null, HANDS.has(m.setting) ? null : m.layer ?? null]);
      if (labelOf.has(r.label) && labelOf.get(r.label) !== what) says.push(`the label of another cord, "${r.label}"`);
      labelOf.set(r.label, what);
      if (says.length) wrong.push(`${r.i} (${m.setting}): ${says.join(', ')}`);
    }
    const sizes = rows.filter((r) => r.size).length;
    const vols = rows.filter((r) => r.volume).length;
    check(`portrait: the Sound sheet lists every cord of ${name} (${want}), each with its Depth, Size for a hand and Volume for a pour, inside the screen`,
      rows.length === want && plays?.length === want && wrong.length === 0,
      `${rows.length} rows of ${seen.size} different cords, the show plays ${plays?.length ?? 'no'} cords; ${sizes} with Size, ${vols} with Volume${wrong.length ? `; ${wrong.slice(0, 4).join(' · ')}` : ''}`);
    if (!moveOn) moveOn = { id, name, at: (plays ?? []).findIndex((m) => typeof m.role !== 'string') };
  }

  // 4. On the first look again, the first cord the desk shows unfolded.
  const { id, name, at } = moveOn ?? {};
  await tap(page, 'phone-open-looks');
  await tap(page, `phone-look-${id}`);
  await page.waitForTimeout(1500);
  if (await visible(page, 'phone-sheet-looks')) await closeSheet(page);
  let phoneSays = '', want = null, showHas = null, desk = null;
  if (at >= 0) {
    await tap(page, 'phone-open-sound');
    const before = (await cords())?.[at]?.depth;
    want = before >= 0.995 ? -1 : 1;
    await page.getByTestId(`phone-patch-depth-${at}`).locator('input').first().focus();
    await page.keyboard.press(want === 1 ? 'End' : 'Home');
    await page.waitForTimeout(300);
    phoneSays = (await page.getByTestId(`phone-patch-depth-${at}`).innerText()).trim();
    showHas = (await cords())?.[at]?.depth ?? null;
    await closeSheet(page);
    await tap(page, 'phone-open-more');
    await tap(page, 'phone-settings');
    await tap(page, 'settings-nav-patches');
    desk = await page.evaluate((i) => {
      const row = document.querySelector(`[data-testid="patch-source-${i}"]`)?.closest('div.rounded-lg');
      const range = row?.querySelector('input[aria-label="Depth"]');
      return range ? { value: Number(range.value), shown: range.nextElementSibling?.textContent?.trim() ?? '' } : null;
    }, at);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  const text = want?.toFixed(2);
  check(`and a cord's Depth turned on the phone is the desk's: the phone's number, the show's cord and the desk's patch bay all say it (${name})`,
    at >= 0 && showHas === want && phoneSays.includes(text) && desk?.value === want && desk?.shown === text,
    at < 0 ? `${name} has no cord the desk shows unfolded` : `cord ${at} to ${text}: the phone says "${phoneSays.replace(/\s+/g, ' ')}", the show's cord ${showHas}, the desk's slider ${desk?.value ?? 'missing'} and its number "${desk?.shown ?? 'missing'}"`);
}

/*
  The room's How sudden and How busy, lately, and a hit (PLAN 20c, 28f),
  patched from the phone's Settings sheet. Moved here whole from
  scripts/phone.mjs (past 100 KB, which may not grow) when the patch list
  above was added; the reasons are in the comment above its call there.
  It starts on the Settings sheet and leaves it closed.
*/
export async function settingsPatchLines(page, tap, visible, box, check) {
  await tap(page, 'settings-nav-patches');
  const mappings = () => page.evaluate(() => window.chromaglassDebug?.().settings?.sceneMappings ?? null);
  const patchesBefore = (await mappings())?.length ?? null;
  await tap(page, 'scene-map-add');
  const patchAt = patchesBefore ?? 0;
  const featureSelect = page.getByTestId(`patch-feature-${patchAt}`);
  const featurePicked = [];
  let featureFits = false, hitPicked = null;
  if (await visible(page, `patch-feature-${patchAt}`)) {
    const fb = await box(page, `patch-feature-${patchAt}`);
    featureFits = !!fb && fb.x >= 0 && fb.x + fb.width <= (page.viewportSize()?.width ?? 0);
    for (const f of ['motionHighFreq', 'motionOverTime']) {
      await featureSelect.selectOption(f);
      await page.waitForTimeout(200);
      featurePicked.push((await mappings())?.[patchAt]?.feature ?? null);
    }
    /*
      And the hits (PLAN 28f): the same patch switched to the Hits source
      and pointed at the kick's hit, read back from the show's patch as
      the source and the feature together, since a select that changed
      only its own words, or a source left on the room with a hit's name,
      would read nothing at all.
    */
    await page.getByTestId(`patch-source-${patchAt}`).selectOption('hits');
    await page.waitForTimeout(200);
    await featureSelect.selectOption('kickHit');
    await page.waitForTimeout(200);
    const m = (await mappings())?.[patchAt];
    hitPicked = m ? `${m.source}:${m.feature}` : null;
    await page.getByTestId(`patch-remove-${patchAt}`).tap();
    await page.waitForTimeout(250);
  }
  const patchesAfter = (await mappings())?.length ?? null;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('the room\'s How sudden and How busy, lately are patched from the phone\'s Settings: each lands in the show\'s patch, the select inside the screen, and the patch comes off again',
    patchesBefore !== null && featureFits && featurePicked.join() === 'motionHighFreq,motionOverTime' && patchesAfter === patchesBefore,
    `${patchesBefore} patches before; ${featureFits ? 'the select fits' : 'the select is off the screen or missing'}; the show's patch says ${featurePicked.join(', ') || 'nothing'}; ${patchesAfter} patches after`);
  check('and a hit is patched from the phone too: the Hits source, Kick hit, lands in the show\'s patch as both',
    hitPicked === 'hits:kickHit', `the show's patch says ${hitPicked ?? 'nothing'}`);
}

/*
  The remote's "the laptop lost its Metal plate" line, in a browser (PLAN
  13-native-6b-14o). `remotedelta` holds that the word crosses the link; this
  holds that the phone's page draws it. It lives here with phone.mjs's other
  overflow, since that file may not grow.

  The laptop is a stand-in: the page's socket is answered here and reaches no
  server, so what it is told is exactly what is written below. The word is
  given, then taken back, on one open page. That order matters: "no line" read
  before anything arrived would pass with the link dead, so the absence is
  asked last, after the same wire has been seen to put the line up. The
  sentence is the wall's (components/plateMac.ts), the longer of the two, so
  a narrow screen has the most to fit; held upright and on its side.
*/
const LOST = { plate: 'wall', item: 'Metal plate', words: 'The Metal plate stopped, so the page is drawing the plate itself for the rest of this launch.' };

export async function plateLostLines(browser, origin, check) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  let wire = null;
  let plateLost = { ...LOST, at: Date.now() };
  const tell = () => wire.send(JSON.stringify({ type: 'state', state: { plateLost } }));
  await page.routeWebSocket(/\/remote-ws/, (ws) => {
    wire = ws;
    ws.onMessage((m) => { if (JSON.parse(String(m)).type === 'hello') tell(); });
  });
  await page.goto(`${origin}/?remote=1&key=stand-in`, { waitUntil: 'load' });
  // The phone opens on Draw; the line is in the header of Controls alone.
  await page.getByTestId('draw-controls').tap({ timeout: 30_000 }).catch(() => {});
  const line = page.getByTestId('remote-plate-lost');
  await line.waitFor({ timeout: 10_000 }).catch(() => {});
  // Whole: its words as sent, inside the screen, none cut off, and the thing
  // a finger or an eye meets at its middle is the line, not something over it.
  const read = () => line.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const text = el.querySelector('span');
    return {
      words: el.textContent, plate: el.dataset.plate, left: r.left, right: r.right, top: r.top, bottom: r.bottom,
      cut: text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 1,
      onTop: el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
      w: window.innerWidth, h: window.innerHeight,
    };
  }, null, { timeout: 2000 }).catch(() => null);
  let seen = false;
  for (const [held, size] of [['upright', { width: 390, height: 844 }], ['on its side', { width: 844, height: 390 }]]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(250);
    const g = await read();
    seen ||= !!g;
    check(`the remote's Controls say the laptop lost its Metal plate, whole and on screen, held ${held}`,
      !!g && g.words === LOST.words && g.plate === 'wall' && !g.cut && g.onTop && g.left >= 0 && g.right <= g.w && g.top >= 0 && g.bottom <= g.h,
      JSON.stringify(g));
  }
  plateLost = null;
  if (wire) tell();
  await line.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  const left = await line.count();
  // A page that had crashed, or gone to another view, would have no line
  // either: the header the line sits in has to still be there.
  const header = await page.getByTestId('remote-section-jumper').count();
  check('and takes the line down when the laptop\'s word is that nothing is lost', seen && header === 1 && left === 0, `${seen ? 'it was up' : 'it was never up'}, ${left} line(s) left, ${header} header`);
  await ctx.close();
}
