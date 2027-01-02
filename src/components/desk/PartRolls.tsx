import { memo } from 'react';
import type { RollKind } from '../../lib/mashup';
import { Button } from '../ui';

/**
 * The two part rolls under Randomise (PLAN 10-mash). The owner, 2027-01-01: "Mix
 * parts of two looks, or re-roll just the colors. Our Randomize rolls
 * everything at once." Randomise replaces the whole look; these keep most of
 * it. Mash-up takes whole parts of another look (its liquid, colours, motion,
 * light or music: lib/mashup.ts says why a part travels whole), and Re-roll
 * colours changes the dyes and papers and nothing else. Both go under the same
 * 8 s Undo as Randomise, so neither asks "Sure?".
 *
 * They sit in a row of their own rather than beside Randomise: the recipe
 * panel is as narrow as a phone, and three labels in one row cut each other.
 */
export const PartRolls = memo(function PartRolls({ onRoll }: { onRoll: (kind: RollKind) => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2 px-3 pb-1">
      <Button full height={28} variant="secondary" onClick={() => onRoll('mash')} testId="mash-button"
        title="Take parts of another look: its liquid, colours, motion, light or music, each whole">
        Mash-up
      </Button>
      <Button full height={28} variant="secondary" onClick={() => onRoll('colours')} testId="recolour-button"
        title="New dyes and papers; the liquid, its motion and its light stay">
        Re-roll colours
      </Button>
    </div>
  );
});
