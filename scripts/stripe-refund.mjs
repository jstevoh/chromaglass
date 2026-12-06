#!/usr/bin/env node
/**
 * A Stripe refund or a lost dispute taken back off the licence it bought (server/stripe-refund.js
 * and the refund both stores share, `refundOrder` in server/license-filing.js, PLAN 54p-1d), run
 * in Node through the licence Worker's own `fetch` against an in-memory KV, with Stripe's
 * signature made the way Stripe makes it and a real Ed25519 pair, so every key below is read back
 * from its signed token, not only from the record beside it (the app trusts the token).
 *
 *   npm run stripe-refund
 *
 * `npm run license-worker`'s refund cases (13d, 13e, 13i to 13n) asked again of Stripe's door,
 * and across both stores:
 *   1. A full refund of a Home or a Pro bought here revokes `key_<pi>` (the record kept, its
 *      machines freed, gone from /keys) and writes `refunded:<pi>`.
 *   2. A partial refund changes nothing; the refund that makes it whole revokes.
 *   3. A refund before the paid event: the paid event that follows is held, never filed (a Home,
 *      and an Upgrade).
 *   4. A held order refunded (PLAN 54p-9): a sandbox refund carrying no email gets past the door
 *      on the hold's email, the hold is marked refunded, and the payment clearing later files
 *      nothing.
 *   5. An Upgrade refunded gives back the Home, signed as Home under a new id, the Pro id
 *      revoked; refunding the Home after takes the rest.
 *   6. Across stores: a Lemon Squeezy Home upgraded on Stripe, the Stripe Upgrade refunded, gives
 *      back the Lemon Squeezy Home (its order kept), which Lemon Squeezy's refund then takes; and
 *      a Stripe Home upgraded on Lemon Squeezy the other way round.
 *   7. A pack refunded comes off the key it is on (a Stripe Home, a Lemon Squeezy Home, a Pro
 *      it was carried into) and the key stays.
 *   8. Disputes: lost revokes, as a refund (the dispute carries no email); won and
 *      warning_closed change nothing; a dispute opening is not acted on.
 *   9. Twice: the same refund under a second event id, on either door, leaves the revoked record
 *      whole (email, order, token: the owner's trail) and the refiled Home as it was.
 *  10. The card's email differs from the checkout's: the key is still found (by `stripe-order`).
 *  11. A stranger's sandbox refund (no order, unlisted email) is ignored by the door, nothing written.
 */

import worker from '../server/license-worker.js';
import { verifyLicenseKey } from '../server/license-key.js';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

class FakeKV {
  constructor() {
    this.values = new Map();
  }
  async get(key) {
    return this.values.has(key) ? this.values.get(key).value : null;
  }
  async put(key, value, opts) {
    this.values.set(key, { value: String(value), ttl: opts?.expirationTtl });
  }
  async delete(key) {
    this.values.delete(key);
  }
}

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const privJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
const pubJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);

const STRIPE_SECRET = 'stripe-door-fixture-key';
const LS_SECRET = 'lemon-door-fixture-key';
const OWNER = 'owner@example.com';
const LINKS = {
  home: 'plinkTestHome001',
  pro: 'plinkTestPro001',
  upgrade: 'plinkTestUpgrade001',
  moire: 'plinkTestMoire001',
};
const link = (name) => `plink_${LINKS[name]}`;

const makeEnv = (over = {}) => ({
  LICENSE_KV: new FakeKV(),
  LICENSE_PRIVATE_KEY: JSON.stringify(privJwk),
  LICENSE_PUBLIC_KEY: JSON.stringify(pubJwk),
  STRIPE_WEBHOOK_SECRET: STRIPE_SECRET,
  WEBHOOK_SECRET: LS_SECRET,
  TEST_MODE_EMAILS: OWNER,
  // As the owner will set them: spaces after commas, sandbox and live on one list.
  STRIPE_HOME_LINKS: `plink_liveHomeLater, ${link('home')}`,
  STRIPE_PRO_LINKS: link('pro'),
  STRIPE_UPGRADE_LINKS: ` ${link('upgrade')} `,
  STRIPE_MOIRE_LINKS: link('moire'),
  LS_HOME_PRODUCT_IDS: '777000',
  ...over,
});

