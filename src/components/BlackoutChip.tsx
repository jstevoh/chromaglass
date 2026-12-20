/**
 * The "Blackout · B" badge, kept in the plate's own frame when a desk is up
 * (PLAN 55-25) so it never sits on the header's tab strip, and stacked under
 * the macro-zoom chip when both are visible.
 */
export function BlackoutChip({
  frame,
  phone,
  zoomed,
}: {
  frame: { top: number; left: number; width: number; height: number } | null;
  phone: boolean;
  zoomed: boolean;
}) {
  return (
    <div
      style={frame ? { top: frame.top + (zoomed ? 44 : 8), left: frame.left + frame.width / 2 } : undefined}
      className={`pointer-events-none fixed ${
        frame ? ''
        : phone ? 'top-16 left-1/2 '
        : zoomed ? 'top-3 left-1/2 translate-y-[76px] '
        : 'top-3 left-1/2 '
      }z-40 -translate-x-1/2 rounded-full border border-red-400/30 bg-black/70 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-red-200 backdrop-blur-xl shadow-2xl`}
      data-testid="blackout-chip"
    >
      Blackout · B
    </div>
  );
}
