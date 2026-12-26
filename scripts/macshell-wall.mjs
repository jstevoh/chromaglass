// A projector nobody has met before (PLAN.md 13-native-1i): what the native Mac app does
// with one, on made-up displays. Part of `npm run macshell`'s core, so it runs wherever
// Swift does, CI's Linux job included, and needs no projector.
//
// The owner plays rooms whose projector is seen for the first time on the day of the show,
// so what it is cannot be known, only what it might be. Each display below is one of the
// ways a venue goes wrong, and every line asks the code the app runs (`Screens.swift` for
// where the window goes, `WallScreens.swift` for the Projector menu and the two notices,
// `screens.js` for what the page hears), judged against answers written here by hand.
//
//  - SHAPES. 720p, 4K, 16:10 and 4:3 walls are each filled edge to edge, and a wall that
//    changes its size or its place while the show is on it is filled again. Before 1i the
//    rule looked only at which screen the window was on, so a wall that went from 1080 to
//    4K lines kept a window a quarter of its size.
//  - MIRRORED. macOS hides a mirrored projector from AppKit; the menu says so and offers
//    to stop it, and offers no wall that is not there.
//  - TWO SCREENS. The one picked is the wall, for the app's rule and for the page's own
//    (`pickProjector`, built from src/hooks/useProjector.ts), and with it unplugged both
//    fall back to what they did before, so a pick made at home cannot leave a venue dark.
//  - SLOW. A 4K link at 30 Hz is offered 1080p at 60; a link at 50, one that does not say
//    its rate and one with nothing better are left alone.
//  - THE DESKS ON THE PROJECTOR. Offered the swap, never moved on their own.
//  - WHAT IS SAID UNASKED. Once each; mirroring that ended and came back is said again.
//  - WHAT IS KEPT. The pick is read from show.json on disk, never from what the probe says.
//
// What this cannot see is macOS carrying any of it out: the display modes a real projector
// reports, the mirror let go, the window on the glass. That is a Mac with a cable in it, and
// `npm run macshell -- --projector` there (`projectorInTheApp`, below) presses every item of the
// menu on whatever projector is plugged in. It is asked for by name because it blanks the
// projector several times; it puts the wall back as it found it.

import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ABOVE, LAPTOP, WALL, pageModule, same, screensPage } from './macshell-windows.mjs';

const mode = (width, height, hz, scaled = false) => ({ width, height, hz, scaled });
const M4K30 = mode(3840, 2160, 30), M4K60 = mode(3840, 2160, 60), HD60 = mode(1920, 1080, 60), HD5994 = mode(1920, 1080, 59.94);

/** A cable's end as CoreGraphics lists it, mirrored ones included. */
const panel = { id: 1, key: 'PANEL', label: 'Built-in Retina Display', builtIn: true, mirrors: null, mode: mode(2940, 1912, 120), modes: [] };
const projector = (over = {}) => ({ id: 7, key: 'WALL', label: 'Check Projector', builtIn: false, mirrors: null, mode: HD60, modes: [HD60], ...over });