let seq = 0;
/** A checkout session event as Stripe's sandbox sends one for a Payment Link. */
function checkout({ email = OWNER, product = 'home', pi, status = 'paid', type = 'checkout.session.completed', livemode = false, over = {} } = {}) {
  seq++;
  const paymentIntent = pi === undefined ? `pi_test${String(seq).padStart(4, '0')}` : pi;
  return {
    id: `evt_test_co${seq}`,
    object: 'event',
    type,
    livemode,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: `cs_test_a1${seq}`,
        object: 'checkout.session',
        mode: 'payment',
        status: status === 'paid' ? 'complete' : 'complete',
        payment_status: status,
        payment_intent: paymentIntent,
        payment_link: product ? (LINKS[product] ? link(product) : product) : null,
        amount_total: 2900,
        currency: 'usd',
        livemode,
        customer_details: email == null ? null : { email },
        ...over,
      },
    },
  };
}

async function postStripe(env, event) {
  const body = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const header = `t=${t},v1=${await hmacHex(STRIPE_SECRET, `${t}.${body}`)}`;
  const res = await worker.fetch(
    new Request('https://licence.example/stripe/webhook', { method: 'POST', headers: { 'Stripe-Signature': header, 'Content-Type': 'application/json' }, body }),
    env,
  );
  return { status: res.status, json: await res.json().catch(() => null) };
}

async function postLemon(env, email, orderId, productId = 777000) {
  const body = JSON.stringify({
    meta: { event_name: 'order_created' },
    data: { id: orderId, attributes: { status: 'paid', user_email: email, first_order_item: { product_id: productId, order_id: orderId } } },
  });
  const res = await worker.fetch(
    new Request('https://licence.example/webhook', { method: 'POST', headers: { 'X-Signature': await hmacHex(LS_SECRET, body), 'Content-Type': 'application/json' }, body }),
    env,
  );
  return res.json();
}

const kv = (env, key) => {
  const v = env.LICENSE_KV.values.get(key);
  return v ? JSON.parse(v.value) : null;
};
const keysOf = (env, email) => (kv(env, `keys:${email}`) || []).filter((k) => !k.revoked);
/** What the signed token itself says: `tier/packs/email`, or `invalid`. */
async function tokenSays(record) {
  if (!record?.token) return 'none';
  const v = await verifyLicenseKey(record.token, pubJwk);
  if (!v.valid) return 'invalid';
  return `${v.payload.tier}/${(v.payload.packs ?? []).join(',') || '-'}/${v.payload.email}/${v.payload.id}`;
}
const heldKeys = (env) => [...env.LICENSE_KV.values.keys()].filter((k) => k.startsWith('held:'));


/** A charge's refund as Stripe sends it: `refunded` true only once the whole amount is back. */
function refund({ pi, whole = true, email = null, livemode = false } = {}) {
  seq++;
  return {
    id: `evt_test_rf${seq}`,
    object: 'event',
    type: 'charge.refunded',
    livemode,
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: `ch_test${seq}`,
        object: 'charge',
        payment_intent: pi,
        amount_captured: 2900,
        amount_refunded: whole ? 2900 : 500,
        refunded: whole,
        livemode,
        billing_details: { email },
      },
    },
  };
}

/** A dispute closing; disputes carry no email. */
function dispute({ pi, status = 'lost', type = 'charge.dispute.closed', livemode = false } = {}) {
  seq++;
  return {
    id: `evt_test_dp${seq}`,
    object: 'event',
    type,
    livemode,
    created: Math.floor(Date.now() / 1000),
    data: { object: { id: `dp_test${seq}`, object: 'dispute', charge: `ch_test${seq}`, payment_intent: pi, status, amount: 2900, livemode } },
  };
}

async function postLemonEvent(env, email, orderId, { productId = 777000, status = 'paid', event = 'order_created' } = {}) {
  const body = JSON.stringify({
    meta: { event_name: event },
    data: { id: orderId, attributes: { status, user_email: email, first_order_item: { product_id: productId, order_id: orderId } } },
  });
  const res = await worker.fetch(
    new Request('https://licence.example/webhook', { method: 'POST', headers: { 'X-Signature': await hmacHex(LS_SECRET, body), 'Content-Type': 'application/json' }, body }),
    env,
  );
  return res.json();
}

