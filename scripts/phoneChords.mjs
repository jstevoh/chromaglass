/**
 * Play's hands and the chords on the phone (`npm run phone`; here rather than in
 * phone.mjs, which is at its size ceiling).
 *
 * The touch Mac's chords (the owner, 2026-12-08: one finger the selected tool, two
 * Finger, three Blow, four Press, five grab the dish) are every glass's since PLAN
 * 13-native-touch-d: the plate counts the fingers that land together before it plays
 * them (src/engine/nativeFingers.ts), on the phone and the iPad as on the Mac, and
 * Play reads its hand from the same count (src/lib/playGesture.ts), or the two would
 * hand the plate different tools. `playHandLines` holds the pure reading to Play's
 * hint; `playChordLines` asks the running plate (WebGPU) for three and four fingers
 * landing together on Play, by CDP's touches, which reach the page as a real phone's.
 * The plate's counting itself, with no browser, is `npm run nativefingers`.
 */
import { playHand, DRAG_PX, HOLD_MS } from '../src/lib/playGesture.ts';
import { lateReadLines } from './phoneSlowDrag.mjs';

export function playHandLines(check) {
  // Play's hands (lib/playGesture.ts): the hint over the tray, held to its words.
  const f = (travel, ms) => ({ travel, ms });
  check('Play: a tap drops', playHand('dropper', 'dropper', [f(2, 120)]) === 'dropper');
  check('a drag streaks', playHand('dropper', 'dropper', [f(DRAG_PX, 200)]) === 'streak');
  // The chords, the touch Mac's and every glass's (PLAN 13-native-touch-d): two Finger, three Blow, four Press.
  check('two fingers stir (Finger)', playHand('dropper', 'dropper', [f(0, 30), f(0, 0)]) === 'finger');
  check('three fingers blow, four press', playHand('dropper', 'dropper', [f(0, 30), f(0, 0), f(0, 0)]) === 'blow' && playHand('dropper', 'dropper', [f(0, 30), f(0, 0), f(0, 0), f(0, 0)]) === 'press');
  check('one of three lifted still blows: the count is the one the touch landed with', playHand('dropper', 'blow', [f(0, 400), f(0, 400)], false, 1, 3) === 'blow');
  check('a pair whose span changes pinches, three never do', playHand('dropper', 'finger', [f(30, 200), f(30, 200)], false, 1.3) === 'pinch' && playHand('dropper', 'blow', [f(30, 200), f(30, 200), f(0, 200)], false, 1.3, 3) === 'blow');
  check('the counts are every tray\'s: Press on the tray, three fingers still blow', playHand('press', 'press', [f(0, 30), f(0, 0), f(0, 0)]) === 'blow');
  check('a still hold presses', playHand('dropper', 'dropper', [f(3, HOLD_MS)]) === 'press' && playHand('dropper', 'dropper', [f(3, HOLD_MS - 50)]) === 'dropper');
  check('a press that drifts stays a press', playHand('dropper', 'press', [f(60, 900)]) === 'press');
  lateReadLines(check);
  check('one of three blowing fingers lifted, then another, still blows', playHand('dropper', 'blow', [f(0, 400)], false, 1, 3) === 'blow');
  check('a finger joining a streak later is one more hand of it, as on the plate', playHand('dropper', 'streak', [f(80, 400), f(0, 0)], false, 1, 1) === 'streak');
  check('but a late pair whose span opens still pinches', playHand('dropper', 'streak', [f(80, 400), f(30, 200)], false, 1.3, 1) === 'pinch');
  check('every finger off is a dropper again', playHand('dropper', 'press', []) === 'dropper');
  check('on the closeup two fingers are the camera, not a hand', playHand('dropper', 'dropper', [f(0, 30), f(0, 0)], true) === 'dropper');
  check('on the closeup three still blow', playHand('dropper', 'dropper', [f(0, 30), f(0, 0), f(0, 0)], true) === 'blow');
  check('Blow or Press on the tray is that hand for every one-finger touch', playHand('blow', 'dropper', [f(80, 900)]) === 'blow' && playHand('press', 'dropper', [f(0, 900)]) === 'press');
}

export async function playChordLines(page, touch, tool, hands, A, B, check) {
  /*
    The touch Mac's chords on the phone (PLAN 13-native-touch-d): three blow, four press,
    and the hand is Drop again after. This asks Play's reading of the replayed touchstart
    (one event of three or four); that the plate itself counted and lent the chord is
    phone.mjs's full-layout line, where no reading of Play's calls onTool.
  */
  const C = { x: 200, y: 520 }, D = { x: 120, y: 480 };
  await touch('touchStart', [A, { ...B, id: 1 }, { ...C, id: 2 }]); await page.waitForTimeout(150);
  const threeTool = await tool();
  const threeHands = await hands();
  await touch('touchEnd', []); await page.waitForTimeout(150);
  await touch('touchStart', [A, { ...B, id: 1 }, { ...C, id: 2 }, { ...D, id: 3 }]); await page.waitForTimeout(150);
  const fourTool = await tool();
  await touch('touchEnd', []); await page.waitForTimeout(150);
  const restTool = await tool();
  check('Play: three fingers blow, three hands; four press; Drop again after', threeTool === 'blow' && threeHands.hands.length === 3 && !threeHands.pinch && fourTool === 'press' && restTool === 'dropper',
    `${threeTool} with ${threeHands.hands.length} hands, ${fourTool}, then ${restTool}`);
}
