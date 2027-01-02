/**
 * macshell's part on whose turn it is to size the Metal plate (PLAN 13-native-6b-27c),
 * called from scripts/macshell-plate.mjs beside the part on the surfaces themselves.
 *
 * WHAT WAS REPORTED. A drag of the show window's corner put `resize: no IOSurface` lines in
 * the helper's log. The page reports a canvas box for every step of the hand, and the app
 * made a new set of IOSurfaces and sent a resize for each. The app keeps one set, the newest,
 * so a resize the helper had not read by the time the next box came named surfaces that were
 * already gone. The same drag had a second fault, which made no line at all: frames are held
 * from a resize to its answer by one mark, and the FIRST answer took it down with more
 * resizes still in the pipe, so frames were asked of a helper about to be resized again.
 *
 * WHAT IS READ. The core's rule (mac/Sources/ChromaGlassShellCore/ResizeTurn.swift) is
 * driven through `cgshell-probe plateresizes` with sets that are plain objects and a helper
 * that is a queue, box by box. The same drag is played first the way the app was (`loose`):
 * those lines are the control, and they must show both faults, or the drag proves nothing
 * about the rule that is meant to end them. Then the app's half, which only a Mac can
 * compile, is read from its source: every resize asks the rule first, and only the answer to
 * one lets the next go.
 *
 * What it cannot say: how many frames a real drag costs, or how it looks. That is read on a
 * Mac by `npm run macshell -- --windowed` (scripts/macshell-windowed.mjs).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bare } from './macshell-plate.mjs';
import { dawnPlateSource } from './dawnPlateSource.mjs';

/** A hand that moves three boxes for each the helper gets through, then lets go: twelve
 *  boxes, the helper reading one line after every third, and the rest after each answer
 *  over just before the next. What is still in the pipe at the end is read out. */
const DRAG = ['box', 'box', 'box', 'answer', 'rested'];
const drag = (times) => Array.from({ length: times }, () => DRAG).flat();

