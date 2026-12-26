// Who says a lost Metal helper: the page, or the native Mac app over the picture
// (PLAN 13-native-6b-14n). Part of `npm run macshell`'s core.
//
// When the wall's helper ends, the app takes the plate back and used to lay a note over the
// top of the picture for eight seconds, in the window the room sees. Since 6b-14j the page
// says it itself, on the desk's strip, the phone's and the remote's, for the rest of the
// launch, and since 14n it marks its window when it has, so the app can leave its note off.
//
// The two halves are run together here: the page's own module (src/components/plateMac.ts,
// built as the site builds it) on a stand-in window, and on that same window the app's two
// scripts as the probe prints them. A mark spelled one way in Swift and another in TypeScript
// goes red, which reading either side alone would not show. The pages that must still get
// the note are run beside it: one from before the mark, and one with no plate to take back.

import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

export async function lostCore({ check, probeSays, scratch, root }) {
  const says = (...args) => {
    const r = probeSays('platefallback', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe platefallback ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const words = 'The Metal plate stopped. "Quoted" </script>';
  const back = says('takeback', words);
  const known = says('known', words);

  /** A window with a document of its own: it dispatches to its listeners, and keeps what is laid on it. */
  const aWindow = (own = {}) => {
    const listeners = [];
    const laid = [];
    let clear = { remove() { clear = null; } };
    const node = () => ({ style: {}, textContent: '', setAttribute() {}, remove() {} });
    class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail ?? null; this.cancelable = !!init?.cancelable; this.defaultPrevented = false; } preventDefault() { if (this.cancelable) this.defaultPrevented = true; } }
    const window = {
      addEventListener(type, fn) { listeners.push([type, fn]); },
      removeEventListener() {},
      dispatchEvent(e) { for (const [t, fn] of listeners) if (t === e.type) fn(e); return !e.defaultPrevented; },
      ...own,
    };
    const lay = { appendChild: (n) => { laid.push(n.textContent); } };
    const document = { createElement: node, body: lay, documentElement: lay, getElementById: (id) => (id === back.styleId ? clear : null) };
    return { window, laid, run: (script) => runInNewContext(script, { window, document, CustomEvent, setTimeout: () => 0, requestAnimationFrame: (f) => f() }) };
  };

  // ── the note's script alone, for each thing the mark could be ──
  const marks = [['no mark', {}, true], ['true', { [known.mark]: true }, false], ['false', { [known.mark]: false }, true], ['1', { [known.mark]: 1 }, true], ['"true"', { [known.mark]: 'true' }, true]];
  const alone = marks.map(([what, own, want]) => { const w = aWindow(own); const value = w.run(known.script); return { what, ok: value === want && w.laid.length === (want ? 1 : 0) && (!want || w.laid[0] === words), said: `${what}: ${value}, ${w.laid.length} laid` }; });
  check('the app\'s note over the picture is left off only for a page whose mark is exactly true, and says which it did',
    known.mark.length > 0 && alone.every((a) => a.ok), alone.map((a) => a.said).join('; '));

  // ── the page's own module, and the app's scripts, on one window ──
  const { build } = await import('esbuild');
  const outfile = join(scratch, 'plateMac-lost.mjs');
  await build({ entryPoints: [join(root, 'src/components/plateMac.ts')], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'silent' });
  let copies = 0;
  /** A page with these doors, whose plate is mounted (or not), after the app has taken the plate back. */
  const page = async (doors, mounted = true, script = back.script) => {
    const w = aWindow(doors);
    const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', { value: w.window, configurable: true, writable: true });
    try {
      // A module keeps its doors shut for its life, so each page gets a copy of its own.
      const mod = await import(`${pathToFileURL(outfile).href}?page=${++copies}`);
      let swapped = 0;
      if (mounted) for (const draft of [false, true]) mod.onPlateTakenBack(draft, () => { swapped++; });
      const before = known.mark in w.window;
      const taken = w.run(script);
      const word = mod.readHelperLost()?.plate ?? null;
      const says = mod.readHelperLost()?.words ?? null;
      const laid = w.run(known.script);
      return { before, taken, swapped, word, says, mark: w.window[known.mark], laid, notes: w.laid.length };
    } finally {
      if (had) Object.defineProperty(globalThis, 'window', had); else delete globalThis.window;
    }
  };
  const door = { post() {}, listen() {} };
  const wall = await page({ __cgMacEngine: door });
  const draft = await page({ __cgMacEngineDraft: door });
  const knows = (p, plate) => !p.before && p.taken === true && p.swapped === 1 && p.word === plate && p.mark === true && p.laid === false && p.notes === 0;
  check('the page that takes its plate back says the loss and marks its window in the same breath, so the app\'s note stays off the picture; not before',
    knows(wall, 'wall') && knows(draft, 'draft'), `wall ${JSON.stringify(wall)}, Preview ${JSON.stringify(draft)}`);

  const noDoor = await page({});
  const noPlate = await page({ __cgMacEngine: door }, false);
  const silent = (p) => p.taken === false && p.word === null && p.mark === undefined && p.laid === true && p.notes === 1;
  check('a page with no plate of the app\'s to take back has said nothing: no mark, and the note is laid',
    silent(noDoor) && silent(noPlate), `no door ${JSON.stringify(noDoor)}, no plate mounted ${JSON.stringify(noPlate)}`);

  // ── what went wrong reaches the page's own word (13-native-6b-29b) ──
  // The note is off for such a page, so the sentence it would have shown is the only one that
  // says which of the four things happened. Read off the page's module after the app's own
  // script for each status; an app from before this sends an event with no detail, and a
  // Preview's page is told nothing of its own by the wall's sentence.
  const statuses = says('statuses');
  const told = [];
  for (const status of [statuses.open, statuses.resize, statuses.silent, 9]) {
    const { text } = says('note', 'wall', String(status));
    const p = await page({ __cgMacEngine: door }, true, says('takeback', text).script);
    told.push({ status, text, ok: p.says === text });
  }
  const older = await page({ __cgMacEngine: door }, true, back.script.replace('cancelable: true, detail', 'cancelable: true'));
  const empty = await page({ __cgMacEngine: door }, true, says('takeback', '').script);
  const plain = says('note', 'wall', '9').text;
  check('the page that takes the plate back says which thing went wrong, in the app\'s own sentence, whole; an app that sends none is "stopped", and the Preview keeps its own',
    told.every((t) => t.ok) && new Set(told.map((t) => t.text)).size === 4 && wall.says === words
      && older.taken === true && older.says === plain && empty.says === plain && /^The Preview's/.test(draft.says ?? ''),
    `${told.map((t) => `${t.status}: ${t.ok}`).join(', ')}; hard text ${wall.says === words}; no detail "${older.says}"; Preview "${draft.says}"`);
}
