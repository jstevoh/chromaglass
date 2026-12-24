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
// reports, the mirror let go, the window on the glass. That is a Mac with a cable in it.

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

  const copy = wall([panel, projector({ mirrors: 1 })]);
  check('unknown projector: a mirrored one is named as a copy, "Stop Mirroring" is offered, and no wall is claimed',
    same(titles(copy), ['The projector is showing a copy of this screen', 'Stop Mirroring']) && same(copy.mirrored, [7]) && copy.wall === null
    && item(copy, 'unmirror')?.title === 'Stop Mirroring' && copy.notice?.id === 'mirror' && copy.notice.button === 'Stop Mirroring',
    `${JSON.stringify(titles(copy))}, notice ${JSON.stringify(copy.notice?.title)}`);

  const swapped = wall([projector(), panel], { show: 7 });
  const picked = wall([projector(), panel], { show: 7, pick: 'PANEL' });
  check('unknown projector: with the projector as the main screen the desks are on it, and the swap is offered (never done unasked)',
    swapped.swapped === true && item(swapped, 'swap')?.title === 'Swap the Desks and the Show' && swapped.wall === 1 && swapped.notice === null
    && plain.swapped === false && !item(plain, 'swap') && picked.swapped === true,
    `on the projector ${JSON.stringify(titles(swapped))}; on the laptop ${JSON.stringify(titles(plain))}`);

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
