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
import { runInNewContext } from 'node:vm';
import { resizesCore } from './macshell-plateresizes.mjs';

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

  // ── a build's name is one commit's (PLAN 13-native-6g-4) ──
  // A refusal is kept against the build's name, so the question was whether two different
  // binaries can ever carry one name: if a re-run of the signed job reused it, a helper that
  // failed in the first binary would hold the plate off in the second, and the fix would be
  // to name a build by its binary's hash. Read from the workflow, the answer is no and the
  // hash is not needed. A packed build's version is `<major.minor>.<run number>`, and a
  // re-run of a GitHub run keeps its run number AND its commit (only the attempt changes),
  // so one name is always one commit. The release train never re-runs: it dispatches a new
  // run, which takes a new number. Two attempts of one run do make two binaries of one
  // commit under one name, but the publish step refuses a version already released, so at
  // most one of them ever reaches a performer. Each of those three facts is a line of the
  // workflow, held here so a change to any of them turns this line red and asks the
  // question again (macpack's own check holds that both bundle keys carry the version).
  const flow = readFileSync(join(root, '.github/workflows/desktop.yml'), 'utf8');
  const nativeAt = flow.indexOf('ChromaGlass Native is version');
  const versionStep = nativeAt < 0 ? '' : flow.slice(flow.lastIndexOf('- name: Which version', nativeAt), nativeAt);
  const byRun = /cut -d\. -f1-2\)\.\$\{GITHUB_RUN_NUMBER\}/.test(versionStep) && !/ATTEMPT|run_attempt|github\.sha/i.test(versionStep);
  const refusesTwice = /tag="native-v\$VERSION"[\s\S]*?gh release view "\$tag"[^\n]*already released"; exit 1/.test(flow);
  // A build that is not a release keeps package.json's version, one name for many commits,
  // and that is safe only because such a build is never published. So the run number must be
  // taken under exactly the condition the publishing job runs on: read both, and the branch
  // that picks between them, or a release with RELEASE left empty would pass this line.
  const releaseWhen = "inputs.native_release && github.ref == 'refs/heads/main'";
  const takesNumberWhenReleased = versionStep.includes(`RELEASE: \${{ ${releaseWhen} && 'yes' || '' }}`)
    && /if \[ -n "\$RELEASE" \]; then v="\$\(echo "\$base" \| cut -d\. -f1-2\)\.\$\{GITHUB_RUN_NUMBER\}"; else v="\$base"; fi/.test(versionStep);
  const publishAt = flow.indexOf('\n  native-release:');
  const publishWhen = publishAt < 0 ? '' : flow.slice(publishAt, flow.indexOf('runs-on:', publishAt));
  const publishesOnlyThen = publishWhen.includes(`if: \${{ ${releaseWhen} }}`);
  check('a released build\'s name is one commit\'s: a release takes the run\'s number (kept by a re-run, with its commit) on the very condition the publish job runs on, and a version already released is never published again',
    byRun && takesNumberWhenReleased && publishesOnlyThen && refusesTwice,
    `version from the run number and nothing else: ${byRun}, taken when released: ${takesNumberWhenReleased}, published only then: ${publishesOnlyThen}, publish refuses an existing native-v tag: ${refusesTwice}`);

  try {
    fallbackCore({ check, probeSays, root });
  } catch (err) {
    check('the plate fallback part ran to its end', false, String(err?.stack ?? err));
  }
  try {
    surfacesCore({ check, probeSays, root });
  } catch (err) {
    check('the plate surfaces part ran to its end', false, String(err?.stack ?? err));
  }
  try {
    resizesCore({ check, probeSays, root });
  } catch (err) {
    check('the plate resizes part ran to its end', false, String(err?.stack ?? err));
  }
}