export async function wallCore({ check, probeSays, scratch, root }) {
  const say = (...args) => {
    const r = probeSays(...args);
    if (r.status !== 0) throw new Error(`cgshell-probe ${args.join(' ').slice(0, 200)}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const place = (displays, on, show, { pick, frame } = {}) => say('place', JSON.stringify(displays), String(on ?? 'none'), String(show ?? 'none'),
    ...(pick ? ['--pick', String(pick)] : []), ...(frame ? ['--frame', JSON.stringify(frame)] : []));
  const wall = (attached, over = {}) => say('wall', JSON.stringify({ attached, show: 1, pick: null, before: [], said: [], ...over }));
  const titles = (w) => w.menu.map((i) => (i.ticked ? `✓ ${i.title}` : i.title));
  const item = (w, act) => w.menu.find((i) => i.act === act);
  /** Every case at once, and only the wrong ones printed. */
  const all = (name, cases) => {
    const wrong = cases.filter(([, got, want]) => !same(got, want));
    check(name, wrong.length === 0, wrong.length ? wrong.map(([n, g, w]) => `${n}: ${JSON.stringify(g)}, wanted ${JSON.stringify(w)}`).join('; ') : `${cases.length} cases`);
  };

  // ── shapes, and a wall that changes under the show ──
  const at = (width, height, x = 1470, y = 0) => ({ ...WALL, frame: { x, y, width, height }, visible: { x, y, width, height } });
  const shapes = [['720p', 1280, 720], ['4K', 3840, 2160], ['16:10', 1920, 1200], ['4:3', 1024, 768]];
  all('unknown projector: a 720p, 4K, 16:10 or 4:3 wall gets the show when it is plugged in, and is left alone once its window fits it',
    shapes.flatMap(([name, w, h]) => {
      const d = at(w, h);
      return [
        [`${name} plugged in`, place([LAPTOP, d], null, 1), { fill: 7 }],
        [`${name} filled`, place([LAPTOP, d], 7, 1, { frame: d.frame }), { stay: true }],
        [`${name} filled, the frame rounded by under a point`, place([LAPTOP, d], 7, 1, { frame: { ...d.frame, y: d.frame.y + 0.5 } }), { stay: true }],
      ];
    }));
  all('unknown projector: a wall that changes its size, its shape or its place under the show is filled again',
    [
      ['1080p to 4K', place([LAPTOP, at(3840, 2160)], 7, 1, { frame: at(1920, 1080).frame }), { fill: 7 }],
      ['4K to 1080p', place([LAPTOP, at(1920, 1080)], 7, 1, { frame: at(3840, 2160).frame }), { fill: 7 }],
      ['16:9 to 4:3', place([LAPTOP, at(1024, 768)], 7, 1, { frame: at(1280, 720).frame }), { fill: 7 }],
      ['moved to the other side of the laptop', place([LAPTOP, at(1920, 1080, -1920)], 7, 1, { frame: at(1920, 1080).frame }), { fill: 7 }],
      ['a small window on the show\'s own screen is the performer\'s', place([LAPTOP], 1, 1, { frame: { x: 10, y: 10, width: 400, height: 300 } }), { stay: true }],
    ]);

  // ── two outside screens ──
  const three = [LAPTOP, WALL, ABOVE];
  all('unknown projector: with two outside screens the one picked is the wall, and with it unplugged the app chooses as it always has',
    [
      ['nothing picked: the first', place(three, null, 1), { fill: 7 }],
      ['the second picked', place(three, null, 1, { pick: 9 }), { fill: 9 }],
      ['the second picked with the show on the first: it moves', place(three, 7, 1, { pick: 9, frame: WALL.frame }), { fill: 9 }],
      ['the show already on the picked one', place(three, 9, 1, { pick: 9, frame: ABOVE.frame }), { stay: true }],
      ['the picked one unplugged', place([LAPTOP, WALL], 9, 1, { pick: 9 }), { fill: 7 }],
      ['the desks\' own screen picked: not a wall', place([LAPTOP, WALL], null, 1, { pick: 1 }), { fill: 7 }],
    ]);

  const { pickProjector } = await pageModule(root, scratch, 'hooks', 'useProjector.ts');
  const told = (displays, ...rest) => say('screens', JSON.stringify(displays), '--current', '1', ...rest);
  let answer = told(three);
  const page = screensPage(probeSays, { answer: (m) => (m.name === 'screens' ? answer : null) });
  if (page.threw) throw page.threw;
  const d = await page.window.getScreenDetails();
  const heard = { changes: 0, sends: 0 };
  d.addEventListener('screenschange', () => heard.changes++);
  d.addEventListener('projectorsend', () => heard.sends++);
  const count = (payload) => {
    const was = { ...heard };
    page.speak(payload);
    return { wall: pickProjector(d)?.id ?? null, changes: heard.changes - was.changes, sends: heard.sends - was.sends };
  };
  const first = pickProjector(d)?.id;
  const small = at(1280, 720, 1470, -124);
  all('unknown projector: the page follows the same pick, hears it as a change of screens, and hears nothing when a wall only changes its resolution',
    [
      ['before any pick', first, 7],
      ['the second picked', count(told(three, '--pick', '9')), { wall: 9, changes: 1, sends: 0 }],
      ['told the same again', count(told(three, '--pick', '9')), { wall: 9, changes: 0, sends: 0 }],
      ['back to Automatic', count(told(three)), { wall: 7, changes: 1, sends: 0 }],
      ['the wall goes to 720p', count(told([LAPTOP, small, ABOVE])), { wall: 7, changes: 0, sends: 0 }],
      ['"Put the Show on the Projector"', count({ ...told([LAPTOP, small, ABOVE]), send: true }), { wall: 7, changes: 0, sends: 1 }],
      ['the laptop\'s panel picked with the desks on the projector', pickProjector({ currentScreen: { id: 7, left: 1470, top: 0 }, screens: [{ id: 7, left: 1470, top: 0, isInternal: false }, { id: 9, left: 0, top: -800, isInternal: false }, { id: 1, left: 0, top: 0, isInternal: true, isWall: true }] })?.id, 1],
    ]);

  // ── the menu ──
  const plain = wall([panel, projector()]);
  const alone = wall([panel]);
  check('unknown projector: the menu names the wall and what it is running at, and says when there is none',
    same(titles(plain), ['Check Projector: 1920 × 1080 at 60 Hz', 'Put the Show on the Projector']) && plain.wall === 7 && plain.notice === null
    && same(titles(alone), ['No projector found']) && alone.wall === null && alone.notice === null,
    `${JSON.stringify(titles(plain))}; alone ${JSON.stringify(titles(alone))}`);
  // A laptop with its lid closed, or a Mac with one monitor: there is an outside screen, so
  // "No projector found" was not true of it. The show has nowhere to go and the line says why.
  const lid = wall([projector()], { show: 7 });
  check('unknown projector: with the projector as the only screen the menu says the controls are on it, not that no projector was found',
    same(titles(lid), ['The controls are on the only screen']) && lid.wall === null && lid.swapped === false && lid.notice === null,
    JSON.stringify(titles(lid)));

  const copy = wall([panel, projector({ mirrors: 1 })]);
  check('unknown projector: a mirrored one is named as a copy, "Stop Mirroring" is offered, and no wall is claimed',
    same(titles(copy), ['The projector is showing a copy of this screen', 'Stop Mirroring']) && same(copy.mirrored, [7]) && copy.wall === null
    && item(copy, 'unmirror')?.title === 'Stop Mirroring' && copy.notice?.id === 'mirror' && copy.notice.button === 'Stop Mirroring',
    `${JSON.stringify(titles(copy))}, notice ${JSON.stringify(copy.notice?.title)}`);
  check('unknown projector: the mirror notice says the room sees everything on this Mac\'s screen, not the controls alone',
    /everything on this Mac's screen/.test(copy.notice?.text ?? '') && /controls/.test(copy.notice?.text ?? ''), JSON.stringify(copy.notice?.text));

  const swapped = wall([projector(), panel], { show: 7 });
  const picked = wall([projector(), panel], { show: 7, pick: 'PANEL' });
  check('unknown projector: with the projector as the main screen the desks are on it, and the swap is offered (never done unasked)',
    swapped.swapped === true && item(swapped, 'swap')?.title === 'Swap the Desks and the Show' && swapped.wall === 1 && swapped.notice === null
    && plain.swapped === false && !item(plain, 'swap') && picked.swapped === true,
    `on the projector ${JSON.stringify(titles(swapped))}; on the laptop ${JSON.stringify(titles(plain))}`);
  // PLAN 13-native-1j. The show's screen is then the laptop's own panel, and the menu used to
  // open on its name and offer to put the show "on the Projector", which put it on the panel.
  // Every line of the menu, in order, for each way the desks can be on an outside screen.
  const beamer = projector({ id: 9, key: 'WALL-2', label: 'Second Projector' });
  const unnamed = [projector({ label: '' }), { ...panel, label: '' }];
  const third = wall([projector(), panel, beamer], { show: 7 }), chosen = wall([projector(), panel, beamer], { show: 7, pick: 'PANEL' });
  const crossed = ['The controls are on the projector', 'Swap the Desks and the Show', 'Check Projector: 1920 × 1080 at 60 Hz', "Put the Show on This Mac's Screen"];
  all('unknown projector: with the desks on the projector the menu says so first, the swap is the next line, and nothing calls the laptop\'s panel the projector',
    [
      ['the projector is the main screen', titles(swapped), crossed],
      ['the panel picked before', titles(picked), [...crossed, 'Choose the Projector Automatically', '✓ Built-in Retina Display']],
      ['a projector with no name', titles(wall(unnamed, { show: 7 })), crossed.map((t) => t.replace('Check Projector', 'Projector'))],
      ['the projector at 4K30: its own rate is said', titles(wall([projector({ mode: M4K30, modes: [M4K30, HD60] }), panel], { show: 7 }))[2], 'Check Projector: 3840 × 2160 at 30 Hz'],
      ['a second projector is free: it is the wall and is named', titles(third).slice(0, 3), ['Second Projector: 1920 × 1080 at 60 Hz', 'Put the Show on the Projector', 'Swap the Desks and the Show']],
      ['a second projector is free but the panel is picked: the show\'s screen is named', titles(chosen).slice(0, 3), ['Built-in Retina Display: 2940 × 1912 at 120 Hz', "Put the Show on This Mac's Screen", 'Swap the Desks and the Show']],
    ]);

  const twins = [panel, projector(), projector({ id: 9, key: 'WALL-2' })];
  const auto = wall(twins), second = wall(twins, { pick: 'WALL-2' }), gone = wall([panel, projector()], { pick: 'WALL-2' });
  check('unknown projector: two of one model are told apart, the pick is ticked, and a pick that is not plugged in reads as Automatic',
    same(titles(auto).slice(-3), ['✓ Choose the Projector Automatically', 'Check Projector', 'Check Projector (2)'])
    && same(titles(second).slice(-3), ['Choose the Projector Automatically', 'Check Projector', '✓ Check Projector (2)']) && second.wall === 9
    && gone.wall === 7 && titles(gone).includes('✓ Choose the Projector Automatically'),
    `${JSON.stringify(titles(second).slice(-3))}, wall ${second.wall}; unplugged wall ${gone.wall}`);

  // ── a slow link ──
  const offers = (now, modes) => item(wall([panel, projector({ mode: now, modes })]), 'mode')?.mode ?? null;
  const thin = [M4K30, mode(3840, 2160, 24), HD60, HD5994, mode(1280, 720, 60), mode(1920, 1080, 120)];
  all('unknown projector: a slow link is offered the largest picture its own shape has at 50 or 60 Hz, and nothing else is touched',
    [
      ['4K at 30, 1080p at 60', offers(M4K30, thin), '1920 × 1080 at 60 Hz'],
      ['4K at 24', offers(mode(3840, 2160, 23.976), thin), '1920 × 1080 at 60 Hz'],
      ['only 59.94', offers(M4K30, [M4K30, HD5994]), '1920 × 1080 at 60 Hz'],
      ['a 50 Hz country', offers(mode(3840, 2160, 25), [mode(1920, 1080, 50)]), '1920 × 1080 at 50 Hz'],
      ['its own shape before more pixels', offers(mode(1600, 1200, 30), [mode(1600, 900, 60), mode(1024, 768, 60)]), '1024 × 768 at 60 Hz'],
      ['nothing bigger than now', offers(mode(1920, 1080, 30), [M4K60, mode(1280, 720, 60)]), '1280 × 720 at 60 Hz'],
      ['nothing faster', offers(M4K30, [M4K30, mode(640, 480, 60)]), null],
      ['at 50 already', offers(mode(1920, 1080, 50), thin), null],
      ['at 48 already', offers(mode(1920, 1080, 48), thin), null],
      ['at 4K60', offers(M4K60, [...thin, M4K60]), null],
      ['a rate it does not say', offers(mode(1920, 1080, 0), thin), null],
    ]);
  const changed = wall([panel, projector({ mode: HD60, modes: thin })], { before: [{ id: 7, mode: M4K30 }] });
  check('unknown projector: after the change the menu offers the way back, and no notice asks again',
    item(changed, 'back')?.title === 'Go Back to 3840 × 2160 at 30 Hz' && !item(changed, 'mode') && changed.notice === null, JSON.stringify(titles(changed)));

  // ── said once ──
  const slow = [panel, projector({ mode: M4K30, modes: thin })];
  const once = wall(slow), again = wall(slow, { said: ['slow WALL'] });
  const both = wall([panel, projector({ mirrors: 1, mode: M4K30, modes: thin })]);
  check('unknown projector: a slow link is said once a launch, a mirror each time it comes back, and the mirror first',
    once.notice?.id === 'slow WALL' && once.notice.button === 'Use 1920 × 1080 at 60 Hz' && /30 frames a second/.test(once.notice.title) && again.notice === null
    && same(again.spent, ['slow WALL']) && both.notice?.id === 'mirror' && wall([panel, projector({ mirrors: 1 })], { said: ['mirror'] }).notice === null
    && same(wall([panel, projector({ mirrors: 1 })], { said: ['mirror'] }).spent, ['mirror']) && same(wall([panel, projector()], { said: ['mirror', 'slow WALL'] }).spent, ['slow WALL']),
    `slow: ${JSON.stringify(once.notice?.title)}, then ${JSON.stringify(again.notice)}; mirrored and slow: ${both.notice?.id}`);

  // The notice says why it is slow, and the two reasons are opposites: a display left at 30 on a
  // cable that carries the same picture at 60, and a cable that has nothing faster at that size.
  const words = (modes) => wall([panel, projector({ mode: M4K30, modes })]).notice;
  const left = words([M4K30, M4K60, HD60]), short = words(thin);
  check('unknown projector: a slow picture is blamed on the cable only when the cable has nothing faster at that size',
    left?.button === 'Use 3840 × 2160 at 60 Hz' && /can go faster at the same size/.test(left.text) && !/does not offer/.test(left.text)
    && short?.button === 'Use 1920 × 1080 at 60 Hz' && /does not offer 3840 × 2160 any faster/.test(short.text) && !/same size/.test(short.text),
    `same size: ${JSON.stringify(left?.text)}; smaller: ${JSON.stringify(short?.text)}`);

  // ── what is kept ──
  const dir = join(scratch, 'wall-pick');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'show.json');
  writeFileSync(file, '{"key":"12345678","projectorByMetal":{"word":true}}', { mode: 0o644 });
  const before = readFileSync(file, 'utf8');
  const asked = say('wallpick', dir), untouched = readFileSync(file, 'utf8') === before;
  say('wallpick', dir, '=WALL-2');
  const kept = JSON.parse(readFileSync(file, 'utf8')), rights = statSync(file).mode & 0o777;
  const next = say('wallpick', dir);
  say('wallpick', dir, 'auto');
  const cleared = JSON.parse(readFileSync(file, 'utf8'));
  writeFileSync(file, '{"key":"12345678","wallScreen":"WALL-2"}');
  const odd = say('wallpick', dir);
  check('unknown projector: the pick is kept in show.json beside every other field, in a file only its owner reads; asking writes nothing and a field of the wrong shape is no pick',
    asked.key === null && untouched && same(kept.wallScreen, { key: 'WALL-2' }) && kept.key === '12345678' && same(kept.projectorByMetal, { word: true }) && rights === 0o600
    && next.key === 'WALL-2' && (cleared.wallScreen?.key ?? null) === null && cleared.key === '12345678' && odd.key === null,
    `on disk ${JSON.stringify(kept.wallScreen)}, mode ${rights.toString(8)}, next launch ${JSON.stringify(next)}, cleared ${JSON.stringify(cleared.wallScreen)}, wrong shape ${JSON.stringify(odd)}`);
}

// ── on a real projector ───────────────────────────────────────────────────────

/** Run inside the show. Each step keeps what the app said after it, so a red line can be read back. */
const wallQuestion = `
  const app = (body = {}) => window.webkit.messageHandlers.chromaglass.postMessage({ name: 'check-projector-menu', body });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = { steps: {}, tried: [] };
  const wall = (s) => s.displays.find((d) => !d.builtIn);
  const covered = (s) => { const w = wall(s); return !!w && w.mirrors === undefined && s.projectors.some((p) => p.covers && p.screen === w.id); };
  /** Ask until it is so, or the time is up; the last answer either way, and how long it took. */
  const until = async (so, ms) => { const from = performance.now(); for (;;) { const s = await app(); s.took = performance.now() - from; if (so(s) || s.took > ms) return s; await sleep(250); } };
  const keep = (name, s) => { out.steps[name] = s; return s; };
  const titled = (s, start) => (s.menu.find((m) => m.enabled && m.title.startsWith(start)) || {}).title;
  let first = null;
  try {
    first = keep('start', await until(covered, 45000));
    if (!wall(first)) return JSON.stringify(out);
    const was = wall(first);
    // A thin link, made where the projector lists one and is not on it already.
    const thin = ['3840 × 2160 at 30 Hz', '1920 × 1080 at 30 Hz'].find((m) => was.modes.includes(m));
    if (!titled(first, 'Use ') && thin) {
      const [width, height, hz] = thin.match(/\\d+/g).map(Number);
      // Drawn as it was found, so only the rate differs; plain where the projector lists no such mode.
      const made = await app({ mode: { width, height, hz, scaled: was.scaled } });
      if (!made.did && was.scaled) await app({ mode: { width, height, hz } });
      await sleep(5000);
    }
    const slow = await app();
    if (titled(slow, 'Use ')) {
      await app({ loud: true });
      const notice = keep('notice', await until((s) => s.sheet, 8000));
      const use = notice.sheet && notice.sheet.buttons.find((b) => b.startsWith('Use '));
      if (use) {
        await app({ answer: use });
        await until((s) => s.sheet && s.sheet.buttons.includes('Go Back'), 8000);
        await sleep(4000);
        keep('changed', await until(covered, 6000));
        // Nobody answers, as in a room whose projector went dark.
        const alone = await until((s) => !s.sheet, 25000);
        await sleep(3000);
        keep('returned', { ...await until(covered, 6000), alone: alone.took });
        await app({ press: titled(await app(), 'Use ') });
        const asked = await until((s) => s.sheet, 8000);
        await app({ answer: asked.sheet && asked.sheet.buttons.find((b) => b.startsWith('Keep ')) });
        await sleep(18000);
        keep('kept', await until(covered, 6000));
        await app({ press: titled(await app(), 'Go Back to ') });
        await sleep(4000);
        keep('back', await until(covered, 6000));
      }
    }
    // What macOS does with a projector it has met in mirroring before.
    await app({ loud: true });
    out.mirrorMade = (await app({ mirror: true })).did;
    keep('mirrored', await until((s) => s.sheet, 12000));
    await app({ answer: 'Stop Mirroring' });
    await sleep(3000);
    keep('unmirrored', await until(covered, 12000));
    // The desks on the wall and the show on the laptop.
    await app({ desksOnWall: true });
    await sleep(2500);
    const crossed = keep('crossed', await app());
    await app({ press: titled(crossed, 'Swap ') });
    await sleep(2500);
    keep('swapped', await until(covered, 8000));
    // Walls of another shape.
    out.shapes = [];
    for (const [width, height] of [[1024, 768], [1280, 800], [1920, 1200], [1280, 720]]) {
      if (!was.modes.some((m) => m.startsWith(width + ' × ' + height + ' ')) || out.shapes.length === 3) continue;
      await app({ mode: { width, height, hz: 60 } });
      await sleep(4000);
      const s = await until((s) => covered(s) && wall(s).width === width, 6000);
      out.shapes.push({ width, height, covered: covered(s), page: s.page, now: wall(s) });
    }
  } catch (e) { out.error = String(e && e.stack || e); }
  // The wall as it was found, whatever happened above.
  if (first && wall(first)) {
    const last = await app();
    if (last.sheet) await app({ answer: last.sheet.buttons[last.sheet.buttons.length - 1] });
    if (last.displays.some((d) => d.mirrors !== undefined)) { await app({ press: 'Stop Mirroring' }); await sleep(4000); }
    const { width, height, hz, scaled } = wall(first);
    out.endDid = (await app({ mode: { width, height, hz, scaled } })).did;
    await sleep(4000);
    keep('end', await until(covered, 8000));
  }
  return JSON.stringify(out);
`;

/** `npm run macshell -- --projector`: the Projector menu pressed on the projector plugged into this Mac. */
export async function projectorInTheApp({ ask, check, note }) {
  const got = await ask(wallQuestion, { offline: true, timeoutMs: 300_000 });
  const a = got.answer, S = a?.steps ?? {};
  const wall = (s) => s?.displays?.find((d) => !d.builtIn);
  const said = (s) => { const w = wall(s); return w ? `${w.width} × ${w.height} at ${Math.round(w.hz)} Hz${w.mirrors === undefined ? '' : ', a copy'}` : 'no projector'; };
  const covered = (s) => { const w = wall(s); return !!w && w.mirrors === undefined && s.projectors.some((p) => p.covers && p.screen === w.id); };
  const line = (s) => s?.menu?.[0]?.title ?? '(no menu)';
  const sheet = (s) => (s?.sheet ? s.sheet.said[0] ?? '(no words)' : 'no sheet');
  /** For a red line: the sheet up and the app's last notes of what it asked macOS for. */
  const noted = (s) => `; ${sheet(s)}; the app noted: ${(s?.events ?? []).join(' | ') || 'nothing'}`;
  check('projector: the app opened and every step ran', !!a && !a.error, a?.error ?? (a ? '' : `exit ${got.code}; the app said: ${got.said}`));
  if (!a) return;
  const start = said(S.start);
  check('projector: one is plugged in, the show fills it by itself, and the menu names it as it is', covered(S.start) && line(S.start) === `${wall(S.start).label || 'Projector'}: ${start}`, `menu: "${line(S.start)}"; macOS: ${start}; filled ${covered(S.start)} after ${Math.round((S.start?.took ?? 0) / 100) / 10} s`);
  if (!wall(S.start)) return;
  note(`the projector lists: ${wall(S.start).modes.join(', ')}`);
  // What the wall's page says it is drawn in, at the start and at the end (the plate may not be up at the start).
  const drawn = (s) => { try { const p = JSON.parse(s.page); return `${JSON.stringify(p.screen)}; the web view says ${JSON.stringify(p.media)}`; } catch { return 'the wall page did not answer'; } };
  note(`the wall is drawn in, at the start: ${drawn(S.start)}`);
  note(`the wall is drawn in, at the end: ${drawn(S.end)}`);
  if (S.notice) {
    const before = said(S.notice), want = S.notice.sheet?.buttons.find((b) => b.startsWith('Use '))?.slice(4);
    check('projector: a slow link is said, with the smoother size on the button', !!want && /frames a second/.test(JSON.stringify(S.notice.sheet?.said)), `${before}: ${JSON.stringify(S.notice.sheet)}`);
    check('projector: the smoother size is taken, the show fills it, and the app asks whether there is a picture', said(S.changed) === want && covered(S.changed) && /showing a picture/.test(JSON.stringify(S.changed?.sheet?.said)), `now ${said(S.changed)}, filled ${covered(S.changed)}, "${sheet(S.changed)}"`);
    const went = said(S.returned) === before && covered(S.returned) && !S.returned.sheet;
    check('projector: with nobody answering it goes back by itself', went, `${said(S.returned)}, filled ${covered(S.returned)}, the sheet left ${Math.round(S.returned?.alone / 1000)} s after it was last seen${went ? '' : noted(S.returned)}`);
    check('projector: kept, it stays past the 15 seconds, and Go Back brings the first size again', said(S.kept) === want && covered(S.kept) && said(S.back) === before && covered(S.back), `kept ${said(S.kept)}; back ${said(S.back)}`);
  } else note('this projector has no slow link to offer, so the change of size was not tried');
  check('projector: mirrored, the app says the room sees the controls', a.mirrorMade === true && wall(S.mirrored)?.mirrors !== undefined && /copy of this screen/.test(line(S.mirrored)) && /copy of this screen/.test(JSON.stringify(S.mirrored?.sheet?.said)), `${said(S.mirrored)}; menu "${line(S.mirrored)}"; ${JSON.stringify(S.mirrored?.sheet ?? null)}`);
  check('projector: Stop Mirroring gives it the show by itself', covered(S.unmirrored), `${said(S.unmirrored)}, filled ${covered(S.unmirrored)} after ${Math.round((S.unmirrored?.took ?? 0) / 100) / 10 + 3} s`);
  // With a second outside screen free the desks are on a monitor and the show on that screen, so
  // the menu rightly opens on its name. Only with nowhere else outside is the desks' screen the wall.
  const spare = S.crossed?.displays?.find((d) => !d.builtIn && d.mirrors === undefined && d.id !== S.crossed.desksOn);
  const opens = !spare ? line(S.crossed) === 'The controls are on the projector' : line(S.crossed).startsWith(`${spare.label || 'Projector'}: `);
  check('projector: with the desks on it the swap is offered, and puts the show back on the wall', S.crossed?.desksOn === wall(S.crossed)?.id && opens && S.crossed.menu.some((m) => m.title === 'Swap the Desks and the Show') && covered(S.swapped) && S.swapped.desksOn !== wall(S.swapped).id, `menu "${line(S.crossed)}"; desks on ${S.crossed?.desksOn} then ${S.swapped?.desksOn}, the wall is ${wall(S.swapped)?.id}, filled ${covered(S.swapped)}`);
  // The picture inside the window: the largest canvas covers the page, and is not a stretched one.
  const picture = (one) => {
    const page = one.page ? JSON.parse(one.page) : null;
    const big = page?.canvases?.sort((x, y) => y.width * y.height - x.width * x.height)[0];
    if (!big) return { ok: false, why: 'no picture' };
    const bars = Math.max(Math.abs(big.x), Math.abs(big.y), Math.abs(big.x + big.width - page.width), Math.abs(big.y + big.height - page.height));
    const stretch = (big.pixels[0] / big.pixels[1]) / (big.width / big.height);
    return { ok: bars <= 1 && Math.abs(stretch - 1) < 0.02, why: `drawn ${big.pixels.join('×')} over ${big.width}×${big.height} of a ${page.width}×${page.height} page` };
  };
  const shapes = (a.shapes ?? []).map((one) => ({ ...one, picture: picture(one) }));
  if (shapes.length) check('projector: walls of other shapes are filled, no bars and no stretch', shapes.every((s) => s.covered && s.now.width === s.width && s.picture.ok), shapes.map((s) => `${s.width}×${s.height}: filled ${s.covered}, ${s.picture.why}`).join('; '));
  else note('this projector lists no 4:3, 16:10 or 720p size');
  // The same pixels, rate and drawing: 3840 × 2160 left plain where it was found at 2x is a desktop of another size.
  const drawing = (s) => (wall(s)?.scaled ? ' drawn at 2x' : '');
  const left = said(S.end) === start && drawing(S.end) === drawing(S.start) && covered(S.end);
  check('projector: left as it was found', left, `found ${start}${drawing(S.start)}, left ${said(S.end)}${drawing(S.end)}${a.endDid === false ? ', the app could not ask for it' : ''}${left ? '' : noted(S.end)}`);
}
