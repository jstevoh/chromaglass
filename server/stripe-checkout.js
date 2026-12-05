// A paid Stripe checkout filed as a licence key (PLAN 54p-1c).
//
// Stripe's door (`server/stripe-webhook.js`) has already proved the event is Stripe's, recent,
// new, and, for a sandbox event, the owner's. This module reads the checkout session in it and
// files the product it sold through the filing both stores share (`server/license-filing.js`),
// so a Home bought on Lemon Squeezy upgrades on Stripe exactly as it would on Lemon Squeezy.
//
// How each piece of Lemon Squeezy's `order_created` maps onto Stripe's, and why:
//
// - Paid. `checkout.session.completed` arrives when the buyer finishes the page. With a card it
//   says `payment_status: 'paid'`. With a payment that clears later (a bank debit, some wallets)
//   it says `unpaid`, and Stripe sends `checkout.session.async_payment_succeeded` with the same
//   session once the money arrives, or `async_payment_failed` if it never does. Lemon Squeezy's
//   `pending` was held (the security audit of 2026-10-28, finding 6), and so is `unpaid`: it is
//   held, and the success event files it and clears the hold. `no_payment_required` (a 100% off
//   code) is held too: Lemon Squeezy never filed an order nobody paid for, and a giveaway is the
//   owner's to file by hand. A failed async payment files nothing and leaves the hold standing.
//
// - The product. Lemon Squeezy named it by `first_order_item.product_id`. A Stripe session names
//   no product unless its line items are fetched with an API key, which the Worker does not hold.
//   It does carry `payment_link`, the `plink_…` id of the link the buyer came through, and every
//   Buy button goes through one link per product (`chromaglass.art/buy/<tier>`, 54p-1a). So the
//   link names the product: the Worker settings `STRIPE_HOME_LINKS`, `STRIPE_PRO_LINKS`,
//   `STRIPE_UPGRADE_LINKS` and `STRIPE_MOIRE_LINKS` (comma separated, sandbox and live links on
//   the same list, as Lemon Squeezy's test and live ids share theirs). A session from no listed
//   link, or with none (a checkout made some other way), is held as `unknown link`, as an unknown
//   Lemon Squeezy product is held: the audit's finding 5 was a Home key for anything else sold.
//   No live link is built in yet: they do not exist until the owner copies the store (54p-1g
//   builds them in, so a deploy that forgets a setting cannot hold every order). If the sandbox
//   shows that Managed Payments' sessions carry no `payment_link`, the fallback is the session's
//   line items read with a restricted read-only key (PLAN 54p-1, "to confirm on the sandbox").
//
// - The order. Lemon Squeezy's order id becomes Stripe's `payment_intent` (`pi_…`): it is the one
//   id the session, its charge, a refund and a dispute all carry, so 54p-1d's refunds find the key
//   from a charge alone. The key id is `key_<pi>`; a Lemon Squeezy order id is a number, so the two
//   stores' ids can never meet. `stripe-order:<pi>` keeps `{ email, keyId, kind }`, because a
//   charge or a dispute may carry no email (the door's test-mode rule reads it already, and 54p-1d
//   finds the key with it). For an Upgrade or a pack, `keyId` is the Home key it went onto, which
//   may be a Lemon Squeezy order's key.
//
// - The email. `customer_details.email`, what the buyer typed or what the link locked
//   (`locked_prefilled_email` for the Upgrade and the pack, which must land on the Home key's
//   email: the buy page fills it from the account). A session with no email is held, not refused
//   with a 400 as Lemon Squeezy's door does: Stripe would retry a 400 for three days for nothing.
//
// - Twice. The door remembers event ids, but two deliveries in the same second can both pass it
//   (KV has no compare-and-set), and `completed` then `async_payment_succeeded` are two events for
//   one payment. Filing is therefore idempotent: a new key's id is the payment's, and a key already
//   filed under it is the answer (`fileNewKey`'s `once`), so a late Home event cannot write the
//   Home back over an Upgrade or a pack bought since; an Upgrade already on a Pro key answers that key (`fileUpgrade`); a pack's
//   order already on a key answers that key (`addPack`). An order already refunded (54p-1d writes
//   `refunded:<pi>`, or its key is revoked) is held, so a paid event retried after the refund
//   cannot file the key the refund took away.

import { fileNewKey, fileUpgrade, holdRecord, orderRefunded, readEmailKeys } from './license-filing.js';
import { addPack, packForStripeLink } from './license-packs.js';

