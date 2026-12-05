// The licence Worker's Stripe door (PLAN 54p-1b): `POST /stripe/webhook`.
//
// Lemon Squeezy stops processing on 2027-03-31 and the store moves to Stripe's Managed
// Payments (PLAN 54p-1). Stripe posts its events here, beside Lemon Squeezy's `/webhook`,
// which stays open until then for refunds of its own orders and for Mac builds that still
// carry its links. This module is only the door: it decides whether a request really came
// from Stripe, recently, once, and whether its mode may file anything. Paid checkouts are filed
// by `server/stripe-checkout.js` (54p-1c), and refunds and lost disputes are given back by
// `server/stripe-refund.js` (54p-1d); both plug in at `routeStripeEvent` below and keep every
// rule here in front of them.
//
// Why each rule is the way it is:
//
// - The signature. Stripe signs `<t>.<raw body>` with HMAC-SHA256 under the endpoint's
//   signing secret (`STRIPE_WEBHOOK_SECRET`, the whole `whsec_…` string is the key) and sends
//   `Stripe-Signature: t=<unix seconds>,v1=<hex>[,v1=<hex>…]`. Lemon Squeezy's `X-Signature`
//   signs the body alone, so a captured order can be sent again at any later time (PLAN 54p-6);
//   Stripe's timestamp is inside the signed bytes, which is what makes the window below mean
//   anything. The header may carry other entries in any order (`v0` on test events, and the
//   unsigned debug entries `secret=`, `destination=`, `payload=`, which Stripe's own page says
//   never to trust), so only `t` and `v1` are read, and the rest are ignored, not refused.
//
// - Any `v1`. When the owner rolls the secret with a delay (up to 7 days), Stripe signs every
//   event once per live secret, so a delivery carries two `v1`s and the Worker holds one of the
//   two secrets. One match is enough; comparing every one in constant time keeps a wrong guess
//   from telling which entry was close.
//
// - The window, 300 s either side. Stripe's own libraries refuse an event signed more than five
//   minutes ago. A future `t` is refused too: it can only come from a clock that is wrong, and a
//   wrong clock should show up as a refusal in Stripe's delivery log, not as a door that quietly
//   stretches. A retry is signed afresh with a new `t`, so the window never refuses a real retry.
//
// - The id, remembered 30 days. Stripe retries a failed delivery for three days, out of order,
//   and can deliver one event twice. `stripe-event:<evt_id>` is written to `LICENSE_KV` with a
//   30-day expiry once an event has been handled, and a second delivery answers 200 at once, so
//   Stripe stops. It is written after the handling, not before: if the handling throws, the
//   Worker answers 500, nothing is remembered and Stripe's retry gets a second try. KV is
//   eventually consistent and has no compare-and-set, so two deliveries in the same second could
//   both pass; that is why the filing in 54p-1c names its key by the payment (`key_<pi>`), so
//   filing twice writes the same key.
//
// - Nothing is read from KV before the signature passes, so a stranger posting at the door
//   costs one HMAC and no KV operations, and cannot spend the account's daily KV allowance
//   (the security review of 2026-11-13 found that road on the activation counters).
//
// - The 64 KB cap is the licence Worker's own (`MAX_BYTES`), applied while reading, before any
//   work. A checkout session or a charge without expanded lists is a few kilobytes.
//
// - Test mode. A sandbox event (`livemode` anything but `true`) was paid with Stripe's published
//   test card, so anyone who found a sandbox link could otherwise mint a real key for nothing:
//   the same hole the review of #428 found in Lemon Squeezy's test mode (2026-10-22). It goes on
//   only when the buyer's email is on `TEST_MODE_EMAILS` (the same Worker secret and list as the
//   Lemon Squeezy door), which is how the owner proves the path end to end, and it answers 200
//   otherwise so Stripe does not retry. A charge or a dispute may carry no email, or the card's
//   email rather than the one typed at the checkout; then the email filed by the paid checkout
//   under `stripe-order:<payment_intent>` (written from 54p-1c), or by its hold under
//   `held:key_<pi>` for an order held instead (PLAN 54p-9), is read too, and with none on the
//   list the event is a stranger's and is ignored. Both records are written only by this Worker
//   after this same rule passed, so reading them lets in nothing the rule had not.
//
// - Answers. Every event that passes is answered 200, whatever its type, so Stripe never retries
//   an event we chose not to act on. Refusals are 401 (no or bad signature, outside the window),
//   413 (too large), 400 (signed but not an event), 503 (no secret set: the door is idle, and
//   Stripe keeps its deliveries for three days rather than losing them).

import { fileStripeCheckout } from './stripe-checkout.js';
import { refundStripePayment, stripeOrderFor } from './stripe-refund.js';

export const STRIPE_WEBHOOK_PATH = '/stripe/webhook';
/** Seconds either side of the Worker's clock that a signature's `t` may be. */
export const STRIPE_TOLERANCE_S = 300;
/** Seconds an event id is remembered (`stripe-event:<id>`). */
export const STRIPE_EVENT_TTL_S = 30 * 24 * 60 * 60;
/** The events 54p-1c and 54p-1d act on; every other type is answered 200 and ignored. */
export const STRIPE_EVENTS = Object.freeze([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'charge.refunded',
  'charge.dispute.closed',
]);

// Stripe's ids are `evt_` and up to a few dozen letters and digits; the cap keeps a signed but
// odd id from making a KV key past its 512-byte limit.
const EVENT_ID = /^evt_[A-Za-z0-9_]{1,200}$/;

/**
 * `t=…,v1=…` into `{ t, v1: [...] }`. Entries are read in any order and unknown ones are left
 * out; a missing or non-numeric `t` gives `t: null`.
 */