const lsEnv = (over = {}) => makeEnv({ LS_UPGRADE_PRODUCT_IDS: '777002', LS_MOIRE_PRODUCT_IDS: '777005', ...over });

// ── 1. A full refund ─────────────────────────────────────────────
{
  const env = makeEnv();
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testHome1' }));
  await env.LICENSE_KV.put('machines:key_pi_testHome1', JSON.stringify(['mac-a']));
  const before = kv(env, 'key:key_pi_testHome1');
  const r = await postStripe(env, refund({ pi: 'pi_testHome1' }));
  const rec = kv(env, 'key:key_pi_testHome1');
  const mark = kv(env, 'refunded:pi_testHome1');
  check(
    '1a. a full sandbox refund of a Stripe Home revokes key_<pi> (record kept whole, machines freed, gone from the email\'s keys) and writes refunded:<pi>',
    r.status === 200 && r.json?.refunded?.join() === 'key_pi_testHome1' && r.json?.kind === 'home' && rec?.revoked === true && rec.token === before.token && rec.email === OWNER &&
      !env.LICENSE_KV.values.has('machines:key_pi_testHome1') && keysOf(env, OWNER).length === 0 && mark?.store === 'stripe' && mark?.why === 'refund',
    `${JSON.stringify(r.json)}, revoked ${rec?.revoked}, mark ${JSON.stringify(mark)}`,
  );
  await postStripe(env, checkout({ product: 'pro', pi: 'pi_testPro1', email: 'pat@example.com', livemode: true }));
  const rPro = await postStripe(env, refund({ pi: 'pi_testPro1', livemode: true }));
  check(
    '1b. a full live refund of a Stripe Pro (the charge carrying no email) revokes it',
    rPro.json?.refunded?.join() === 'key_pi_testPro1' && kv(env, 'key:key_pi_testPro1')?.revoked === true && keysOf(env, 'pat@example.com').length === 0,
    JSON.stringify(rPro.json),
  );
}

// ── 2. Partial, then whole ───────────────────────────────────────
{
  const env = makeEnv();
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testPart2' }));
  const p = await postStripe(env, refund({ pi: 'pi_testPart2', whole: false }));
  const afterPart = keysOf(env, OWNER).length;
  const marked = env.LICENSE_KV.values.has('refunded:pi_testPart2');
  const w = await postStripe(env, refund({ pi: 'pi_testPart2', whole: true }));
  check(
    '2. a partial refund changes nothing (key listed, no refunded marker); the refund that makes it whole revokes',
    p.json?.ignored === 'not a full refund' && afterPart === 1 && !marked && w.json?.refunded?.join() === 'key_pi_testPart2' && keysOf(env, OWNER).length === 0,
    `partial ${JSON.stringify(p.json)} keys ${afterPart} marked ${marked}; whole ${JSON.stringify(w.json)}`,
  );
}

// ── 3. Refunded before the paid event ────────────────────────────
{
  const env = makeEnv();
  const r = await postStripe(env, refund({ pi: 'pi_testEarly3', email: 'quin@example.com', livemode: true }));
  const stub = kv(env, 'key:key_pi_testEarly3');
  const paid = await postStripe(env, checkout({ product: 'home', pi: 'pi_testEarly3', email: 'quin@example.com', livemode: true }));
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testEarlyH', email: 'rui@example.com', livemode: true }));
  await postStripe(env, refund({ pi: 'pi_testEarlyU', livemode: true }));
  const up = await postStripe(env, checkout({ product: 'upgrade', pi: 'pi_testEarlyU', email: 'rui@example.com', livemode: true }));
  check(
    '3. a refund that arrives before its paid event leaves the paid event nothing to file: a Home is held as refunded, and so is an Upgrade (the Home stays Home)',
    r.status === 200 && stub?.revoked === true && kv(env, 'refunded:pi_testEarly3') && paid.json?.held === 'order already refunded' && keysOf(env, 'quin@example.com').length === 0 &&
      up.json?.held === 'order already refunded' && (await tokenSays(keysOf(env, 'rui@example.com')[0])) === 'home/-/rui@example.com/key_pi_testEarlyH',
    `refund ${JSON.stringify(r.json)}, home ${paid.json?.held}, upgrade ${up.json?.held}`,
  );
}

