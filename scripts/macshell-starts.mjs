// The native Mac app's own count of its starts, which decides whether the page draws its
// how-to-press hints (mac/Sources/ChromaGlassShellCore/StartCount.swift, src/lib/startHints.ts,
// whose half is `npm run starthints`). Driven through `cgshell-probe starts` on throwaway data
// folders, part of `npm run macshell`'s core.
//
// Reported by the owner on 2026-12-24: the hints came up at every start. The web view's storage
// does not last across a check's launch or a change of port, so the count that does is the
// app's, and what is promised here is read from show.json on disk, not from what the probe says:
//   - each start is told how many came before, and leaves one more;
//   - the show's key and the rest of show.json are still there afterwards;
//   - a check's or a measuring launch is told a large number and leaves the file byte for byte;
//   - a count of the wrong shape reads as none;
//   - the page is told, on the bridge (the app's own half compiles only on a Mac, so ShowWindow
//     is read to see it hands the bridge this launch's folder's count).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export function startsCore({ check, probeSays, scratch, root }) {
  const said = (...args) => {
    const r = probeSays('starts', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe starts ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop()).startsBefore;
  };
  const folder = (name) => {
    const dir = join(scratch, name);
    mkdirSync(dir, { recursive: true });
    return dir;
  };
  const bytes = (dir) => (existsSync(join(dir, 'show.json')) ? readFileSync(join(dir, 'show.json'), 'utf8') : null);

  const a = folder('starts-a');
  writeFileSync(join(a, 'show.json'), '{"key":"12345678","show":{"cues":[1,2,3]}}', { mode: 0o644 });
  const got = [said(a), said(a), said(a), said(a)];
  const after = JSON.parse(bytes(a));
  check('each start of the native app is told how many came before it, and the show\'s key stays',
    JSON.stringify(got) === '[0,1,2,3]' && after.starts === 4 && after.key === '12345678' && after.show?.cues?.length === 3,
    `told ${got.join(', ')}; show.json ${JSON.stringify(after)}`);

  const before = bytes(a);
  const unattended = said(a, 'check');
  const b = folder('starts-b');
  const onNew = said(b, 'check');
  check('a check\'s launch is told there were many, and writes nothing',
    unattended >= 1000 && onNew >= 1000 && bytes(a) === before && bytes(b) === null,
    `told ${unattended} and ${onNew}; the used folder's file ${bytes(a) === before ? 'unchanged' : 'changed'}, the new one's ${bytes(b) === null ? 'absent' : 'written'}`);

  const c = folder('starts-c');
  writeFileSync(join(c, 'show.json'), '{"starts":"many"}');
  const odd = said(c);
  check('a count of the wrong shape reads as none, and is put right', odd === 0 && JSON.parse(bytes(c)).starts === 1, `told ${odd}, then ${bytes(c).replace(/\s+/g, '')}`);

  const out = probeSays('bridge', '--license', '{}', '--starts-before', '2');
  const window = { location: { hostname: 'localhost' }, webkit: { messageHandlers: { chromaglass: { postMessage: () => Promise.resolve() } } } };
  vm.runInContext(out.stdout, vm.createContext({ window }), { filename: 'bridge.js (as injected)' });
  const app = readFileSync(join(root, 'mac', 'Sources', 'ChromaGlassNative', 'ShowWindow.swift'), 'utf8');
  const handed = /StartCount\(store: ShowStore\(dataDir: launch\.dataDir\)\)\.take\(/.test(app) && /Bridge\.script\([^)]*startsBefore: startsBefore\)/.test(app);
  check('the page is told the count on the bridge, from this launch\'s own folder',
    window.__CHROMAGLASS_NATIVE__?.startsBefore === 2 && handed,
    `the bridge says ${window.__CHROMAGLASS_NATIVE__?.startsBefore}; ShowWindow ${handed ? 'hands it over' : 'does not'}`);
}
