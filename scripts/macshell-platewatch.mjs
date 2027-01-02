// The Mac core check's part for a plate that cannot open, cannot take the window's size, or
// hears nothing from its helper (PLAN 13-native-6b-29b, 29h, 27h).
//
// What was reported, from reading the app after 6b-29 gave a failed open its word: three ways
// to a black or frozen wall were left with nothing said. A helper stuck inside a driver call
// answers nothing and does not end, so nothing told the page. An open the app had no surfaces
// for was never sent, so nobody could answer it. And a resize the helper could not make left
// the app holding surfaces of the right size, so it never asked again and the wall stood on
// its last picture.
//
//   1. `PlateWatch` (core Swift, through `cgshell-probe platewatch`): which lines ask, which
//      answer, and when no answer is too long. Played with the harness's own times, so half a
//      minute costs nothing here.
//   2. `PlateResizes`: what a failed resize asks for next.
//   3. The note: a different sentence for each of the four ways, on the wall and the Preview.
//   4. The app's glue, which only a Mac compiles: its text, with comments left out, must make
//      the calls that put the two rules to work, whole and in the order that matters.
//
// That a stopped helper is really ended, and how long the slowest honest open takes against
// the limit, is the Mac's reading (docs/plan/needs/13-native-6b-29b-mbp.md).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bare } from './macshell-plate.mjs';
import { dawnPlateSource } from './dawnPlateSource.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function plateWatchCore({ check, probeSays, root }) {
  const says = (mode, ...args) => {
    const r = probeSays(mode, ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe ${mode} ${args.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout);
  };

  // ── which lines ask, and which answer ──
  // `drawn` and a bare `error` are the two that must count as nothing: a frame's answer can
  // come from a queue filled before the helper stuck, and an error names no ask. A resize that
  // failed (`null`) is an answer, or a helper that said no would be ended for its silence.
  const lines = [
    [{ type: 'open', width: 1 }, 'open', 'none'],
    [{ resize: { width: 1 } }, 'resize', 'none'],
    [{ type: 'rect', resize: 1 }, 'none', 'none'],
    [{ type: 'close' }, 'none', 'none'],
    [{ draw: 0 }, 'none', 'none'],
    [{ type: 'ready' }, 'none', 'open'],
    [{ opened: null, error: 'x' }, 'none', 'open'],
    [{ resized: { width: 1 } }, 'none', 'resize'],
    [{ resized: null, error: 'x' }, 'none', 'resize'],
    [{ type: 'fault', kind: 'crash', message: 'x' }, 'none', 'none'],
    [{ drawn: 0, drew: true }, 'none', 'none'],
    [{ error: 'x' }, 'none', 'none'],
  ];
  const read = says('platewatch', 'lines', JSON.stringify(lines.map((l) => l[0])));
  const wrong = lines.filter((l, i) => read.asked[i] !== l[1] || read.answered[i] !== l[2]).map((l) => JSON.stringify(l[0]));
  check('an open and a resize are the lines the helper owes an answer to; `ready`, `opened` and `resized` are its answers, a failed one\'s `null` too, and a frame, a fault or a bare error is none',
    read.asked.length === lines.length && read.answered.length === lines.length && wrong.length === 0, `${lines.length} lines, read wrong: ${wrong.join(' ') || 'none'}`);

  // ── when no answer is too long ──
  const watch = (steps) => says('platewatch', 'watch', ...steps.split(' '));
  const { limit } = watch('look@0');
  const look = (steps) => watch(steps.replace(/L([+-][\d.]+)?/g, (_, d) => String(limit + Number(d ?? 0)))).looks
    .map((l) => (l.look === 'again' ? `again ${+l.after.toFixed(3)}` : l.look === 'overdue' ? `overdue ${l.ask} ${+l.seconds.toFixed(3)}` : l.look));
  const cases = [
    ['nothing asked', 'look@999', ['done']],
    ['an open just short of the limit, then at it', 'ask:open@0 look@L-1 look@L', ['again 1', `overdue open ${limit}`]],
    ['an open answered', 'ask:open@0 answer:open@5 look@999', ['done']],
    ['a resize alone', 'ask:resize@0 look@L', [`overdue resize ${limit}`]],
    // Three asks sent together, each slow and each answered: never late, though the last one
    // has waited longer than the limit since it was sent.
    ['a slow helper that keeps answering', `ask:open@0 ask:resize@0 ask:resize@0 answer:open@20 look@L+5 answer:resize@40 look@L+15`, [`again ${limit - 15}`, `again ${limit - 5}`]],
    ['the same helper once it stops', 'ask:open@0 ask:resize@0 answer:open@20 look@L+20', [`overdue resize ${limit}`]],
    // The newest answer is not the newest ask's: an open answered leaves the resize owed.
    ['one of each, the open answered', 'ask:open@0 ask:resize@1 answer:open@2 look@3', [`again ${limit - 1}`]],
    // An answer nobody waits for (a lost device mounts again and says `ready`) says nothing
    // about the resize still open, so it may not reset its clock.
    ['a `ready` nobody asked for', 'ask:resize@0 answer:open@25 look@L', [`overdue resize ${limit}`]],
    ['idle for an hour, then an open', 'ask:open@0 answer:open@1 ask:open@3600 look@3601 look@3630', [`again ${limit - 1}`, 'overdue open 30']],
  ];
  const off = cases.map(([name, steps, want]) => [name, look(steps), want]).filter(([, got, want]) => !same(got, want));
  check('a helper that answers nothing for the limit is overdue, one that is only slow is not, and an answer to nothing buys it no time',
    limit === 30 && off.length === 0, `limit ${limit} s (30); ${cases.length} stories, wrong: ${off.map(([n, g, w]) => `${n}: ${JSON.stringify(g)} for ${JSON.stringify(w)}`).join('; ') || 'none'}`);

  // ── what a failed resize asks for next ──
  const resizes = (steps) => says('platewatch', 'resizes', ...steps.split(' ')).says;
  const tries = resizes('ask fail@0 owed ask fail@0.25 ask fail@1.25 ask fail@4.25');
  const mended = resizes('ask fail@0 ask ok@0.1 owed ask fail@0.11');
  const dragged = resizes('ask ask fail@0 owed ok@0 owed');
  const overtaken = resizes('ask fail@0 ask owed fail@0.3');
  // Every frame of a drag refused at once, 16 ms apart, for the first wait and a frame: one
  // try put off and nothing more spent, until that try is due and is refused in its turn.
  const drag = resizes(`${Array.from({ length: 16 }, (_, i) => `ask fail@${(i * 0.016).toFixed(3)}`).join(' ')} owed ask fail@0.26`);
  check('a failed resize is asked again after 0.25, 1 and 3 s and given up at the fourth failure; one that worked starts the count over, and a failure with a later resize still to answer, or a try already put off, waits for it',
    same(tries, ['again 0.25', 'owed', 'again 1.0', 'again 3.0', 'give up'])
      && same(mended, ['again 0.25', 'fine', 'not owed', 'again 0.25'])
      && same(dragged, ['wait', 'not owed', 'fine', 'not owed'])
      && same(overtaken, ['again 0.25', 'not owed', 'again 1.0'])
      && same(drag, ['again 0.25', ...Array(15).fill('wait'), 'owed', 'again 1.0']),
    `failing on ${tries.join(', ')}; mended ${mended.join(', ')}; dragged ${dragged.join(', ')}; overtaken ${overtaken.join(', ')}; a drag refused 16 times in 0.24 s ${drag.filter((d) => d !== 'wait').join(', ')} and ${drag.filter((d) => d === 'wait').length} waits`);

  // ── what the note says ──
  const statuses = says('platefallback', 'statuses');
  const four = [statuses.open, statuses.resize, statuses.silent, 1];
  const taken = ['wall', 'draft'].map((plate) => four.map((s) => says('platefallback', 'note', plate, String(s)).text));
  const acts = four.map((s) => says('platefallback', 'step', 'wall', String(s), '1').step ?? null);
  const words = [/could not open/, /could not follow the window's new size/, /stopped answering/, /plate stopped[,.]/];
  check('the note says which of the four went wrong, in its own sentence for the wall and for the Preview',
    new Set(four).size === 4 && new Set(taken.flat()).size === 8 && taken.every((texts) => texts.every((t, i) => words.every((w, j) => w.test(t) === (i === j)))),
    `statuses ${four.join(', ')}; wall: ${taken[0].join(' | ')}; Preview: ${taken[1].join(' | ')}`);
  check('each of them takes the wall\'s plate back', new Set(acts).size === 1 && acts[0] === 'takeBack', `steps ${acts.join(', ')}`);

  // ── the app's glue ──
  const code = (file) => bare(readFileSync(join(root, 'mac/Sources/ChromaGlassNative', file), 'utf8'));
  const count = (text, part) => text.split(part).length - 1;
  // The plate's class whole, every `DawnPlate*.swift` (dawnPlateSource.mjs, 13-native-6b-22d): `pipe` and `gives`
  // below are two of its files read again by themselves, for the pins that are about where in them a line stands.
  const plate = bare(dawnPlateSource(root));
  const pipe = code('DawnPlatePlumbing.swift');
  const gives = code('DawnPlateWatch.swift');

  // The ask is counted before the write, which can block for good on a stopped helper, and the
  // answer where the line is read, before the main thread is asked for anything.
  const counted = /ifoptions\.page,letask=PlateWatch\.asked\(in:message\)\{helperWatch\.asked\(ask\)\}/.exec(pipe);
  const write = pipe.indexOf('.write(', counted?.index ?? 0);
  const heard = pipe.indexOf('ifletask=PlateWatch.answered(by:m){helperWatch.answered(ask)}');
  const tookAt = pipe.indexOf('took(m', heard);
  const between = pipe.slice(heard, tookAt);
  const watched = /helperWatch\.watches\(child\)trychild\.run\(\)/.test(plate);
  check('every ask is counted before it is written, every answer as its line is read, and the watch holds the helper before it runs',
    !!counted && write > counted.index && heard >= 0 && tookAt > heard && between.includes('DispatchQueue.main.async') && watched && count(plate, 'helperWatch.asked(') === 1 && count(plate, 'helperWatch.answered(') === 1,
    `counted at ${counted?.index ?? -1}, written at ${write}; heard at ${heard}, handed to the main thread at ${tookAt}; watched from its start ${watched}`);

  // The look, whole: on the watch's own queue, never the main one, and the only end it knows
  // is the one a stopped process cannot put off.
  // One clock for the ask, the answer and the look (another one's seconds would find a healthy
  // helper decades late), and the watch let go when nothing is owed, or the next ask starts none.
  const looks = gives.includes('privateletqueue=DispatchQueue(label:"plate.helper.watch",qos:.utility)')
    && gives.includes('funcasked(_ask:PlateWatch.Ask){letnow=CACurrentMediaTime()queue.async{self.watch.asked(ask,at:now)if!self.looking{self.looking=true;self.look()}}}')
    && gives.includes('funcanswered(_ask:PlateWatch.Ask){letnow=CACurrentMediaTime()queue.async{self.watch.answered(ask,at:now)}}')
    && gives.includes('privatefunclook(){switchwatch.look(at:CACurrentMediaTime()){case.done:looking=falsecase.again(letafter):queue.asyncAfter(deadline:.now()+after){[weakself]inself?.look()}'
      + 'case.overdue(letask,letseconds):looking=falseguardlethelper,helper.isRunningelse{return}said="didnotanswer\\(ask==.open?"anopen":"aresize")for\\(Int(seconds))s"kill(helper.processIdentifier,SIGKILL)}}')
    && !gives.includes('terminate()');
  const ends = plate.includes('DispatchQueue.main.async{ifletself{self.childEnded(self.endedAs(p.terminationStatus))}}')
    && gives.includes('funcendedAs(_status:Int32)->Int32{guardletsilence=helperWatch.silenceelse{returnstatus}') && /endedAs[^]*?returnPlateFallback\.silentStatus\}/.test(gives)
    && plate.includes('ifoptions.chosen,status!=0,!gaveUp{PlateByMetalChoice.refuse(helperWatch.silence.map{');
  check('a silent helper is ended by a kill from the watch\'s own queue, and its end is read as silence, not as a crash', looks && ends, `the look ${looks}, its end ${ends}`);

  // No surfaces for an open that waited on its box: given up, after the page's own line is done.
  const none = /makeSurfaces\(width:px\.width,height:px\.height\)\{DispatchQueue\.main\.async\{\[weakself\]inself\?\.noSurfaces\([^{}]*\)\}return\}/.test(plate)
    && /funcnoSurfaces\(_size:String\)\{giveUp\([^{}]*status:PlateFallback\.openFailedStatus\)\}/.test(gives);
  check('an open the app has no surfaces for is given up as a failed open is', none, `${none}`);

  // The failed resize, whole: its answer goes to the rule, the rule's wait to a new try, and
  // the new try makes a set although the old one fits.
  const heads = plate.includes('ifm["resized"]is[String:Any]{resizeTaken()}else{resizeFailed("resize:\\(m["error"]??"none")")}');
  const failed = gives.includes('funcresizeFailed(_why:String,sent:Bool=true){errors.append(why)guardoptions.under,engineOpen,engineReady,!helperEnded,!gaveUpelse{return}if!sent{rescues.asked()}switchrescues.answered(ok:false,at:CACurrentMediaTime()){case.fine,.wait:break'
    + 'case.again(letafter):DispatchQueue.main.asyncAfter(deadline:.now()+after){[weakself]inguardletself,self.rescues.stillOwed,!self.gaveUpelse{return}self.fitToPlace(again:true)}case.giveUp:giveUp(')
    && gives.includes('status:PlateFallback.resizeFailedStatus)}}');
  const took = gives.includes('funcresizeTaken(){guardengineReadyelse{return}ifrescues.answered(ok:true,at:CACurrentMediaTime())==.fine{fitToPlace()}}');
  // Every resize sent is counted, and every one the app had no surfaces for is said to be one
  // that was never sent; a fresh count at each open. The count comes after the surfaces are
  // had: before them, one there were none for is counted twice and its failure waits for good.
  // The class is read whole (13-native-6b-22d), so these count every file of it: a resize is
  // counted in three places, at the two sends (`after`, each by its text) and where one never
  // sent fails (`failed`, by its text), and a fourth anywhere in the class is red. Read from
  // the class's own file alone the count was 2, and one added in a file beside it went unseen.
  const sends = [count(plate, 'send(["resize"'), count(plate, 'rescues.asked()'), count(plate, ',sent:false)'), count(plate, 'rescues=PlateResizes()')];
  const after = count(plate, 'sent:false);return}turn.sent(surfaces)rescues.asked()frames.sync{resizing=true}');
  check('a resize that failed is asked again on a new set, or given up, and each one sent is counted once',
    heads && failed && took && after === 2 && same(sends, [2, 3, 2, 2]),
    `its answer read ${heads}, its failure ${failed}, its success ${took}; resizes sent, counted, never sent, counts begun ${sends.join(', ')} (2, 3, 2, 2), counted once the surfaces are had ${after} (2)`);
}