// What the app does when a Metal helper ends in the middle of a set (PLAN 13-native-6b-14e,
// 6c-8, 6b-14b): the rule in mac/Sources/ChromaGlassShellCore/PlateFallback.swift, driven
// through `cgshell-probe platefallback`, and the app's half (AppKit, a Mac's only) read from
// its source. Before this, a wall helper that ended left the page holding the Metal plate's
// doors and drawing nothing: a black plate to the end of the launch, at a show. The real
// kill-the-helper reading is the Mac's (docs/plan/needs/13-native-6b-14e-mbp.md); what can be
// held here is that each decision is the right one and that the app acts on it:
//   - only a helper that ended on its own (status not 0) counts, and only a chosen wall
//     (the default or the performer's tick) gives its plate back; a Preview's ending is told;
//   - the page's plate scripts come out by source and every other script stays, in order;
//   - an ended Preview helper is made again at the page's next `open` and at nothing else;
//   - a move to a screen of another backing scale scales the page's ratio (its zoom kept)
//     and asks the helper for surfaces of the new size, and none when they already fit;
//   - the note reaches the page as text: no character in it can end the script or make markup;
//   - an open the helper gave up on (its own word `{ opened: null, error }`, 13-native-6b-29)
//     is read as one, with its reason, and no other line of the helper's is: not the fault
//     beside it, not a lost device's fault, not a failed resize or grab.
export function fallbackCore({ check, probeSays, root }) {
  const says = (...args) => {
    const r = probeSays('platefallback', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe platefallback ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ── what an ending asks for ──
  const cases = [
    ['wall', 1, 1, 'takeBack'], ['wall', 15, 1, 'takeBack'], ['wall', -9, 1, 'takeBack'],
    ['wall', 0, 1, 'nothing'], ['wall', 1, 0, 'nothing'],
    ['draft', 1, 1, 'previewDown'], ['draft', 6, 0, 'previewDown'], ['draft', 0, 1, 'nothing'],
  ];
  const wrongStep = cases.filter(([p, st, ch, want]) => says('step', p, String(st), String(ch)).step !== want);
  check('a chosen wall whose helper ends on its own gives its plate to the page; one let go (status 0) or a measuring run does not; a Preview\'s ending is told',
    wrongStep.length === 0, wrongStep.length ? `wrong: ${wrongStep.map((c) => c.join(' ')).join('; ')}` : `${cases.length} cases`);
  const badArgs = probeSays('platefallback', 'step', 'projector', '1', '1').status;
  check('an ending of a plate that is neither wall nor Preview is refused, not guessed', badArgs === 64, `status ${badArgs}`);

  // ── an open the helper gave up on (13-native-6b-29) ──
  // Seen on the laptop: the helper threw in its open (a surface the app named was gone by
  // the time it was imported), said a `crash` fault and lived on, so nothing ended, nothing
  // told the app, and the stage waited on "Starting the graphics" for a `ready` that could
  // not come. A fault alone cannot be the rule: a lost device says one too and comes back
  // on a new device, and a line the helper cannot read says one and harms nothing. So the
  // helper says its own word after the fault, only when an `open` will not be answered, and
  // these are that word's known answers: the reason is the error's first line (the rest is
  // a stack, no use in a note or a report), cut at 200 characters, and "no reason given"
  // when there is none. The lines that must NOT read as a failed open are the ones that
  // travel beside it on the same pipe: the engine's typed messages (whatever else they
  // carry), the helper's other words, and an answer that did open.
  const stack = 'Error: importIOSurface: no IOSurface 280\n    at openSurfaces (scripts/dawnplate-host.mjs:476:13)\n    at engineIn';
  const long = 'x'.repeat(300);
  const gaveUp = [
    [{ opened: null, error: stack }, 'Error: importIOSurface: no IOSurface 280'],
    [{ opened: null, error: '  spaces kept out  \r\nsecond line' }, 'spaces kept out'],
    [{ opened: null }, 'no reason given'], [{ opened: null, error: '' }, 'no reason given'], [{ opened: null, error: '\n\n' }, 'no reason given'],
    [{ opened: null, error: 7 }, 'no reason given'], [{ opened: false, error: 'x' }, 'x'], [{ opened: null, error: long }, long.slice(0, 200)],
    [{ type: 'fault', kind: 'crash', message: stack }, null], [{ type: 'fault', kind: 'deviceLost', message: 'device lost' }, null],
    [{ type: 'fault', kind: 'crash', message: stack, opened: null, error: stack }, null], [{ type: 'ready', opened: null }, null],
    [{ opened: { width: 640, height: 360 } }, null], [{ resized: null, error: 'no such size' }, null], [{ grab: null, error: 'no frame yet' }, null],
    [{ error: 'opened' }, null], [{ drawn: 3 }, null], [{}, null],
  ].map(([line, want]) => [JSON.stringify(line), want]).concat([['["opened"]', null], ['"opened"', null], ['opened', null], ['', null]]);
  const heard = gaveUp.map(([line, want]) => [line, want, says('openfailed', line)]);
  const misheard = heard.filter(([, want, got]) => got.failed !== want);
  const status = heard[0][2].status;
  check('an open the helper gave up on is read as one, with the first line of its reason (cut at 200), and no other line of the helper\'s is: not a fault, a lost device, a failed resize or grab, or an open that opened',
    misheard.length === 0, misheard.length ? `misread: ${misheard.map(([l, want, got]) => `${l.slice(0, 80)} → ${JSON.stringify(got.failed)} (want ${JSON.stringify(want)})`).join('; ')}` : `${gaveUp.length} lines`);
  // The status the plate ends with on that word is a number no process ends with (an exit is
  // 0…255, a signal's is positive), so a report tells a failed open from a helper that died;
  // and it must ask for what a helper's own ending asks for, or the word changes nothing.
  const asks = [says('step', 'wall', String(status), '1').step, says('step', 'draft', String(status), '1').step, says('step', 'wall', String(status), '0').step];
  check('a failed open ends the plate with a status no process ends with, and it asks what a helper\'s ending asks: the wall\'s plate back, a Preview\'s told, a measuring run\'s left',
    Number.isInteger(status) && status < 0 && same(asks, ['takeBack', 'previewDown', 'nothing']), `status ${status}: wall ${asks[0]}, Preview ${asks[1]}, not chosen ${asks[2]}`);

  // ── the scripts that come out ──
  const kept = says('keep', JSON.stringify(['door', 'engine', 'clear']), JSON.stringify(['bridge', 'midi', 'door', 'screens', 'engine', 'clear', 'check', 'engine'])).kept;
  check('the page\'s plate scripts come out by source, every other stays in its order (a door added twice goes both times)',
    same(kept, [0, 1, 3, 6]), JSON.stringify(kept));

  // ── a Preview helper made again at the next open, and at nothing else ──
  const lines = [
    ['{"type":"open","width":640,"height":360,"dpr":2}', true], ['{ "type" : "open" }', true],
    ['{"type":"opened"}', false], ['{"type":"close"}', false], ['{"type":"rect","rect":{}}', false],
    ['{"open":true}', false], ['["open"]', false], ['open', false], ['', false], ['{"type":["open"]}', false],
  ];
  const misread = lines.filter(([line, want]) => says('open', line).open !== want);
  check('an ended Preview helper is made again at the page\'s next open and at no other line',
    misread.length === 0, misread.length ? `misread: ${misread.map(([l]) => l).join(' ')}` : `${lines.length} lines`);

  // ── a screen of another backing scale ──
  const ratios = [says('dpr', '2', '2', '1').dpr, says('dpr', '2.5', '2', '1').dpr, says('dpr', '1', '1', '2').dpr, says('dpr', '2', '0', '1').dpr, says('dpr', '2', '2', 'nan').dpr];
  check('a move to a screen of another scale scales the page\'s ratio and keeps its zoom; a scale that is no number leaves it',
    same(ratios, [1, 1.25, 2, 2, 2]), ratios.join(' '));
  const at = (box) => JSON.stringify({ type: 'rect', rect: box });
  const box = { left: 0, top: 0, width: 800, height: 450 };
  const smaller = says('resize', at(box), '1', '1600', '900').resize;
  const fits = says('resize', at(box), '2', '1600', '900').resize;
  const odd = says('resize', at({ left: 12.5, top: 40, width: 100.25, height: 499.75 }), '2', '200', '999').resize;
  check('after the move the helper is asked for surfaces at the new ratio, by its own rounding, and not asked when they fit (a canvas at the window\'s left edge too)',
    same(smaller, [800, 450]) && fits === null && same(odd, [201, 1000]), `2x→1x ${JSON.stringify(smaller)}, already 2x ${JSON.stringify(fits)}, 100.25×499.75 at 2x ${JSON.stringify(odd)}`);

  // ── the note, run as the page would ──
  const shown = (script) => {
    const made = [];
    const node = () => ({ attrs: {}, style: {}, textContent: '', setAttribute(k, v) { this.attrs[k] = v; }, remove() { this.gone = true; } });
    const timers = [];
    const document = { createElement: () => { const n = node(); made.push(n); return n; }, body: { appendChild: (n) => { n.shown = true; } }, documentElement: { appendChild: (n) => { n.shown = true; } } };
    const value = runInNewContext(script, { document, setTimeout: (f, ms) => { timers.push(ms); f(); }, requestAnimationFrame: (f) => f() });
    return { made, timers, value };
  };
  const hard = 'Quote " back \\ slash </script><b>x</b> \u2028line\u2029 ${x} `tick` \'s';
  const wall = says('note', 'wall', '1');
  const hardScript = says('script', hard).script;
  const ran = [shown(wall.script), shown(hardScript), shown(says('note', 'draft', '1').script)];
  const texts = ran.map((r) => r.made[0]?.textContent);
  check('the note reaches the page as its own words, as text, whatever they hold, and goes by itself',
    texts[0] === wall.text && texts[1] === hard && texts[2] === says('note', 'draft', '1').text
      && !/<\/script/i.test(hardScript) && !/[\u2028\u2029]/.test(hardScript)
      && ran.every((r) => r.made.length === 1 && r.made[0].shown && r.made[0].attrs.role === 'status' && /pointer-events:\s*none/.test(r.made[0].style.cssText) && r.made[0].gone && r.value === undefined),
    `texts ${JSON.stringify(texts)}, timers ${ran.map((r) => r.timers.join('/')).join(' ')}`);

  // ── the take-back in place, run as the page would (13-native-6b-14i) ──
  // The script is run against a stand-in window and document, once with a page that takes
  // the event (a listener that calls preventDefault, as plateMac.ts's does) and once with a
  // page that does not (a page from before the item): the first must answer true and take
  // the clear style off, the second must answer false and leave it, so the app reloads.
  // The event's name is read from the page's own source too, so the two spellings of the
  // contract cannot drift apart without this line going red.
  const back = says('takeback', 'The Metal plate stopped.');
  const takeBack = (takes) => {
    const heard = [];
    let removed = 0;
    class CustomEvent { constructor(type, init) { this.type = type; this.cancelable = !!init?.cancelable; this.defaultPrevented = false; } preventDefault() { if (this.cancelable) this.defaultPrevented = true; } }
    const window = { dispatchEvent(e) { heard.push(e.type); if (takes && e.type === back.event) e.preventDefault(); return !e.defaultPrevented; } };
    const document = { getElementById: (id) => (id === back.styleId ? { remove() { removed++; } } : null) };
    const value = runInNewContext(back.script, { window, document, CustomEvent });
    return { value, heard, removed };
  };
  const took = takeBack(true);
  const left = takeBack(false);
  // The page spells the event once, in lib/macApp.ts (since 13-native-9c-3, so the live
  // console hears the same take-back the plate does); plateMac.ts re-exports it.
  const pageSays = readFileSync(join(root, 'src/lib/macApp.ts'), 'utf8').match(/PLATE_TAKEN_BACK = '([^']+)'/)?.[1];
  check('the take-back in place: a page that takes the event answers true and loses the clear style; one that does not answers false and keeps it; the page spells the event alike',
    took.value === true && took.removed === 1 && same(took.heard, [back.event]) && left.value === false && left.removed === 0 && same(left.heard, [back.event])
      && pageSays === back.event && back.event.length > 0,
    `taken ${JSON.stringify(took)}, not taken ${JSON.stringify(left)}, app says ${back.event}, page says ${pageSays}`);

  // ── the app acts on it (AppKit: read from the source; the Mac's reading is the needs file) ──
  const tight = (path) => readFileSync(join(root, path), 'utf8').replace(/\s+/g, '');
  const app = tight('mac/Sources/ChromaGlassNative/AppDelegate.swift');
  const plate = tight('mac/Sources/ChromaGlassNative/DawnPlate.swift');
  const under = bare(readFileSync(join(root, 'mac/Sources/ChromaGlassNative/PlateUnderPage.swift'), 'utf8'));
  const show = tight('mac/Sources/ChromaGlassNative/ShowWindow.swift');
  const wired = app.includes('PlateFallback.step(plate:.wall,status:status,chosen:wall.chosen)==.takeBackelse{return}')
    && app.includes('show.engine=nil') && app.includes('show.engineDraft=nil') && app.includes('wall.retire()')
    && app.includes('show.takePlateBack(note:PlateFallback.note(.wall,status:status))');
  // The page is asked first and reloaded only when it did not take the plate in place
  // (13-native-6b-14i): on true the note straight away, and only through the script
  // that asks the page's mark (6b-14n, whose own lines are macshell-lost.mjs's); the reload
  // and the plain note after it otherwise, and the clear style carries the id the script removes.
  const takenBack = under.slice(under.indexOf('functakePlateBack('), under.indexOf('funcnote(_text:String)'));
  const told = plate.includes('onEnded?(status)') && under.includes('scripts.removeAllUserScripts()')
    && /^functakePlateBack\(note:String\)\{[^]*web\.evaluateJavaScript\(PlateFallback\.takeBackScript\(note\)\)\{\[weakself\]value,_inguardletselfelse\{return\}if\(valueas\?Bool\)==true\{AppLog\.say\("metal","[^"]*"\)self\.web\.evaluateJavaScript\(PlateFallback\.noteUnlessKnownScript\(note\)\)\{laid,errorin[^]*\}return\}AppLog\.say\("metal","[^"]*"\)self\.afterLoad=\{\[weakself\]inself\?\.note\(note\)\}self\.web\.reload\(\)\}\}$/.test(takenBack)
    // Said once on each way and by nothing else in it: a second note would be over the picture.
    && takenBack.split('note(note)').length === 2 && takenBack.split('noteUnlessKnownScript(').length === 2 && !takenBack.includes('noteScript(')
    && under.includes("s.id='\\(PlateFallback.clearStyleId)'") && show.includes('afterLoad?();afterLoad=nil');
  const remade = app.includes('guardPlateFallback.isOpen(line)else{returnnil}') && app.includes('self.draft(of:plate,show:show,line:line)?.fromPage(line)')
    && app.includes('show?.note(PlateFallback.note(.draft,status:status))');
  // The function itself, not any resize with the page's dpr: the box's own resize already
  // sent one before this change, so a looser match would pass on main's code.
  const rescaled = plate.includes('made.onScale={[weakself]from,toinself?.rescaled(from:from,to:to)}')
    && /privatefuncrescaled\(from:Double,to:Double\)\{pageDpr=PlateFallback\.dpr\(page:pageDpr,from:from,to:to\)guard[^}]*PlateFallback\.resize\(place:p,dpr:pageDpr[\s\S]*?send\(\["resize":\[[^\]]*"dpr":pageDpr/.test(plate)
    && under.includes('onScale?(was,now)') && under.includes('funcrebase(){lastScale=scale}') && plate.includes('heldOpen=m') && /pageDpr=\(m\["dpr"\]as\?Double\)[^;]*?\?\?2under\?\.rebase\(\)heldOpen=m/.test(plate)
    && /privatefuncfit\(\)->\(width:Int,height:Int\)\{[^}]*?rescale\(\)guardletp=place/.test(under);
  check('the app acts on each: a wall\'s end takes the plate back in place (reloading only a page that cannot) with the note, a Preview\'s is told and remade at its next open, a scale change resizes the helper',
    wired && told && remade && rescaled, `take back wired ${wired}, taken in place or reloaded ${told}, Preview remade ${remade}, rescaled ${rescaled}`);

  // ── the failed open, said by the helper and acted on by the plate (13-native-6b-29) ──
  // Read from the sources, as the lines above: the helper says the word in the one place an
  // open can fail (the catch around it; the wire's reader looks at the `type` alone, so a
  // line it drops is never an open and that branch says the fault and nothing more), after
  // the fault and never for another message; the plate hears it before its catch-all `error`
  // branch (which only records), counts as ended from then on (so the app makes a Preview's
  // helper again at its next open), refuses the build as a helper's ending does, and tells
  // `onEnded` once with the core's status, the same closure a helper's own ending runs.
  // Whether the stage really leaves "Starting the graphics" is the Mac's reading
  // (docs/plan/needs/13-native-6b-29-mbp.md); the helper's half runs for real in
  // `npm run enginehelper -- --open-only`.
  const host = tight('scripts/dawnplate-host.mjs');
  // Where a plate is given up since 13-native-6b-29b, for this reason and three others (macshell-platewatch.mjs).
  const gives = tight('mac/Sources/ChromaGlassNative/DawnPlateWatch.swift');
  const said = host.includes("functionopenFailed(message){say({opened:null,error:message});}")
    && /say\(\{type:'fault',kind:'crash',message\}\);if\(m\.type==='open'\)\{closeHalfOpen\(\);openFailed\(message\);\}\}/.test(host)
    // Letting go of the engine without closing it reads the same from outside (nothing to resize), so its close is held here.
    && host.includes('functioncloseHalfOpen(){if(!app)return;consthalf=app;app=null;closedApps.push(half);lives.closes++;try{half.close();}catch')
    && /if\(!m\)\{say\(\{type:'fault',kind:'crash',message:`[^`]*`\}\);return;\}/.test(host)
    && host.split('openFailed(').length - 1 === 2;
  const acted = /\}elseifletwhy=PlateFallback\.openFailed\(m\)\{openGaveUp\(why\)\}elseiflete=m\["error"\]as\?String\{/.test(plate)
    && plate.includes('varended:Bool{helperEnded||gaveUp}')
    // The app's two closures take the status straight to the core's rule, nothing between
    // (a guard on the status's sign there would drop this one, which is below zero).
    && app.includes('plate.onEnded={[weakself,weakshow]statusinguardletself,letshow,letwall=self.dawnPlateas?DawnPlateelse{return}guardPlateFallback.step(plate:.wall,status:status,chosen:wall.chosen)==.takeBackelse{return}show.engine=nil')
    && app.includes('plate.onEnded={[weakshow]statusinifPlateFallback.step(plate:.draft,status:status,chosen:true)==.previewDown{show?.note(PlateFallback.note(.draft,status:status))}}')
    && gives.includes('funcopenGaveUp(_why:String){giveUp("thehelpercouldnotopentheplate:\\(why)",refusal:"itshelpercouldnotopentheplate:\\(why)",status:PlateFallback.openFailedStatus)}')
    && gives.includes('privatefuncgiveUp(_what:String,refusal:String,status:Int32){errors.append(what)guardoptions.page,!helperEnded,!gaveUpelse{return}gaveUp=truestopAsking()report()ifoptions.draft{under?.show(false)}ifoptions.chosen{PlateByMetalChoice.refuse(refusal)}lettell=onEndedonEnded=niltell?(status)}');
  check('the helper says the word after the fault wherever an open fails and for no other message; the plate hears it before its catch-all, counts as ended, refuses the build and tells the app once',
    said && acted, `helper says it ${said}, plate acts on it ${acted}`);
}

// Swift with every comment taken out and then every space: `//` to the end of its line and
// `/* */` blocks (which nest in Swift), but never inside a string, where `//` is text (a
// URL). A string is followed from quote to quote with `\` taking the next character with
// it, and ends at its line's end at the latest, so one unpaired quote cannot swallow the
// rest of the file. Not a Swift lexer: a quote inside an interpolation and a `"""` block
// are read as shorter strings, which is safe here because nothing these checks look for
// stands inside one. Shared with `macshell-plateseen.mjs` (13-native-1h-13).
export const bare = (text) => {
  let out = '';
  let depth = 0;
  let inString = false;
  for (let i = 0; i < text.length;) {
    const two = text.slice(i, i + 2);
    if (depth > 0) {
      if (two === '/*') { depth++; i += 2; } else if (two === '*/') { depth--; i += 2; } else i++;
    } else if (inString) {
      if (text[i] === '\\') { out += two; i += 2; continue; }
      if (text[i] === '"' || text[i] === '\n') inString = false;
      out += text[i++];
    } else if (two === '//') {
      while (i < text.length && text[i] !== '\n') i++;
    } else if (two === '/*') {
      depth = 1;
      i += 2;
    } else {
      if (text[i] === '"') inString = true;
      out += text[i++];
    }
  }
  return out.replace(/\s+/g, '');
};

// What keeps a set of surfaces there for the helper that was told its numbers, and what row
// each surface is given (PLAN 13-native-6b-27 and 13-native-6b-25). Two faults, both read on
// the owner's Macs with the plate under the page.
//
// The plate never opened: a default launch drew 0 frames and the helper's fault said it found
// no surface of the number it was given, "made without kIOSurfaceIsGlobal?". The surfaces
// were made global; what was wrong is that they were gone. The app names a set in its open,
// and the helper looks the numbers up only once its engine has started, seconds later.
// Meanwhile the page's canvas box arrived a second time at another size, the plate made a new
// set in the old one's place, and the old set, which nothing but the plate held, was freed
// with the open still unanswered. Two things end it: the plate makes no new set and sends no
// resize until the open's `ready` (then one resize, to the latest box), and the set an open
// names is held by the core's `NamedSets` until that open is answered, whatever the plate
// keeps meanwhile. The second is the one this probe can run: `loose` is the plate as it was
// and `held` is the plate as it is, and the sets alive after each step are asked of the
// runtime (weak references), so a hold that held nothing would read exactly like `loose`.
//
// The helper ended at some widths: the app set a surface's row to width times the pixel's
// bytes by hand, and Dawn refuses a row that is not a multiple of 16 (5304 bytes at 1326 px
// of 4 bytes). The row is now asked of the system. Nothing here can make a surface, so that
// half, like the first fault's wait, is read from the app's source; the reading that counts
// is the Mac's (docs/plan/log/2026-12/24-plate-surfaces-held.md, "What the Mac showed").
//
// A reading of source is only as good as what it cannot be fooled by, and a review of this
// check (2026-12-24) found the first version fooled four ways, each printing every line ok:
// the right text in a trailing or a block comment beside the wrong code; the hold let go
// somewhere else as well (at a fault, at a close); a second, unguarded resize added beside
// the guarded one; and both `ended()` calls moved into one function. So every comment is
// dropped before reading, not only whole comment lines; the sites are counted as well as
// found, so one more hold, release, set or resize anywhere in the file is a red line here
// until this check is taught why it is safe; and the two ends are read where they stand.
export function surfacesCore({ check, probeSays, root }) {
  const says = (...args) => {
    const r = probeSays('platesurfaces', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe platesurfaces ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const read = (r) => `alive after each step ${JSON.stringify(r.alive)}, held ${JSON.stringify(r.held)}, the plate's own ${r.current}`;

  const loose = says('loose', 'name', 'name', 'answered', 'answered');
  check('with only the plate holding them, the set an open named is gone the moment a second set is made, before any answer: the fault, and the proof this probe sees a set go',
    same(loose.alive, [[0], [1], [1], [1]]) && same(loose.held, [0, 0, 0, 0]) && loose.current === 1, read(loose));

  const held = says('held', 'name', 'name', 'answered', 'answered');
  check('held by the core, an open\'s set is there until that open is answered, the oldest let go first, and the plate\'s own newest set is never the one let go',
    same(held.alive, [[0], [0, 1], [1], [1]]) && same(held.held, [1, 2, 1, 0]) && held.current === 1, read(held));

  const turn = says('held', 'name', 'answered', 'name', 'answered');
  check('an answer lets go only a set named before it: a set named after one answer is held for the next',
    same(turn.alive, [[0], [0], [1], [1]]) && same(turn.held, [1, 0, 1, 0]) && turn.current === 1, read(turn));

  const ended = says('held', 'name', 'name', 'ended');
  check('when the helper ends, every set it was told is let go at once, and only the plate\'s own is left',
    same(ended.alive, [[0], [0, 1], [1]]) && same(ended.held, [1, 2, 0]) && ended.current === 1, read(ended));

  const late = says('held', 'name', 'ended', 'answered', 'name');
  check('an answer that arrives with nothing held (a late `ready` after the end) lets nothing go and breaks nothing: the next open is held as any other',
    same(late.alive, [[0], [0], [0], [1]]) && same(late.held, [1, 0, 0, 1]) && late.current === 1, read(late));

  // The order the Mac reported: one open named, then a second box (a set the plate makes
  // for a resize, which no open names) before the helper has answered.
  const boxedLoose = says('loose', 'name', 'box', 'answered');
  check('in the order the fault was reported, with only the plate holding: the open\'s set is gone at the second box, before the helper could take it',
    same(boxedLoose.alive, [[0], [1], [1]]) && same(boxedLoose.held, [0, 0, 0]) && boxedLoose.current === 1, read(boxedLoose));
  const boxed = says('held', 'name', 'box', 'answered');
  check('in that same order held by the core: the open\'s set outlives the second box until the open is answered, and the box\'s set, which no open named, is never held and never let go',
    same(boxed.alive, [[0], [0, 1], [1]]) && same(boxed.held, [1, 1, 0]) && boxed.current === 1, read(boxed));

  // Which `ready` ends the wait (13-native-6b-27d). The plate sends no resize and asks for
  // no frame until its open is answered, and it took the first `ready` it heard for that
  // answer. A page that rebuilds its plate while the helper is still starting sends a second
  // open before the first one's `ready`: that `ready` is the first engine's, which the
  // helper closes next, and taking it for the second's let every new box make a set and send
  // a resize behind the second open, each but the last naming surfaces gone by the time the
  // helper reached it. `owed` is the core's answer after each step: is an open still to be
  // answered, counting one the plate keeps back for its canvas's box (`keep`, sent at the
  // next `name`)? A `ready` ends the wait only where it reads false.
  const waits = (r) => `an open still owed after each step ${JSON.stringify(r.owed)}`;
  check('one open, one `ready`: that `ready` ends the wait, as it always did',
    same(says('held', 'name', 'answered').owed, [true, false]), waits(says('held', 'name', 'answered')));
  check('a second open sent before the first one\'s `ready`: the first `ready` leaves the second open owed, so the wait goes on, and the second `ready` ends it',
    same(held.owed, [true, true, true, false]), waits(held));
  const keptBack = says('held', 'name', 'keep', 'answered', 'name', 'answered');
  check('a second open still kept back for its canvas\'s box when the first `ready` comes: owed though nothing is named, and still owed once sent, until its own `ready`',
    same(keptBack.owed, [true, true, true, true, false]) && same(keptBack.held, [1, 1, 0, 1, 0]), `${waits(keptBack)}, held ${JSON.stringify(keptBack.held)}`);
  check('an open sent after the last one was answered waits for its own `ready` and no other',
    same(turn.owed, [true, false, true, false]), waits(turn));
  const twiceKept = says('held', 'keep', 'keep', 'name', 'answered');
  check('an open kept back and replaced by a newer one before either was sent is one open to the helper: one `ready` ends the wait',
    same(twiceKept.owed, [true, true, true, false]), waits(twiceKept));

  // A close (13-native-6b-27f). The page can close its engine while the helper is still
  // starting it; the helper takes its lines in order, so the open's `ready` still comes,
  // after the close was written. With no open owed by then the plate took it for the
  // answer it waited for: it set itself up as ready, fitted the canvas's box and asked
  // for frames of an engine the helper closed on its very next line. The close stays
  // held (the helper looks the set up before it reads the close), and the core says
  // that `ready` is not one the plate waits for.
  const reads = (r) => `wanted at each \`ready\` ${JSON.stringify(r.wanted)}, ${read(r)}`;
  const shut = says('held', 'name', 'close', 'box', 'answered');
  check('a close sent before the open\'s `ready`: the set stays held until that `ready` comes, and it is not one the plate waits for',
    same(shut.wanted, [false]) && same(shut.held, [1, 1, 1, 0]) && same(shut.alive, [[0], [0], [0, 1], [1]]), reads(shut));
  const reopened = says('held', 'name', 'close', 'name', 'answered', 'answered');
  check('an open after that close: the closed open\'s `ready` is passed by and the new open\'s is the one that ends the wait',
    same(reopened.wanted, [false, true]) && same(reopened.owed, [true, true, true, true, false]), `${reads(reopened)}, ${waits(reopened)}`);
  const settled = says('held', 'name', 'answered', 'close', 'name', 'answered');
  check('a close after the open was answered closes nothing still to come: the next open\'s `ready` is wanted',
    same(settled.wanted, [true, true]), reads(settled));
  const two = says('held', 'name', 'name', 'close', 'name', 'answered', 'answered', 'answered');
  check('two opens unanswered at a close are both passed by, and only the one sent after it is wanted',
    same(two.wanted, [false, false, true]), reads(two));
  const again = says('held', 'name', 'close', 'name', 'close', 'name', 'answered', 'answered', 'answered');
  check('a second close before any `ready` counts every open sent so far, the ones the first close had and the one after it',
    same(again.wanted, [false, false, true]), reads(again));
  const gone = says('held', 'name', 'close', 'ended', 'name', 'answered');
  check('the helper\'s end forgets the closes with the sets: nothing of them is carried to a later open',
    same(gone.wanted, [true]), reads(gone));
  const keptShut = says('held', 'keep', 'close', 'name', 'answered');
  check('an open still kept back when the close comes was never sent, so it closes nothing: the next open\'s `ready` is wanted',
    same(keptShut.wanted, [true]) && same(keptShut.owed, [true, false, true, false]), `${reads(keptShut)}, ${waits(keptShut)}`);

  const badHow = probeSays('platesurfaces', 'kept', 'name').status;
  const badStep = probeSays('platesurfaces', 'held', 'name', 'forgotten').status;
  check('a way of holding or a step this probe does not know is refused, not guessed', badHow === 64 && badStep === 64, `status ${badHow} and ${badStep}`);

  const code = (path) => bare(readFileSync(join(root, path), 'utf8'));
  const count = (text, part) => text.split(part).length - 1;
  const kept = bare('let a = "cg://x" // named.answered()\n/* b /* c */ named.ended() */ let d = 1 // e');
  check('this check reads the app\'s code with every comment left out and its strings kept, so a sentence about a line cannot stand in for the line',
    kept === 'leta="cg://x"letd=1', `a line with a string, a trailing comment and a nested block comment read as ${kept}`);
  const plate = code('mac/Sources/ChromaGlassNative/DawnPlate.swift');

  // Both of the page's opens are named: the one sent under the page once its box is known,
  // and the one sent in its own window as it comes, or a close there would count nothing.
  const atOpen = plate.includes('frames.sync{resizing=false}named.name(surfaces)send(m)') && plate.includes('m["dpr"]=1named.name(surfaces)send(m)');
  const passBy = 'iftype=="ready"{letwanted=named.answered()guardwanted,named.noneOwed(kept:heldOpen!=nil)else{return}}';
  // Read from the head of `took`, so nothing tells the page or stamps a reading before the return.
  const tookBy = 'functook(_m:[String:Any],line:Data){iflettype=m["type"]as?String{' + passBy;
  const atReady = plate.includes(tookBy);
  // The whole head of the close: counted before anything that could leave early (its own
  // window never sets `engineOpen`), and the kept-back open let go, which the probe's `close`
  // takes as given.
  const atClose = plate.includes('case"close":closes+=1engineReady=falsenamed.closed()frames.async{[weakself]inself?.asking=false}engineOpen=falseheldOpen=nil');
  const atEnd = count(plate, 'named.ended()');
  // Where the two ends stand, not only how many: after the helper is marked ended, and
  // after the plate's own quit. And nothing else touches the hold: one declaration, never
  // assigned again (a fresh `NamedSets()` at a close would drop a set the helper is still
  // to take), one answer (a second, at a fault say, would let go a set no `ready` took),
  // and four uses in all, the naming, the answer and the two ends.
  const endsStand = plate.includes('helperEnded=truenamed.ended()') && plate.includes('if!helperEnded{send(["quit":true])}named.ended()');
  // The fifth use reads the hold and changes nothing in it: `noneOwed`, below (6b-27d).
  const touched = [count(plate, 'named='), count(plate, 'named.answered()'), count(plate, 'named.name('), count(plate, 'named.closed()'), count(plate, 'named.')];
  check('the app holds an open\'s set from before the open is sent until a `ready` answers it, tells the hold of a close, lets every set go when the helper ends and when the plate is let go, and touches the hold nowhere else',
    atOpen && atReady && atClose && atEnd === 2 && endsStand && plate.includes('privatevarnamed=NamedSets<[IOSurfaceRef]>()') && same(touched, [1, 1, 2, 1, 7]),
    `held before each open is sent ${atOpen}, let go at ready ${atReady}, told of a close ${atClose}, let go at an end in ${atEnd} places (2), each end where it belongs ${endsStand}; declared, answered, named, closed, used ${touched.join(', ')} times (1, 1, 2, 1, 7)`);

  // The wait ends in one place, and only on the core's word (13-native-6b-27d): the `ready`
  // is counted first, whatever the guard then says, and the guard asks whether any open is
  // still owed, the one kept back for its box included. Every `DawnPlate*.swift` is read for
  // a second place that sets it: the class is one, its files several (13-native-6b-22c). And
  // each way an open is kept back or let go is counted, so a new one is a red line here
  // until this check is taught what it owes the wait.
  const plateFiles = readdirSync(join(root, 'mac/Sources/ChromaGlassNative')).filter((f) => /^DawnPlate.*\.swift$/.test(f)).sort();
  const everyPlate = plateFiles.map((f) => code(`mac/Sources/ChromaGlassNative/${f}`)).join('');
  const waitEnds = plate.includes(passBy + 'iftype=="ready",!engineReady{engineReady=true');
  const setsReady = count(everyPlate, 'engineReady=true');
  const keeps = [count(everyPlate, 'heldOpen=m'), count(everyPlate, 'heldOpen=nil'), count(everyPlate, 'heldOpen=')];
  // And the `ready` passed by goes no further (13-native-6b-27g): not to the page, which was
  // told `ready` once for each open, nor to the launch's readings, which stamped the first
  // one as the plate being ready. The one telling of the page's lines stands after it.
  const telling = plate.indexOf('tell(text,type:type)');
  check('a `ready` for a closed or an older open is not passed to the page: the return stands ahead of the one telling',
    plate.includes(tookBy) && telling > plate.indexOf(tookBy) && count(plate, 'tell(text,type:type)') === 1,
    `the return at the head of took ${plate.includes(tookBy)}, the telling at ${telling}, ${count(plate, 'tell(text,type:type)')} telling (1)`);
  // A failed resize is answered `resized: null` (13-native-6b-27b), so the mark comes down on the key, whatever it holds.
  const liftsOnAny = plate.includes('elseifm.keys.contains("resized"){frames.async{[weakself]inself?.resizing=false}');
  check('the app lifts its "a resize is on its way" mark at any `resized` answer, a failed one\'s `null` too', liftsOnAny, `asked by the key ${liftsOnAny}`);
  check('the app ends its wait only at a `ready` that leaves no open owed, sent or kept back, and nowhere else',
    waitEnds && setsReady === 1 && plateFiles.includes('DawnPlate.swift') && same(keeps, [1, 2, 3]),
    `the guard reads the core's answer after the count ${waitEnds}; the wait is ended in ${setsReady} place (1) across ${plateFiles.join(', ')}; an open is kept back, let go, either ${keeps.join(', ')} times (1, 2, 3)`);

  // Since PLAN 13-native-1h-2 the plate has a second size to be, the stage (a projector's
  // wall, 3840 by 2160 say), and one function fits it to either: a new box asks
  // `fitToPlace`, a new scale under a stage asks it too, and so does a stage that comes or
  // goes (`staged`). So the guard that waits for the first `ready` is read where it now
  // stands, at the head of `fitToPlace`, and each of those ways in is read to be that call
  // and nothing more. A new scale with no stage keeps its own guard, as before, and that
  // guard's last condition is what hands a new scale under a stage to `fitToPlace`.
  const noResize = plate.includes('}elseifmoved,engineOpen,engineReady,!fits(px){fitToPlace()}elseifmoved,engineOpen,engineReady,stage!=nil{send(["type":"rect",');
  const noRescale = plate.includes('guardengineOpen,engineReady,!helperEnded,letp=place,letfirst=surfaces.first,') && plate.includes(',stage==nilelse{ifstage!=nil{fitToPlace()};return}');
  const noStage = plate.includes('privatefuncstaged(_to:(width:Int,height:Int)?,byline:[String:Any]?){stage=toframes.sync{rung.stage(options.draft?nil:to)}ifletline{stageLine=line}fitToPlace()}');
  const oneFit = plate.includes('iftype=="ready",!engineReady{engineReady=trueturn=ResizeTurn()fitToPlace()')
    && plate.includes('funcfitToPlace(again:Bool=false){guardoptions.under,engineOpen,engineReady,!helperEnded,letp=placeelse{return}'
      + 'letpx=PlateStage.pixels(stage:stage,box:p.pixels(scale:pageDpr),inside:options.draft)guardagain||!fits(px)else{ifletline=stageOwed(px){send(line)};return}guardturn.mayAsk()else{return}'
      + 'letat=atRung(px)guardmakeSurfaces(width:at.width,height:at.height)else{resizeFailed("nosurfacesof\\(at.width)×\\(at.height)",sent:false);return}'
      + 'turn.sent(surfaces)rescues.asked()frames.sync{resizing=true}ifletline=stageOwed(px){send(line)}'
      + 'varask:[String:Any]=["width":p.width,"height":p.height,"dpr":pageDpr,"surfaces":surfaces.map{IOSurfaceGetID($0)}]'
      + 'ifstage!=nil{ask["pixels"]=[at.width,at.height]}ifat!=px{ask["rung"]=true}send(["resize":ask])}');
  // The three guards above are only the claim if they are the only ways in: the word is
  // set in one place (set at the open as well, every guard would pass at once), and the
  // file makes a set in four places and sends a resize in two, each read above or at the
  // open. One more of either is a new way to name a set the helper may not have taken.
  // (Five and three before 13-native-1h-2: a new box made its own set and sent its own
  // resize, the same lines as `fitToPlace`'s; it calls `fitToPlace` now, so the count fell
  // by one of each and no way in was taken away.)
  const ways = [count(plate, 'engineReady=true'), count(plate, 'makeSurfaces('), count(plate, 'send(["resize"')];
  // What this line does not claim (PLAN 13-native-6b-27d): `engineReady` says a `ready`
  // has arrived, not that every open is answered, so on a second open sent before the
  // first one's `ready` a new box can still resize ahead of the second answer.
  check('until the helper\'s first `ready` the app makes no new set and sends no resize, for a new box, a new scale or a new stage; at that `ready` it fits the latest box or stage once, marked as resizing, and the file has no other way to make a set or send a resize',
    noResize && noRescale && noStage && oneFit && same(ways, [1, 5, 2]),
    `a new box waits ${noResize}, a new scale waits ${noRescale}, a new stage waits ${noStage}, fitted whole at ready ${oneFit}; the word set, sets made (with the function itself), resizes sent in ${ways.join(', ')} places (1, 5, 2)`);

  const asked = plate.includes('letrow=IOSurfaceAlignProperty(kIOSurfaceBytesPerRow,width*(half?8:4))') && plate.includes('kIOSurfaceBytesPerRow:row,');
  const byHand = count(plate, 'kIOSurfaceBytesPerRow:width');
  const told = plate.includes('"surfaceRow":surfaces.first.map{IOSurfaceGetBytesPerRow($0)}??0');
  const rows = [1325, 1326, 1327, 1328].map((w) => `${w * 4} at ${w} px (${(w * 4) % 16} past a multiple of 16)`).join(', ');
  // One row, and the key named twice in the whole file: once asking the system, once
  // handing its answer to the surface. A third would be a second row (a later dictionary
  // merged over the first, say) that the two lines above would still read past.
  const rowSites = [count(plate, 'letrow='), count(plate, 'kIOSurfaceBytesPerRow')];
  check('a surface\'s row is the one the system gives its width, nowhere width times the pixel\'s bytes set by hand or set a second time, and the plate\'s report says the row it got',
    asked && byHand === 0 && told && same(rowSites, [1, 2]),
    `asked of the system ${asked}, set by hand in ${byHand} places (0), the row made and its key named ${rowSites.join(', ')} times (1, 2), in the report ${told}; by hand a 4-byte row was ${rows}`);
}
