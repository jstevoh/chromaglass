// The native Mac app's displays, projector window, saved files and the plate kept
// drawing while covered (mac/, PLAN.md 13-native-2b): the lines `npm run macshell` adds
// for them. A module beside scripts/macshell.mjs, as macshell-host.mjs is, and run only
// from there, with that script's own `check`, probe and launch.
//
// THE CORE'S PART (`windowsCore`, every machine with Swift, CI included). Each rule is
// asked of the code the app runs, through `cgshell-probe`, and judged here against
// numbers worked out here, not read back from the same code:
//
//  - THE SCREENS. Displays laid out as a Mac lays them out (AppKit counts up from the
//    bottom left of the main screen; a projector beside it, a second one above it)
//    must reach the page in the Window Management API's shape and coordinates (down
//    from the top left of the main screen), the menu bar and Dock out of the free
//    area, the laptop's panel the one marked internal. A window the page opens at a
//    screen's free area lands on that screen, and one placed on no screen on none.
//  - WHERE A PROJECTOR GOES when the screens change, case by case: a wall still there
//    keeps it, a wall unplugged hands it to another wall or parks it on the show's
//    screen (never covering the desks), a parked or never-filled window goes up on the
//    first wall plugged in, a window filling the show's own screen at the performer's
//    ask stays there until a wall comes, and a projector is preferred to another panel.
//  - SAVED FILES. A name the page suggests cannot leave the folder, hide itself or
//    write over a file already there.
//  - THE SHIM ITSELF (Resources/screens.js, as the app injects it) in a stand-in page:
//    `getScreenDetails` answers from the app, the permission reads granted (and only
//    that permission: another goes to the engine's own), the page's own projector rule
//    (`pickProjector`, from src/hooks/useProjector.ts, built as the site builds it)
//    picks the wall from what it was told, a wall unplugged is one `screenschange`
//    with each remaining screen the same object, changed in place, and nothing is
//    installed on another origin or over an engine's own API.
//  - FILLED. The one rule the laptop's chip and the wall's hint read (src/lib/windowFill.ts,
//    13-native-2f), asked of made-up windows on a notched 1470×956 panel: macOS's full
//    screen there stops below the camera (1470×923) and still counts, in the app only; a
//    zoomed window, one dragged to the screen's size and a plain projector do not. Both
//    readers must call it, so the hint can never again keep a height-only copy.
//
// THE APP'S PART (`windowsQuestion`, `judgeWindows`; a Mac, inside part 3's one launch).
// The page's screens against what AppKit says; a projector window opened where the
// page opens one, then filled; a wall plugged in (made up, told to the pages through
// the app's own door) heard by the page, with the app's rule saying it goes there; a
// file handed over saved; and the show's window covered and minimised beside a bare
// web view treated the same way (scripts/desktop.mjs "not throttled", on this app); and
// the rate the show's frames come at on a screen above 60 Hz, focused and in the
// background, beside a bare web view's (13-native-120: WebKit holds a page near 60
// unless told otherwise, FollowDisplay.swift). Then a cast opened the way the laptop
// opens one (a `?cast=true` wall fed by the show): its frame count and picture while the
// show is minimised beside before (13-native-2c, the wall carries on), and the wall
// put in macOS's full screen through the app's own door, its hint reading it as filled
// where before it was a framed window (13-native-2f).

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

/** The same value, whatever order its keys were written in (Swift's JSON sorts them; this file does not). */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
export const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

// A Mac as AppKit reads it: a 1470×956 laptop panel (menu bar 37, no Dock showing), a
// 1920×1080 projector to its right with its top edge level with the panel's (AppKit
// puts its bottom at 956 − 1080 = −124), and a 1280×800 monitor above the panel.
export const LAPTOP = { id: 1, label: 'Built-in Retina Display', frame: { x: 0, y: 0, width: 1470, height: 956 }, visible: { x: 0, y: 0, width: 1470, height: 919 }, scale: 2, builtIn: true };
export const WALL = { id: 7, label: 'Check Projector', frame: { x: 1470, y: -124, width: 1920, height: 1080 }, visible: { x: 1470, y: -124, width: 1920, height: 1080 }, scale: 1, builtIn: false };
export const ABOVE = { id: 9, label: 'Check Monitor', frame: { x: 100, y: 956, width: 1280, height: 800 }, visible: { x: 100, y: 956, width: 1280, height: 763 }, scale: 1, builtIn: false };

/** The page's coordinates of an AppKit rectangle, worked out here: down from the top of the main screen. */
const pageOf = (r, mainHeight) => ({ left: r.x, top: mainHeight - (r.y + r.height), width: r.width, height: r.height });

/** A page module, from the source the site is built from: the projector rule (src/hooks/useProjector.ts), the fill rule (src/lib/windowFill.ts). */
export async function pageModule(root, scratch, ...path) {
  const { build } = await import('esbuild');
  const outfile = join(scratch, `${path.at(-1).replace(/\.ts$/, '')}.mjs`);
  await build({ entryPoints: [join(root, 'src', ...path)], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'silent' });
  return import(pathToFileURL(outfile).href);
}

/** A stand-in page with screens.js run in it, as the app runs it. */
export function screensPage(probeSays, { hostname = 'localhost', answer = () => null, own = {} } = {}) {
  const posted = [];
  const asked = [];
  const window = {
    location: { hostname },
    screen: { width: 1470, height: 956 },
    navigator: { permissions: { query: (d) => { asked.push(d?.name); return Promise.resolve({ name: d?.name, state: 'prompt' }); } } },
    webkit: { messageHandlers: { chromaglass: { postMessage: (m) => { posted.push(m); return Promise.resolve(answer(m)); } } } },
    ...own,
  };
  const context = vm.createContext({ window, Event: class { constructor(type) { this.type = type; } }, setTimeout, Promise, Map, Set, Object, Array, JSON, Error });
  let threw = null;
  try { vm.runInContext(probeSays('screensjs').stdout, context, { filename: 'screens.js (as injected)' }); } catch (err) { threw = err; }
  const speak = (payload) => vm.runInContext(probeSays('emit', 'screens', JSON.stringify(payload), '--door', '__cgNativeScreens').stdout, context);
  return { window, posted, asked, threw, speak };
}