export const resizesCore = ({ check, probeSays, root }) => {
  const play = (who, steps) => {
    const r = probeSays('plateresizes', who, ...steps);
    try { return { status: r.status, ...JSON.parse(r.stdout) }; } catch { return { status: r.status, sent: [], found: [], running: [], unread: [] }; }
  };
  const said = (p) => `sent for boxes [${p.sent}], sets found [${p.found.map((f) => (f ? 'yes' : 'NO'))}], unread at most ${Math.max(0, ...p.unread)}, helper at box ${p.sized} of ${p.box}`;
  // `asked` is a frame asked of a helper with a resize still unread, the second fault.
  const asked = (p) => p.unread.filter((n, i) => n > 0 && p.running[i]).length;

  const loose = play('loose', [...drag(4), ...Array(8).fill('answer')]);
  check('a drag as the app was: twelve boxes send twelve resizes, all but the last name a set already let go, and frames run with resizes still unread (the control: without both faults here the lines below prove nothing)',
    loose.status === 0 && loose.sent.length === 12 && loose.found.length === 12
      && loose.found.filter((f) => !f).length === 11 && loose.found[11] === true && asked(loose) > 0,
    `${said(loose)}, ${asked(loose)} steps with frames running over an unread resize`);

  // The same drag under the rule. Its first box goes at once; of each three that follow only
  // the latest does, after the rest; the last answer brings the helper to the last box.
  const turn = play('turn', [...drag(4), 'answer', 'rested']);
  check('the same drag with one resize on its way at a time: never two unread, every answer finds its set, no frame asked over an unread resize, and the plate ends at the last box',
    turn.status === 0 && turn.sent.join() === '1,3,6,9,12' && Math.max(...turn.unread) === 1
      && turn.found.length === 5 && turn.found.every(Boolean) && asked(turn) === 0 && turn.sized === 12 && turn.newest === 12 && turn.box === 12,
    `${said(turn)}, ${asked(turn)} steps with frames running over an unread resize`);

  // Under the rule the frames must also come BACK in the middle of the drag, or the plate
  // stands still for as long as the hand moves: running at the answer and through the boxes
  // that come during the rest, held again only when the rest is over and the next goes.
  const during = play('turn', ['box', 'box', 'answer', 'box', 'box', 'rested', 'answer', 'rested']);
  check('the plate draws between two resizes of a drag: frames run from an answer through the boxes that come in the rest after it, and a tenth of a second is that rest',
    during.status === 0 && during.running.join() === 'false,false,true,true,true,false,true,true' && during.sent.join() === '1,4' && during.sized === 4 && during.rest === 0.1,
    `running after each step [${during.running}], sent for [${during.sent}], rest ${during.rest} s`);

  const one = play('turn', ['box', 'answer', 'rested', 'box']);
  const back = play('turn', ['box', 'box', 'back', 'answer', 'rested']);
  check('a single change of size waits for nothing, and a hand that comes back to the size already on its way sends nothing more',
    one.status === 0 && one.sent.join() === '1,2' && one.unread.join() === '1,0,0,1'
      && back.status === 0 && back.sent.join() === '1' && back.sized === 1 && back.box === 1 && back.unread.at(-1) === 0,
    `one at a time: sent [${one.sent}], unread [${one.unread}]; there and back: ${said(back)}`);

  // A new engine's `ready` starts the rule afresh, or an engine that opened while a resize
  // was out would wait for ever for an answer that belonged to the one before it. The same
  // box is not sent twice for it, and a rest that began before it cannot send one either.
  const fresh = play('turn', ['box', 'ready', 'box']);
  const stale = play('turn', ['box', 'answer', 'ready', 'rested', 'box']);
  check('a new engine\'s ready starts afresh: the next box goes at once, and the end of a rest from before it sends nothing',
    fresh.status === 0 && fresh.sent.join() === '1,2' && stale.status === 0 && stale.sent.join() === '1,2' && stale.unread.join() === '1,0,0,0,1',
    `after ready: sent [${fresh.sent}]; a rest from before: sent [${stale.sent}], unread [${stale.unread}]`);

  // The one set that is made without asking: a page that closes its engine and opens another
  // at once on a new box. The open's set takes the newest one's place while the last resize
  // may still be unread, and that resize then names surfaces nobody holds. So the resize on
  // its way has its set held until the answer, and the old way is the control again.
  const reopened = ['box', 'reopen', 'answer'];
  const was = play('loose', reopened);
  const holds = play('turn', reopened);
  check('an engine closed and opened again over an unread resize: that resize still finds its set, and the old way does not (the control)',
    was.status === 0 && was.found.join() === 'false' && holds.status === 0 && holds.found.join() === 'true',
    `old way: ${said(was)}; the rule: ${said(holds)}`);
  // Held until the answer and no longer, or the plate would keep two sets of 4K surfaces for
  // the whole show: after the answer only the newest is alive.
  const after = play('turn', ['box', 'answer', 'rested', 'reopen']);
  check('a resize\'s set is let go at its answer', holds.alive?.join('|') === '1|1,2|2' && after.alive?.join('|') === '1|1|1|2',
    `alive after each step: ${holds.alive?.join(' | ')}; and with the answer first: ${after.alive?.join(' | ')}`);

  // A failed resize is tried again after a wait (13-native-6b-27h, `PlateResizes`), and that
  // try can come round inside a rest: box 1 fails, box 2 goes when the rest is over and fails
  // too, just before box 1's quarter second is up. The try is refused, as any resize is in a
  // rest, and nothing else is due after it, since a failure while a try is put off asks for
  // none of its own. The surfaces are already box 2's, so a rest whose end only looked at the
  // fit would find nothing to do, and the plate would stand still for the rest of the show.
  // So the rest's end asks whether the last answer was a failure (the control does not).
  const FAILS = ['at:0', 'box', 'fail', 'box', 'at:0.1', 'rested', 'at:0.2', 'fail', 'at:0.25', 'due', 'at:0.3', 'rested'];
  const forgets = play('plain', FAILS);
  const minds = play('turn', [...FAILS, 'answer']);
  check('a try put off after a failed resize that comes round inside a rest is made at the rest\'s end, and a rest that only looks at the fit leaves the plate without its size (the control)',
    forgets.status === 0 && forgets.sent.join() === '1,2' && forgets.sized === 0 && forgets.unread.at(-1) === 0
      && forgets.next?.join() === 'again(after: 0.25),wait'
      && minds.status === 0 && minds.sent.join() === '1,2,2' && minds.sized === 2 && minds.next?.join() === 'again(after: 0.25),wait',
    `the control: ${said(forgets)}; the rule: ${said(minds)}; each failure told [${minds.next}]`);

  const bad = [play('either', ['box']), play('turn', ['nudge']), play('turn', ['at:x']), play('turn', ['answer'])].map((p) => p.status);
  check('the probe refuses a word it does not know and an answer to nothing', bad.every((s) => s === 64), `exits ${bad}`);

  // The app's half. A resize is a new set and a line; whichever way one is started, the rule
  // is asked before the set is made (making it is what lets the last one go) and told before
  // the line is sent. So: in the app's source, each function that sends a `resize` has the
  // question, the set and the word in that order, and nothing else sends one.
  // The class whole, every `DawnPlate*.swift` (dawnPlateSource.mjs): "nothing else sends one" is said of the plate, not of one file.
  const src = bare(dawnPlateSource(root)).replace(/\s+/g, '');
  const parts = src.split(/(?=privatefunc|(?<!private)func)/);
  const senders = parts.filter((p) => p.includes('send(["resize":'));
  const inOrder = (p) => {
    const at = ['guardturn.mayAsk()else{return}', 'guardmakeSurfaces(', 'turn.sent(surfaces)', 'frames.sync{resizing=true}', 'send(["resize":'].map((w) => p.indexOf(w));
    return at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1]));
  };
  check('in the app every resize asks the rule before it lets the last set go, and says it went before the line does',
    senders.length === 2 && senders.every(inOrder) && src.split('turn.mayAsk()').length === 3 && src.split('turn.sent(').length === 3,
    `${senders.length} functions send a resize, ${senders.filter(inOrder).length} in that order`);
  const next = 'ifturn.answered(){DispatchQueue.main.asyncAfter(deadline:.now()+ResizeTurn.rest){[weakself]inifletself,self.under!=nil,self.turn.rested(){self.fitToPlace(again:self.rescues.stillOwed)}}}';
  check('in the app the answer to a resize, failed or not, starts the rest, and its end fits the plate to the latest box',
    src.split(next).length === 2 && src.split('turn.answered()').length === 2 && src.split('turn.rested()').length === 2,
    src.includes(next) ? 'once, in the answer' : 'NOT FOUND in the plate\'s Swift');
};
