#!/usr/bin/env node
/**
 * The hints that say how to press the plate, drawn on a person's first three starts and
 * never again (src/lib/startHints.ts).
 *
 *   npm run starthints
 *
 * Reported by the owner on 2026-12-24: "the tool tips that tell me how to press the screen
 * every time we start the app is annoying". Two hints teach the hand (the phone's gesture
 * lines, the desk's three lines over the preview), and each kept its own mark in the web
 * view's storage: the phone for three visits, the desk for one. A mark kept there is lost
 * with the storage. A native check's launch starts from empty storage on purpose, and a
 * launch whose show server came up on another port is another origin with empty storage,
 * so on the owner's Mac "first visit" could be every visit. The native app now counts its
 * own starts and tells the page (mac/, `startsBefore`; `npm run macshell -- --core` holds
 * that half). This holds the page's half: one rule, on a store made here.
 */
import { START_HINTS, START_HINTS_KEY, countStart, startHintsWanted } from '../src/lib/startHints.ts';

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

const made = (from = {}) => {
  const kept = new Map(Object.entries(from));
  return { kept, getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); } };
};
const drawn = (answers) => answers.map((a) => (a ? 'drawn' : 'none')).join(', ');

{
  const store = made();
  const got = Array.from({ length: 6 }, () => countStart(store, 0));
  check('a browser that keeps its storage draws the hints on three starts of six, the first three', JSON.stringify(got) === '[true,true,true,false,false,false]' && START_HINTS === 3, drawn(got));
}
{
  // The owner's case: every launch finds empty web storage, and only the app's own count goes up.
  const got = Array.from({ length: 10 }, (_, launch) => countStart(made(), launch));
  check('with the web storage empty at every launch, the native app\'s count alone stops them after three of ten', got.filter(Boolean).length === 3 && got.slice(0, 3).every(Boolean), drawn(got));
}
{
  const got = countStart(made(), 1000);
  check('a launch the app calls unattended (a check\'s) draws none, on storage never used', got === false, drawn([got]));
}
{
  // A copy of the app that counted in the page before it counted in the app.
  const store = made({ [START_HINTS_KEY]: '7' });
  const got = countStart(store, 0);
  check('a machine that has started seven times is not taught again by an app that has counted none', got === false && store.kept.get(START_HINTS_KEY) === '8', `${drawn([got])}, kept ${store.kept.get(START_HINTS_KEY)}`);
}
{
  // The desk marked its one showing under a key of its own; whoever carries that mark has been here.
  const got = countStart(made({ 'chromaglass-desk-intro': '1' }), 0);
  check('a desk that already showed its old first-visit lines is not shown them again', got === false, drawn([got]));
}
{
  const shut = { getItem: () => { throw new Error('storage is shut'); }, setItem: () => { throw new Error('storage is shut'); } };
  const got = [countStart(shut, 0), countStart(null, 0), countStart(shut, 3)];
  check('with storage shut the hints are drawn, unless the app says it has started three times', JSON.stringify(got) === '[true,true,false]', drawn(got));
}
{
  // The real door, which counts a page load once however many parts ask.
  const store = made({ [START_HINTS_KEY]: '2' });
  globalThis.localStorage = store;
  globalThis.window = { __CHROMAGLASS_NATIVE__: { startsBefore: 0 } };
  const got = [startHintsWanted(), startHintsWanted(), startHintsWanted()];
  check('asked three times in one start, it counts one and gives one answer', got.every((g) => g === true) && store.kept.get(START_HINTS_KEY) === '3', `${drawn(got)}, kept ${store.kept.get(START_HINTS_KEY)}`);
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
