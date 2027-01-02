import { useEffect, useSyncExternalStore } from 'react';
import { Star } from 'lucide-react';
import { useFavorites } from '../../hooks/useFavorites';
import { toggleFavorite } from '../../lib/favorites';
import { LIT } from '../ui';

/*
  Starring looks on the phone (PLAN 14z-7, the phone's half of the desk's star).

  The desk puts a small star on the corner of each look's card. The phone
  cannot: its looks are 64 px round chips, a thumb wants 44 px to hit, and a
  44 px star on the corner of a 64 px chip would take a third of the chip, so
  in the dark, mid-show, a tap meant to send a look would star it instead and
  the look would not change. Sending the look is what the sheet is for.

  So the phone stars in a mode of its own, the way a phone's photo library
  selects: "Star looks" at the top of the Looks sheet turns it on, and while it
  is on a tap on a look stars it (or takes the star off) instead of sending it,
  every look wears its star so it is plain what a tap will do, and the sheet
  stays open. "Done" turns it off, and so does closing the sheet, so the sheet
  never opens in a mode nobody remembers turning on. Out of the mode a starred
  look wears a small star that takes no taps.

  The mode is held here, not in PhoneStage's state, for the reason lib/favorites.ts
  holds the list: PhoneStage.tsx is at its size ceiling (`npm run sizes`), and a
  state, a prop and a branch in the chip's tap are bytes it does not have. What
  PhoneStage gives each chip is one child, `FavMark`, which is the star and, in
  the mode, a button laid over the whole chip that takes the tap before the
  chip does.
*/
let picking = false;
const heard = new Set<() => void>();
const setPicking = (on: boolean) => { if (picking !== on) { picking = on; for (const fn of heard) fn(); } };
const onPicking = (fn: () => void) => { heard.add(fn); return () => { heard.delete(fn); }; };
const usePicking = () => useSyncExternalStore(onPicking, () => picking, () => false);

/** "Star looks" / "Done", drawn once at the top of the Looks sheet (PhoneLookControls). */
export function FavPickToggle() {
  const on = usePicking();
  const stars = useFavorites().length;
  // The sheet closing unmounts this, and that ends the mode.
  useEffect(() => () => setPicking(false), []);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setPicking(!on)}
      data-testid="phone-fav-pick"
      className={`mt-3 flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2 text-left text-[14px] font-medium active:bg-active ${
        on ? LIT : 'border-border bg-elevated text-text'
      }`}
    >
      <span className="flex items-center gap-2">
        <Star size={18} className="shrink-0" fill={on ? 'currentColor' : 'none'} />
        {on ? 'Tap looks to star them' : 'Star looks'}
      </span>
      <span className={`shrink-0 text-[13px] ${on ? '' : 'text-text-2'}`} data-testid="phone-fav-count">{on ? 'Done' : stars ? `${stars} starred` : 'For Shuffle'}</span>
    </button>
  );
}

/** A look chip's star: a mark on a starred look, and in the starring mode the button that takes the chip's tap. */
// It takes the look whole and under a two-letter name, not its id and name
// apiece: PhoneStage had seventeen bytes fewer once main's own work had landed in it.
export function FavMark({ of: { id, name } }: { of: { id: string; name: string } }) {
  const on = useFavorites().includes(id);
  const pick = usePicking();
  if (!pick && !on) return null;
  const star = (
    <span className={`absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border bg-black/75 ${on ? 'border-amber-200/70 text-amber-200' : 'border-white/30 text-white/70'}`}>
      <Star size={13} fill={on ? 'currentColor' : 'none'} />
    </span>
  );
  if (!pick) return <span className="pointer-events-none absolute inset-0" data-testid={`phone-fav-mark-${id}`}>{star}</span>;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Take the star off ${name}` : `Star ${name}`}
      data-testid={`phone-fav-${id}`}
      onClick={() => toggleFavorite(id)}
      className="absolute inset-0 rounded-full"
    >
      {star}
    </button>
  );
}
