/**
 * Perform's bottles in the phone's More › Tabs sheet (`npm run phone`; here
 * rather than in phone.mjs, which is over its size budget and may not grow).
 *
 * Until 8-tabs-b the sheet drew each desk-own panel as a button that opened
 * its own phone sheet: Perform's bottles were `phone-tab-open-bottles`, which
 * opened the Dye sheet, and phone.mjs checked exactly that. 8-tabs-b draws the
 * panels in place, as the desk draws them, so the button is gone and the old
 * line went red on a feature that worked. The line is moved to what the
 * feature now is, not loosened: the in-place body inside the bottles panel, no
 * open button left behind, at least two bottles drawn as radios, every one a
 * finger-sized target (the 44 px floor; the body draws them 48 px tall), and a
 * tap on a bottle that is not picked picks it. A body that drew but ignored
 * the finger would pass the first four and fail the last, which is the one
 * that says the panel is usable from the phone at all. And the bottle that
 * was picked before must let go: these are radios, one liquid at a time, so a
 * body that marked a second bottle without unmarking the first is wrong.
 */

/** Read the bottles body on the current tab, tap an unpicked bottle, and say whether it took. */
export async function tabBottlesRead(page, tap) {
  const panel = page.locator('[data-testid="phone-tab-panel-bottles"]');
  const body = await panel.locator('[data-testid="phone-tab-bottles"]').count();
  const button = await panel.locator('[data-testid="phone-tab-open-bottles"]').count();
  const radios = panel.locator('[data-testid^="phone-tab-bottle-"][role="radio"]');
  const count = await radios.count();
  const shortest = count ? Math.min(...(await radios.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height)))) : 0;
  const before = await panel.locator('[data-testid^="phone-tab-bottle-"][aria-checked="true"]').getAttribute('data-testid').catch(() => null);
  const unpicked = panel.locator('[data-testid^="phone-tab-bottle-"][aria-checked="false"]').first();
  const id = (await unpicked.count()) ? await unpicked.getAttribute('data-testid') : null;
  if (id) await tap(page, id);
  await page.waitForTimeout(300);
  const picked = id ? (await page.locator(`[data-testid="${id}"]`).getAttribute('aria-checked')) === 'true' : false;
  const checked = await panel.locator('[data-testid^="phone-tab-bottle-"][aria-checked="true"]').count();
  const ok = body === 1 && button === 0 && count >= 2 && shortest >= 44 && picked && !!before && checked === 1;
  return { ok, detail: `bottles body ${body}, button ${button}, ${count} bottles, shortest ${shortest.toFixed(0)} px, ${before ?? 'none'} → ${id ?? 'none'} picked ${picked}, ${checked} checked after` };
}

/*
 * The other seven desk-own panels in the same sheet (PLAN 8-tabs-b), one line
 * each: cues, rides, tools, dyes, recipe, mixer, score.
 *
 * Why. The bottles had their line above; the other seven were drawn in place
 * by the same change and nothing looked at any of them, so a body that came up
 * empty, shrank to the desk's 24 px controls or drew controls that went nowhere
 * left every line green. Each line asks the three things the bottles' one does:
 *
 *   in place   the panel's own body is inside `phone-tab-panel-<id>`, and the
 *              button that opened a separate sheet (what the tab drew before
 *              8-tabs-b) is not there;
 *   a finger   every control the panel shows is 44 px tall or more. A control
 *              with no box (the dyes' file pickers, opened by their buttons) is
 *              nobody's target and is left out; a panel with no controls fails;
 *   it works   one real touch changes what the panel shows, and only that: the
 *              tool, colour or cue that was picked before lets go, the slider
 *              beside the one touched stays put, the shutter and the nudge go
 *              back on a second touch. A body that lit everything it was
 *              touched on would pass "something changed" and fails these.
 *
 * What the panel shows is React's own state read back, which is the claim here
 * (the sheet's copy of the control is live). Whether the plate then follows is
 * the desk's checks' business: it is the same handler.
 *
 * Its own page, as phoneEarRecord.mjs has: the shutter, a cue and a dimmer at a
 * quarter would change what every later line of phone.mjs reads.
 */

const SONG = { artist: 'Phone Tabs Check', title: 'Heard Before' };

/**
 * The app's name for a song tagged by hand: `pseudoIsrc` in src/lib/evolution.ts
 * (FNV-1a), copied because this harness runs unbundled and that file's own
 * imports do not resolve under plain node. If the app's changes, the seeded map
 * is not found, the Score panel has no sections, and the score line goes red.
 */
