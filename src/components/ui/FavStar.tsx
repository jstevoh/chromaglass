import { Star } from 'lucide-react';
import { useFavorites } from '../../hooks/useFavorites';
import { toggleFavorite } from '../../lib/favorites';
import { LIT } from './index';

/**
 * The star on a look (PLAN 14z-7): tap it to star the look, again to take the
 * star off. The starred looks are what Shuffle moves through (lib/shuffle.ts),
 * and the list is the person's own, kept on this device (lib/favorites.ts).
 *
 * A button of its own beside the look's, never inside it: a look's card or
 * chip is itself a button (it sends the look), and a button inside a button
 * is neither to a screen reader nor to the browser. So whoever draws the look
 * puts this over its corner, in a wrapper the two share, and a tap on the
 * star stars and a tap anywhere else on the look sends it, as before.
 *
 * It is always drawn, an outline until it is on, rather than shown on hover:
 * the owner's show laptop has a touch screen, where nothing hovers, and a
 * star that is only there when pointed at is one nobody finds.
 *
 * On is `LIT`, the violet every other button that is on wears, not the gold a
 * star is usually drawn in: amber is a look the app retired for "on", and
 * `npm run states` holds every button to the one that is left.
 */
export function FavStar({ id, name, className = '', size = 28 }: { id: string; name: string; className?: string; size?: number }) {
  const on = useFavorites().includes(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Take the star off ${name}` : `Star ${name}`}
      title={on ? 'Starred: Shuffle moves through your starred looks' : 'Star this look'}
      data-testid={`fav-${id}`}
      onClick={(e) => { e.stopPropagation(); toggleFavorite(id); }}
      onDoubleClick={(e) => e.stopPropagation()}
      style={{ width: size, height: size }}
      className={`flex items-center justify-center rounded-full border transition-colors ${
        on ? LIT : 'border-white/25 bg-black/55 text-white/70 hover:text-white'
      } ${className}`}
    >
      <Star size={Math.round(size * 0.55)} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