// ── 4. A held order refunded (54p-9) ─────────────────────────────
{
  const env = makeEnv();
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testHeld4', status: 'unpaid' }));
  const r = await postStripe(env, refund({ pi: 'pi_testHeld4' }));
  const held = kv(env, 'held:key_pi_testHeld4');
  const late = await postStripe(env, checkout({ product: 'home', pi: 'pi_testHeld4', type: 'checkout.session.async_payment_succeeded' }));
  check(
    '4. a sandbox refund of a held order, carrying no email, passes the door on the hold\'s email; the hold is marked refunded; the payment clearing later files nothing',
    r.status === 200 && !r.json?.ignored && held?.refunded === 'refund' && held?.reason === 'not paid' && late.json?.held === 'order already refunded' && keysOf(env, OWNER).length === 0,
    `refund ${JSON.stringify(r.json)}, hold ${JSON.stringify(held && { reason: held.reason, refunded: held.refunded })}, late ${JSON.stringify(late.json)}`,
  );
}

// ── 5. An Upgrade refunded ───────────────────────────────────────
{
  const env = makeEnv();
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testHome5' }));
  await postStripe(env, checkout({ product: 'upgrade', pi: 'pi_testUp5' }));
  const r = await postStripe(env, refund({ pi: 'pi_testUp5' }));
  const k = keysOf(env, OWNER);
  const homeId = 'key_pi_testHome5_home_pi_testUp5';
  check(
    '5a. refunding a Stripe Upgrade gives back the Home, signed as Home under a new id carrying the Home\'s order; the Pro id is revoked',
    r.json?.kind === 'upgrade' && r.json?.refiled?.join() === homeId && k.length === 1 && (await tokenSays(k[0])) === `home/-/${OWNER}/${homeId}` &&
      k[0].orderId === 'pi_testHome5' && kv(env, 'key:key_pi_testHome5')?.revoked === true && kv(env, 'key:key_pi_testHome5')?.tier === 'pro',
    `${JSON.stringify(r.json)}, keys ${k.map((x) => `${x.tier}:${x.id}:${x.orderId}`).join(',')}`,
  );
  const r2 = await postStripe(env, refund({ pi: 'pi_testHome5' }));
  check(
    '5b. refunding the Home after takes the refiled Home too: nothing left',
    r2.json?.refunded?.join() === homeId && keysOf(env, OWNER).length === 0 && kv(env, `key:${homeId}`)?.revoked === true,
    JSON.stringify(r2.json),
  );
}

// ── 6. Across stores ─────────────────────────────────────────────
{
  const env = lsEnv();
  await postLemonEvent(env, OWNER, '4100006');
  await postStripe(env, checkout({ product: 'upgrade', pi: 'pi_testCross6' }));
  const r = await postStripe(env, refund({ pi: 'pi_testCross6' }));
  const k = keysOf(env, OWNER);
  const back = 'key_4100006_home_pi_testCross6';
  const ls = await postLemonEvent(env, OWNER, '4100006', { status: 'refunded', event: 'order_refunded' });
  check(
    '6a. a Lemon Squeezy Home upgraded on Stripe: the Stripe refund gives back the Lemon Squeezy Home (its order kept, never revoked outright); Lemon Squeezy\'s refund of that order then takes it',
    r.json?.refiled?.join() === back && k.length === 1 && (await tokenSays(k[0])) === `home/-/${OWNER}/${back}` && k[0].orderId === '4100006' &&
      ls.refunded?.join() === back && keysOf(env, OWNER).length === 0,
    `stripe ${JSON.stringify(r.json)}, then lemon ${JSON.stringify(ls)}`,
  );

  const env2 = lsEnv();
  await postStripe(env2, checkout({ product: 'home', pi: 'pi_testHome6b' }));
  const lsUp = await postLemonEvent(env2, OWNER, '4100066', { productId: 777002 });
  const lsRefund = await postLemonEvent(env2, OWNER, '4100066', { productId: 777002, status: 'refunded', event: 'order_refunded' });
  const k2 = keysOf(env2, OWNER);
  const back2 = 'key_pi_testHome6b_home_4100066';
  const r2 = await postStripe(env2, refund({ pi: 'pi_testHome6b' }));
  check(
    '6b. a Stripe Home upgraded on Lemon Squeezy: Lemon Squeezy\'s refund of the Upgrade gives back the Stripe Home (order pi kept); the Stripe refund of the Home then takes it',
    lsUp.tier === 'pro' && lsRefund.refiled?.join() === back2 && k2.length === 1 && (await tokenSays(k2[0])) === `home/-/${OWNER}/${back2}` && k2[0].orderId === 'pi_testHome6b' &&
      r2.json?.refunded?.join() === back2 && keysOf(env2, OWNER).length === 0,
    `lemon ${JSON.stringify(lsRefund)}, then stripe ${JSON.stringify(r2.json)}`,
  );
}