const isrcOf = ({ artist, title }) => {
  let h = 0x811c9dc5;
  for (const c of `${artist}::${title}`.toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return `LOCAL-${(h >>> 0).toString(16).padStart(8, '0')}`;
};

/** Put a heard-through map of SONG in the app's own store: Score has nothing to draw without one. */
const seedSong = (page) => page.evaluate((map) => new Promise((resolve, reject) => {
  const req = indexedDB.open('chromaglass-music');
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction('songMaps', 'readwrite');
    tx.objectStore('songMaps').put(map);
    tx.oncomplete = () => { req.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
}), {
  isrc: isrcOf(SONG), ...SONG, durationSec: 120, frameRate: 4, generatedAt: Date.now(),
  sections: [{ start: 0, end: 40, label: 'verse', energy: 0.4 }, { start: 40, end: 120, label: 'chorus', energy: 0.9 }],
  pitchCurve: new Array(480).fill(0), energyCurve: new Array(480).fill(0.5),
});

/** The panel as it stands: its body, the old button, and every control with a box. */
const panelRead = (page, id) => page.evaluate((id) => {
  const panel = document.querySelector(`[data-testid="phone-tab-panel-${id}"]`);
  if (!panel) return { body: 0, button: 0, targets: 0, shortest: 0, short: [] };
  const boxes = [...panel.querySelectorAll('button, a[href], input, select, textarea, [role="radio"], [role="switch"], [role="slider"]')]
    .map((e) => ({ h: e.getBoundingClientRect().height, name: e.dataset.testid || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24) }))
    .filter((b) => b.h > 0);
  return {
    body: panel.querySelectorAll(`[data-testid="phone-tab-${id}"]`).length,
    button: panel.querySelectorAll(`[data-testid="phone-tab-open-${id}"]`).length,
    targets: boxes.length,
    shortest: boxes.length ? Math.min(...boxes.map((b) => b.h)) : 0,
    short: boxes.filter((b) => b.h < 43.9).map((b) => `${b.name} ${b.h.toFixed(0)} px`).slice(0, 4),
  };
}, id);

/** Touch something on the panel, a quarter of the way along it when asked, and let the app settle. */
const touch = async (page, loc, along = 0.5) => {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await loc.tap({ position: { x: b.width * along, y: b.height / 2 } });
  await page.waitForTimeout(350);
};

/** The names of the radios (or the cues) lit in a panel. */
const lit = (panel, sel) => panel.locator(sel).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.dataset.testid));

/** Two sliders of a panel: touch the first a quarter along; it goes there and the second stays. */
async function slide(page, panel) {
  const at = () => panel.locator('input[type="range"]').evaluateAll((els) => els.map((e) => ({ name: e.getAttribute('aria-label'), at: (e.value - e.min) / (e.max - e.min) })));
  const a = await at();
  await touch(page, panel.locator('input[type="range"]').first(), 0.25);
  const b = await at();
  const moved = b.filter((s, i) => Math.abs(s.at - a[i]?.at) > 0.005);
  return {
    ok: a.length >= 2 && moved.length === 1 && moved[0] === b[0] && Math.abs(a[0].at - 0.25) > 0.1 && Math.abs(b[0].at - 0.25) < 0.08,
    detail: `${a[0]?.name} ${a[0]?.at.toFixed(2)} → ${b[0]?.at.toFixed(2)} on a touch a quarter along, ${moved.length} of ${b.length} sliders moved`,
  };
}

/** Touch one that is not lit, then another: each lights and the one before lets go. */
async function pickTwo(page, panel, all, on, names) {
  const start = await lit(panel, on);
  const seen = [];
  for (const n of names) {
    await touch(page, panel.locator(`[data-testid="${n}"], [aria-label="${n}"]`).first());
    seen.push(await lit(panel, on));
  }
  return {
    ok: !start.includes(names[0]) && seen.every((s, i) => s.length === 1 && s[0] === names[i]),
    detail: `lit ${start.join('+') || 'none'} → ${seen.map((s) => s.join('+') || 'none').join(' → ')}, of ${await panel.locator(all).count()}`,
  };
}