/** The Worker settings that list each tier's Payment Links. */
export const STRIPE_LINK_SETTINGS = Object.freeze({
  upgrade: 'STRIPE_UPGRADE_LINKS',
  pro: 'STRIPE_PRO_LINKS',
  home: 'STRIPE_HOME_LINKS',
});
/** Live links built in at the switch (54p-1g); empty until the owner's store exists on Stripe. */
export const STRIPE_BUILT_IN_LINKS = Object.freeze({ upgrade: [], pro: [], home: [] });

// Stripe's ids are a prefix and letters and digits; the cap keeps a signed but odd id from
// making a KV key past its 512-byte limit, and the pattern keeps a `:` out of our KV keys.
const LINK_ID = /^plink_[A-Za-z0-9]{1,200}$/;
const PI_ID = /^pi_[A-Za-z0-9]{1,200}$/;
const SESSION_ID = /^cs_[A-Za-z0-9_]{1,200}$/;

function idOf(v) {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object' && typeof v.id === 'string') return v.id;
  return '';
}

function listedIn(setting, link) {
  return String(setting || '')
    .split(',')
    .some((v) => v.trim() === link);
}

/** What a Payment Link sells: `upgrade`, `pro`, `home`, `pack`, or `unknown`. */
export function stripeLinkKind(env, link) {
  if (!link || !LINK_ID.test(link)) return 'unknown';
  for (const [kind, setting] of Object.entries(STRIPE_LINK_SETTINGS)) {
    if (STRIPE_BUILT_IN_LINKS[kind].includes(link) || listedIn(env[setting], link)) return kind;
  }
  return packForStripeLink(env, link) ? 'pack' : 'unknown';
}

/**
 * `checkout.session.completed` or `checkout.session.async_payment_succeeded`, past the door.
 * Answers what the door spreads into its 200: `{ filed: true, kind, id, tier, packs? }`, or
 * `{ filed: false, held }` with the reason it filed nothing.
 */
export async function fileStripeCheckout(event, env, { email, paymentIntent }) {
  const s = event?.data?.object || {};
  const base = { event: event.type };
  const sessionId = typeof s.id === 'string' && SESSION_ID.test(s.id) ? s.id : '';
  if (s.object !== 'checkout.session' || !sessionId) return { ...base, filed: false, ignored: 'not a checkout session' };

  const pi = PI_ID.test(paymentIntent) ? paymentIntent : '';
  const link = idOf(s.payment_link);
  const kind = stripeLinkKind(env, link);
  const status = typeof s.payment_status === 'string' ? s.payment_status : '';
  const pack = kind === 'pack' ? packForStripeLink(env, link) : null;
  // Held orders are filed under the key id the order would have had, as Lemon Squeezy's are.
  const keyId = pi ? `key_${pi}` : `key_${sessionId}`;
  const why = {
    store: 'stripe',
    event: event.type,
    email,
    link: link && LINK_ID.test(link) ? link : null,
    session: sessionId,
    paymentIntent: pi || null,
    status,
    livemode: event.livemode === true,
  };
  const hold = async (reason) => {
    const held = await holdRecord(env, keyId, { reason, ...why, ...(pack ? { pack } : {}) });
    return { ...base, filed: false, held };
  };

  if (kind === 'unknown') return await hold(link ? 'unknown link' : 'no payment link');
  if (s.mode && s.mode !== 'payment') return await hold('not a one-time payment');
  if (status !== 'paid') return await hold(status === 'no_payment_required' ? 'no payment' : 'not paid');
  if (!pi) return await hold('no payment intent');
  if (!email || !email.includes('@')) return await hold('missing email');
  const isNewKey = kind === 'home' || kind === 'pro';
  if (await orderRefunded(env, pi, isNewKey ? keyId : '')) return await hold('order already refunded');

  const privateJwk = env.LICENSE_PRIVATE_KEY;
  let record;
  if (isNewKey) {
    record = await fileNewKey({ env, privateJwk, email, keyId, orderId: pi, tier: kind, once: true });
  } else if (kind === 'upgrade') {
    const up = await fileUpgrade({ env, privateJwk, email, orderId: pi });
    if (up.held) return await hold(up.held);
    record = up.record;
  } else {
    const done = await addPack({ env, email, orderId: pi, pack, privateJwk, readEmailKeys });
    if (done.held) return await hold(done.held);
    record = done.record;
  }

  await env.LICENSE_KV.put(`stripe-order:${pi}`, JSON.stringify({ email, keyId: record.id, kind, ...(pack ? { pack } : {}) }));
  // An order held while its payment cleared is filed now; the hold would only mislead the owner.
  await env.LICENSE_KV.delete?.(`held:${keyId}`);
  return {
    ...base,
    filed: true,
    kind,
    id: record.id,
    tier: record.tier,
    ...(record.packs?.length ? { packs: record.packs } : {}),
  };
}