export async function windowsCore({ check, probeSays, root, scratch }) {
  const say = (...args) => { const r = probeSays(...args); try { return JSON.parse(r.stdout); } catch { return null; } };

  // ── the screens ─────────────────────────────────────────────────────────
  const three = [LAPTOP, WALL, ABOVE];
  const told = say('screens', JSON.stringify(three), '--current', '1');
  const H = LAPTOP.frame.height;
  const want = three.map((d) => {
    const whole = pageOf(d.frame, H), free = pageOf(d.visible, H);
    return { id: d.id, left: whole.left, top: whole.top, width: whole.width, height: whole.height, availLeft: free.left, availTop: free.top, availWidth: free.width, availHeight: free.height, isInternal: d.builtIn, isPrimary: d.id === 1 };
  });
  const got = (told?.screens ?? []).map((s) => ({ id: s.id, left: s.left, top: s.top, width: s.width, height: s.height, availLeft: s.availLeft, availTop: s.availTop, availWidth: s.availWidth, availHeight: s.availHeight, isInternal: s.isInternal, isPrimary: s.isPrimary }));
  // The numbers a person reads off System Settings → Displays, for these three: the wall level with the panel's top, the monitor above it.
  const sane = want[1].top === 0 && want[1].left === 1470 && want[2].top === -800 && want[0].availTop === 37;
  check('the screens reach the page in the Window Management API\'s coordinates: down from the main screen\'s top left, menu bar out of the free area, the panel internal',
    sane && same(got, want) && told?.current === 1 && told?.screens?.[0]?.devicePixelRatio === 2 && told?.screens?.[1]?.label === 'Check Projector',
    `got ${JSON.stringify(got.map((s) => `${s.id}@${s.left},${s.top} free ${s.availLeft},${s.availTop} ${s.availWidth}×${s.availHeight}${s.isInternal ? ' internal' : ''}`))}`);
  const lands = (x, y, w, h) => say('opens', JSON.stringify(three), x, y, w, h)?.display ?? null;
  const landed = [lands(1470, 0, 1920, 1080), lands(0, 37, 1470, 919), lands(100, -800, 1280, 763), lands(5000, 5000, 100, 100)];
  const frameOnWall = say('opens', JSON.stringify(three), 1470, 0, 1920, 1080)?.frame;
  check('a window the page opens at a screen\'s free area lands on that screen, in AppKit\'s coordinates; one placed on no screen, on none',
    same(landed, [7, 1, 9, null]) && same(frameOnWall, WALL.frame), `landed on ${JSON.stringify(landed)}, the wall's window at ${JSON.stringify(frameOnWall)}`);

  // ── where a projector goes ──────────────────────────────────────────────
  const place = (displays, on, show) => say('place', JSON.stringify(displays), on ?? 'none', show ?? 'none');
  const SECOND_PANEL = { ...ABOVE, id: 11, label: 'Another Laptop Panel', builtIn: true };
  const cases = [
    ['a wall still there keeps its window', place([LAPTOP, WALL], 7, 1), { stay: true }],
    ['a wall unplugged with another there: the window goes to the other', place([LAPTOP, ABOVE], 7, 1), { fill: 9 }],
    ['a wall unplugged with none left: parked on the show\'s screen, not covering it', place([LAPTOP], 7, 1), { park: { x: 1470 - 490 - 24, y: 24, width: 490, height: 276 } }],
    ['a parked window, a wall plugged in: up on the wall', place([LAPTOP, WALL], null, 1), { fill: 7 }],
    ['a plain window, still no wall: left alone', place([LAPTOP], null, 1), { stay: true }],
    ['filling the show\'s screen at the performer\'s ask: stays', place([LAPTOP], 1, 1), { stay: true }],
    ['filling the show\'s screen, then a wall plugged in: to the wall', place([LAPTOP, WALL], 1, 1), { fill: 7 }],
    ['a projector preferred to another built-in panel', place([LAPTOP, SECOND_PANEL, WALL], null, 1), { fill: 7 }],
    ['the show on the monitor: the laptop\'s panel is a wall only when nothing else is', place([LAPTOP, ABOVE], null, 9), { fill: 1 }],
  ];
  const wrong = cases.filter(([, g, w]) => !same(g, w));
  check('where a projector window goes when the screens change, case by case (the core\'s rule)', wrong.length === 0,
    wrong.length ? wrong.map(([name, g, w]) => `${name}: ${JSON.stringify(g)}, wanted ${JSON.stringify(w)}`).join('; ') : `${cases.length} cases`);

  // ── a check keeps off the projector ─────────────────────────────────────
  // WallPermit (PLAN 13-native-1i): with a projector plugged in, every check, film and soak
  // drew on it. Who may is asked launch by launch, then the marked displays are put through
  // the same rules a wall is chosen by, with the projector as the second screen and as the main one.
  const permit = (displays, value, ...argv) => say('wallpermit', JSON.stringify(displays), value, ...argv);
  const who = [
    ['a show opened from the Dock', permit(three, 'unset'), { allowed: true, off: [] }],
    ['a check', permit(three, 'unset', '--check-eval', 'q.js'), { allowed: false, off: [7, 9] }],
    ['a plate measured outside the page', permit(three, 'unset', '--dawn-plate', '512'), { allowed: false, off: [7, 9] }],
    ['a projector trial that asks', permit(three, '1', '--check-eval', 'q.js'), { allowed: true, off: [] }],
    ['the packed app, tried', permit(three, '0'), { allowed: false, off: [7, 9] }],
    ['a value nobody defined', permit(three, 'yes', '--check-eval', 'q.js'), { allowed: false, off: [7, 9] }],
    ['a check on a Mac with no panel of its own', permit([WALL], 'unset', '--check-eval', 'q.js'), { allowed: false, off: [] }],
  ];
  const astray = who.filter(([, g, w]) => !g || g.allowed !== w.allowed || !same(g.off, w.off));
  check('a check, a film or a soak keeps off every outside screen unless it asks (CHROMAGLASS_WALL=1); a show does not change', astray.length === 0,
    astray.length ? astray.map(([name, g, w]) => `${name}: ${JSON.stringify(g)}, wanted ${JSON.stringify(w)}`).join('; ') : `${who.length} launches`);
  // 13-native-1k: a mirrored projector shows whatever the laptop shows, and AppKit lists no
  // screen for it to keep off. The app cannot stop that, so a launch that may not use the wall
  // says it is on one, in its log. A show is told by the Projector menu's notice instead.
  const listed = (id, builtIn, mirrors) => ({ id, builtIn, label: builtIn ? 'Panel' : 'Check Projector', mode: { width: 1920, height: 1080, hz: 60 }, ...(mirrors ? { mirrors } : {}) });
  const copies = (attached, value, ...argv) => { const s = say('wallcopy', JSON.stringify(attached), value, ...argv); return s ? s.warning : 'no answer'; };
  const mirrored = [listed(1, true), listed(7, false, 1)], probed = ['--check-eval', 'q.js'];
  const warned = [
    ['a check, the projector mirrored', copies(mirrored, 'unset', ...probed)],
    ['the packed app, tried', copies(mirrored, '0')],
    ['no panel, two outside screens the same', copies([listed(7, false), listed(9, false, 7)], 'unset', ...probed)],
    ['the panel is the copy, the projector the main one', copies([listed(7, false), listed(1, true, 7)], 'unset', ...probed)],
  ];
  const silent = [
    ['a check, the projector a screen of its own', copies([listed(1, true), listed(7, false)], 'unset', ...probed)],
    ['a check, no projector', copies([listed(1, true)], 'unset', ...probed)],
    // The panel is in neither side of that mirror, and the check keeps to the panel.
    ['a check, two projectors copying each other', copies([listed(1, true), listed(7, false), listed(9, false, 7)], 'unset', ...probed)],
    ['a show, the projector mirrored', copies(mirrored, 'unset')],
    ['a trial that asked for the wall', copies(mirrored, '1', ...probed)],
  ];
  const mute = warned.filter(([, g]) => !/on the projector too/.test(g ?? '') || !/Stop Mirroring/.test(g ?? '')), loud = silent.filter(([, g]) => g !== null);
  check('a check that macOS copies onto the projector says so, and how to stop it; a launch with nothing to warn of says nothing', !mute.length && !loud.length,
    mute.length || loud.length ? [...mute, ...loud].map(([name, g]) => `${name}: ${JSON.stringify(g)}`).join('; ') : `"${warned[0][1]}"`);
  const kept = [LAPTOP, { ...WALL, off: true }];
  // The projector as the main screen, the panel to its left: the panel's place still counts from the projector's top.
  const wallMain = { ...WALL, off: true, frame: { x: 0, y: 0, width: 1920, height: 1080 } };
  const panelLeft = { ...LAPTOP, frame: { x: -1470, y: 124, width: 1470, height: 956 }, visible: { x: -1470, y: 124, width: 1470, height: 919 } };
  const swapped = [wallMain, panelLeft];
  const toldKept = say('screens', JSON.stringify(kept), '--current', '1'), toldSwapped = say('screens', JSON.stringify(swapped), '--current', '1');
  const keptOff = [
    ['the page is told of the panel alone', toldKept?.screens?.map((s) => s.id), [1]],
    ['a window placed where the projector is lands on no screen', say('opens', JSON.stringify(kept), 1470, 0, 1920, 1080)?.display ?? null, null],
    ['a projector window stays plain, on the panel', place(kept, null, 1), { stay: true }],
    ['the projector plugged in under an open window: not taken', place(kept, 1, 1), { stay: true }],
    ['a window already on it comes off', !!place(kept, 7, 1)?.park, true],
    ['the projector as the main screen: the panel alone, at its true place', toldSwapped?.screens?.map((s) => [s.id, s.left, s.top]), [[1, -1470, 0]]],
    ['the projector as the main screen: still never the wall', place(swapped, null, 1), { stay: true }],
  ];
  const strayed = keptOff.filter(([, g, w]) => !same(g, w));
  check('a screen a check may not use is never told to the page nor covered, second screen or main', strayed.length === 0,
    strayed.length ? strayed.map(([name, g, w]) => `${name}: ${JSON.stringify(g)}, wanted ${JSON.stringify(w)}`).join('; ') : `${keptOff.length} cases`);

  // ── saved files ─────────────────────────────────────────────────────────
  const folder = join(scratch, 'saved');
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'take.webm'), 'x');
  writeFileSync(join(folder, 'take 2.webm'), 'x');
  const saveAs = (name) => probeSays('save', folder, name).stdout.trim();
  const names = {
    traversal: saveAs('../../etc/passwd'), hidden: saveAs('.zshrc'), numbered: saveAs('take.webm'), plain: saveAs('preset.json'),
    empty: saveAs('...'), colon: saveAs('a:b\nc.txt'), long: saveAs(`${'x'.repeat(400)}.json`),
  };
  const inside = Object.values(names).every((p) => p.startsWith(`${folder}/`) && !p.slice(folder.length + 1).includes('/'));
  check('a file the page hands over is saved inside the folder, never hidden, never over a file already there',
    inside && names.traversal.endsWith('/passwd') && names.hidden.endsWith('/zshrc') && names.numbered.endsWith('/take 3.webm') && names.plain.endsWith('/preset.json')
    && names.empty.endsWith('/ChromaGlass download') && names.colon.endsWith('/abc.txt') && names.long.endsWith('.json') && names.long.length - folder.length < 210,
    JSON.stringify(Object.fromEntries(Object.entries(names).map(([k, p]) => [k, p.slice(folder.length + 1).slice(0, 40)]))));

  // ── the shim, in a stand-in page ────────────────────────────────────────
  const real = say('screens', JSON.stringify([LAPTOP, WALL]), '--current', '1');
  const page = screensPage(probeSays, { answer: (m) => (m.name === 'screens' ? real : null) });
  const w = page.window;
  const d = page.threw ? null : await w.getScreenDetails().catch((e) => ({ error: String(e) }));
  const again = d && !d.error ? await w.getScreenDetails() : null;
  const perm = await w.navigator.permissions.query({ name: 'window-management' }).then((p) => p.state);
  const old = await w.navigator.permissions.query({ name: 'window-placement' }).then((p) => p.state);
  const other = await w.navigator.permissions.query({ name: 'microphone' }).then((p) => p.state);
  const { pickProjector } = await pageModule(root, scratch, 'hooks', 'useProjector.ts');
  const picked = d && !d.error ? pickProjector(d) : null;
  check('the page has getScreenDetails in this web engine: the app\'s screens, asked once, one object for every ask, the permission granted (that one only)',
    !page.threw && !!d && !d.error && again === d && d.screens.length === 2 && d.currentScreen?.id === 1 && page.posted.filter((m) => m.name === 'screens').length === 1
    && perm === 'granted' && old === 'granted' && other === 'prompt' && same(page.asked, ['microphone']) && w.screen.isExtended === true,
    page.threw ? String(page.threw) : `${d?.error ?? `${d?.screens.length} screens, current ${d?.currentScreen?.id}`}; permission ${perm}/${old}, microphone went to the engine as ${other}`);
  check('the page\'s own rule (useProjector\'s pickProjector) picks the wall from what it is told', picked?.id === 7 && picked?.availWidth === 1920, JSON.stringify(picked && { id: picked.id, label: picked.label }));

  let changes = 0, current = 0, laptopChanged = 0;
  d?.addEventListener?.('screenschange', () => changes++);
  if (d) d.oncurrentscreenchange = () => current++;
  const laptopBefore = d?.screens?.[0];
  laptopBefore?.addEventListener?.('change', () => laptopChanged++);
  // The wall unplugged, and the Dock shown on the panel in the same moment.
  page.speak(say('screens', JSON.stringify([{ ...LAPTOP, visible: { x: 0, y: 70, width: 1470, height: 849 } }]), '--current', '1'));
  const afterOne = d ? { n: d.screens.length, same: d.screens[0] === laptopBefore, h: d.screens[0]?.availHeight, wall: pickProjector(d) } : null;
  page.speak(real);
  const afterTwo = d ? { n: d.screens.length, wall: pickProjector(d)?.id ?? null } : null;
  check('a wall unplugged is one screenschange, the panel the same object changed in place (and, being current, a currentscreenchange); plugged back, the page\'s rule finds it again',
    changes === 2 && laptopChanged === 2 && current === 2 && afterOne?.n === 1 && afterOne.same && afterOne.h === 849 && afterOne.wall === null && afterTwo?.n === 2 && afterTwo.wall === 7,
    `${changes} screenschange, ${laptopChanged} change on the panel, ${current} currentscreenchange; unplugged ${JSON.stringify(afterOne && { ...afterOne, wall: afterOne.wall?.id ?? null })}; back ${JSON.stringify(afterTwo)}`);

  const elsewhere = screensPage(probeSays, { hostname: 'example.com', answer: () => real });
  const ownApi = () => 'the engine\'s';
  const engine = screensPage(probeSays, { answer: () => real, own: { getScreenDetails: ownApi } });
  let replaced = 'no';
  try { vm.runInContext('window.__cgNativeScreens = () => {}', vm.createContext({ window: w })); replaced = typeof w.__cgNativeScreens === 'function' && w.__cgNativeScreens.toString().includes('take') ? 'no' : 'yes'; } catch { replaced = 'no'; }
  check('nothing is installed on another origin or over an engine\'s own getScreenDetails, and the app\'s door cannot be replaced by the page',
    typeof elsewhere.window.getScreenDetails === 'undefined' && engine.window.getScreenDetails === ownApi && replaced === 'no',
    `another origin: ${typeof elsewhere.window.getScreenDetails}; an engine's own kept: ${engine.window.getScreenDetails === ownApi}; replaced: ${replaced}`);

  // ── filled, as the laptop's chip and the wall's hint read it (13-native-2f) ──
  // The one rule both read (src/lib/windowFill.ts), built as the site builds it, judged on
  // windows made up here from the Air's own numbers (2026-11-29 and 12-05): a 1470×956 panel,
  // the menu bar 37 high, macOS's full screen stopping 33 short below the camera, and a title
  // bar 28 high. Each case is the answer a person at that window would give, worked out here.
  const { fillsScreen } = await pageModule(root, scratch, 'lib', 'windowFill.ts');
  const win = (app, inner, outer, extra = {}) => ({ fullscreen: false, app, innerWidth: inner[0], innerHeight: inner[1], outerWidth: outer[0], outerHeight: outer[1], screenWidth: 1470, screenHeight: 956, ...extra });
  const fills = [
    ['the notched laptop\'s full screen, in the app: no frame, the panel\'s width, short by the strip beside the camera', win(true, [1470, 923], [1470, 923]), true],
    ['the same window in a browser, where the green button keeps the bar', win(false, [1470, 923], [1470, 923]), false],
    ['a window zoomed to the screen: the menu bar above it and its own title bar', win(true, [1470, 891], [1470, 919]), false],
    ['a window dragged to the screen\'s whole size: its title bar inside it', win(true, [1470, 928], [1470, 956]), false],
    ['a borderless window over the whole screen (the app\'s fill on a wall)', win(true, [1470, 956], [1470, 956]), true],
    ['a window without a frame but short of the screen\'s width (Xvfb, no window manager)', win(true, [1200, 923], [1200, 923]), false],
    ['the page\'s own full screen, in a browser', win(false, [1470, 956], [1470, 956], { fullscreen: true }), true],
    ['a plain projector window, the size it was opened at', win(true, [800, 422], [800, 450]), false],
    ['a window framed at its sides only, the panel\'s width inside, short of its height', win(true, [1470, 923], [1490, 923]), false],
  ];
  const misread = fills.filter(([, m, want]) => fillsScreen(m) !== want);
  // And both readers go through it: the wall's hint once kept a copy of its own, without the
  // notch, under a comment saying it was the same rule (the bug 13-native-2f found).
  // So each reader is read without its comments (a call left in a comment over a copy would
  // match), must import the rule from src/lib/windowFill and call it, and must not declare a
  // windowFills of its own beside the import.
  const bare = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const readsRule = (code) => /import\s*\{[^}]*\bwindowFills\b[^}]*\}\s*from\s*'\.\.\/lib\/windowFill'/.test(code)
    && /\bwindowFills\(\w+, isDesktopApp\(\)\)/.test(code)
    && !/\b(?:const|let|var|function)\s+windowFills\b/.test(code);
  const readers = [['hooks', 'useCastSession.ts'], ['components', 'CastDisplay.tsx']]
    .filter((f) => !readsRule(bare(readFileSync(join(root, 'src', ...f), 'utf8')))).map((f) => f[1]);
  check('filled, as the laptop\'s chip and the wall\'s hint both read it: a notched laptop\'s full screen counts, a framed window does not (windowFill.ts, 13-native-2f)',
    misread.length === 0 && readers.length === 0,
    [misread.length ? misread.map(([name, , want]) => `${name}: read ${!want}, wanted ${want}`).join('; ') : `${fills.length} cases`,
      readers.length ? `not reading windowFills: ${readers.join(', ')}` : 'the chip and the hint both read windowFills'].join('; '));
}