/** Seven lines, one a panel. `ctx` is phone.mjs's context: only its browser is used. */
export async function tabPanelLines(ctx, page, check) {
  const own = await ctx.browser().newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  try {
    const p = await own.newPage();
    p.setDefaultTimeout(8_000);
    const open = async () => {
      await p.getByTestId('phone-stage').waitFor({ timeout: 60_000 });
      await p.waitForTimeout(600);
      for (const id of ['phone-open-more', 'phone-tabs']) await touch(p, p.getByTestId(id).first());
    };
    await p.goto(page.url(), { waitUntil: 'load' });
    await open();
    await touch(p, p.getByTestId('mode-segmented-perform'));
    await touch(p, p.getByTestId('phone-tab-add'));
    await touch(p, p.getByTestId('phone-tab-add-mixer'));

    const line = async (id, does, act) => {
      const panel = p.getByTestId(`phone-tab-panel-${id}`);
      const r = await panelRead(p, id);
      // One panel's fault is its own line's: a control that is missing or covered
      // makes the touch time out, and the panels after it are still read.
      const did = r.body ? await act(panel).catch((e) => ({ ok: false, detail: String(e.message).split('\n')[0] })) : { ok: false, detail: 'no body to touch' };
      check(`More › Tabs draws ${id} in place, every control 44 px or taller, and ${does}`,
        r.body === 1 && r.button === 0 && r.targets > 0 && r.short.length === 0 && did.ok,
        `body ${r.body}, old button ${r.button}, ${r.targets} controls, shortest ${r.shortest.toFixed(0)} px${r.short.length ? ` (${r.short.join(', ')})` : ''}; ${did.detail}`);
    };

    await line('cues', 'a touch on a look cues it for Go, letting go of the one cued before', async (panel) => {
      const go = panel.getByTestId('phone-tab-go-button');
      const said = [await go.innerText()];
      const r = await pickTwo(p, panel, '[data-testid^="phone-tab-cue-"][data-state]', '[data-state="next"]', ['phone-tab-cue-comet', 'phone-tab-cue-pop-mandala']);
      said.push(await go.innerText());
      return { ok: r.ok && /nothing/i.test(said[0]) && /^go to/i.test(said[1]), detail: `${r.detail}; Go says "${said.join('" → "')}"` };
    });
    // Go On, on the phone (PLAN 10-go; the landing itself is `npm run goland`,
    // which needs no browser). What only a phone can say is that the control is
    // there under the finger and that the two ways of asking reach the hook:
    // the row's choice, and a hold on Go. This page has no sound, so the ear
    // has no tempo and a Go that was asked to wait for the bar gives up after
    // a third of a second and sends the look: the wait is short but it is
    // drawn, and a Go left on Now never draws it. The line before this one
    // leaves a look cued; each press here cues one first, because a Go spends
    // the cue.
    {
      const panel = p.getByTestId('phone-tab-panel-cues');
      const go = panel.getByTestId('phone-tab-go-button');
      const opt = (id) => panel.getByTestId(`phone-tab-go-on-segmented-${id}`);
      const picked = async () => (await panel.locator('[data-testid^="phone-tab-go-on-segmented-"][aria-selected="true"]').evaluateAll((els) => els.map((e) => e.dataset.testid.split('-').pop()))).join('+');
      await p.evaluate(() => {
        window.__goSeen = [];
        window.__goBack = [];
        new MutationObserver(() => {
          const e = document.querySelector('[data-testid="phone-tab-go-status"]');
          const g = e ? e.getAttribute('data-go') : 'none';
          if (window.__goSeen.at(-1) !== g) {
            window.__goSeen.push(g);
            // Back, as it stands the moment a wait is drawn: the wait is a third of a second here, too short to ask from outside.
            if (g === 'waiting') window.__goBack.push(document.querySelector('[data-testid="phone-tab-back-button"]')?.disabled ?? null);
          }
        }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-go'] });
      });
      const seen = async (act) => {
        await p.evaluate(() => { window.__goSeen = []; });
        const before = await go.innerText();
        await act();
        await p.waitForTimeout(1200);
        return { before, after: await go.innerText(), saw: (await p.evaluate(() => window.__goSeen)).join('>') };
      };
      const cue = async (id) => { const c = panel.getByTestId(`phone-tab-cue-${id}`); if ((await c.getAttribute('data-state')) !== 'next') await touch(p, c); };
      const hold = async (ms) => {
        await go.scrollIntoViewIfNeeded();
        const b = await go.boundingBox();
        const cdp = await p.context().newCDPSession(p);
        const at = { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
        await p.waitForTimeout(ms);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
      };
      const out = await (async () => {
        const options = await panel.locator('[data-testid^="phone-tab-go-on-segmented-"]').count();
        const first = await picked();
        // The hold goes first: it is then the page's first Go, with nothing yet to go Back to.
        const backWas = await panel.getByTestId('phone-tab-back-button').isDisabled();
        await cue('pop-mandala');
        const held = await seen(() => hold(700));
        const backLive = await p.evaluate(() => window.__goBack.slice());
        await cue('comet');
        const now = await seen(() => go.tap());
        await touch(p, opt('bar'));
        const bar = await picked();
        await cue('pop-mandala');
        const tapped = await seen(() => go.tap());
        await touch(p, opt('now'));
        return { options, first, bar, last: await picked(), now, held, tapped, backWas, backLive };
      })().catch((e) => ({ error: String(e.message).split('\n')[0] }));
      const went = (r) => r && /^go to/i.test(r.before) && r.after !== r.before && !/^go now/i.test(r.after);
      check('More › Tabs › cues carries Go On: six choices, Now until asked; a Go on Now never waits, a hold on Go and a Go on Bar each wait for the bar and, with no tempo to hear, send the look inside a second',
        !out.error && out.options === 6 && out.first === 'now' && out.bar === 'bar' && out.last === 'now'
          && went(out.now) && !out.now.saw.includes('waiting')
          && went(out.held) && out.held.saw.includes('waiting')
          && went(out.tapped) && out.tapped.saw.includes('waiting'),
        out.error ?? `${out.options} choices, ${out.first} → ${out.bar} → ${out.last}; Now: "${out.now.before}" → "${out.now.after}" [${out.now.saw}]; held: "${out.held.before}" → "${out.held.after}" [${out.held.saw}]; Bar: "${out.tapped.before}" → "${out.tapped.after}" [${out.tapped.saw}]`);
      // Back is what calls a waiting look off, so it cannot be grey while one waits: on the
      // first Go of a session it was, there being no look yet to go back to.
      check('More › Tabs › cues: Back is grey before the first Go and live the moment that Go waits for the bar',
        !out.error && out.backWas === true && out.backLive.length === 1 && out.backLive[0] === false,
        out.error ?? `Back disabled before: ${out.backWas}; as the wait was drawn: ${JSON.stringify(out.backLive)}`);
    }
    // The hand fade, on the phone (PLAN 10-go-t). What the bar does to the plate
    // is `npm run handfade`, which needs no browser; what only a phone can say is
    // that the finger gets it: the handle goes as far as the finger went and no
    // further, stays where it is left, a pull that begins off the handle does not
    // jump the look to the finger, and Go is the one button that finishes it.
    {
      const panel = p.getByTestId('phone-tab-panel-cues');
      const bar = panel.getByTestId('phone-tab-hand-fade');
      const go = panel.getByTestId('phone-tab-go-button');
      const read = async () => ({ at: Number(await bar.getAttribute('data-at')), hand: await bar.getAttribute('data-hand'), go: (await go.innerText()).trim() });
      const out = await (async () => {
        const c = panel.getByTestId('phone-tab-cue-comet');
        if ((await c.getAttribute('data-state')) !== 'next') await touch(p, c);
        await bar.scrollIntoViewIfNeeded();
        const b = await bar.boundingBox();
        const handle = Math.round(b.height * 0.62) + 4;
        const before = await read();
        const cdp = await p.context().newCDPSession(p);
        // The plate walks after the finger and eases in, and this browser draws it slowly: a fixed 900 ms read the last half
        // a hundredth of that walk as a bar that had moved by itself. So it is read once it has stood for 450 ms, in 4 s at most.
        const settled = async () => {
          let was = await bar.getAttribute('data-at');
          for (let i = 0, still = 0; i < 27 && still < 3; i++) { await p.waitForTimeout(150); const now = await bar.getAttribute('data-at'); still = now === was ? still + 1 : 0; was = now; }
          return read();
        };
        // A finger that comes down at `from` of the bar's width and goes `by` of the handle's travel, in eight moves.
        const pull = async (from, by) => {
          const y = Math.round(b.y + b.height / 2), x0 = b.x + b.width * from;
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
          for (let i = 1; i <= 8; i++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (b.width - handle) * by * (i / 8), y }] });
            await p.waitForTimeout(30);
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          return settled();
        };
        // Down in the middle of the bar, well off the handle, which stands at the left end.
        const half = await pull(0.5, 0.4);
        await p.waitForTimeout(600);
        const rest = await read();
        const back = await pull(0.5, -0.2);
        // A second finger laid on the bar during a pull, and dragged the other way: the first has the bar, and it goes a tenth on.
        const y2 = Math.round(b.y + b.height / 2), one = (by) => ({ x: b.x + b.width * 0.5 + (b.width - handle) * by, y: y2, id: 1 }), two = (at) => ({ x: b.x + b.width * at, y: y2, id: 2 });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [one(0)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [one(0.05)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [one(0.05), two(0.95)] });
        for (const at of [0.8, 0.6, 0.4, 0.2]) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [one(0.05), two(at)] }); await p.waitForTimeout(60); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [one(0.1), two(0.2)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        const pair = await settled();
        await go.tap();
        // A Go's own fade is the longest thing waited for here, and it is read until it is over.
        for (let i = 0; i < 40 && (await bar.getAttribute('data-hand')) === 'finishing'; i++) await p.waitForTimeout(250);
        const done = await read();
        await cdp.detach();
        return { height: b.height, before, half, rest, back, pair, done };
      })().catch((e) => ({ error: String(e.message).split('\n')[0] }));
      const near = (r, v) => Math.abs(r.at - v) <= 0.02;
      const says = (r) => `${r.at} ${r.hand} "${r.go}"`;
      check('More › Tabs › cues: a finger fades the cued look in on the 48 px bar, as far as it goes and no jump to where it came down, back again, a second finger does not throw it, and Go finishes it',
        !out.error && out.height >= 44 && out.before.at === 0 && out.before.hand === 'ready' && /^go to/i.test(out.before.go)
          && near(out.half, 0.4) && out.half.hand === 'held' && /^finish/i.test(out.half.go) && out.rest.at === out.half.at
          && near(out.back, 0.2) && out.back.hand === 'held' && near(out.pair, 0.3)
          && out.done.at === 0 && out.done.hand === 'off' && !/^(finish|go to)/i.test(out.done.go),
        out.error ?? `${out.height} px; ${says(out.before)}; pulled 0.4: ${says(out.half)}; left alone: ${out.rest.at}; back 0.2: ${says(out.back)}; on 0.1 with a second finger across it: ${says(out.pair)}; after Go: ${says(out.done)}`);
    }
    await line('rides', 'a touch moves the one ride touched', (panel) => slide(p, panel));
    await line('tools', 'a touch picks a tool, letting go of the last', (panel) =>
      pickTwo(p, panel, '[data-testid^="phone-tab-tool-"][role="radio"]', '[data-testid^="phone-tab-tool-"][role="radio"][aria-checked="true"]', ['phone-tab-tool-spray', 'phone-tab-tool-splatter']));
    await line('dyes', 'a touch picks a colour, letting go of the last', (panel) =>
      pickTwo(p, panel, '[aria-label="Dye colour"] [role="radio"]', '[aria-label="Dye colour"] [role="radio"][aria-checked="true"]', ['Colour #FF7B00', 'Colour #FFEA00']));
    await line('recipe', 'a touch moves the one dial touched', (panel) => slide(p, panel));
    await line('mixer', 'a touch shuts the projector\'s shutter and a second opens it', async (panel) => {
      const b = panel.getByTestId('phone-tab-mixer-bank-projShutterA');
      const says = async () => `${await b.innerText()}/${await b.getAttribute('aria-pressed')}`;
      const s = [await says()];
      for (let i = 0; i < 2; i++) { await touch(p, b); s.push(await says()); }
      return { ok: s[0].endsWith('/false') && s[1].endsWith('/true') && s[2] === s[0], detail: `shutter ${s.join(' → ')}` };
    });

    // Score is the Sequence tab's, and draws a song it has heard through: seed one, and tag it.
    await seedSong(p);
    await p.reload({ waitUntil: 'load' });
    await open();
    await touch(p, p.getByTestId('mode-segmented-sequence'));
    await p.evaluate(({ artist, title }) => window.__tagSong(artist, title), SONG);
    await p.getByTestId('phone-tab-panel-score').getByTestId('score-nudge-later').waitFor({ timeout: 10_000 }).catch(() => {});
    await line('score', 'a touch nudges the song later and Reset takes it back', async (panel) => {
      const reset = panel.getByTestId('score-nudge-reset');
      // `score-section-<n>` is a section on the lane; `score-section-now` is a nudge button, not one.
      const sections = await panel.locator('[data-testid^="score-section-"]')
        .evaluateAll(all => all.filter(e => /^score-section-\d+$/.test(e.dataset.testid)).length);
      const s = [await reset.count()];
      await touch(p, panel.getByTestId('score-nudge-later'));
      s.push(await reset.count());
      // Reset's own words carry the nudge and its sign: later is a plus.
      const says = s[1] ? await reset.innerText() : '';
      await touch(p, reset);
      s.push(await reset.count());
      return { ok: sections === 2 && s.join() === '0,1,0' && says.includes('+'), detail: `${sections} sections, Reset shown ${s.join(' → ')}, reading "${says}"` };
    });
  } finally {
    await own.close();
  }
}
