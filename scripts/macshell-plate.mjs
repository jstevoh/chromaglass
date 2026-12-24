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
  const wall = says('note', 'wall');
  const hardScript = says('script', hard).script;
  const ran = [shown(wall.script), shown(hardScript), shown(says('note', 'draft').script)];
  const texts = ran.map((r) => r.made[0]?.textContent);
  check('the note reaches the page as its own words, as text, whatever they hold, and goes by itself',
    texts[0] === wall.text && texts[1] === hard && texts[2] === says('note', 'draft').text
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
  const back = says('takeback');
  const takeBack = (takes) => {
    const heard = [];
    let removed = 0;
    class Event { constructor(type, init) { this.type = type; this.cancelable = !!init?.cancelable; this.defaultPrevented = false; } preventDefault() { if (this.cancelable) this.defaultPrevented = true; } }
    const window = { dispatchEvent(e) { heard.push(e.type); if (takes && e.type === back.event) e.preventDefault(); return !e.defaultPrevented; } };
    const document = { getElementById: (id) => (id === back.styleId ? { remove() { removed++; } } : null) };
    const value = runInNewContext(back.script, { window, document, Event });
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
  const under = tight('mac/Sources/ChromaGlassNative/PlateUnderPage.swift');
  const show = tight('mac/Sources/ChromaGlassNative/ShowWindow.swift');
  const wired = app.includes('PlateFallback.step(plate:.wall,status:status,chosen:wall.chosen)==.takeBackelse{return}')
    && app.includes('show.engine=nil') && app.includes('show.engineDraft=nil') && app.includes('wall.retire()')
    && app.includes('show.takePlateBack(note:PlateFallback.note(.wall))');
  // The page is asked first and reloaded only when it did not take the plate in place
  // (13-native-6b-14i): the note straight away on true, the reload and the note after it
  // otherwise, and the clear style carries the id the script removes.
  const told = plate.includes('onEnded?(status)') && under.includes('scripts.removeAllUserScripts()')
    && /web\.evaluateJavaScript\(PlateFallback\.takeBackScript\)\{[^]*?if\(valueas\?Bool\)==true\{[^}]*?self\.note\(note\)return\}[^}]*?self\.afterLoad=\{\[weakself\]inself\?\.note\(note\)\}self\.web\.reload\(\)\}\}/.test(under)
    && under.includes("s.id='\\(PlateFallback.clearStyleId)'") && show.includes('afterLoad?();afterLoad=nil');
  const remade = app.includes('guardPlateFallback.isOpen(line)else{returnnil}') && app.includes('self.draft(of:plate,show:show,line:line)?.fromPage(line)')
    && app.includes('show?.note(PlateFallback.note(.draft))');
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
  const said = host.includes("functionopenFailed(message){say({opened:null,error:message});}")
    && /say\(\{type:'fault',kind:'crash',message\}\);if\(m\.type==='open'\)openFailed\(message\);\}/.test(host)
    && /if\(!m\)\{say\(\{type:'fault',kind:'crash',message:`[^`]*`\}\);return;\}/.test(host)
    && host.split('openFailed(').length - 1 === 2;
  const acted = /\}elseifletwhy=PlateFallback\.openFailed\(m\)\{openGaveUp\(why\)\}elseiflete=m\["error"\]as\?String\{/.test(plate)
    && plate.includes('varended:Bool{helperEnded||gaveUp}')
    // The app's two closures take the status straight to the core's rule, nothing between
    // (a guard on the status's sign there would drop this one, which is below zero).
    && app.includes('plate.onEnded={[weakself,weakshow]statusinguardletself,letshow,letwall=self.dawnPlateas?DawnPlateelse{return}guardPlateFallback.step(plate:.wall,status:status,chosen:wall.chosen)==.takeBackelse{return}show.engine=nil')
    && app.includes('plate.onEnded={[weakshow]statusinifPlateFallback.step(plate:.draft,status:status,chosen:true)==.previewDown{show?.note(PlateFallback.note(.draft))}}')
    && /privatefuncopenGaveUp\(_why:String\)\{errors\.append\([^)]*\\\(why\)"\)guardoptions\.page,!helperEnded,!gaveUpelse\{return\}gaveUp=truestopAsking\(\)report\(\)ifoptions\.draft\{under\?\.show\(false\)\}ifoptions\.chosen\{PlateByMetalChoice\.refuse\([^)]*\\\(why\)"\)\}lettell=onEndedonEnded=niltell\?\(PlateFallback\.openFailedStatus\)\}/.test(plate);
  check('the helper says the word after the fault wherever an open fails and for no other message; the plate hears it before its catch-all, counts as ended, refuses the build and tells the app once',
    said && acted, `helper says it ${said}, plate acts on it ${acted}`);
}
