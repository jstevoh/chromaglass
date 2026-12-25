/**
 * The automation lanes, from the desk that draws them to the phone that shows them (PLAN 34e).
 *
 * A lane is a curve drawn over a song for one setting. `npm run score` holds the arithmetic
 * (clamping, sampling, a slow drag, parsing), and none of that says the lane is on a screen:
 * the picker, the drawing surface and the switches live in `AutomationLanes.tsx`, which draws
 * two different things from one `touch` flag. The desk draws a surface you drag on; the phone
 * draws a picture of the same curve and a switch, because a finger drawing over a song's
 * score on a 390 px screen would be a scroll half the time. Until now nothing opened either
 * one, so a phone that lost its switches, or gained a surface that ate the scroll, was green.
 *
 * What joins them is four hops, and each has dropped a field before: the desk saves the lanes
 * on the song's map (IndexedDB), the map is cut down for the wire (`remoteScoreMapOf`), the
 * phone draws it, and the phone's switch goes back as a `song-lane` press that the desk writes
 * into the same map. So every step below is read at all three places, the desk's page, the
 * phone's page and the database itself, and the database is read directly rather than through
 * the app, because a map held in memory and never stored looks right until the reload.
 *
 * Two lanes, never one: with a single lane "the phone's switch flips the lane it was pressed
 * on" cannot be told from "it flips every lane", nor "× removes this one" from "× clears the
 * song".
 *
 * Run from `scripts/remotesongs.mjs`, which has the show server, the display and the phone up
 * already, with a song tagged and its map stored. It leaves the desk on Perform with no lanes.
 */

/** The song map as the database holds it, not as the page remembers it. */
const lanesStored = (page, isrc) => page.evaluate((id) => new Promise((resolve, reject) => {
  const late = setTimeout(() => reject(new Error('reading the stored lanes took over 10 s')), 10_000);
  const req = indexedDB.open('chromaglass-music');
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const g = req.result.transaction('songMaps', 'readonly').objectStore('songMaps').get(id);
    g.onerror = () => reject(g.error);
    // No map at all answers null, so it cannot read as "a map with no lanes".
    g.onsuccess = () => { clearTimeout(late); req.result.close(); resolve(g.result ? (g.result.automationLanes ?? []) : null); };
  };
}), isrc);

/** What one page draws of the lanes: read once per question, off the elements themselves. */
const lanesDrawn = (page) => page.evaluate(() => {
  const root = document.querySelector('[data-testid="score-automation"]');
  if (!root) return { section: false, picker: 0, lanes: [] };
  return {
    section: true,
    picker: root.querySelectorAll('[data-testid="automation-setting-picker"], [data-testid="automation-add"]').length,
    lanes: [...root.querySelectorAll('[data-testid^="automation-lane-"]')].map((el) => {
      const id = el.dataset.testid.replace('automation-lane-', '');
      const on = el.querySelector(`[data-testid="automation-toggle-${id}"]`);
      const canvas = el.querySelector(`[data-testid="automation-canvas-${id}"]`);
      const style = canvas && getComputedStyle(canvas);
      return {
        id, key: el.dataset.key, on: on?.getAttribute('aria-pressed') ?? null,
        switchH: on?.getBoundingClientRect().height ?? 0,
        role: canvas?.getAttribute('role') ?? null, cursor: style?.cursor ?? null, touchAction: style?.touchAction ?? null,
        edits: el.querySelectorAll('[data-testid^="automation-clear-"], [data-testid^="automation-remove-"]').length,
        curve: canvas?.querySelector('polyline')?.getAttribute('points') ?? '',
      };
    }),
  };
});

/** The lane's value a share of the way along, off its stored points (straight between them). */
const valueAt = (points, x) => {
  const i = points.findIndex(p => p.x >= x);
  if (i < 1) return points[Math.max(0, i)]?.v ?? NaN;
  const [a, b] = [points[i - 1], points[i]];
  return a.v + (b.v - a.v) * ((x - a.x) / (b.x - a.x));
};
const ons = (lanes) => (lanes ?? []).map(l => String(l.on ?? l.enabled)).join('/');

/**
 * @param o display and songs: the desk's page and the phone's, both on the tagged song.
 *   isrc: that song's key. tag: tags it again after a reload. press, until, check: the caller's.
 */
