// Which plate a launch of the native Mac app plays (PLAN.md 13-native-6g): the rule in
// mac/Sources/ChromaGlassShellCore/PlateChoice.swift, driven through `cgshell-probe
// platechoice` on throwaway data folders. Part of `npm run macshell`'s core, so it runs
// wherever Swift does.
//
// Since 13-native-6g the plate is drawn by the Metal helper unless something says
// otherwise, and three things can say otherwise: the performer (View → Plate Drawn by
// Metal), a helper that would not open in this build, and one run's environment. What a
// performer loses if the rule is wrong is either the plate (a build whose helper cannot
// open tries it again at every launch and each time falls back mid-start) or the switch
// (one failure, or somebody's check run, and Metal is off for ever without a word, which
// is how the first version of the item behaved: one Bool in the defaults every copy of
// the app shares, PLAN 13-native-6b-14g). So each line below is a promise read from
// show.json on disk by this script wherever a write is claimed, never from what the
// probe says it wrote:
//   - with nothing kept, the next launch plays the Metal plate, and asking writes nothing;
//   - the performer's word is kept either way, beside the show's key and anything else
//     in show.json, in a file only its owner reads;
//   - a refusal holds for the build that failed and no other, keeps the performer's
//     word, and never turns a kept "off" into "on";
//   - ticking the item again clears the refusal;
//   - CG_METAL_PLATE=1 or 0 is one run's word and leaves the file byte for byte; any
//     other value is no word at all;
//   - a check launch plays the page's plate unless that run forces the other;
//   - the choice lives in the launch's own data folder, so a copy pointed at its own
//     folder (CHROMAGLASS_USER_DATA, as every check launch is) cannot touch the
//     performer's: a refusal in one folder leaves the other's file byte for byte, and
//     the app is read to see it hands the rule that folder and no longer asks the
//     defaults (the app's own half compiles only on a Mac, so it is held by reading it,
//     as macshell-host.mjs holds Launch.swift's);
//   - a field of the wrong shape reads as nothing kept;
//   - a build's name: version and number for a packed app, the binary's own date for
//     one run from the repository, so a rebuild there is a new build.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BUILD = '1.3.2900 (2900)';
const LATER = '1.3.2901 (2901)';