// ── 7. Packs ─────────────────────────────────────────────────────
{
  const env = lsEnv({ TEST_MODE_EMAILS: `${OWNER},ls@example.com` });
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testHome7' }));
  await postStripe(env, checkout({ product: 'moire', pi: 'pi_testMoire7' }));
  const r = await postStripe(env, refund({ pi: 'pi_testMoire7' }));
  const k = keysOf(env, OWNER);
  await postLemonEvent(env, 'ls@example.com', '4100007');
  await postStripe(env, checkout({ product: 'moire', email: 'ls@example.com', pi: 'pi_testMoireLs7' }));
  const rLs = await postStripe(env, refund({ pi: 'pi_testMoireLs7' }));
  const kLs = keysOf(env, 'ls@example.com');
  check(
    '7a. refunding a pack bought on Stripe re-signs the Home without it, same id, still Home, on a Stripe Home and on a Lemon Squeezy Home',
    r.json?.unpacked === 'moire' && r.json?.kind === 'pack' && k.length === 1 && (await tokenSays(k[0])) === `home/-/${OWNER}/key_pi_testHome7` &&
      rLs.json?.unpacked === 'moire' && kLs.length === 1 && (await tokenSays(kLs[0])) === 'home/-/ls@example.com/key_4100007',
    `stripe ${JSON.stringify(r.json)} ${await tokenSays(k[0])}; lemon home ${JSON.stringify(rLs.json)} ${await tokenSays(kLs[0])}`,
  );
  const env2 = makeEnv();
  await postStripe(env2, checkout({ product: 'home', pi: 'pi_testHome7b' }));
  await postStripe(env2, checkout({ product: 'moire', pi: 'pi_testMoire7b' }));
  await postStripe(env2, checkout({ product: 'upgrade', pi: 'pi_testUp7b' }));
  const r2 = await postStripe(env2, refund({ pi: 'pi_testMoire7b' }));
  const k2 = keysOf(env2, OWNER);
  const r3 = await postStripe(env2, refund({ pi: 'pi_testUp7b' }));
  const k3 = keysOf(env2, OWNER);
  check(
    '7b. the pack refunded after an Upgrade comes off the Pro and leaves it Pro; refunding the Upgrade then gives back the Home with no pack',
    r2.json?.unpacked === 'moire' && k2.length === 1 && (await tokenSays(k2[0])) === `pro/-/${OWNER}/key_pi_testHome7b` &&
      r3.json?.refiled?.length === 1 && k3.length === 1 && (await tokenSays(k3[0])) === `home/-/${OWNER}/key_pi_testHome7b_home_pi_testUp7b`,
    `pack ${await tokenSays(k2[0])}, upgrade ${await tokenSays(k3[0])}`,
  );
}

