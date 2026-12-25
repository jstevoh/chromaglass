// Ambient TV's caps, read in the native Mac app (PLAN 54n-12).
//
// Part of `npm run macshell`: `ambientInTheApp` is part 3's (a Mac only, under the film
// lock), `ambientCore` is part 2's and runs wherever Node does.
//
// Ambient TV mode (PLAN 23.8) is the show left running on a television in a room
// nobody is performing in: the solver steps 30 times a second instead of 60, the
// plate is drawn at most 60 times a second whatever the screen offers, and the
// governor does not step the grid down to buy back time it no longer needs. `npm run
// desktop` has proved that in the Electron app since 23.8 ("ambient TV: caps solver
// at 30 steps/s, display at 60 Hz, and holds the opening rung"). The native app had a
// line that Ambient picked in its menu reaches the page and ticks (macshell-host.mjs),
// which proves the switch is wired and nothing about what the switch does. Gate A
// (54n-A row 37) wanted the second: the step rate at 30 and the draws under the cap
// with Ambient on, 60 again with it off, read from the page in this app.
//
// How it is read, and why that way:
//
// The measure is desktop.mjs's, step for step, so the two apps answer the same
// question and a difference between their answers is the apps', not the checks'. The
// page is offered 120 frames over one second at 120 Hz through `__chromaglassFrame`
// (plateHost.ts, the same door the display link uses), and the draw gate's own counts
// say how many it drew and how many it turned away. A 60 Hz screen (the Air's) would
// never offer more than 60 of its own, so a cap read only from the screen's ticks
// would pass on a show with no cap at all; 120 offers made by the check are a known
// load whatever screen the Mac has, and the cap must turn away at least 45 of them.
// The display link's own ticks run beside the driven ones, which is why the ceiling
// is 65 and not 60: they are offers too, and the gate holds them under the same cap.
//
// Ambient goes on the way an owner turns it on in this app, the menu bar's item
// (`check-menu-pick`, the same pick the menu's click calls), and off by the same item
// picked again, the way Electron's check clicks the desk's toggle twice. The app's
// own tick is read beside the page's word, as desktop.mjs reads the main process's,
// so a page that went to Ambient with the app still thinking it is off (a menu that
// would then show the wrong tick and send the wrong word to a second window) fails.
//
// Why the floor on what was drawn is 5 and not higher: the floor says only that the
// plate is still drawing, not stalled. desktop.mjs raised its floor once to 20 and
// measured the runner instead of the app (its comment says how); the cap's arithmetic
// itself is counted on a clock the machine cannot touch in `npm run rungs`.
//
// The offers have a third answer, neither drawn nor turned away by the cap: in the
// native app the gate also holds an offer while the GPU has two of the show's frames
// to finish (13-native-1c, src/lib/framesAhead.ts), and counts those apart. The Air
// read 22 drawn and 30 turned away of 120 with 68 unaccounted for (54r-0c-2c), and the
// line could not say where they went. Through the real gate, frames of 40 ms on the
// GPU give 25 drawn, 25 turned away and 70 held, and 45 ms gives 22, 23 and 75: a cap
// at 60 has little left to turn away once the GPU itself holds the show under about 45
// a second. So the count held is printed beside the others. It is printed, not judged:
// the bar of 45 turned away is the owner's to move.
//
// The page answers first whether it ever had a governor: a null step rate is a show
// with no governor, which this app never is, and it fails rather than reads as "not
// 30" with no reason given.