export function plateCore({ check, probeSays, scratch, root }) {
  const said = (...args) => {
    const r = probeSays('platechoice', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe platechoice ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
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
    return text === null ? null : JSON.parse(text).plateByMetal;
  };
  // Two values are the same whatever order their fields were written in: the store happens
  // to write its keys sorted, and a line here that held only while it did would be asking
  // about the writer's habit and not about what was kept.
  const sorted = (v) => (Array.isArray(v) ? v.map(sorted)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

  // ── nothing kept: Metal, and a question writes nothing ──
  const a = folder('plate-a');
  const fresh = said(a, BUILD);
  check('with nothing kept the next launch plays the Metal plate, and asking writes no file',
    fresh.default === true && fresh.next === true && fresh.plays === true && !('word' in fresh) && !('refusedBy' in fresh) && bytes(a) === null,
    `${JSON.stringify(fresh)}, show.json ${bytes(a) === null ? 'absent' : 'written'}`);

  // ── the performer's word, kept beside what show.json already holds ──
  const KEY = '{"key":"12345678","show":{"cues":[1,2,3]},"osc":{"mode":"local"}}';
  writeFileSync(join(a, 'show.json'), KEY, { mode: 0o644 });
  const off = said(a, BUILD, 'toggle');
  const offKept = kept(a);
  const whole = JSON.parse(bytes(a));
  check('unticking the item keeps "off" in show.json, and the next launch plays the page\'s plate',
    same(offKept, { word: false }) && off.next === false && off.plays === false, `on disk ${JSON.stringify(offKept)}, probe ${JSON.stringify(off)}`);
  check('the write keeps the show\'s key and every other field, in a file only its owner reads',
    whole.key === '12345678' && same(whole.show, { cues: [1, 2, 3] }) && same(whole.osc, { mode: 'local' }) && (statSync(join(a, 'show.json')).mode & 0o777) === 0o600,
    `fields ${Object.keys(whole).sort().join(', ')}, mode ${(statSync(join(a, 'show.json')).mode & 0o777).toString(8)}`);
  const on = said(a, BUILD, 'toggle');
  check('ticking it again keeps "on"', same(kept(a), { word: true }) && on.next === true && on.plays === true, `on disk ${JSON.stringify(kept(a))}, probe ${JSON.stringify(on)}`);

  // ── a refusal is this build's, not the app's ──
  const refused = said(a, BUILD, 'refuse');
  const refusedKept = kept(a);
  check('a helper that would not open turns the plate off for the build that failed, and the performer\'s word is kept',
    same(refusedKept, { refusedBy: BUILD, word: true }) && refused.next === false && refused.plays === false,
    `on disk ${JSON.stringify(refusedKept)}, probe ${JSON.stringify(refused)}`);
  const before = bytes(a);
  const later = said(a, LATER);
  check('the build after it tries the Metal plate again, and its asking changes nothing on disk',
    later.next === true && later.plays === true && bytes(a) === before, `${JSON.stringify(later)}, file ${bytes(a) === before ? 'unchanged' : 'changed'}`);
  const again = said(a, BUILD);
  check('control: the build that failed still plays the page\'s plate at its next launch', again.next === false && again.plays === false, JSON.stringify(again));
  const cleared = said(a, BUILD, 'toggle');
  check('ticking the item in the refused build clears the refusal',
    same(kept(a), { word: true }) && cleared.next === true, `on disk ${JSON.stringify(kept(a))}, probe ${JSON.stringify(cleared)}`);

  // A performer who chose the page's plate keeps it through a refusal and a new build:
  // the refusal is a reason to stay off, never a reason to come on.
  const b = folder('plate-b');
  said(b, BUILD, 'toggle');
  const offRefused = said(b, BUILD, 'refuse');
  const offLater = said(b, LATER);
  check('a refusal never turns a kept "off" into "on", in that build or the next',
    same(kept(b), { refusedBy: BUILD, word: false }) && offRefused.next === false && offLater.next === false,
    `on disk ${JSON.stringify(kept(b))}, same build ${offRefused.next}, later build ${offLater.next}`);

  // ── one run's word ──
  const bBefore = bytes(b);
  const forcedOn = said(b, BUILD, 'CG_METAL_PLATE=1');
  const c = folder('plate-c');
  const forcedOff = said(c, BUILD, 'CG_METAL_PLATE=0');
  const noWord = ['CG_METAL_PLATE=yes', 'CG_METAL_PLATE=', 'CG_METAL_PLATE=true', 'CG_METAL_PLATE=2'].map((pair) => [pair, said(c, BUILD, pair)]);
  const heard = noWord.filter(([, r]) => 'forced' in r || r.plays !== true).map(([pair]) => pair);
  check('CG_METAL_PLATE=1 plays the Metal plate over a kept "off" and a refusal, for that run only: the file is byte for byte',
    forcedOn.forced === true && forcedOn.plays === true && forcedOn.next === false && bytes(b) === bBefore,
    `${JSON.stringify(forcedOn)}, file ${bytes(b) === bBefore ? 'unchanged' : 'changed'}`);
  check('CG_METAL_PLATE=0 plays the page\'s plate over the default, for that run only: nothing is written',
    forcedOff.forced === false && forcedOff.plays === false && forcedOff.next === true && bytes(c) === null,
    `${JSON.stringify(forcedOff)}, show.json ${bytes(c) === null ? 'absent' : 'written'}`);
  check('any other value of CG_METAL_PLATE is no word at all', heard.length === 0, heard.length ? `taken as a word: ${heard.join(', ')}` : noWord.map(([pair]) => pair).join(', '));

  // ── a check launch ──
  const checkRun = said(c, BUILD, 'check');
  const checkOn = said(c, BUILD, 'check', 'CG_METAL_PLATE=1');
  const checkOff = said(c, BUILD, 'check', 'CG_METAL_PLATE=0');
  check('a check launch plays the page\'s plate though the next real launch plays Metal, unless that run forces the Metal plate',
    checkRun.plays === false && checkRun.next === true && checkOn.plays === true && checkOff.plays === false && bytes(c) === null,
    `check ${checkRun.plays} (next ${checkRun.next}), forced on ${checkOn.plays}, forced off ${checkOff.plays}`);

  // ── each data folder its own (13-native-6b-14g) ──
  const aBefore = bytes(a);
  const d = folder('plate-d');
  said(d, BUILD, 'refuse');
  said(d, BUILD, 'toggle');
  said(d, BUILD, 'toggle');
  const mine = said(a, BUILD);
  check('a refusal and two picks in another data folder leave this one\'s show.json byte for byte, and its next launch as it was',
    bytes(a) === aBefore && mine.next === true && same(kept(d), { word: false }), `this folder ${bytes(a) === aBefore ? 'unchanged' : 'changed'}, the other ${JSON.stringify(kept(d))}`);
  // The app's half of that promise: it hands the rule this launch's own folder, before the
  // helper is asked for, and no longer asks the defaults, which every copy of the app with
  // the same bundle id shares whatever folder it was pointed at.
  // Read with every space and line break taken out, so how the Swift is laid out (an
  // argument per line, as the call that makes the rule is written) is not what is asked.
  const tight = (path) => readFileSync(join(root, path), 'utf8').replace(/\s+/g, '');
  const under = tight('mac/Sources/ChromaGlassNative/PlateUnderPage.swift');
  const delegate = tight('mac/Sources/ChromaGlassNative/AppDelegate.swift');
  // The class alone, to where the next one begins (none does today): a call written in
  // some later class is not this one's.
  const at = under.indexOf('finalclassPlateByMetalChoice');
  const next = at < 0 ? -1 : under.indexOf('finalclass', at + 1);
  const klass = at < 0 ? '' : under.slice(at, next < 0 ? undefined : next);
  const handed = klass.includes('PlateChoice(store:ShowStore(dataDir:dataDir)');
  const begins = delegate.indexOf('PlateByMetalChoice.begin(dataDir:launch.dataDir)');
  const asks = delegate.indexOf('DawnPlate.options(');
  // The old key, anywhere in the app or the core: a second reader of it would be the
  // shared defaults asked again by another door.
  const swift = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? swift(join(dir, f.name))
    : f.name.endsWith('.swift') ? [join(dir, f.name)] : []));
  const oldKey = swift('mac/Sources').filter((path) => readFileSync(join(root, path), 'utf8').includes('plateDrawnByMetal'));
  check('the app hands the rule this launch\'s own data folder before it asks for the helper, and asks the shared defaults nothing',
    handed && !klass.includes('UserDefaults') && oldKey.length === 0
      && begins > 0 && asks > begins && (delegate.match(/PlateByMetalChoice\.begin\(/g) ?? []).length === 1,
    `the class ${at < 0 ? 'not found' : 'found'}, the rule made on the launch's folder: ${handed}, begin at ${begins}, the helper asked at ${asks}, UserDefaults in the class: ${klass.includes('UserDefaults')}, files still naming the old key: ${oldKey.join(', ') || 'none'}`);

  // What the rule is told is the app's to get right, and the probe above cannot see it: the
  // rule was proved on words the probe handed it. Three places where the app could hand it
  // something else and every line above stay green (found by breaking each in turn): the
  // run's word read from somewhere other than this process's environment, a check launch
  // not named to the rule, and a failure under the run's word written down as the
  // performer's. The app's half builds only on a Mac, so here its source is read for the
  // three; the Mac's own reading (docs/plan/needs/13-native-6g-mbp.md) is the launches.
  const fromEnvironment = klass.includes('staticletforced=PlateChoice.forced(environment:ProcessInfo.processInfo.environment)');
  const namesChecks = klass.includes('check=args.contains("--check-eval")||args.contains("--dawn-plate")')
    && klass.includes('chosenAtLaunch=made.plays(forced:forced,check:check)');
  const refusals = klass.match(/choice\?\.refuse\(\)/g) ?? [];
  const wordNotKept = klass.includes('ifforced==nil{choice?.refuse()}') && refusals.length === 1;
  check('the app tells the rule the run\'s own word and whether this is a check launch, and writes no refusal under the run\'s word',
    fromEnvironment && namesChecks && wordNotKept,
    `the word read from this process's environment: ${fromEnvironment}, both check doors named and handed to the rule: ${namesChecks}, the one refusal (${refusals.length} written) only when no word was given: ${wordNotKept}`);

  // ── a field of the wrong shape ──
  const e = folder('plate-e');
  const shapes = ['{"plateByMetal":"off"}', '{"plateByMetal":false}', '{"plateByMetal":{"word":"no","refusedBy":7}}', '{"plateByMetal":[false]}', 'not json'];
  const misread = shapes.filter((text) => {
    writeFileSync(join(e, 'show.json'), text);
    const r = said(e, BUILD);
    return r.next !== true || 'word' in r || 'refusedBy' in r;
  });
  check('a field of the wrong shape reads as nothing kept', misread.length === 0, misread.length ? `misread: ${misread.join(' ')}` : `${shapes.length} shapes`);

  // ── a build's name ──
  const name = (...parts) => said('name', ...parts).build;
  const names = [name('version=1.3.2808', 'number=2808'), name('version=1.3.2808'), name('stamp=1766000000'), name('stamp=1766000060'), name('version=', 'number=9', 'stamp=1766000000'), name()];
  check('a packed app\'s build is its version and number; one run from the repository is its binary\'s date, so a rebuild is a new build',
    same(names, ['1.3.2808 (2808)', '1.3.2808', 'repository 1766000000', 'repository 1766000060', 'repository 1766000000', 'repository 0']), names.join(' | '));
}