// ── the app's part ────────────────────────────────────────────────────────────

/** Run inside the show, after the host's questions; adds `out.windows`. `out`, `native`, `wire` and `sleep` are part 3's. */
export const windowsQuestion = `
    {
      const w = out.windows = {};
      const app = (name, body = null) => wire.postMessage({ name, body });
      const frames = () => new Promise((done) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(() => done({ fps: n / 2, took: performance.now() - t0, vis: document.visibilityState }), 2000); });
      const shape = (s) => s && { id: s.id, left: s.left, top: s.top, width: s.width, height: s.height, availLeft: s.availLeft, availTop: s.availTop, availWidth: s.availWidth, availHeight: s.availHeight, isPrimary: s.isPrimary, isInternal: s.isInternal };
      try {
        w.kind = typeof window.getScreenDetails;
        w.perm = await navigator.permissions.query({ name: 'window-management' }).then((p) => p.state, (e) => 'threw ' + e.name);
        const d = await window.getScreenDetails();
        w.page = { screens: d.screens.map(shape), current: d.currentScreen && d.currentScreen.id };
        w.engine = { width: screen.width, height: screen.height };
        w.before = await app('check-windows');
        w.menu = await app('check-projector-menu');

        // A projector opened where the page opens one when the wall is this screen.
        const cur = d.currentScreen;
        const child = window.open(location.origin + '/remote-info.json', 'cg-check-projector', 'popup,left=' + cur.availLeft + ',top=' + cur.availTop + ',width=800,height=450');
        await sleep(800);
        w.opened = await app('check-windows');
        w.fill = await native.fillProjector();
        await sleep(2000);
        w.filled = await app('check-windows');

        // A wall plugged in, made up, told to the pages through the app's own door.
        let changes = 0;
        d.addEventListener('screenschange', () => changes++);
        const raw = w.before.displays;
        const right = Math.max(...raw.map((s) => s.frame.x + s.frame.width));
        const fake = [...raw, { id: 4242, label: 'Check Wall', frame: { x: right, y: 0, width: 1920, height: 1080 }, visible: { x: right, y: 0, width: 1920, height: 1080 }, scale: 1, builtIn: false }];
        w.plan = await app('check-screens-push', fake);
        await sleep(400);
        w.pushed = { changes, n: d.screens.length, wall: (d.screens.find((s) => s.isInternal === false && s.id !== d.currentScreen.id) || {}).label || null };
        // The page is in the app's default projector mode (auto): it sends the show to a wall the moment one
        // is there, so a window of its own is opened for the made-up one (measured on the owner's Air,
        // 2026-11-29, the third run: the "made" after the push). Waited for, so the line below can say it.
        const until = performance.now() + 3000;
        for (;;) { w.afterPush = await app('check-windows'); if (w.afterPush.projectors.length > 1 || performance.now() > until) break; await sleep(150); }
        await app('check-screens-real');
        await sleep(400);
        w.back = { changes, n: d.screens.length };
        if (child) child.close();
        await sleep(2000);
        w.closed = await app('check-windows');
        // The page's own projector (the one auto mode opened), closed by the app, as quitting closes it.
        w.cleared = await app('check-close-projectors');
        await sleep(2500);
        w.empty = await app('check-windows');

        // A file handed over, as the page hands over a take: a blob, a link, a click.
        const text = 'chromaglass check ' + Math.random().toString(36).slice(2);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
        link.download = '../macshell check.txt';
        document.body.appendChild(link); link.click(); link.remove();
        const end = performance.now() + 8000;
        for (;;) { w.saved = await app('check-saved'); if ((w.saved && w.saved.length) || performance.now() > end) break; await sleep(200); }
        w.savedBytes = new TextEncoder().encode(text).length;

        // The rate (13-native-120): the show's own frames focused and with the app in the
        // background, then a bare web view's (the engine's defaults) on the same screen.
        w.rate = {};
        for (const focus of [true, false]) {
          const said = await app('check-rate', { focus });
          w.rate[focus ? 'focused' : 'background'] = { ...said, show: await frames() };
        }
        await app('check-rate', { focus: true });
        const bare = await app('check-control', 'plain');
        w.rate.control = bare ? JSON.parse(bare) : null;

        // Not throttled: the show covered and minimised, beside a bare web view.
        w.control = {}; w.show = {};
        for (const how of ['covered', 'minimised']) {
          const c = await app('check-control', how);
          w.control[how] = c ? JSON.parse(c) : null;
          await app('check-hide', { how, on: true });
          await sleep(1500);
          w.show[how] = await frames();
          await app('check-hide', { how, on: false });
          await sleep(1000);
        }

        // A minimised show with a cast open (13-native-2c, Gate A row 3): the real wall page,
        // opened as the show opens one, must carry on while the show is minimised, its own
        // frames asking the show for each of the plate's (CastDisplay's \`__chromaglassFrame\`
        // ask). Every wait below runs on the wall's timers, not the show's: a minimised page's
        // own may stall, and the wall's are the clock this line is about.
        const wall = window.open(location.origin + location.pathname + '?cast=true&debug', 'cg-check-wall', 'popup,width=480,height=270');
        const wallWait = (ms) => new Promise((done) => { try { wall.setTimeout(done, ms); } catch { setTimeout(done, ms); } });
        const report = () => { try { return wall.chromaglassCast ? wall.chromaglassCast() : null; } catch (e) { return { threw: String(e) }; } };
        // The wall's picture, 16×16, read here: the same origin, so nothing is tainted.
        const tiny = document.createElement('canvas'); tiny.width = 16; tiny.height = 16;
        const tctx = tiny.getContext('2d', { willReadFrequently: true });
        const picture = () => { try { const c = wall.document.querySelector('#stage-canvas'); if (!c || !c.width) return null; tctx.drawImage(c, 0, 0, 16, 16); return Array.from(tctx.getImageData(0, 0, 16, 16).data); } catch { return null; } };
        const moved = (a, b) => { if (!a || !b) return null; let d = 0; for (let i = 0; i < a.length; i++) if ((i & 3) !== 3) d += Math.abs(a[i] - b[i]); return d / (16 * 16 * 3); };
        const lit = (a) => { if (!a) return null; let d = 0; for (let i = 0; i < a.length; i++) if ((i & 3) !== 3) d += a[i]; return d / (16 * 16 * 3); };
        // The show's own frames, counted beside the wall's: the line must know the show really was
        // minimised (its page hidden, or its frames stopped), or a minimise that did nothing would
        // pass with the show drawing the wall on its own clock.
        let showFrames = 0, counting = true;
        const tick = () => { if (!counting) return; showFrames++; requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        const span = async (ms) => { const r0 = report(), p0 = picture(), f0 = showFrames, t0 = performance.now(); await wallWait(ms); const r1 = report(), p1 = picture(); return { paints: (r1 && r0) ? r1.paints - r0.paints : null, moved: moved(p0, p1), lit: lit(p1), ms: performance.now() - t0, linked: r1 ? r1.linked : null, showFrames: showFrames - f0, vis: document.visibilityState }; };
        w.wall = { opened: !!wall };
        const wallUp = performance.now() + 8000;
        while (performance.now() < wallUp && !((report() || {}).paints > 0)) await sleep(200);
        w.wall.up = report();
        w.wall.shell = (() => { try { return wall.__CHROMAGLASS_NATIVE__ ? wall.__CHROMAGLASS_NATIVE__.shell : null; } catch { return 'unreadable'; } })();
        w.wall.seen = await span(2000);
        await app('check-hide', { how: 'minimised', on: true });
        await wallWait(1500);
        w.wall.minimised = await span(3000);
        counting = false;
        await app('check-hide', { how: 'minimised', on: false });
        await sleep(1000);

        // "Make it full screen" on the wall itself (13-native-2f, Gate A row 21): with one screen the
        // app puts the wall in macOS's full screen, which on a notched laptop stops below the camera.
        // The wall's click hint must read that as filled. Its plain window's frame is read first: the
        // rule tells a title bar by outer size against inner, so a plain window must show one here, or
        // the filled reading below would prove nothing.
        const sizes = () => { try { return { inner: [wall.innerWidth, wall.innerHeight], outer: [wall.outerWidth, wall.outerHeight], screen: [wall.screen.width, wall.screen.height] }; } catch { return null; } };
        w.wall.plain = { sizes: sizes(), filled: (report() || {}).filled };
        w.wall.fill = await native.fillProjector();
        const fillBy = performance.now() + 5000;
        for (;;) { await sleep(250); if ((report() || {}).filled === true || performance.now() > fillBy) break; }
        await sleep(500);   // the full-screen move settles: read the frame it ends at, not one on the way
        w.wall.full = { sizes: sizes(), filled: (report() || {}).filled, windows: await app('check-windows') };
        await app('check-close-projectors');
        await sleep(2500);
        w.wall.after = await app('check-windows');
      } catch (e) { w.error = String(e && e.stack || e); }
    }
`;

