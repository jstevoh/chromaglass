/**
 * Gadgets UI checks for scripts/phone.mjs (PLAN 61a-6): mounts the real
 * GadgetsList, GadgetAsks and GadgetsStopAll with the built stylesheet in
 * Playwright to verify messages, plain-text escaping, leading-zero codes,
 * long-name truncation, concurrent/lapsing asks, free-tier lock, Stop all
 * and 44 px touch targets on both desk and phone viewports.
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export async function gadgetUiLines({ browser, check, shotsDir }) {
  const entry = `
    import { createRoot } from 'react-dom/client';
    import { createElement as h } from 'react';
    import { devicesControl, putDevices, setDevicesTouch } from './src/lib/devices.ts';
    import { TvAsks } from './src/components/CastNetworkItems.tsx';
    import { GadgetsList, GadgetAsks, GadgetsStopAll } from './src/components/GadgetsList.tsx';
    window.__calls = [];
    let root = null;
    window.__clear = () => { window.__calls = []; };
    window.__render = ({ on, asks, devices, locked = false, touch = false, showList = true, showHeader = true }) => {
      const control = devicesControl({ on, asks, devices }, (m) => window.__calls.push(JSON.stringify(m)));
      if (!root) root = createRoot(document.getElementById('root'));
      root.render(h('div', { style: { padding: touch ? '16px' : '24px', maxWidth: touch ? '100%' : '420px' } },
        showHeader ? h(GadgetsStopAll, { control }) : null,
        h(GadgetAsks, { control, locked, touch }),
        showList ? h('div', { style: { marginTop: touch ? '440px' : '320px' } }, h(GadgetsList, { control, locked, touch })) : null,
      ));
    };
    // The show answering a press at once: the row pressed is gone, and the ones under it have moved up.
    window.__live = (state, part) => {
      const control = devicesControl(state, (m) => {
        window.__calls.push(JSON.stringify(m));
        const without = (rows) => rows.filter((r) => r.id !== m.id);
        window.__live({ on: state.on, asks: m.type === 'device-allow' ? without(state.asks) : state.asks, devices: m.type === 'device-forget' ? without(state.devices) : state.devices }, part);
      });
      if (!root) root = createRoot(document.getElementById('root'));
      root.render(h(part === 'asks' ? GadgetAsks : GadgetsList, { control, locked: false, touch: false }));
    };
    // The column App draws, fed the way useRemote feeds it.
    window.__column = (state, tvAsks, touch) => {
      setDevicesTouch(touch);
      putDevices(state);
      if (!root) root = createRoot(document.getElementById('root'));
      root.render(h(TvAsks, { tv: { asks: tvAsks, count: 0, paired: 0, allow() {}, refuse() {}, forget() {} } }));
    };
    window.__pill = (state, locked, touch) => {
      if (!root) root = createRoot(document.getElementById('root'));
      root.render(h(GadgetsStopAll, { control: devicesControl(state, (m) => window.__calls.push(JSON.stringify(m))), locked, touch }));
    };
  `;
  const built = await build({
    stdin: { contents: entry, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  const js = built.outputFiles[0].text;
  const css = readdirSync('dist/assets').filter((f) => f.endsWith('.css')).map((f) => readFileSync(join('dist/assets', f), 'utf8')).join('\n');
  const html = `<!doctype html><meta name="viewport" content="width=device-width"><style>${css}</style><body style="margin:0;background:#111;color:#fff"><div id="root"></div><script>${js}</script>`;

  const askPlay = { id: 'a1', code: '0421', name: `<b>Stairs</b> ${'W'.repeat(40)}`, wants: 'play', made: { by: '<b>Maker</b>' } };
  const askListen = { id: 'a2', code: '9001', name: 'Quiet Lamp', wants: 'listen' };
  const devices = [
    { id: 'd1', name: '<b>Strip</b> Alpha', mode: 'play', wants: 'play', connected: true, made: { by: '<b>Lab</b>' } },
    { id: 'd2', name: 'Backup Box', mode: 'listen', wants: 'listen', connected: false },
  ];

  // ── Desk viewport (1280×800) ──
  const dCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const dPage = await dCtx.newPage();
  try {
    await dPage.setContent(html);
    await dPage.evaluate((p) => window.__render(p), { on: true, asks: [askPlay, askListen], devices, touch: false });
    await dPage.waitForSelector('[data-testid="gadgets-panel"]');

    const dom = await dPage.evaluate(() => {
      const panel = document.querySelector('[data-testid="gadgets-panel"]');
      const card = document.querySelector('[data-testid="gadget-asks"]');
      const pRect = panel.getBoundingClientRect();
      const firstName = panel.querySelector('[data-testid="gadget-ask-name"]');
      const cs = getComputedStyle(firstName);
      const code = panel.querySelector('[data-testid="gadget-ask-code"]')?.textContent;
      const playBtnsOnListen = panel.querySelector('[data-ask-id="a2"] [data-testid="gadget-allow-play"]');
      const listenBtnOnListen = panel.querySelector('[data-ask-id="a2"] [data-testid="gadget-allow-listen"]');
      const outOfPanel = [...panel.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().right > pRect.right + 1).length;
      return {
        bTags: panel.querySelectorAll('b').length + card.querySelectorAll('b').length,
        aTags: panel.querySelectorAll('a').length + card.querySelectorAll('a').length,
        hasRawName: panel.textContent.includes('<b>Stairs</b>') && card.textContent.includes('<b>Stairs</b>'),
        hasRawMade: panel.textContent.includes('<b>Maker</b>') && panel.textContent.includes('<b>Lab</b>'),
        code,
        askCountPanel: panel.querySelectorAll('[data-testid="gadget-ask"]').length,
        askCountCard: card.querySelectorAll('[data-testid="gadget-ask"]').length,
        listenOnlyOk: !!listenBtnOnListen && !playBtnsOnListen,
        trunc: cs.textOverflow === 'ellipsis' && firstName.scrollWidth > firstName.clientWidth,
        outOfPanel,
        noteText: panel.querySelector('[data-testid="gadgets-resume-note"]')?.textContent ?? '',
        hasHeaderStop: !!document.querySelector('[data-testid="gadgets-header-stop-all"]'),
      };
    });
    check('gadgets (desk): a name and made.by with <b> render as typed text with no HTML or links',
      dom.bTags === 0 && dom.aTags === 0 && dom.hasRawName && dom.hasRawMade, JSON.stringify({ bTags: dom.bTags, aTags: dom.aTags, hasRawName: dom.hasRawName, hasRawMade: dom.hasRawMade }));
    check('gadgets (desk): a code with a leading zero stays "0421" and a listen-only ask offers Listen alone',
      dom.code === '0421' && dom.listenOnlyOk, `code=${dom.code} listenOnly=${dom.listenOnlyOk}`);
    check('gadgets (desk): a long name truncates with an ellipsis without pushing buttons out of the panel',
      dom.trunc && dom.outOfPanel === 0, JSON.stringify({ trunc: dom.trunc, outOfPanel: dom.outOfPanel }));
    check('gadgets (desk): two asks stand at once in both the panel and the top card',
      dom.askCountPanel === 2 && dom.askCountCard === 2, `${dom.askCountPanel}/${dom.askCountCard}`);
    check('gadgets (desk): Stop all has its header button and the line about bringing back paired gadgets',
      dom.hasHeaderStop && /brings back the ones already let in/i.test(dom.noteText), dom.noteText);

    if (shotsDir) await dPage.screenshot({ path: join(shotsDir, 'gadgets-desk.png'), fullPage: true });

    // Press every control and hold exact messages.
    await dPage.evaluate(() => window.__clear());
    await dPage.click('[data-testid="gadget-asks"] [data-ask-id="a1"] [data-testid="gadget-allow-listen"]');
    await dPage.click('[data-testid="gadget-asks"] [data-ask-id="a1"] [data-testid="gadget-allow-play"]');
    await dPage.click('[data-testid="gadgets-panel"] [data-ask-id="a2"] [data-testid="gadget-refuse"]');
    await dPage.click('[data-testid="gadgets-panel"] [data-device-id="d1"] [data-testid="gadget-mode-listen"]');
    await dPage.click('[data-testid="gadgets-panel"] [data-device-id="d2"] [data-testid="gadget-mode-play"]');
    await dPage.click('[data-testid="gadgets-panel"] [data-device-id="d2"] [data-testid="gadget-forget"]');
    await dPage.click('[data-testid="gadgets-panel"] [data-testid="gadgets-stop-all"]');
    await dPage.click('[data-testid="gadgets-header-stop-all"]');
    const calls = await dPage.evaluate(() => window.__calls);
    const want = [
      '{"type":"device-allow","id":"a1","mode":"listen"}',
      '{"type":"device-allow","id":"a1","mode":"play"}',
      '{"type":"device-refuse","id":"a2"}',
      '{"type":"device-mode","id":"d1","mode":"listen"}',
      '{"type":"device-mode","id":"d2","mode":"play"}',
      '{"type":"device-forget","id":"d2"}',
      '{"type":"devices-on","on":false}',
      '{"type":"devices-on","on":false}',
    ];
    check('gadgets (desk): every button press sends its exact relay message', calls.join('|') === want.join('|'), calls.join('|'));

    // One ask lapses while on screen.
    await dPage.evaluate((p) => window.__render(p), { on: true, asks: [askListen], devices, touch: false });
    await dPage.waitForFunction(() => document.querySelectorAll('[data-testid="gadget-asks"] [data-testid="gadget-ask"]').length === 1, null, { timeout: 2000 }).catch(() => {});
    const afterLapse = await dPage.evaluate(() => ({
      panel: document.querySelectorAll('[data-testid="gadgets-panel"] [data-testid="gadget-ask"]').length,
      card: document.querySelectorAll('[data-testid="gadget-asks"] [data-testid="gadget-ask"]').length,
      id: document.querySelector('[data-testid="gadget-asks"] [data-testid="gadget-ask"]')?.getAttribute('data-ask-id'),
    }));
    check('gadgets (desk): an ask that lapses disappears cleanly while the other remains',
      afterLapse.panel === 1 && afterLapse.card === 1 && afterLapse.id === 'a2', JSON.stringify(afterLapse));

    // Free tier lock.
    await dPage.evaluate((p) => { window.__clear(); window.__render(p); }, { on: false, asks: [], devices: [], locked: true, touch: false });
    await dPage.waitForSelector('[data-testid="gadgets-lock-badge"]', { timeout: 2000 }).catch(() => {});
    const sw = await dPage.locator('[data-testid="gadgets-switch"]').isDisabled();
    await dPage.click('[data-testid="gadgets-switch"]', { force: true });
    const lockInfo = await dPage.evaluate(() => ({
      calls: window.__calls.length,
      badge: document.querySelector('[data-testid="gadgets-lock-badge"]')?.textContent ?? '',
      banner: !!document.querySelector('[data-testid="tier-lock-open-gadgets"]'),
      headerStop: !!document.querySelector('[data-testid="gadgets-header-stop-all"]'),
    }));
    check('gadgets (desk): free tier locks the switch behind Home · Pro and sends nothing when pressed',
      sw && lockInfo.calls === 0 && /Home · Pro/.test(lockInfo.badge) && lockInfo.banner && !lockInfo.headerStop,
      JSON.stringify({ sw, ...lockInfo }));

    /*
      A double click lets in one gadget and forgets one gadget. The rows close
      up as the show answers, so before the wait (SETTLE_MS) the second half of
      a double click fell on the next stranger's button and let it in to play
      with its digits never read. The second row is then let in on purpose, so
      a button that never wakes up fails here too.
    */
    const two = [{ ...askPlay, id: 'p1', name: 'One' }, { ...askPlay, id: 'p2', name: 'Two' }];
    const pair = [{ ...devices[0], id: 'q1', name: 'One' }, { ...devices[0], id: 'q2', name: 'Two' }];
    for (const [part, button, type, ids, what] of [
      ['asks', 'gadget-allow-play', 'device-allow', ['p1', 'p2'], 'lets in the gadget that was pressed and not the one that moves up under it'],
      ['list', 'gadget-forget', 'device-forget', ['q1', 'q2'], 'forgets the gadget that was pressed and not the one that moves up under it'],
    ]) {
      await dPage.evaluate(([state, p]) => { window.__clear(); window.__live(state, p); }, [{ on: true, asks: part === 'asks' ? two : [], devices: pair }, part]);
      await dPage.waitForTimeout(700);
      const at = await dPage.locator(`[data-testid="${button}"]`).first().boundingBox();
      await dPage.mouse.dblclick(at.x + at.width / 2, at.y + at.height / 2, { delay: 40 });
      await dPage.waitForTimeout(100);
      const sent = async () => (await dPage.evaluate(() => window.__calls)).map((c) => JSON.parse(c)).filter((m) => m.type === type).map((m) => m.id).join();
      const first = await sent();
      await dPage.locator(`[data-testid="${button}"]`).first().click({ timeout: 3000 }).catch(() => {});
      const then = await sent();
      check(`gadgets (desk): a double click ${what}, which still answers a press of its own`, first === ids[0] && then === ids.join(), `${first} then ${then}`);
    }
  } finally {
    await dCtx.close();
  }

  // ── Phone viewport (390×844) ──
  const pCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const pPage = await pCtx.newPage();
  try {
    await pPage.setContent(html);
    await pPage.evaluate((p) => window.__render(p), { on: true, asks: [askPlay, askListen], devices, touch: true, showHeader: false });
    await pPage.waitForSelector('[data-testid="gadgets-panel"]');
    const pDom = await pPage.evaluate(() => {
      const btns = [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0);
      const small = btns.filter((b) => {
        const r = b.getBoundingClientRect();
        return r.height < 43.5 || r.width < 43.5;
      }).map((b) => `${b.getAttribute('data-testid')}:${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`);
      const over = document.documentElement.scrollWidth - innerWidth;
      const firstName = document.querySelector('[data-testid="gadgets-panel"] [data-testid="gadget-ask-name"]');
      const trunc = getComputedStyle(firstName).textOverflow === 'ellipsis' && firstName.scrollWidth > firstName.clientWidth;
      const cardStop = !!document.querySelector('[data-testid="gadget-asks"] [data-testid="gadgets-stop-all"]');
      return { count: btns.length, small, over, trunc, cardStop };
    });
    check('gadgets (phone): every button is at least 44×44 px with no sideways overflow and long name truncated',
      pDom.count > 0 && pDom.small.length === 0 && pDom.over <= 0 && pDom.trunc && pDom.cardStop, JSON.stringify(pDom));
    if (shotsDir) await pPage.screenshot({ path: join(shotsDir, 'gadgets-phone.png'), fullPage: true });

    /*
      A TV and a gadget asking together: both were fixed to the same place, so
      the gadget's card covered the TV's digits and buttons. Asked of what is
      under the middle of every button, which is what a thumb would meet.
    */
    const tvAsk = { id: 't1', code: '7310' };
    await pPage.evaluate(([s, t]) => window.__column(s, t, true), [{ on: true, asks: [askListen], devices }, [tvAsk]]);
    await pPage.waitForSelector('[data-testid="tv-asks"]');
    const both = await pPage.evaluate(() => {
      const cards = ['gadget-asks', 'tv-asks'].map((id) => document.querySelector(`[data-testid="${id}"]`));
      const btns = cards.flatMap((c) => (c ? [...c.querySelectorAll('button')] : []));
      const covered = btns.filter((b) => { const r = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).length;
      return { cards: cards.filter(Boolean).length, buttons: btns.length, covered };
    });
    check('gadgets (phone): a TV and a gadget asking at once each keep every button in reach, neither card over the other',
      both.cards === 2 && both.buttons >= 5 && both.covered === 0, JSON.stringify(both));

    // Nobody asking: no card over the plate, for as long as gadgets are on.
    await pPage.evaluate((s) => window.__column(s, [], true), { on: true, asks: [], devices });
    await pPage.waitForFunction(() => !document.querySelector('[data-testid="tv-asks"]'), null, { timeout: 2000 }).catch(() => {});
    const idle = await pPage.evaluate(() => ({ column: !!document.querySelector('[data-testid="join-asks"]'), cards: document.querySelectorAll('[data-testid="join-asks"] > *').length }));
    check('gadgets (phone): with gadgets on and nobody asking there is no card over the plate', idle.column && idle.cards === 0, JSON.stringify(idle));

    // The phone's own Stop all, which stays when that card is not there.
    const pill = async (state, locked) => {
      await pPage.evaluate(([s, l]) => { window.__clear(); window.__pill(s, l, true); }, [state, locked]);
      await pPage.waitForTimeout(100);
      return pPage.evaluate(() => { const r = document.querySelector('[data-testid="gadgets-phone-stop-all"]')?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null; });
    };
    const idleDevices = devices.map((d) => ({ ...d, connected: false }));
    const lapsed = await pill({ on: true, asks: [], devices: idleDevices }, true);
    const off = await pill({ on: false, asks: [], devices }, false);
    const lapsedLive = await pill({ on: true, asks: [], devices }, true);
    const live = await pill({ on: true, asks: [], devices }, false);
    await pPage.locator('[data-testid="gadgets-phone-stop-all"]').tap({ timeout: 2000 }).catch(() => {});
    const stopped = (await pPage.evaluate(() => window.__calls)).join('|');
    check('gadgets (phone): Stop all is one press at 44 px or more while gadgets are on, there while any is connected, and gone when they are off or the licence has put them out',
      !!live && live.w >= 44 && live.h >= 44 && !!lapsedLive && !lapsed && !off && stopped === '{"type":"devices-on","on":false}',
      JSON.stringify({ live, lapsedLive, lapsed, off, stopped }));

    // Both of the phone layout's screens carry it: a component nobody mounts passes the line above.
    const mounts = ['PhoneStage', 'PhonePlay'].filter((f) => /<GadgetsStopAll touch\b/.test(readFileSync(`src/components/phone/${f}.tsx`, 'utf8')));
    check('gadgets (phone): the full layout and the Play screen both have it', mounts.length === 2, mounts.join() || 'neither');
  } finally {
    await pCtx.close();
  }
}
