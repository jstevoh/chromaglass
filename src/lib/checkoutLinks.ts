/**
 * Where "Buy" goes: Lemon Squeezy's live-mode checkouts (the store was approved on
 * 2026-10-29), kept apart from tierGates.ts because that file pulls in the sign-in flag and
 * the licence reader, and the landing page (PLAN.md 34a) is a chunk that must carry neither
 * Firebase nor the engine. The account sheet and the landing page read the same links.
 */

/*
 * Whether anyone can buy yet (the owner, 2026-12-09): "Let's not make Chromaglass for sale
 * yet - lets say coming soon. The prices can stay, but don't let people actually order. Let's
 * make it more of a teaser website." So every place that would open a checkout (the landing
 * page's cards and Moiré Pack, the account sheet, the Mac app's licence door, the Pro upsells,
 * the phone's TV link, the grid nudge) shows its price with "coming soon" and no link while this
 * is false. One switch, not a deleted link per place, because the store reopens: set it true and
 * every Buy comes back as it was, the same checkouts, the same email filled in. The static
 * /pro.html cannot read it; `npm run presskit` holds that page to this switch (no checkout link
 * on it while closed, its Buy buttons back when open). Keys already sold keep working: the
 * licence reader, "check again" and the billing link for existing buyers are untouched.
 */
export const SALES_OPEN: boolean = false;

/** What a closed Buy says in place of its link: the price stays, as the owner asked. */
export const COMING_SOON = 'coming soon';

// Lemon Squeezy's live-mode products (store approved 2026-10-29): Home 1479217, Upgrade 1479218,
// Pro 1479219. The test-mode links these replace opened a checkout that charged nothing.
export const CHECKOUT_HOME_URL =
  'https://chromaglass.lemonsqueezy.com/checkout/buy/87144c33-66fc-4a34-bb34-d85cd023901d';
export const CHECKOUT_PRO_URL =
  'https://chromaglass.lemonsqueezy.com/checkout/buy/39f941ed-fc84-45b4-b188-2049f14def50';
export const CHECKOUT_UPGRADE_URL =
  'https://chromaglass.lemonsqueezy.com/checkout/buy/0271d431-a839-4a31-8778-4028525563cd';

export function buildCheckoutUrl(baseUrl: string, email?: string | null): string {
  const clean = email?.trim();
  if (!clean || !clean.includes('@')) return baseUrl;
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}checkout[email]=${encodeURIComponent(clean)}`;
}

/*
  The moiré pack (PLAN.md 45a-2): $15 once, bought on top of Home; Pro includes it. Its order
  signs the buyer's Home key again with the pack in it (server/license-packs.js), so the
  checkout needs the email the Home key was filed under, which `buildCheckoutUrl` fills in.
*/
export const CHECKOUT_MOIRE_URL =
  'https://chromaglass.lemonsqueezy.com/checkout/buy/d44108b9-47c1-4ba8-b488-6fcffe36150c';
