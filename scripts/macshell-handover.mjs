// The hand-over from the Electron app to the native one (PLAN.md 54n-2c, Gate A rows 29
// and 30): mac/Sources/ChromaGlassShellCore/Handover.swift, driven through
// `cgshell-probe handover` on a throwaway pair of folders. Part of `npm run macshell`'s
// core, so the cloud runs it on Linux with the rest of the core.
//
// What a buyer loses if this is wrong is everything they made: the Electron app keeps
// its show, its licence, its TVs and its assistant in ~/Library/Application Support/
// ChromaGlass, and the native app keeps its own in "ChromaGlass Native". The first
// native launch copies what it does not have yet, once. So the lines below are the
// promises the parity list makes for rows 29 and 30, each read from the folders on
// disk by this script, never from what the probe says it did:
//   - what is carried arrives byte for byte, and the Electron folder is left as it was
//     (a copy, never a move: the way back to the Electron app is still whole);
//   - what the native app already has is kept, not overwritten;
//   - the encrypted keys (live-keys.json) are not carried: Electron sealed them with its
//     own keychain entry, so a copy would be bytes the native app cannot open;
//   - it runs once: a second launch, even after Electron writes again, carries nothing;
//   - the page's show kit (row 30) is handed to the page once and then set aside, so a
//     reload can never import it over the performer's later work;
//   - a test copy pointed at its own folder (CHROMAGLASS_USER_DATA) reaches for nobody's
//     Electron folder.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SHOW = '{"show":"the performer\'s set","cues":[1,2,3]}\n';
const LICENSE = '{"key":"CG-TEST-0000","tier":"pro"}\n';
const KEYS = '{"sealed":"bytes only Electron\'s keychain entry opens"}\n';
const KIT = '{"format":"chromaglass-show","version":1,"storage":{"chromaglass-settings":"{}"}}';
const OURS = '{"show":"what the native app already had"}\n';

/** Every file under a folder, path → contents, so a before and an after can be compared whole. */
function tree(dir, base = dir, out = {}) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) tree(p, base, out);
    else out[p.slice(base.length + 1)] = readFileSync(p, 'utf8');
  }
  return out;
}

export function handoverCore({ check, probeSays, scratch }) {
  const said = (...args) => {
    const r = probeSays('handover', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe handover ${args.join(' ')}: ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };

  const from = join(scratch, 'handover-electron');
  const to = join(scratch, 'handover-native');
  mkdirSync(join(from, 'tls'), { recursive: true });
  mkdirSync(join(from, 'assistant'), { recursive: true });
  writeFileSync(join(from, 'show.json'), SHOW);
  writeFileSync(join(from, 'license.json'), LICENSE);
  writeFileSync(join(from, 'live-keys.json'), KEYS);
  writeFileSync(join(from, 'tvs.json'), '[{"name":"the bar TV"}]\n');
  writeFileSync(join(from, 'tls', 'cert.pem'), 'a certificate\n');
  writeFileSync(join(from, 'assistant', 'notes.json'), '{"said":"hello"}\n');
  writeFileSync(join(from, 'handover-kit.json'), KIT);
  const electronBefore = tree(from);

  // ── first launch: everything the native app lacks comes across ──
  const first = said('carry', from, to);
  const after = tree(to);
  const carried = ['show.json', 'license.json', 'tvs.json', 'tls/cert.pem', 'assistant/notes.json', 'handover-kit.json'];
  const wrong = carried.filter((p) => after[p] !== electronBefore[p]);
  check('at first launch the show, licence, TVs, assistant, certificate and the page\'s kit arrive byte for byte',
    first.ran === true && wrong.length === 0, wrong.length ? `differ or missing: ${wrong.join(', ')}` : first.carried.join(', '));
  check('the encrypted live keys stay behind (only Electron\'s keychain entry opens them)', !('live-keys.json' in after), Object.keys(after).join(', '));
  const unchanged = JSON.stringify(tree(from)) === JSON.stringify(electronBefore);
  check('the Electron folder is left exactly as it was, so the way back is whole', unchanged);
  const modes = ['show.json', 'license.json'].map((p) => (statSync(join(to, p)).mode & 0o777).toString(8));
  check('what arrives is the owner\'s alone to read (600), as the native app writes its own files', modes.every((m) => m === '600'), modes.join(' '));
  const marker = existsSync(join(to, 'handover.json')) ? JSON.parse(readFileSync(join(to, 'handover.json'), 'utf8')) : null;
  check('the first launch leaves a note of what it carried and what it left', marker?.from === from && marker.carried?.includes('show.json') && marker.left?.includes('live-keys.json'), JSON.stringify(marker));

  // ── second launch: nothing again, even after the Electron app writes a newer show ──
  writeFileSync(join(from, 'show.json'), '{"show":"edited in Electron afterwards"}\n');
  const second = said('carry', from, to);
  check('a second launch carries nothing, even when the Electron folder has changed since', second.ran === false && readFileSync(join(to, 'show.json'), 'utf8') === SHOW, JSON.stringify(second));

  // ── a native app that already has its own show keeps it ──
  const to2 = join(scratch, 'handover-native-2');
  mkdirSync(to2, { recursive: true });
  writeFileSync(join(to2, 'show.json'), OURS);
  const kept = said('carry', from, to2);
  check('what the native app already has is kept, and the rest still comes', readFileSync(join(to2, 'show.json'), 'utf8') === OURS && kept.kept.includes('show.json') && readFileSync(join(to2, 'license.json'), 'utf8') === LICENSE, JSON.stringify(kept));

  // ── no Electron folder at all (a buyer who started on the native app) ──
  const to3 = join(scratch, 'handover-native-3');
  const none = said('carry', join(scratch, 'handover-nobody'), to3);
  check('with no Electron app ever installed, nothing is carried and nothing breaks', none.ran === true && none.carried.length === 0 && Object.keys(tree(to3)).join() === 'handover.json', JSON.stringify(none));

  // ── row 30: the page's kit, handed over once ──
  const took = said('take', to);
  const again = said('take', to);
  check('the page is handed the show kit once, then never again (a reload cannot import it over later work)',
    took.kit === KIT && again.kit === null && !existsSync(join(to, 'handover-kit.json')) && readFileSync(join(to, 'handover-kit-taken.json'), 'utf8') === KIT,
    `first ${took.kit === KIT ? 'the kit' : JSON.stringify(took.kit)}, then ${JSON.stringify(again.kit)}`);

  // ── where it looks ──
  const testCopy = said('from', 'CHROMAGLASS_USER_DATA=/tmp/a-test-copy');
  const pointed = said('from', `CHROMAGLASS_HANDOVER_FROM=${from}`);
  check('a test copy with its own folder reaches for no Electron folder; one pointed at a folder uses it', testCopy.from === null && pointed.from === from, JSON.stringify({ testCopy, pointed }));
}