// ── 8. Disputes ──────────────────────────────────────────────────
{
  const env = makeEnv();
  await postStripe(env, checkout({ product: 'pro', pi: 'pi_testDisp8' }));
  const opened = await postStripe(env, dispute({ pi: 'pi_testDisp8', status: 'needs_response', type: 'charge.dispute.created' }));
  const won = await postStripe(env, dispute({ pi: 'pi_testDisp8', status: 'won' }));
  const warn = await postStripe(env, dispute({ pi: 'pi_testDisp8', status: 'warning_closed' }));
  const stillThere = keysOf(env, OWNER).length;
  const lost = await postStripe(env, dispute({ pi: 'pi_testDisp8', status: 'lost' }));
  check(
    '8. a dispute opening, won, or closed as a warning changes nothing; lost (the dispute carrying no email) revokes as a refund and says why',
    opened.json?.ignored === 'event type' && won.json?.ignored === 'dispute won' && warn.json?.ignored === 'dispute warning_closed' && stillThere === 1 &&
      lost.json?.why === 'dispute lost' && lost.json?.refunded?.join() === 'key_pi_testDisp8' && keysOf(env, OWNER).length === 0 &&
      kv(env, 'refunded:pi_testDisp8')?.why === 'dispute lost',
    `opened ${opened.json?.ignored}, won ${won.json?.ignored}, warning ${warn.json?.ignored}, lost ${JSON.stringify(lost.json)}`,
  );
}

// ── 9. Twice ─────────────────────────────────────────────────────
{
  const env = makeEnv();
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testTwice9' }));
  const ev = refund({ pi: 'pi_testTwice9' });
  await postStripe(env, ev);
  const once = kv(env, 'key:key_pi_testTwice9');
  await postStripe(env, { ...ev, id: `${ev.id}dup` });
  const twice = kv(env, 'key:key_pi_testTwice9');
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testTwiceH' }));
  await postStripe(env, checkout({ product: 'upgrade', pi: 'pi_testTwiceU' }));
  const up = refund({ pi: 'pi_testTwiceU' });
  await postStripe(env, up);
  const homeOnce = JSON.stringify(kv(env, `keys:${OWNER}`));
  await postStripe(env, { ...up, id: `${up.id}dup` });
  const lenv = lsEnv();
  await postLemonEvent(lenv, 'sam@example.com', '4100009');
  await postLemonEvent(lenv, 'sam@example.com', '4100009', { status: 'refunded', event: 'order_refunded' });
  const lsOnce = kv(lenv, 'key:key_4100009');
  await postLemonEvent(lenv, 'sam@example.com', '4100009', { status: 'refunded', event: 'order_refunded' });
  const lsTwice = kv(lenv, 'key:key_4100009');
  check(
    '9. the same refund twice, on either door, leaves the revoked record whole (email, order, token) and the refiled Home as it was',
    twice?.revoked === true && twice?.token === once?.token && twice?.email === OWNER && twice?.orderId === 'pi_testTwice9' &&
      JSON.stringify(kv(env, `keys:${OWNER}`)) === homeOnce &&
      lsTwice?.revoked === true && lsTwice?.token === lsOnce?.token && lsTwice?.email === 'sam@example.com',
    `stripe record ${Object.keys(twice || {}).join(',')}; lemon record ${Object.keys(lsTwice || {}).join(',')}`,
  );
}

// ── 10. Another email on the card ────────────────────────────────
{
  const env = makeEnv();
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testCard10', email: 'tess@example.com', livemode: true }));
  const r = await postStripe(env, refund({ pi: 'pi_testCard10', email: 'tess.work@example.com', livemode: true }));
  check(
    '10. a refund whose card carries another email still finds the key filed under the checkout\'s email',
    r.json?.refunded?.join() === 'key_pi_testCard10' && keysOf(env, 'tess@example.com').length === 0,
    JSON.stringify(r.json),
  );
}

// ── 11. A stranger's sandbox refund ──────────────────────────────
{
  const env = makeEnv();
  const r = await postStripe(env, refund({ pi: 'pi_testStranger11', email: 'stranger@example.com' }));
  const wrote = [...env.LICENSE_KV.values.keys()].filter((k) => !k.startsWith('stripe-event:'));
  check(
    '11. a sandbox refund with no order and an unlisted email is ignored by the door and writes nothing',
    r.json?.ignored === 'test mode' && wrote.length === 0,
    `${JSON.stringify(r.json)}, wrote ${wrote.join(',') || 'nothing'}`,
  );
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
