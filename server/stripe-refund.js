// A Stripe refund or a lost dispute, taken back off the licence it bought (PLAN 54p-1d).
//
// Stripe's door (`server/stripe-webhook.js`) has already proved the event is Stripe's, recent,
// new and, for a sandbox event, the owner's. This module finds the order the payment filed and
// gives it back through the refund both stores share (`refundOrder` in
// `server/license-filing.js`), so a buyer whose Home came from Lemon Squeezy and whose Upgrade
// came from Stripe gets the same answer whichever store refunds which part.
//
// Why each rule is the way it is:
//
// - The event. `charge.refunded` carries the charge, whose `refunded` is `true` only once the
//   whole amount is back; a partial refund (a goodwill few dollars) sends the same event with
//   `refunded: false` and an `amount_refunded` below `amount_captured`. Lemon Squeezy's door
//   leaves a partial refund alone (the security audit of 2026-10-28, finding 6, found any refund
//   revoking the licence), and this one does the same. Partial refunds that add up to the whole
//   amount end in one event with `refunded: true`, which is the one that acts.
//
// - A lost dispute. `charge.dispute.closed` with `status: lost` means the card's bank took the
//   money back: the order is unpaid as surely as a refund, so it is one. `won` and
//   `warning_closed` (an inquiry that never became a chargeback) leave the licence alone, and so
//   does `charge.dispute.created`, which we never act on: a dispute can still be won, and a
//   buyer locked out while it is open would have been punished for their bank's question.
//
// - Which order. A charge and a dispute both carry the `payment_intent`, which 54p-1c made the
//   order id (`key_<pi>`, `stripe-order:<pi>`). The email is read from what the checkout filed,
//   `stripe-order:<pi>`, before the charge's own `billing_details.email`, because the buyer can
//   type one address at the checkout and another for the card, and the key is filed under the
//   first. A payment we held rather than filed (unpaid, an unknown link, an Upgrade with no Home)
//   wrote no `stripe-order`, only `held:key_<pi>` with the email in it (PLAN 54p-9), so that is
//   read next; and a refund that arrives before its paid event (retries run out of order) has
//   neither, and falls back to the charge's email or to nothing.
//
// - What it does. `refundOrder` with the payment as the order and `key_<pi>` as the key: a
//   Home or Pro bought here is revoked; an Upgrade (whose Pro key keeps the Home's id, which may
//   be a Lemon Squeezy key) gives the Home back; a pack comes off the key it is on. With nothing
//   filed it still writes `refunded:<pi>` and a revoked `key:key_<pi>`, so the paid event, if it
//   comes later, is held as `order already refunded` (54p-1c's rule) rather than filed. A held
//   order's hold is marked refunded, so the owner sees there is nothing left to do about it.
//
// - Answers. Like every event past the door, 200, naming what happened, so Stripe's delivery log
//   shows it. A refund the Worker could not act on (no payment intent) is answered 200 with
//   `ignored`, never 4xx: Stripe would retry it for three days and it would never get better.

import { refundOrder } from './license-filing.js';

const PI_ID = /^pi_[A-Za-z0-9]{1,200}$/;

function lower(v) {
  return typeof v === 'string' ? v.trim().toLowerCase() : '';
}

async function readJson(env, key) {
  try {
    return JSON.parse((await env.LICENSE_KV.get(key)) || 'null');
  } catch {
    return null;
  }
}

/**
 * What the checkout filed for a payment: `{ email, keyId?, kind?, held? }` from
 * `stripe-order:<pi>`, or from `held:key_<pi>` for an order held instead (`held: true`), or null.
 * The door's test-mode rule reads it too.
 */
export async function stripeOrderFor(env, pi) {
  if (!pi || !PI_ID.test(pi)) return null;
  const order = await readJson(env, `stripe-order:${pi}`);
  if (order && lower(order.email)) return { ...order, email: lower(order.email) };
  const held = await readJson(env, `held:key_${pi}`);
  if (held && lower(held.email)) return { email: lower(held.email), held: true, reason: held.reason ?? null };
  return null;
}

/**
 * Whether the event gives a payment back, and why not when it does not:
 * `{ whole: true, why }` or `{ whole: false, ignored }`.
 */
export function stripeRefundKind(event) {
  const o = event?.data?.object || {};
  if (event?.type === 'charge.refunded') {
    if (o.object !== 'charge') return { whole: false, ignored: 'not a charge' };
    if (o.refunded !== true) return { whole: false, ignored: 'not a full refund' };
    return { whole: true, why: 'refund' };
  }
  if (event?.type === 'charge.dispute.closed') {
    if (o.object !== 'dispute') return { whole: false, ignored: 'not a dispute' };
    if (o.status !== 'lost') return { whole: false, ignored: `dispute ${typeof o.status === 'string' ? o.status : 'closed'}` };
    return { whole: true, why: 'dispute lost' };
  }
  return { whole: false, ignored: 'event type' };
}

/**
 * `charge.refunded` or `charge.dispute.closed`, past the door. `email` and `paymentIntent` are
 * what the door read from the event itself. Answers what the door spreads into its 200.
 */
export async function refundStripePayment(event, env, { email, paymentIntent }) {
  const base = { event: event.type };
  const kind = stripeRefundKind(event);
  if (!kind.whole) return { ...base, ignored: kind.ignored };
  const pi = PI_ID.test(paymentIntent || '') ? paymentIntent : '';
  if (!pi) return { ...base, ignored: "no payment intent" };

  const order = await stripeOrderFor(env, pi);
  const buyer = order?.email || lower(email);
  const done = await refundOrder({ env, privateJwk: env.LICENSE_PRIVATE_KEY, email: buyer, orderId: pi, keyId: `key_${pi}` });
  // Stripe's own record of why, beside the bare marker the shared refund wrote.
  await env.LICENSE_KV.put(`refunded:${pi}`, JSON.stringify({ at: Date.now(), store: 'stripe', why: kind.why, email: buyer || null }));
  if (order?.held) {
    const held = await readJson(env, `held:key_${pi}`);
    if (held) await env.LICENSE_KV.put(`held:key_${pi}`, JSON.stringify({ ...held, refunded: kind.why, refundedAt: Date.now() }));
  }
  console.log(`licence worker: stripe ${kind.why} ${pi}: ${JSON.stringify(done)}`);
  return { ...base, why: kind.why, ...(order?.kind ? { kind: order.kind } : {}), ...done };
}
