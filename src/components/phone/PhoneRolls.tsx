import { memo } from 'react';
import type { RollKind } from '../../lib/mashup';

/**
 * The phone's two part rolls, beside Stage mode on the Play sheet (PLAN 10-mash):
 * the same two rolls as the desk's (components/desk/PartRolls.tsx), through
 * the same handler, so the phone shares the mixing rules and the Undo and
 * forks neither. Mash-up takes whole parts of another look; New colours
 * changes the dyes and papers and leaves the liquid, its motion and its light.
 *
 * They were first a row of their own under Randomise, and on a 390 by 844
 * phone that row sat 49 px below the sheet's fold: a roll that needs a scroll
 * first is not pressed in the dark. Stage mode's row had the width to spare,
 * so the two sit there, one row above Randomise, at that row's 44 px. "New
 * colours" is the desk's "Re-roll colours" in the width a third of a phone
 * leaves; the toast says "Colours re-rolled" on both.
 */
export const PhoneRolls = memo(function PhoneRolls({ onRoll }: { onRoll: (kind: RollKind) => void }) {
  const cls = 'h-11 shrink-0 rounded-[14px] border border-white/10 px-3 text-[14px] font-medium text-text active:bg-white/10';
  return (
    <>
      <button onClick={() => onRoll('mash')} data-testid="play-mash" className={cls}>Mash-up</button>
      <button onClick={() => onRoll('colours')} data-testid="play-recolour" className={cls}>New colours</button>
    </>
  );
});
