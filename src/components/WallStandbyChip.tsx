import { Projector } from 'lucide-react';
import { setLiveStandby } from '../lib/liveShow';
import { useStandby } from '../hooks/useStandby';

/*
  The chip that says the stand-by card is on the wall (PLAN 54r-0c-2).

  The plate goes on drawing under the card, on the laptop and on the wall
  both, so a desk looks the same with the card up as without: somebody who
  put it up from Load-in, a phone or the assistant and then went to Perform
  would play a set to a room looking at PLEASE STAND BY. So while it is up
  this stands over every tab, beside the other two chips about the wall, and
  carries the way back. It has no X, unlike them: they report something an
  operator may choose to live with, and this is over the moment the show is.

  `row` is how many of the other chips are up above it.
*/
const TOP = ['top-3', 'top-12', 'top-[5.25rem]'] as const;

export function WallStandbyChip({ row }: { row: 0 | 1 | 2 }) {
  const standby = useStandby();
  if (!standby.on) return null;
  return (
    <div
      className={`fixed ${TOP[row]} left-1/2 z-40 -translate-x-1/2 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-amber-400/30 bg-black/70 pl-4 pr-1.5 py-1 text-[12px] text-amber-100/90 backdrop-blur-xl shadow-2xl`}
      role="status"
      data-testid="wall-standby-chip"
    >
      <Projector size={14} className="shrink-0" />
      <span className="truncate">The stand-by card is on the wall</span>
      <button
        onClick={() => { void setLiveStandby(false); }}
        className="shrink-0 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-amber-500/30 pointer-coarse:min-h-11"
        title="Take the stand-by card down and show the plate again"
        data-testid="wall-standby-back"
      >
        Back to show
      </button>
    </div>
  );
}
