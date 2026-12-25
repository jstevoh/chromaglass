import { memo } from 'react';
import { ReadyPanel } from '../ReadyPanel';

/**
 * The phone's "Ready for the show" card (PLAN 54r-6), on the More sheet above
 * its tiles: the desk's Ready panel, the same component and the same list,
 * in the phone's card. A show played from a phone or a tablet is loaded in
 * the same way as one played from the desk (is the sound moving, is the wall
 * on Live, will the screen stay awake), and the person doing it is as likely
 * to be standing at the projector with the phone as sitting at the desk, so
 * the list has to be in the hand as well.
 *
 * Nothing is decided here and nothing is drawn twice (CLAUDE.md: the phone
 * shares, never forks): `ReadyPanel` reads `useShowReady()` itself, and
 * `phone` only makes its Live | Test pattern switch and Identify a thumb's
 * height. This file is the card round it, kept beside the phone's other
 * cards so PhoneStage.tsx, which is near its size ceiling, gains two lines.
 */
export const PhoneReady = memo(function PhoneReady() {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="phone-ready">
      <ReadyPanel phone />
    </div>
  );
});
