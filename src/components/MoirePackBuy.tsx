
/**
 * The moiré pack note in the account sheet (PLAN.md 45a-2). On 2026-12-29 the owner
 * folded the moiré pack directly into both Home and Pro (retiring the separate $15
 * add-on SKU) so Home and Pro buyers get it automatically.
 */
export function MoirePackBuy({ tier }: { tier: 'free' | 'home' | 'pro'; email: string | null | undefined }) {
  if (tier === 'pro') return null;
  if (tier === 'free') {
    return (
      <p data-cg-moire-pack="free" className="mt-2 text-[12px] leading-snug text-muted">
        The moiré pack, ten printed sheets for the stage and seven looks, is included in Home and Pro.
      </p>
    );
  }
  return (
    <p data-cg-moire-pack="owned" className="mt-2 text-[12px] leading-snug text-text-2">
      The moiré pack is included with ChromaGlass Home.
    </p>
  );
}