export async function remoteLaneLines({ display, songs, isrc, tag, press, until, check }) {
  const desk = () => lanesDrawn(display);
  const phone = () => lanesDrawn(songs);
  const kept = () => lanesStored(display, isrc);
  const at = (id) => display.getByTestId(id);

  // ── Before any lane: the desk offers one, the phone has nothing to show ──
  await at('mode-segmented-sequence').click();
  await at('score-automation').waitFor({ timeout: 20_000 });
  const empty = [await desk(), await phone()];
  const picks = await at('automation-setting-picker').locator('option').evaluateAll(els => els.map(e => e.value));
  // The first is the picker's own default and the last can only come from picking it, so a
  // picker that is drawn and ignored adds the wrong second lane.
  const keys = [picks[0], picks.at(-1)];
  for (const [i, key] of keys.entries()) {
    await at('automation-setting-picker').selectOption(key);
    await at('automation-add').click();
    await until(desk, d => d.lanes.length === i + 1);
  }
  const made = await desk();
  // A new lane is level: two points, the ends of the song, at one height.
  const level = (l) => { const p = l.curve.trim().split(/\s+/).map(q => q.split(',')); return p.length === 2 && p[0][1] === p[1][1]; };
  check('the desk adds a level automation lane for each setting picked, on a surface to draw on, and the phone shows no lanes before there are any',
    empty[0].section && empty[0].picker === 2 && empty[0].lanes.length === 0 && !empty[1].section
    && made.lanes.length === 2 && made.lanes.every((l, i) => l.key === keys[i] && l.role === 'application'
      && l.cursor === 'crosshair' && l.touchAction === 'none' && l.edits === 2 && level(l)),
    `picker with ${picks.length} settings, phone section ${empty[1].section}; lanes ${made.lanes.map(l => `${l.key} (${l.role}, ${l.cursor}, ${l.edits} edit buttons, ${level(l) ? 'level' : 'not level'})`).join(', ') || 'none'}`);
  if (made.lanes.length !== 2) return;
  const [a, b] = made.lanes.map(l => l.id);

  // ── Drawn with the mouse: a ramp from low to high over the middle of the song ──
  {
    const canvas = at(`automation-canvas-${a}`);
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    const to = (x, y) => [box.x + box.width * x, box.y + box.height * (1 - y)];
    await display.mouse.move(...to(0.2, 0.1));
    await display.mouse.down();
    await display.mouse.move(...to(0.8, 0.9), { steps: 24 });
    await display.mouse.up();
    // The mouse goes on over the surface with no button down: a stroke that did not end at
    // the release would draw on under it, up to 0.95 of the song, past the 0.83 read below.
    await until(kept, l => (l?.[0]?.points.length ?? 0) > 10);
    await display.mouse.move(...to(0.95, 0.1), { steps: 6 });
    await display.waitForTimeout(300);
  }
  const drew = await until(kept, l => (l?.[0]?.points.length ?? 0) > 10);
  const lineA = drew?.find(l => l.id === a)?.points ?? [];
  const span = await display.evaluate(() => {
    const t = [...document.querySelectorAll('[data-testid^="automation-canvas-"]')][0]?.querySelectorAll('span.font-mono');
    return t?.length === 2 ? { max: Number(t[0].textContent), min: Number(t[1].textContent) } : null;
  });
  // Read as shares of the setting's own travel, whose ends the surface prints: a quarter,
  // half and three quarters of the way along the stroke are 0.3, 0.5 and 0.7 up it.
  const share = (v) => (v - span.min) / (span.max - span.min);
  const shares = span ? [0.35, 0.5, 0.65].map(x => share(valueAt(lineA, x))) : [];
  // The stroke replaces its own stretch only: a new lane is level at half way (0.5), and the
  // two ends of the song, which the pointer never reached, must still be there.
  const ends = span && lineA.length > 2 ? [lineA[0], lineA.at(-1)].map(p => ({ x: p.x, s: share(p.v) })) : [];
  const deskDrawn = await until(desk, d => d.lanes.length === 2 && d.lanes[0].curve !== made.lanes[0].curve);
  check('a curve dragged on the desk is stored on the song as it was drawn, on that lane alone',
    shares.length === 3 && shares.every((s, i) => Math.abs(s - [0.3, 0.5, 0.7][i]) < 0.06)
    && ends.length === 2 && ends[0].x === 0 && ends[1].x === 1 && ends.every(e => Math.abs(e.s - 0.5) < 0.06)
    && lineA[1].x > 0.17 && lineA.at(-2).x < 0.83
    && drew.find(l => l.id === b)?.points.length === 2 && deskDrawn.lanes[1].curve === made.lanes[1].curve,
    `${lineA.length} points, ${shares.map(s => s.toFixed(2)).join('/')} of the travel at 0.35/0.50/0.65 of the song (drawn 0.30/0.50/0.70), the undrawn ends at ${ends.map(e => e.s.toFixed(2)).join(' and ') || 'none'}; the other lane ${deskDrawn.lanes[1]?.curve === made.lanes[1].curve ? 'untouched' : 'changed'}`);

  // ── The phone: the same curves, a switch each, nothing to draw on or delete with ──
  const curveOf = (d) => d.lanes.map(l => l.curve).join('|');
  const shown = await until(phone, d => d.lanes.length === 2 && curveOf(d) === curveOf(deskDrawn));
  check('the phone draws the desk\'s lanes as pictures: the same curves, a 44 px switch each, no picker, Clear or ×',
    shown.section && shown.picker === 0 && shown.lanes.length === 2 && deskDrawn.lanes[0].curve !== made.lanes[0].curve && curveOf(shown) === curveOf(deskDrawn)
    && shown.lanes.every((l, i) => l.id === [a, b][i] && l.role === 'img' && l.edits === 0 && l.switchH >= 43.9 && l.cursor !== 'crosshair' && l.touchAction !== 'none'),
    `${shown.lanes.length} lanes, curves ${curveOf(shown) === curveOf(deskDrawn) ? 'the same' : 'differ'}, ${shown.lanes.map(l => `${l.role}, switch ${l.switchH.toFixed(0)} px, ${l.edits} edit buttons`).join('; ')}`);

  // ── The phone's switch: that lane, at the desk and in the database, and back ──
  {
    const sw = songs.getByTestId(`automation-toggle-${b}`);
    const read = async () => [ons((await desk()).lanes), ons(await kept()), ons((await phone()).lanes)];
    const all = (v) => (r) => r.every(x => x === v);
    const s0 = await read();
    if (shown.lanes.length === 2) await press(songs, sw);
    const s1 = await until(read, all('true/false'));
    if (shown.lanes.length === 2) await press(songs, sw);
    const s2 = await until(read, all('true/true'));
    check('the phone\'s switch turns off the one lane it was pressed on, at the desk and in the stored song, and a second press turns it back on',
      all('true/true')(s0) && all('true/false')(s1) && all('true/true')(s2),
      `desk, stored, phone: ${s0.join(' ')} → ${s1.join(' ')} → ${s2.join(' ')}`);
    // Left off, so the reload has something other than the default to bring back.
    if (shown.lanes.length === 2) await press(songs, sw);
    await until(read, all('true/false'));
  }

  // ── A reload: what comes back came out of the database ──
  const was = await desk();
  await display.reload({ waitUntil: 'load' });
  await display.waitForFunction(() => typeof window.__tagSong === 'function');
  await tag();
  await at('mode-segmented-sequence').click();
  const same = (d) => d.lanes.length === 2 && JSON.stringify(d.lanes) === JSON.stringify(was.lanes);
  const back = await until(desk, same, 20_000);
  const phoneBack = await until(phone, d => curveOf(d) === curveOf(was) && ons(d.lanes) === ons(was.lanes));
  check('the display reloaded brings the same lanes back, curve, switch and all, and the phone still shows them',
    ons(was.lanes) === 'true/false' && was.lanes[0].curve !== made.lanes[0].curve && same(back) && curveOf(phoneBack) === curveOf(was) && ons(phoneBack.lanes) === ons(was.lanes),
    `${was.lanes.length} lanes ${ons(was.lanes)} → ${back.lanes.length} lanes ${ons(back.lanes)}, phone ${ons(phoneBack.lanes)}`);

  // ── Clear, then ×: each on its own lane, seen in all three places ──
  if (back.lanes.length === 2) await at(`automation-clear-${a}`).click();
  const cleared = await until(kept, l => l?.find(x => x.id === a)?.points.length === 0);
  const clearedPhone = await until(phone, d => d.lanes.length === 2 && d.lanes[0].curve === '');
  if (back.lanes.length === 2) await at(`automation-remove-${b}`).click();
  const oneLeft = await until(kept, l => l?.length === 1);
  const oneDesk = await desk();
  const onePhone = await until(phone, d => d.lanes.length === 1);
  if (oneDesk.lanes.length === 1) await at(`automation-remove-${a}`).click();
  const none = await until(kept, l => l?.length === 0);
  const nonePhone = await until(phone, d => !d.section);
  const scoreStays = await songs.getByTestId('remote-score').getByTestId('score-lane').isVisible().catch(() => false);
  const ids = (l) => (l ?? []).map(x => (x.id === a ? 'first' : x.id === b ? 'second' : '?')).join('+') || 'none';
  check('Clear empties that curve and keeps the lane, × takes one lane off, and the last × leaves the phone with none',
    cleared?.length === 2 && cleared[0].points.length === 0 && clearedPhone.lanes.length === 2 && clearedPhone.lanes[0].curve === ''
    // The other lane keeps its curve: a Clear that emptied every lane is not this lane's Clear.
    && cleared[1].points.length === 2 && clearedPhone.lanes[1].curve === was.lanes[1].curve
    && ids(oneLeft) === 'first' && ids(oneDesk.lanes) === 'first' && ids(onePhone.lanes) === 'first'
    // The song is still drawn there: a phone gone blank has no lanes section either.
    && none?.length === 0 && !nonePhone.section && scoreStays,
    `cleared to ${cleared?.map(l => l.points.length).join(' and ')} points; stored ${ids(oneLeft)}, phone ${ids(onePhone.lanes)}; then stored ${ids(none)}, phone section ${nonePhone.section}, its score ${scoreStays ? 'still drawn' : 'gone'}`);
  await at('mode-segmented-perform').click();
}