export function judgeWindows(answer, { check, note }) {
  const w = answer.windows;
  check('the app answered for its screens, its projector, a saved file and a covered window', !!w && !w.error, w?.error ?? (w ? '' : 'no answer'));
  if (!w || w.error) return;
  const raw = w.before?.displays ?? [];
  const H = raw[0]?.frame.height ?? 0;
  const want = raw.map((s) => {
    const whole = pageOf(s.frame, H), free = pageOf(s.visible, H);
    return { id: s.id, left: whole.left, top: whole.top, width: whole.width, height: whole.height, availLeft: free.left, availTop: free.top, availWidth: free.width, availHeight: free.height, isPrimary: s.id === raw[0].id, isInternal: s.builtIn };
  });
  check('the page sees this Mac\'s screens as AppKit reads them, its own window\'s as current, with the permission granted',
    w.kind === 'function' && w.perm === 'granted' && raw.length >= 1 && same(w.page?.screens, want) && w.page?.current === w.before?.show,
    `${raw.length} screen(s): ${raw.map((s) => `${s.label} ${s.frame.width}×${s.frame.height}${s.builtIn ? ' built in' : ''}`).join(', ')}; current ${w.page?.current}, show on ${w.before?.show}`);
  const cur = w.page.screens.find((s) => s.id === w.page.current);
  // useCastSession's readWindowFullscreen and CastDisplay compare a window with `screen.width`, the engine's own number: it must be the one this app says.
  check('the engine\'s own screen size agrees with the screen the app says the page is on', !!cur && w.engine.width === cur.width && w.engine.height === cur.height,
    `engine ${w.engine.width}×${w.engine.height}, app ${cur?.width}×${cur?.height}`);
  // The Projector menu's first line against the displays CoreGraphics lists, whatever this Mac has plugged in.
  const lone = (w.menu?.displays ?? []).filter((d) => d.id !== w.menu.desksOn && d.mirrors === undefined);
  const wall = lone.find((d) => !d.builtIn) ?? lone[0];
  const first = w.menu?.menu?.[0]?.title ?? '(no menu)';
  const copied = (w.menu?.displays ?? []).some((d) => d.mirrors !== undefined);
  // With the desks on an outside screen (a projector that came up as the main one, or a Mac
  // whose only screen is a monitor) the line says that and names no screen (13-native-1j).
  const outside = (w.menu?.displays ?? []).some((d) => d.id === w.menu.desksOn && !d.builtIn);
  const sized = !!wall && (first.endsWith(`: ${wall.width} × ${wall.height} at ${Math.round(wall.hz)} Hz`) || (!wall.hz && first.endsWith(`: ${wall.width} × ${wall.height}`)));
  check('the Projector menu opens on what is plugged in',
    copied ? /copy of this screen/.test(first)
      : wall?.builtIn ? outside && first === 'The controls are on the projector'
        : wall ? sized
          : !!w.menu?.displays?.length && first === (outside ? 'The controls are on the only screen' : 'No projector found'),
    `"${first}"; ${w.menu?.displays?.length ?? 0} display(s), the desks on ${w.menu?.desksOn}${outside ? ', an outside screen' : ''}`);

  // 13-native-1k in the app itself, not only its rule: the warning is said about 5 s after the menu
  // is made, so every reading's notes are looked through (each holds the last 40 lines).
  const shown = w.menu?.displays ?? [], panelShown = shown.find((d) => d.builtIn);
  const onWall = copied && (!panelShown || panelShown.mirrors !== undefined || shown.some((d) => d.mirrors === panelShown.id));
  const due = onWall && process.env.CHROMAGLASS_WALL !== '1';
  const warning = [w.before, w.opened, w.filled, w.afterPush, w.closed, w.empty].flatMap((s) => s?.events ?? []).find((e) => /this check is on the projector too/.test(e));
  check('this check says in its log when macOS copies it onto the projector, and only then', !!warning === due, warning ? `"${warning}"` : `nothing said; ${copied ? 'a mirror is up' : 'nothing is mirrored'}`);
  if (!due) note('no mirror for this check to warn of, so only its silence was tried; mirror the displays and run it again to try the warning');

  const opened = w.opened?.projectors?.[0];
  const filled = w.filled?.projectors?.[0];
  const showId = w.before?.show;
  const vis = raw.find((s) => s.id === showId)?.visible;
  const inside = (f, r) => !!f && !!r && f.x >= r.x - 1 && f.y >= r.y - 1 && f.x + f.width <= r.x + r.width + 1 && f.y + f.height <= r.y + r.height + 1;
  check('a projector the page opens on the show\'s own screen is a plain window of the size it asked, inside the free area',
    w.opened?.projectors?.length === 1 && opened.screen === showId && !opened.borderless && opened.frame.width === 800 && opened.frame.height === 450 && inside(opened.frame, vis),
    JSON.stringify(opened ?? null));
  // In macOS's full screen, read from the window's own style. Not "its frame is the screen's": on a panel with a notch
  // the full-screen window stops below the camera housing (measured on the owner's Air, 2026-11-29: 1470×923 on a
  // 1470×956 panel), so the frame is held to the screen's width and to its height less the notch's, no more.
  const panel = raw.find((s) => s.id === showId)?.frame;
  check('"Make it full screen" with one screen: the show\'s screen filled by macOS\'s own full screen (a swipe leaves it), not a window over the desks',
    w.fill === true && filled?.system === true && filled?.on === showId && filled?.fullScreen === true && !filled?.borderless && filled?.level === 0
    && !!panel && filled.frame.width === panel.width && filled.frame.height >= panel.height - 40 && filled.frame.height <= panel.height,
    `answered ${w.fill}; ${JSON.stringify(filled ?? null)}`);
  check('a wall plugged in reaches the page as one screenschange, the page\'s rule sees it, and the app\'s rule sends the projector there; the truth told again after',
    w.pushed?.changes === 1 && w.pushed.n === raw.length + 1 && w.pushed.wall === 'Check Wall' && same(w.plan, ['fill 4242']) && w.back?.changes === 2 && w.back.n === raw.length,
    `${JSON.stringify(w.pushed)}; the app: ${JSON.stringify(w.plan)}; after ${JSON.stringify(w.back)}`);
  const mine = opened?.number;
  const autoOpened = (w.afterPush?.projectors ?? []).filter((p) => p.number !== mine);
  check('the page, in the app\'s own projector mode (auto), opens the show for a wall the moment it is plugged in', autoOpened.length === 1,
    `${autoOpened.length} window(s) of its own after the made-up wall: ${JSON.stringify(autoOpened)}`);
  const what = `what happened: ${(w.empty?.events ?? w.closed?.events ?? []).join(' → ')}`;
  check('a projector closed by the page is gone from the app, full screen or not', !!mine && !(w.closed?.projectors ?? []).some((p) => p.number === mine),
    `the check's projector #${mine}; listed after its page closed it: ${JSON.stringify(w.closed?.projectors ?? null)}; ${what}`);
  check('every projector closed by the app is gone, the one in macOS\'s full screen after it has left it', w.cleared >= 1 && w.empty?.projectors?.length === 0 && (w.empty?.open ?? 1) === 0,
    `closed ${w.cleared}; listed after: ${JSON.stringify(w.empty?.projectors ?? null)}, windows still open: ${w.empty?.open}; ${what}`);

  const file = (w.saved ?? [])[0];
  check('a file the page hands over is saved, whole, under its own name made safe, in the launch\'s folder',
    // The page asked for "../macshell check.txt"; the engine hands the name over with its slash already
    // made "_" and the core drops leading dots, so on the owner's Air (2026-11-29) it arrived as "_macshell check.txt".
    w.saved?.length === 1 && !file.error && /\/cg-macshell-app-[^/]+\/Downloads\/[^/.][^/]*macshell check\.txt$/.test(file.path) && file.bytes === w.savedBytes,
    JSON.stringify(w.saved ?? null));

  // The rate (13-native-120). WebKit holds a page near 60 frames a second unless told to follow
  // the display (mac/Sources/ChromaGlassNative/FollowDisplay.swift says why and how). On a screen
  // above 100 Hz the show must count at least 80% of the screen's rate, focused and with the app in
  // the background: a page held near 60 counts 60 or 61, so the bar parts the two cases with room for
  // a busy plate's late frames, and the bare web view beside it (the engine's defaults) says what the
  // same screen gives without the flag. On a 60 Hz screen (the Air) there is no rate above 60 to see.
  const r = w.rate ?? {};
  const fps = (x) => (x?.show ? `${x.show.fps.toFixed(0)} frames/s (${x.show.vis}; window key ${x.key}, app active ${x.active})` : 'no reading');
  check('the engine took the flag that holds a page near 60 frames a second, off (FollowDisplay.swift)', r.focused?.near60 === false,
    `PreferPageRenderingUpdatesNear60FPSEnabled reads ${JSON.stringify(r.focused?.near60 ?? null)}`);
  const hz = r.focused?.screenMax ?? 0;
  const rates = `${r.focused?.screen || 'the show\'s screen'} at ${hz} Hz: focused ${fps(r.focused)}; in the background ${fps(r.background)}; a bare web view ${r.control ? `${r.control.fps.toFixed(0)} frames/s` : 'no reading'}`;
  if (hz >= 100) {
    check('the show draws at its screen\'s own rate above 60, its window focused', (r.focused?.show?.fps ?? 0) >= 0.8 * hz && r.focused?.key === true, rates);
    check('and with the app in the background', (r.background?.show?.fps ?? 0) >= 0.8 * hz && r.background?.active === false, rates);
  } else note(`the rate: no screen above 60 Hz here, so nothing above 60 to see. ${rates}`);

  const awake = w.before?.awake ?? {};
  const missing = Object.entries(awake).filter(([, v]) => v !== false).map(([k, v]) => `${k}=${v}`);
  check('the engine took every setting that keeps a hidden page drawing (KeepDrawing.swift)', missing.length === 0 && Object.keys(awake).length === 4, missing.join(', ') || 'all four off');
  const say = (r) => (r ? `${r.vis}, ${r.fps.toFixed(0)} frames/s, 2 s of timers took ${(r.took / 1000).toFixed(1)} s` : 'no reading');
  const slowed = (r) => !!r && (r.vis === 'hidden' || r.fps < 5 || r.took > 3000);
  const keeps = (r) => !!r && r.vis === 'visible' && r.fps >= 20 && r.took < 3000;
  const covered = `the show covered: ${say(w.show?.covered)}; a bare web view covered: ${say(w.control?.covered)}`;
  if (slowed(w.control?.covered)) check('not throttled: the show covered still counts as seen, and keeps its frames and timers', keeps(w.show?.covered), covered);
  else note(`not throttled, covered: a bare web view covered does not slow down on this display, so there is nothing to measure. ${covered}`);
  // Minimised, the engine stops any page however it is told (KeepDrawing.swift says why, and how the wall
  // carries on): measured and written down, beside the control, so the day that changes this says so.
  note(`minimised, the show's own frames (not a promise of this app; the projector's own frames carry the wall): the show ${say(w.show?.minimised)}; a bare web view ${say(w.control?.minimised)}`);

  /*
    What is promised instead (13-native-2c, Gate A row 3): with a cast open, a minimised show
    leaves the wall going. The wall's own frames ask the show for each of the plate's, and the
    show paints each into the wall (CastDisplay's `__chromaglassFrame` ask and `paint`), so the
    wall's count of painted frames goes on rising and its picture goes on moving.

    The bar is frames, not a rate held to the screen's: 10 a second over the 3 s the wall's
    own clock times, and no fewer than a third of what the same wall painted beside a visible
    show. A wall stalled with the show (the failure: the page stops, as a browser's does)
    paints none, so the bar parts the two cases with room for a plate that steps slower when it
    is only asked. The frame count says only that the wall's paint was called, not what it drew,
    so the picture is a precondition, not a bonus: read in both spans, lit above black, and
    moving in both (a live plate moves in 2 s; a wall painting black, or one whose picture
    cannot be read, is a failure here, never a skipped condition). And the show must really
    have been minimised: its page hidden or its own frames under 5 a second, since check-hide
    answers true even where macOS refused the minimise, and a show still drawing would feed the
    wall on its own clock and prove nothing about row 3.
  */
  const wl = w.wall ?? {};
  const rate = (x) => (x && x.paints != null && x.ms > 0 ? (x.paints * 1000) / x.ms : null);
  const seenRate = rate(wl.seen), minRate = rate(wl.minimised);
  const showRate = wl.minimised && wl.minimised.ms > 0 ? (wl.minimised.showFrames * 1000) / wl.minimised.ms : null;
  const showDown = wl.minimised?.vis === 'hidden' || (showRate != null && showRate < 5);
  const pictured = (x) => x?.moved != null && x.moved > 0.5 && x.lit != null && x.lit > 2;
  const wallSays = `the wall ${wl.opened ? `up (${JSON.stringify(wl.up && { paints: wl.up.paints, linked: wl.up.linked, stage: wl.up.stage })}, bridge ${wl.shell})` : 'not opened'}; `
    + `beside a visible show ${seenRate == null ? 'no reading' : `${seenRate.toFixed(0)} paints/s, picture moved ${(wl.seen.moved ?? 0).toFixed(1)}`}; `
    + `the show minimised ${minRate == null ? 'no reading' : `${minRate.toFixed(0)} paints/s over ${(wl.minimised.ms / 1000).toFixed(1)} s, picture moved ${wl.minimised.moved == null ? 'unread' : wl.minimised.moved.toFixed(1)} lit ${wl.minimised.lit == null ? 'unread' : wl.minimised.lit.toFixed(0)}, linked ${wl.minimised.linked}`}; `
    + `the show itself ${wl.minimised?.vis ?? '?'}, ${showRate == null ? '?' : showRate.toFixed(0)} frames/s of its own (beside a visible show ${wl.seen && wl.seen.ms > 0 ? ((wl.seen.showFrames * 1000) / wl.seen.ms).toFixed(0) : '?'})`;
  check('minimised with a cast open: the wall carries on, its frame count rising and its picture moving (13-native-2c)',
    !!wl.opened && showDown && seenRate != null && seenRate >= 10 && minRate != null && minRate >= 10 && minRate >= seenRate / 3 && wl.minimised.linked === true
    && pictured(wl.seen) && pictured(wl.minimised),
    wallSays);

  /*
    "Make it full screen" on the wall (13-native-2f, Gate A row 21). With one screen the app puts
    the wall in macOS's full screen, and on a notched laptop that window stops below the camera,
    short of the panel. The wall's click hint (CastDisplay, through src/lib/windowFill.ts) must
    read it as filled. Two readings make the line mean something: the plain window, before, must
    show a title bar (outer taller than inner), since the rule tells a frame by exactly that; and
    the filled window must be in macOS's full screen per the app, so the hint is judged on the
    case the row is about, and the app's window must be the wall (its frame the wall's outer
    size), not another projector opened after it. On a panel without a notch the old height-only
    rule reads the same, so there the reading is a note, not a check: a green line always means
    the notch's path was taken. The core's made-up notch case covers the rule on every machine.
  */
  const plain = wl.plain?.sizes, full = wl.full?.sizes;
  const titleBar = !!plain && plain.outer[1] - plain.inner[1] > 1;
  const proj = (wl.full?.windows?.projectors ?? []).at(-1);
  const notched = !!full && full.inner[1] < full.screen[1] - 1;
  const isWall = !!proj?.frame && !!full && Math.abs(proj.frame.width - full.outer[0]) <= 2 && Math.abs(proj.frame.height - full.outer[1]) <= 2;
  const fillName = '"Make it full screen" on the wall: macOS\'s full screen below a notch, the wall\'s hint reads it as filled (13-native-2f)';
  const fillOk = wl.fill === true && titleBar && wl.plain?.filled === false && proj?.fullScreen === true && isWall && wl.full?.filled === true;
  const fillSays = `plain ${JSON.stringify(plain)} (title bar ${titleBar}), read filled ${wl.plain?.filled}; filled ${JSON.stringify(full)}, read filled ${wl.full?.filled}, `
    + `${notched ? 'stopped below a notch' : 'no notch on this panel (a note: the height test alone reads this)'}; the app's window ${isWall ? 'is' : 'is not'} the wall: ${JSON.stringify(proj ?? null)}; after closing ${wl.after?.projectors?.length ?? '?'} projector(s)`;
  if (notched) check(fillName, fillOk, fillSays);
  else note(`${fillName}, read on a panel without a notch: ${fillOk ? 'held' : 'NOT held'}. ${fillSays}`);
}
