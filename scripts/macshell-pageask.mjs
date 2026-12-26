/*
 * The projector's wall asking the page for a frame when none comes (PLAN 54n-11g):
 * `npm run macshell`'s part for the rule. What it is for on a real screen is the minimised
 * show in `--windowed` (scripts/macshell-windowed.mjs).
 *
 * WHAT WAS REPORTED. With the show in the Dock, does the projector go on? Read on a Mac on
 * 2026-12-25, twice: with the helper's plate on the wall, yes (57 to 58 new frames a second
 * before, during and after). With the page's own plate on it, no: 38 a second before, 0.0
 * for all thirty seconds in the Dock, 37 after. A page that is not on a screen has no
 * animation frames, the page's plate is drawn by them, and nothing else asked it. The page
 * wall never had this fault, because it is a page on a screen of its own and asks the show
 * for each frame (CastDisplay). The Metal wall is no page and asked for nothing.
 *
 * WHAT IS READ. `cgshell-probe pageask` plays the wall's refresh, a page that draws by its
 * own animation frames until it is hidden, and an engine that takes some milliseconds a
 * frame, against the core's rule (PageAsk.swift) in half-millisecond steps on a made clock.
 * `never` is the app as it was and comes first: if it did not freeze, the rest would be
 * proving nothing. Then the pins that the app really uses the rule.
 *
 * What it cannot say: that WebKit runs the ask in a hidden page and that the frame reaches
 * the wall. Only `npm run macshell -- --windowed` on a Mac can, and does.
 */
import fs from 'node:fs';
import path from 'node:path';
import { bare } from './macshell-plate.mjs';

/** Every second of `list` from `a` to before `b`. */
const seconds = (list, a, b) => (list || []).slice(a, b);
const least = (l) => (l.length ? Math.min(...l) : -1);
const most = (l) => (l.length ? Math.max(...l) : Infinity);

export const pageAskCore = ({ check, probeSays, root }) => {
  const play = (...a) => {
    const r = probeSays('pageask', ...a);
    try { return JSON.parse(r.stdout); } catch { return { shown: [], asked: [], waiting: Infinity, longest: Infinity }; }
  };
  const said = (r) => `shown a second ${r.shown.join(' ')}, asked ${r.asked.join(' ')}, longest gap ${r.longest} ms, at most ${r.waiting} waiting`;

  const was = play('never', 'hidden=2-4');
  check('the wall that never asked: the page leaves the screen for two seconds and the projector freezes for all of them (the control)',
    was.shown.length === 6 && most(seconds(was.shown, 2, 4)) <= 1 && was.longest >= 1900 && least(seconds(was.shown, 0, 2)) >= 58, said(was));

  const now = play('ask', 'hidden=2-4');
  check('the wall that asks: the picture goes on at the screen\'s rate, and the one gap is the tenth of a second it waits before asking',
    now.shown.length === 6 && now.shown[2] >= 52 && now.shown[3] >= 58 && now.longest <= 125, said(now));
  check('and when the page is back it draws by itself again: the wall stops asking within half a second',
    now.asked[4] <= 30 && now.asked[5] === 0 && least(seconds(now.shown, 4, 6)) >= 58, said(now));
  const fast = play('ask', 'hidden=2-4', 'wall=120', 'page=120');
  check('the same at 120 a second', fast.shown[3] >= 116 && fast.longest <= 125 && fast.asked[5] === 0, said(fast));

  const home = [play('ask'), play('ask', 'wall=120', 'page=60'), play('ask', 'engine=30'), play('ask', 'engine=60')];
  check('a page that draws is never asked: at 60, on a 120 Hz wall, and with an engine down to 33 or 17 frames a second',
    home.every((r) => r.asked.length === 6 && most(r.asked) === 0 && least(r.shown) >= 16), home.map((r) => r.asked.join(' ')).join(' | '));

  const plate = play('ask', 'plate=2-4');
  check('and neither is one whose wall is fed by the helper\'s plate', plate.asked.length === 6 && most(plate.asked) === 0, said(plate));
  const back = play('ask', 'hidden=2-4', 'plate=1-3');
  check('a wall the helper hands back while the show is in the Dock asks from then on',
    back.asked[2] === 0 && back.shown[3] >= 50 && back.longest <= 150, said(back));

  const slow = [play('ask', 'hidden=2-4', 'engine=30'), play('ask', 'hidden=2-4', 'engine=60')];
  check('a slow engine is not buried in asks: two frames in hand at most, and all it can draw is shown',
    slow.every((r) => r.waiting <= 2) && slow[0].shown[3] >= 32 && slow[1].shown[3] >= 16, slow.map(said).join(' | '));

  const none = play('ask', 'hidden=2-4', 'hook=0');
  check('a page with no show in it (loading, or gone) is asked ten times a second and not sixty',
    none.asked[3] >= 5 && none.asked[3] <= 11, said(none));
  const still = play('ask', 'still=1');
  check('a page on the screen that has nothing new to draw is let be between asks, not asked at every refresh',
    still.asked.length === 6 && most(still.asked) <= 20, said(still));

  const src = (f) => bare(fs.readFileSync(path.join(root, 'mac/Sources/ChromaGlassNative', f), 'utf8'));
  const wall = src('MetalProjector.swift'), show = src('ShowWindowMetal.swift'), asker = src('PageAsker.swift');
  // The arrival is noted before anything can turn the frame away: noted after the rays'
  // guard, a wall whose rays draw would think its page had stopped, and ask it for ever.
  const take = wall.slice(wall.indexOf('functake('));
  const noted = take.indexOf('asker?.arrived()'), turned = take.indexOf('ifraysOwn');
  check('the app: a frame is noted as it arrives, before the wall may turn it away',
    noted > 0 && turned > noted, `noted at ${noted}, turned away at ${turned}`);
  const ends = wall.split('shut=true').length - 1, stops = (wall.match(/shut=trueasker\?\.stop\(\)|shut=true;asker\?\.stop\(\)/g) || []).length;
  check('the app: both ways a wall ends stop its asking', ends >= 2 && stops === ends, `${ends} ends, ${stops} stop it`);
  const given = show.indexOf('made.askPage(web)'), routed = show.indexOf('frames.route(MetalProjector.route');
  check('the app: every wall the page feeds is given its page before the first frame can come',
    given > 0 && routed > given, `given at ${given}, routed at ${routed}`);
  check('the app: the asking runs on the wall\'s own screen, asks only a wall the page feeds, and tells the rule each answer',
    asker.includes('window.displayLink(target:self') && /ask\.mayAsk\(byPage:page,/.test(asker) && asker.includes('evaluateJavaScript(PageAsk.script)')
      && asker.includes('ask.answered(own,') && wall.includes('return!self.byPlate'), '');
};
