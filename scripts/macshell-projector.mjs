// Where View → Projector Drawn by Metal is kept (PLAN.md 13-native-6g-3): the rule in
// mac/Sources/ChromaGlassShellCore/ProjectorChoice.swift, driven through `cgshell-probe
// projectorchoice` on throwaway data folders, and the app's half read from its source. Part
// of `npm run macshell`'s core, so it runs wherever Swift does.
//
// Until 6g-3 the choice was one Bool in the defaults every copy of the app shares, the
// same trap the plate's switch fell into (13-native-6b-14g): a check launch that set it,
// or a performer's tick in a copy pointed at a folder of its own, reached every other copy.
// The check runs already kept clear of it by holding their word in memory, but a page's
// own switch (`metal.choose`) under a check run wrote the defaults like any tick. Now the
// choice lives in the launch's show.json, beside the show's key, and so each line below is
// read from show.json on disk wherever a write is claimed, never from what the probe says:
//   - with nothing kept the projector is the web view's, and asking writes no file;
//   - the performer's word is kept either way, beside every other field, in a file only
//     its owner reads;
//   - CG_METAL_PROJECTOR=1 or 0 is one run's word and leaves the file byte for byte; any
//     other value is no word;
//   - the old defaults key is carried over once, only when no word is kept, and a kept
//     word stands over it;
//   - one folder's word never reaches another's;
//   - a field of the wrong shape reads as nothing kept;
//   - the app builds the rule on the launch's own folder, and reads the old key only on
//     the app's own folder (no CHROMAGLASS_USER_DATA), and takes it out when it does.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function projectorCore({ check, probeSays, scratch, root }) {
  const said = (...args) => {
    const r = probeSays('projectorchoice', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe projectorchoice ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const folder = (name) => {
    const dir = join(scratch, name);
    mkdirSync(dir, { recursive: true });
    return dir;
  };
  const bytes = (dir) => (existsSync(join(dir, 'show.json')) ? readFileSync(join(dir, 'show.json'), 'utf8') : null);
  const kept = (dir) => {
    const text = bytes(dir);
    return text === null ? undefined : JSON.parse(text).projectorByMetal;
  };
  const word = (v) => JSON.stringify(v ?? null);

  // ── nothing kept: the web view's projector, and a question writes nothing ──
  const a = folder('projector-a');
  const fresh = said(a);
  check('projector: with nothing kept the wall is the web view\'s, and asking writes no file',
    fresh.default === false && fresh.chosen === false && !('word' in fresh) && bytes(a) === null,
    `${JSON.stringify(fresh)}, show.json ${bytes(a) === null ? 'absent' : 'written'}`);

  // ── the performer's word, kept beside what show.json already holds ──
  writeFileSync(join(a, 'show.json'), '{"key":"12345678","plateByMetal":{"word":false},"osc":{"mode":"local"}}', { mode: 0o644 });
  const on = said(a, 'on');
  const whole = JSON.parse(bytes(a));
  const mode = statSync(join(a, 'show.json')).mode & 0o777;
  check('projector: ticking the item keeps "on" in show.json, and the next launch draws the wall with Metal',
    word(kept(a)) === '{"word":true}' && on.chosen === true && said(a).chosen === true, `on disk ${word(kept(a))}, probe ${JSON.stringify(on)}`);
  check('projector: the write keeps the show\'s key, the plate\'s choice and every other field, in a file only its owner reads',
    whole.key === '12345678' && word(whole.plateByMetal) === '{"word":false}' && whole.osc?.mode === 'local' && mode === 0o600,
    `fields ${Object.keys(whole).sort().join(', ')}, mode ${mode.toString(8)}`);
  const off = said(a, 'off');
  check('projector: unticking it keeps "off"', word(kept(a)) === '{"word":false}' && off.chosen === false, `on disk ${word(kept(a))}, probe ${JSON.stringify(off)}`);

  // ── one run's word ──
  const before = bytes(a);
  const runOn = said(a, 'CG_METAL_PROJECTOR=1');
  const runOff = said(folder('projector-b'), 'on', 'CG_METAL_PROJECTOR=0');
  const others = ['CG_METAL_PROJECTOR=', 'CG_METAL_PROJECTOR=yes', 'CG_METAL_PROJECTOR=true', 'CG_METAL_PROJECTOR=01'].filter((pair) => {
    const r = said(a, pair);
    return 'forced' in r || r.chosen !== false;
  });
  check('projector: CG_METAL_PROJECTOR=1 or 0 is one run\'s word over the kept one, and leaves the file byte for byte',
    runOn.chosen === true && runOn.forced === true && runOff.chosen === false && runOff.forced === false && runOff.word === true && bytes(a) === before,
    `=1 over "off" ${runOn.chosen}, =0 over "on" ${runOff.chosen}, file ${bytes(a) === before ? 'unchanged' : 'changed'}`);
  check('projector: any other value of CG_METAL_PROJECTOR is no word at all', others.length === 0, others.length ? `taken as a word: ${others.join(' ')}` : '4 values');

  // ── the old defaults key, carried over once ──
  const c = folder('projector-c');
  const carried = said(c, 'adopt-on');
  const carriedKept = kept(c);
  const second = said(c, 'adopt-off');
  const d = folder('projector-d');
  const stands = said(d, 'off', 'adopt-on');
  check('projector: the old defaults key is carried into show.json when no word is kept, and only then',
    carried.adopted[0] === true && word(carriedKept) === '{"word":true}' && second.adopted[0] === false && word(kept(c)) === '{"word":true}',
    `first carry ${carried.adopted[0]} → ${word(carriedKept)}, second ${second.adopted[0]} → ${word(kept(c))}`);
  check('projector: a kept word stands over the old key', stands.adopted[0] === false && word(kept(d)) === '{"word":false}' && stands.chosen === false,
    `on disk ${word(kept(d))}, probe ${JSON.stringify(stands)}`);

  // ── each folder its own ──
  const e = folder('projector-e');
  const f = folder('projector-f');
  said(e, 'off');
  const fBefore = bytes(e);
  said(f, 'on');
  check('projector: a word in one data folder leaves another\'s file byte for byte', bytes(e) === fBefore && said(e).chosen === false && said(f).chosen === true,
    `e ${word(kept(e))}, f ${word(kept(f))}`);

  // ── a field of the wrong shape ──
  // Not a number: Foundation's JSON hands 0 and 1 back as NSNumber, which `as? Bool` takes
  // on a Mac, so {"word":1} reads as "on" there. Nothing writes a number, and a hand-edited
  // 1 meaning on is a fair reading, so that is left as it is and not held either way here.
  const g = folder('projector-g');
  const shapes = ['{"projectorByMetal":true}', '{"projectorByMetal":"on"}', '{"projectorByMetal":{"word":"yes"}}', '{"projectorByMetal":{"word":null}}', '{"projectorByMetal":[true]}', 'not json'];
  const misread = shapes.filter((text) => {
    writeFileSync(join(g, 'show.json'), text);
    const r = said(g);
    return r.chosen !== false || 'word' in r;
  });
  check('projector: a field of the wrong shape reads as nothing kept', misread.length === 0, misread.length ? `misread: ${misread.join(' ')}` : `${shapes.length} shapes`);

  // ── the app's half, read from its source (AppKit compiles only on a Mac) ──
  // Read with the white space taken out, so a line's layout is not what is held. The class
  // must not keep its own copy of the word anywhere: the defaults are named once, inside the
  // guard that only the app's own folder passes, and that same guard takes the key out.
  // Comments come out first: a guard commented away, or `defaults.` named in prose, must
  // not count as code.
  const tight = (path) => readFileSync(join(root, path), 'utf8').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '');
  const projector = tight('mac/Sources/ChromaGlassNative/MetalProjector.swift');
  const at = projector.indexOf('finalclassMetalProjectorChoice');
  const end = at < 0 ? -1 : projector.indexOf('finalclass', at + 1);
  const klass = at < 0 ? '' : projector.slice(at, end < 0 ? undefined : end);
  const window = tight('mac/Sources/ChromaGlassNative/ShowWindow.swift');
  const builtOnFolder = window.includes('MetalProjectorChoice(dataDir:launch.dataDir)') && klass.includes('ProjectorChoice(store:ShowStore(dataDir:dataDir))');
  const guarded = /ifProcessInfo\.processInfo\.environment\["CHROMAGLASS_USER_DATA"\]==nil,defaults\.object\(forKey:ProjectorChoice\.oldKey\)!=nil\{rule\.adopt\(old:defaults\.bool\(forKey:ProjectorChoice\.oldKey\)\)defaults\.removeObject\(forKey:ProjectorChoice\.oldKey\)\}/.test(klass);
  const defaultsUses = (klass.match(/defaults\.|UserDefaults/g) ?? []).length;
  const onlyRule = klass.includes('varchosen:Bool{rule.chosen(forced:forced)}') && klass.includes('ProjectorChoice.forced(environment:ProcessInfo.processInfo.environment)') && /funcset\(_on:Bool\)\{rule\.set\(on\)/.test(klass);
  // The probe never writes with the run's word, so its "byte for byte" line holds the rule;
  // this holds the app: the run's word reaches only `chosen(forced:)`, which reads, and no
  // write anywhere is handed it.
  const core = tight('mac/Sources/ChromaGlassShellCore/ProjectorChoice.swift');
  const chosenAt = core.indexOf('publicfuncchosen(forced:Bool?)->Bool{');
  const chosenBody = chosenAt < 0 ? null : core.slice(chosenAt, core.indexOf('}', chosenAt) + 1);
  const forcedNeverWritten = chosenBody === 'publicfuncchosen(forced:Bool?)->Bool{forced??word()??Self.onByDefault}'
    && !/set\((?:forced|chosen|rule\.chosen)/.test(klass) && (klass.match(/rule\.set\(/g) ?? []).length === 1;
  check('projector: the app keeps the choice in the launch\'s own folder, and reads the old defaults key only on its own folder, once',
    builtOnFolder && guarded && defaultsUses === 4 && onlyRule && forcedNeverWritten,
    `built on launch.dataDir: ${builtOnFolder}, old key read and removed only without CHROMAGLASS_USER_DATA: ${guarded}, defaults named ${defaultsUses} times (4 in that guard: the store and its three asks), word, run's word and writes all the rule's: ${onlyRule}, the run's word only read, never written: ${forcedNeverWritten}`);
}
