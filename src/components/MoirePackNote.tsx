/**
 * The moiré pack's line in the account sheet (PLAN.md 45a-2). It was a Buy card: the pack
 * was to be a $15 add-on on top of Home. Home and Pro both include it now, so there is
 * nothing to buy and only two things worth saying: to Free, where the pack comes from,
 * since a locked look sends people to this sheet; to Home, that they have it. Pro sees
 * nothing (the store section is not drawn for Pro at all).
 *
 * Its own file beside AccountSheet.tsx, as the sheet's other cards are (CloudSyncCard,
 * MacAppCard). The sheet is the desk's and the phone's alike, so this is both.
 */
export function MoirePackNote({ tier }: { tier: 'free' | 'home' | 'pro' }) {
  if (tier === 'pro') return null;
  return tier === 'free' ? (
    <p data-cg-moire-pack="free" className="mt-2 text-[12px] leading-snug text-muted">
      The moiré pack, ten printed sheets for the stage and seven looks, is included in Home and Pro.
    </p>
  ) : (
    <p data-cg-moire-pack="owned" className="mt-2 text-[12px] leading-snug text-text-2">
      Your Home licence includes the moiré pack.
    </p>
  );
}