/** What the page runs: Ambient on from the menu, 120 driven offers, Ambient off again. */
export const ambientQuestion = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const app = (name, body = null) => window.webkit.messageHandlers.chromaglass.postMessage({ name, body });
  const out = {};
  try {
    const dbg = () => (window.chromaglassDebug ? window.chromaglassDebug() : null);
    for (let end = performance.now() + 60000; performance.now() < end; await sleep(250)) {
      out.frames0 = (dbg() && dbg().webgpu && dbg().webgpu.frames) || 0;
      if (out.frames0 > 120 && typeof window.chromaglassGovernor === 'function' && window.chromaglassGovernor()) break;
    }
    out.hadGovernor = !!(window.chromaglassGovernor && window.chromaglassGovernor());
    const cast = () => (window.chromaglassCastState ? window.chromaglassCastState() : null);
    const ticked = (menu) => { const find = (items) => { for (const i of items || []) { if (i.id === 'ambient') return i; const k = find(i.children || i.items); if (k) return k; } return null; }; const i = find(menu && menu.items); return i ? i.checked === true : null; };
    out.before = !!(cast() && cast().ambient);

    await app('check-menu-pick', 'ambient');
    for (let end = performance.now() + 3000; performance.now() < end && !(cast() && cast().ambient); await sleep(50)) {}
    // Let the governor take the new rate before the second is counted.
    await sleep(300);
    const g = window.chromaglassGovernor && window.chromaglassGovernor();
    const d0 = dbg(); const gate0 = (d0 && d0.drawGate) || {};
    const sum = (gate, k) => ((gate[k] && gate[k].frame) || 0) + ((gate[k] && gate[k].ask) || 0);
    const framesAt0 = (d0 && d0.frames) || 0; const drawn0 = sum(gate0, 'drawn'); const skipped0 = sum(gate0, 'skipped');
    const held = (gate) => (gate.ahead ? gate.ahead.held : null); const held0 = held(gate0);
    const t0 = performance.now();
    let tick = 1;
    await new Promise((done) => {
      const iv = setInterval(() => {
        const now = performance.now();
        while (t0 + tick * (1000 / 120) <= now && tick <= 120) { window.__chromaglassFrame && window.__chromaglassFrame(t0 + tick * (1000 / 120)); tick++; }
        if (now - t0 >= 1000 || tick > 120) { clearInterval(iv); done(); }
      }, 8);
    });
    const d1 = dbg(); const gate1 = (d1 && d1.drawGate) || {};
    const g1 = window.chromaglassGovernor && window.chromaglassGovernor();
    out.on = {
      ambient: !!(cast() && cast().ambient),
      offered: tick - 1,
      stepRate: g1 ? g1.stepRate : null, rungIndex: g1 ? g1.rungIndex : null, start: g1 ? g1.start : null,
      frames: ((d1 && d1.frames) || 0) - framesAt0, drawn: sum(gate1, 'drawn') - drawn0, skipped: sum(gate1, 'skipped') - skipped0,
      held: held0 === null || held(gate1) === null ? null : held(gate1) - held0,
      menu: ticked(await app('check-menu')),
    };
    out.governorBefore = g ? { stepRate: g.stepRate } : null;

    await app('check-menu-pick', 'ambient');
    for (let end = performance.now() + 3000; performance.now() < end && cast() && cast().ambient; await sleep(50)) {}
    await sleep(300);
    const g2 = window.chromaglassGovernor && window.chromaglassGovernor();
    out.off = { ambient: !!(cast() && cast().ambient), stepRate: g2 ? g2.stepRate : null, menu: ticked(await app('check-menu')) };
  } catch (e) { out.error = String(e && e.stack || e); }
  return JSON.stringify(out);`;

/**
 * The bar, desktop.mjs's own: on, 30 steps a second, the opening rung held, at most 65
 * drawn of 120 offers with at least 45 turned away, at least 5 drawn; off, 60 again.
 * The app's tick must follow the page's word both ways.
 */
export function judgeAmbient(a) {
  if (!a || a.error) return { ok: false, detail: a?.error ?? 'no answer' };
  const on = a.on ?? {};
  const off = a.off ?? {};
  const capped = on.offered >= 110 && on.frames <= 65 && on.drawn <= 65 && on.skipped >= 45 && on.frames >= 5 && on.drawn >= 5;
  const ok = a.hadGovernor === true && a.before === false
    && on.ambient === true && on.menu === true && on.stepRate === 30
    && on.rungIndex !== null && on.start !== null && on.rungIndex >= on.start
    && capped
    && off.ambient === false && off.menu === false && off.stepRate === 60;
  return {
    ok,
    detail: `governor ${a.hadGovernor}, ambient before ${a.before}; on: ambient=${on.ambient}, menu tick=${on.menu}, stepRate=${on.stepRate}, rung=${on.rungIndex}/${on.start}, drawn=${on.drawn} (frames=${on.frames}, turned away ${on.skipped} of ${on.offered} offers at 120 Hz, ${on.held ?? 'not read'} held for the GPU); off: ambient=${off.ambient}, menu tick=${off.menu}, stepRate=${off.stepRate}`,
  };
}

const NAME = 'ambient TV: in the native app, caps the solver at 30 steps/s and the display at 60 Hz, holds the opening rung, and is 60 again when off';

export async function ambientInTheApp({ ask, check }) {
  const got = await ask(ambientQuestion, { offline: true, timeoutMs: 120_000 });
  const a = got?.answer ?? null;
  const v = a ? judgeAmbient(a) : { ok: false, detail: `exit ${got?.code}; the app said: ${got?.said}` };
  check(NAME, v.ok, v.detail);
}

/**
 * The bar's own known answers, where Node runs: desktop.mjs's passing reading passes,
 * and each way the feature could be missing fails. Without it a judge that had lost a
 * term (the menu's tick, the rung) would still read green on the Mac and never say so.
 */
export async function ambientCore({ check }) {
  const good = {
    hadGovernor: true, before: false,
    on: { ambient: true, menu: true, offered: 120, stepRate: 30, rungIndex: 2, start: 2, frames: 60, drawn: 60, skipped: 60 },
    off: { ambient: false, menu: false, stepRate: 60 },
  };
  const bent = (path, value) => {
    const c = structuredClone(good);
    const [k, j] = path.split('.');
    if (j) c[k][j] = value; else c[k] = value;
    return c;
  };
  const wrong = {
    'no governor': bent('hadGovernor', false),
    'never went on': bent('on.ambient', false),
    'the menu kept no tick': bent('on.menu', false),
    'still 60 steps': bent('on.stepRate', 60),
    'stepped the grid down': bent('on.rungIndex', 1),
    'no rung read': bent('on.rungIndex', null),
    'drew every offer': { ...bent('on.drawn', 120), on: { ...good.on, drawn: 120, frames: 120, skipped: 0 } },
    'turned too few away': bent('on.skipped', 30),
    'stalled': { ...good, on: { ...good.on, drawn: 0, frames: 0 } },
    'the check offered too few': bent('on.offered', 40),
    'was on before the pick': bent('before', true),
    'no opening rung read': bent('on.start', null),
    'drew nothing, though its frames ran': bent('on.drawn', 0),
    'ran every frame, though it drew within the cap': bent('on.frames', 120),
    'stayed on': bent('off.ambient', true),
    'the tick stayed': bent('off.menu', true),
    'stayed at 30': bent('off.stepRate', 30),
    'an error': { error: 'boom' },
  };
  const fooled = Object.entries(wrong).filter(([, a]) => judgeAmbient(a).ok).map(([k]) => k);
  check('ambient TV: the native bar passes desktop.mjs\'s passing reading and fails each of 18 readings with a piece missing',
    judgeAmbient(good).ok && fooled.length === 0,
    judgeAmbient(good).ok ? (fooled.length ? `passed: ${fooled.join(', ')}` : `${Object.keys(wrong).length} of ${Object.keys(wrong).length} refused`) : judgeAmbient(good).detail);
  // The Air's reading (54r-0c-2c): still refused, and now it says where the other offers went.
  const air = judgeAmbient({ ...good, on: { ...good.on, frames: 22, drawn: 22, skipped: 30, held: 68 } });
  check('ambient TV: a Mac whose GPU holds the offers is refused as before, and the line says how many it held',
    !air.ok && air.detail.includes('68 held for the GPU'), air.detail.match(/drawn=.*?\)/)?.[0]);
  // And the count itself, asked by the question the app is asked, of a page made here whose gate holds every third offer: a count read under a
  // name the gate does not give comes back null, and the line above would go on printing the number typed into it.
  let ambient = false;
  const gate = { drawn: { frame: 7, ask: 0 }, skipped: { frame: 3, ask: 0 }, ahead: { held: 11 } };
  let frames = 200;
  let offers = 0;
  const page = {
    webkit: { messageHandlers: { chromaglass: { postMessage: async ({ name }) => {
      if (name === 'check-menu-pick') { ambient = !ambient; return null; }
      return { items: [{ id: 'ambient', checked: ambient, on: ambient }] };
    } } } },
    chromaglassDebug: () => structuredClone({ frames, webgpu: { frames }, drawGate: gate }),
    chromaglassGovernor: () => ({ stepRate: ambient ? 30 : 60, rungIndex: 2, start: 2 }),
    chromaglassCastState: () => ({ ambient }),
    __chromaglassFrame: () => {
      const k = offers++ % 3;
      if (k === 0) { gate.drawn.frame++; frames++; } else if (k === 1) gate.skipped.frame++; else gate.ahead.held++;
    },
  };
  const AsyncFunction = (async () => {}).constructor;
  const read = JSON.parse(await new AsyncFunction('window', ambientQuestion)(page));
  check('ambient TV: the question counts the offers the gate held, apart from the ones it turned away',
    !read.error && read.on?.drawn === 40 && read.on?.skipped === 40 && read.on?.held === 40,
    read.error ?? `drawn ${read.on?.drawn}, turned away ${read.on?.skipped}, held ${read.on?.held} of ${read.on?.offered}`);
}
