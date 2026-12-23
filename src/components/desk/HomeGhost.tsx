import { PANEL_BY_ID, type Slot } from '../../lib/deskLayout';

export interface HomeGhostItem {
  id: string;
  slot: Slot;
  index: number;
}

/** Generous margin around a ghost so a drop near it snaps cleanly to Perform's spot. */
export const HOME_GHOST_SNAP_PX = 16;

/**
 * Find the Perform home ghost for `id` under or within `snapPx` of `(x, y)`.
 * Checked before generic slot drop zones so dropping onto or beside the ghost
 * lands at Perform's exact slot and order.
 */
export function findHomeGhostHit(x: number, y: number, id: string, snapPx = HOME_GHOST_SNAP_PX): HTMLElement | null {
  const hits = document.elementsFromPoint(x, y);
  const direct = hits.find(h => (h as HTMLElement).dataset?.homeGhost === id) as HTMLElement | undefined;
  if (direct) return direct;
  const ghosts = document.querySelectorAll<HTMLElement>(`[data-home-ghost="${CSS.escape(id)}"]`);
  for (const el of ghosts) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (x >= r.left - snapPx && x <= r.right + snapPx && y >= r.top - snapPx && y <= r.bottom + snapPx) {
      return el;
    }
  }
  return null;
}

/** Interleave ghost entries into a slot's panel list at their Perform target indices. */
export function interleaveGhosts(
  ids: string[],
  ghosts: HomeGhostItem[],
): ({ kind: 'panel'; id: string; idx: number } | { kind: 'ghost'; ghost: HomeGhostItem })[] {
  const out: ({ kind: 'panel'; id: string; idx: number } | { kind: 'ghost'; ghost: HomeGhostItem })[] = [];
  const byPos = new Map<number, HomeGhostItem[]>();
  for (const g of ghosts) {
    const pos = Math.max(0, Math.min(ids.length, g.index));
    const list = byPos.get(pos);
    if (list) list.push(g);
    else byPos.set(pos, [g]);
  }
  for (let i = 0; i < ids.length; i++) {
    for (const g of byPos.get(i) ?? []) out.push({ kind: 'ghost', ghost: g });
    out.push({ kind: 'panel', id: ids[i], idx: i });
  }
  for (const g of byPos.get(ids.length) ?? []) out.push({ kind: 'ghost', ghost: g });
  return out;
}

/**
 * Ghost placeholder marking where a panel sits on Perform (PLAN 55-44).
 *
 * Intentionally carries no `data-panel` or `data-panel-wrap` so normal drag
 * index measurement and panel-count checks never mistake it for an open panel.
 * Clicking it in edit mode snaps the panel straight home; dragging a panel onto
 * or near it does the same.
 */
export function HomeGhost({
  ghost,
  active = false,
  compact = false,
  vertical = false,
  onSnap,
}: {
  ghost: HomeGhostItem;
  active?: boolean;
  /** Strip-sized chip for a folded or empty deck. */
  compact?: boolean;
  /** Rotated label for an empty side-column edge strip. */
  vertical?: boolean;
  onSnap?: (id: string) => void;
}) {
  const name = PANEL_BY_ID.get(ghost.id)?.name ?? ghost.id;
  const tone = active
    ? 'border-solid border-accent-border bg-accent-bg text-accent-text'
    : 'border-dashed border-accent-border/80 bg-accent-bg/40 text-accent-text hover:bg-accent-bg/70';

  if (vertical) {
    return (
      <button
        type="button"
        onClick={onSnap ? () => onSnap(ghost.id) : undefined}
        className={`flex min-h-[120px] w-full flex-col items-center justify-center gap-1 rounded-md border-2 px-1 py-2 text-[12px] font-medium transition-colors [writing-mode:vertical-rl] ${tone}`}
        title={`Snap ${name} to its Perform home spot`}
        data-home-ghost={ghost.id}
        data-home-slot={ghost.slot}
        data-testid={`home-ghost-${ghost.id}`}
      >
        <span>{name}</span>
        <span className="font-normal opacity-85">Perform home</span>
      </button>
    );
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={onSnap ? () => onSnap(ghost.id) : undefined}
        className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium transition-colors ${tone}`}
        title={`Snap ${name} to its Perform home spot`}
        data-home-ghost={ghost.id}
        data-home-slot={ghost.slot}
        data-testid={`home-ghost-${ghost.id}`}
      >
        <span>{name}</span>
        <span className="opacity-80">home</span>
      </button>
    );
  }

  const isDeck = ghost.slot === 'deck';
  return (
    <button
      type="button"
      onClick={onSnap ? () => onSnap(ghost.id) : undefined}
      className={`flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 px-3 text-center transition-colors ${
        isDeck ? 'min-w-[148px] py-3' : 'min-h-[52px] w-full py-2'
      } ${tone}`}
      title={`Snap ${name} to its Perform home spot`}
      data-home-ghost={ghost.id}
      data-home-slot={ghost.slot}
      data-testid={`home-ghost-${ghost.id}`}
    >
      <span className="text-[12px] font-medium leading-tight">{name}</span>
      <span className="text-[12px] leading-tight opacity-85">Perform home</span>
    </button>
  );
}