export function parseStripeSignature(header) {
  const out = { t: null, v1: [] };
  if (typeof header !== 'string') return out;
  for (const part of header.split(',')) {
    const at = part.indexOf('=');
    if (at <= 0) continue;
    const name = part.slice(0, at).trim();
    const value = part.slice(at + 1).trim();
    if (name === 't' && out.t === null && /^\d{1,12}$/.test(value)) out.t = Number(value);
    else if (name === 'v1' && /^[0-9a-fA-F]{64}$/.test(value)) out.v1.push(value.toLowerCase());
  }
  return out;
}

/**
 * Whether `header` signs `rawBody` with `secret` inside the window.
 * Answers `{ ok: true, t }` or `{ ok: false, why }` (`no signature`, `bad signature`, `stale`).
 * The HMAC is checked before the time, so `stale` is said only of a signature that was real.
 */
export async function verifyStripeSignature(rawBody, header, secret, nowS = Math.floor(Date.now() / 1000)) {
  const { t, v1 } = parseStripeSignature(header);
  if (t === null || v1.length === 0) return { ok: false, why: 'no signature' };
  const expected = await hmacHex(secret, `${t}.${rawBody}`);
  let matched = false;
  for (const candidate of v1) matched = timingSafeEqual(candidate, expected) || matched;
  if (!matched) return { ok: false, why: 'bad signature' };
  if (Math.abs(nowS - t) > STRIPE_TOLERANCE_S) return { ok: false, why: 'stale' };
  return { ok: true, t };
}

/** The buyer's email an event carries itself, lower-cased, or ''. */
export function stripeEventEmail(event) {
  const o = event?.data?.object || {};
  const raw =
    o.customer_details?.email || // a checkout session
    o.customer_email || // a checkout session made with the email filled in
    o.billing_details?.email || // a charge
    o.receipt_email || // a charge
    '';
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

/** The payment an event is about: a session's or a charge's `payment_intent`, or ''. */
export function stripePaymentIntent(event) {
  const pi = event?.data?.object?.payment_intent;
  if (typeof pi === 'string') return pi;
  if (pi && typeof pi === 'object' && typeof pi.id === 'string') return pi.id;
  return '';
}

/**
 * Whether a sandbox event may go on (a live one always may): its email, or the email the paid
 * checkout filed under `stripe-order:<pi>` (or its hold under `held:key_<pi>`), is on
 * `TEST_MODE_EMAILS`.
 */
export async function stripeTestModeAllowed(event, env) {
  if (event?.livemode === true) return true;
  const allowed = String(env.TEST_MODE_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return false;
  const email = stripeEventEmail(event);
  if (email && allowed.includes(email)) return true;
  const filed = (await stripeOrderFor(env, stripePaymentIntent(event)))?.email || '';
  return Boolean(filed) && allowed.includes(filed);
}

/**
 * What the Worker does with an event that passed the door. A paid checkout is filed
 * (`fileStripeCheckout`, 54p-1c); a failed async payment files nothing and leaves the hold its
 * `completed` left; a full refund or a lost dispute gives the order back (`refundStripePayment`,
 * 54p-1d). Every answer names the event, so Stripe's delivery log shows what the door did with it.
 */
export async function routeStripeEvent(event, env) {
  if (!STRIPE_EVENTS.includes(event.type)) return { ignored: 'event type' };
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    return await fileStripeCheckout(event, env, { email: stripeEventEmail(event), paymentIntent: stripePaymentIntent(event) });
  }
  if (event.type === 'charge.refunded' || event.type === 'charge.dispute.closed') {
    return await refundStripePayment(event, env, { email: stripeEventEmail(event), paymentIntent: stripePaymentIntent(event) });
  }
  return { filed: false, event: event.type };
}

/**
 * `POST /stripe/webhook`. `deps` are the licence Worker's own helpers (`json`, `readCapped`,
 * `maxBytes`), passed in so the cap and the answers are the same as at its other doors.
 */
export async function handleStripeWebhook(request, env, cors, deps) {
  const { json, readCapped, maxBytes } = deps;
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret || typeof secret !== 'string') return json({ error: 'not configured' }, 503, cors);

  const header = request.headers.get('Stripe-Signature') || '';
  if (!header) return json({ error: 'unauthorised' }, 401, cors);

  const rawBody = await readCapped(request, maxBytes);
  if (rawBody == null) return json({ error: 'too large' }, 413, cors);

  const verdict = await verifyStripeSignature(rawBody, header, secret);
  if (!verdict.ok) {
    console.log(`licence worker: stripe refused: ${verdict.why}`);
    return json({ error: verdict.why === 'stale' ? 'stale' : 'unauthorised' }, 401, cors);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ error: 'not JSON' }, 400, cors);
  }
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    return json({ error: 'expected an event' }, 400, cors);
  }
  if (typeof event.id !== 'string' || !EVENT_ID.test(event.id) || typeof event.type !== 'string') {
    return json({ error: 'expected an event' }, 400, cors);
  }

  const seenKey = `stripe-event:${event.id}`;
  if (await env.LICENSE_KV.get(seenKey)) return json({ ok: true, duplicate: event.id }, 200, cors);

  if (!(await stripeTestModeAllowed(event, env))) {
    return json({ ok: true, ignored: 'test mode' }, 200, cors);
  }

  const result = await routeStripeEvent(event, env);
  await env.LICENSE_KV.put(seenKey, JSON.stringify({ type: event.type, at: Date.now() }), {
    expirationTtl: STRIPE_EVENT_TTL_S,
  });
  return json({ ok: true, ...result }, 200, cors);
}

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a, b) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
