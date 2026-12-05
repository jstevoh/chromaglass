#!/usr/bin/env node
/**
 * A paid Stripe checkout filed as a licence key (server/stripe-checkout.js, PLAN 54p-1c), run in
 * Node through the licence Worker's own `fetch` against an in-memory KV, with Stripe's signature
 * made the way Stripe makes it and a real Ed25519 pair, so every key below is read back from its
 * signed token, not only from the record beside it (the app trusts the token).
 *
 *   npm run stripe-checkout
 *
 * `npm run license-worker`'s filing cases (13a to 13q), asked again of Stripe's door with
 * sandbox-shaped events (`livemode: false`, the owner's email on `TEST_MODE_EMAILS`, as the owner
 * proves the path) and live ones:
 *   1. Home and Pro: a paid `checkout.session.completed` from a listed link files `key_<pi>` with
 *      its tier under the buyer's email, signed, and `stripe-order:<pi>` names the email and key.
 *   2. Held, never filed: an unlisted link, no link at all, `unpaid`, `no_payment_required`, no
 *      email, a subscription; and with no settings at all every link is unknown (no live link is
 *      built in before 54p-1g).
 *   3. A payment that clears later: `completed` unpaid is held; `async_payment_failed` files
 *      nothing; `async_payment_succeeded` files the key and clears the hold.
 *   4. Upgrade: on a Stripe Home, the same id re-signed as Pro with the Home kept in `replaces`;
 *      with no Home, or a revoked one, held.
 *   5. A Lemon Squeezy Home upgraded on Stripe: the Lemon Squeezy key id becomes Pro, its order
 *      kept in `replaces`, the Stripe payment the Pro key's order, `stripe-order` pointing at it.
 *   6. The moiré pack: on a Home from either store, signed into the token; with no Home, or on a
 *      Pro, held; an Upgrade after it carries the pack into Pro.
 *   7. Twice: the same session under a second event id (two deliveries in one second past the
 *      dedupe, or `completed` and `async_payment_succeeded` both paid) leaves one key; an Upgrade
 *      delivered twice leaves `replaces` the Home, not a copy of the Pro; a pack twice files once;
 *      the Home's paid event again after a pack and an Upgrade leaves the Pro key and its pack.
 *   8. Refunded first: a paid event for a payment already marked `refunded:<pi>` (54p-1d writes
 *      it), or whose key is revoked, is held and files nothing.
 *   9. A sandbox checkout from an email not on the list files nothing (the door's rule, here with
 *      a link that would file).
 */

import worker from '../server/license-worker.js';
import { verifyLicenseKey } from '../server/license-key.js';
import { stripeLinkKind } from '../server/stripe-checkout.js';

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

// ── 1. Home and Pro ──────────────────────────────────────────────
{
  const env = makeEnv();
  const home = checkout({ product: 'home' });
  const pi = home.data.object.payment_intent;
  const r = await postStripe(env, home);
  const keys = keysOf(env, OWNER);
  const order = kv(env, `stripe-order:${pi}`);
  check(
    '1a. a paid sandbox Home checkout from the Home link files key_<pi> as Home, signed for the buyer, with stripe-order:<pi> naming email and key',
    r.status === 200 && r.json?.filed === true && r.json?.tier === 'home' && keys.length === 1 && keys[0].id === `key_${pi}` && keys[0].orderId === pi &&
      (await tokenSays(keys[0])) === `home/-/${OWNER}/key_${pi}` && order?.email === OWNER && order?.keyId === `key_${pi}` && order?.kind === 'home' &&
      kv(env, `key:key_${pi}`)?.tier === 'home',
    `${r.status} ${JSON.stringify(r.json)}, token ${await tokenSays(keys[0])}, order ${JSON.stringify(order)}`,
  );

  const pro = checkout({ product: 'pro', email: 'Buyer@Example.com', livemode: true });
  const rPro = await postStripe(env, pro);
  const proKeys = keysOf(env, 'buyer@example.com');
  check(
    '1b. a live Pro checkout files a Pro key under the lower-cased email',
    rPro.json?.filed === true && proKeys.length === 1 && (await tokenSays(proKeys[0])) === `pro/-/buyer@example.com/key_${pro.data.object.payment_intent}`,
    `${JSON.stringify(rPro.json)}, token ${await tokenSays(proKeys[0])}`,
  );
  check('1c. nothing was held for the two paid orders', heldKeys(env).length === 0, heldKeys(env).join(', ') || 'none');
}

// ── 2. Held, never filed ─────────────────────────────────────────
{
  const env = makeEnv();
  const cases = [
    ['an unlisted link', checkout({ product: 'plink_someoneElses99' }), 'unknown link'],
    ['no payment link', checkout({ product: null }), 'no payment link'],
    ['a link that is not a link id', checkout({ product: 'plink_bad:id' }), 'unknown link'],
    ['unpaid', checkout({ status: 'unpaid' }), 'not paid'],
    ['no_payment_required (a 100% code)', checkout({ status: 'no_payment_required' }), 'no payment'],
    ['a subscription', checkout({ over: { mode: 'subscription' } }), 'not a one-time payment'],
    ['no payment intent', checkout({ pi: null }), 'no payment intent'],
  ];
  const results = [];
  for (const [name, ev, reason] of cases) {
    const r = await postStripe(env, ev);
    const id = ev.data.object.payment_intent ? `key_${ev.data.object.payment_intent}` : `key_${ev.data.object.id}`;
    results.push([name, r.status === 200 && r.json?.filed === false && r.json?.held === reason && kv(env, `held:${id}`)?.reason === reason, r.json?.held]);
  }
  // A live event with no email (the door lets live events through without one).
  const noEmail = checkout({ email: null, livemode: true });
  const rNo = await postStripe(env, noEmail);
  results.push(['no email (live)', rNo.json?.held === 'missing email', rNo.json?.held]);
  const filed = [...env.LICENSE_KV.values.keys()].filter((k) => /^(keys?|stripe-order):/.test(k));
  check(
    '2a. an unlisted link, no link, a malformed link, unpaid, no payment required, a subscription, no payment intent, no email: each 200, held with its reason, no key',
    results.every(([, ok]) => ok) && filed.length === 0,
    results.map(([n, ok, h]) => `${n} ${ok ? h : `WRONG (${h})`}`).join('; ') + (filed.length ? `; filed ${filed.join(',')}` : ''),
  );

  const bare = makeEnv({ STRIPE_HOME_LINKS: '', STRIPE_PRO_LINKS: '', STRIPE_UPGRADE_LINKS: '', STRIPE_MOIRE_LINKS: '' });
  const rBare = await postStripe(bare, checkout({ product: 'home' }));
  check(
    '2b. with no link settings every link is unknown and held (no live link is built in before 54p-1g)',
    rBare.json?.held === 'unknown link' && keysOf(bare, OWNER).length === 0,
    JSON.stringify(rBare.json),
  );
  const kinds = [link('home'), link('pro'), link('upgrade'), link('moire'), 'plink_other1', ''].map((l) => stripeLinkKind(makeEnv(), l));
  check(
    '2c. each listed link names its own product and no other (home, pro, upgrade, pack, unknown, unknown)',
    kinds.join() === 'home,pro,upgrade,pack,unknown,unknown',
    kinds.join(),
  );
}

// ── 3. A payment that clears later ───────────────────────────────
{
  const env = makeEnv();
  const pi = 'pi_testAsync1';
  const unpaid = checkout({ pi, status: 'unpaid' });
  const r1 = await postStripe(env, unpaid);
  const heldAfter1 = kv(env, `held:key_${pi}`);
  const failed = checkout({ pi, status: 'unpaid', type: 'checkout.session.async_payment_failed' });
  const r2 = await postStripe(env, failed);
  const keysAfterFail = keysOf(env, OWNER).length;
  check(
    '3a. a completed session still unpaid is held; its async_payment_failed files nothing and leaves the hold',
    r1.json?.held === 'not paid' && heldAfter1 && r2.status === 200 && r2.json?.filed === false && keysAfterFail === 0 && kv(env, `held:key_${pi}`),
    `${JSON.stringify(r1.json)} then ${JSON.stringify(r2.json)}, keys ${keysAfterFail}`,
  );
  const env2 = makeEnv();
  await postStripe(env2, checkout({ pi, status: 'unpaid' }));
  const ok = checkout({ pi, status: 'paid', type: 'checkout.session.async_payment_succeeded' });
  const r3 = await postStripe(env2, ok);
  const keys = keysOf(env2, OWNER);
  check(
    '3b. async_payment_succeeded for the same session files key_<pi> and clears the hold',
    r3.json?.filed === true && keys.length === 1 && keys[0].id === `key_${pi}` && !env2.LICENSE_KV.values.has(`held:key_${pi}`),
    `${JSON.stringify(r3.json)}, held still ${env2.LICENSE_KV.values.has(`held:key_${pi}`)}`,
  );
}

// ── 4. Upgrade on a Stripe Home ──────────────────────────────────
{
  const env = makeEnv();
  const home = checkout({ product: 'home', pi: 'pi_testHome4' });
  await postStripe(env, home);
  const before = keysOf(env, OWNER)[0];
  const up = checkout({ product: 'upgrade', pi: 'pi_testUp4' });
  const r = await postStripe(env, up);
  const after = keysOf(env, OWNER);
  const order = kv(env, 'stripe-order:pi_testUp4');
  check(
    '4a. an Upgrade on a Stripe Home re-signs the same key id as Pro; the Home is kept in replaces; stripe-order points at that key',
    r.json?.filed === true && r.json?.kind === 'upgrade' && after.length === 1 && after[0].id === before.id && after[0].id === 'key_pi_testHome4' &&
      (await tokenSays(after[0])) === `pro/-/${OWNER}/key_pi_testHome4` && after[0].orderId === 'pi_testUp4' && after[0].upgradeFrom === before.id &&
      after[0].replaces?.orderId === 'pi_testHome4' && order?.keyId === 'key_pi_testHome4' && order?.kind === 'upgrade',
    `${JSON.stringify(r.json)}, token ${await tokenSays(after[0])}, replaces ${JSON.stringify(after[0]?.replaces?.orderId)}, order ${JSON.stringify(order)}`,
  );

  const env2 = makeEnv({ TEST_MODE_EMAILS: `${OWNER},lee@example.com,ned@example.com` });
  const lone = await postStripe(env2, checkout({ product: 'upgrade', email: 'lee@example.com', pi: 'pi_testLee' }));
  await postStripe(env2, checkout({ product: 'home', email: 'ned@example.com', pi: 'pi_testNed' }));
  const ned = kv(env2, 'key:key_pi_testNed');
  await env2.LICENSE_KV.put('key:key_pi_testNed', JSON.stringify({ ...ned, revoked: true }));
  await env2.LICENSE_KV.put('keys:ned@example.com', JSON.stringify([{ ...ned, revoked: true }]));
  const afterRevoke = await postStripe(env2, checkout({ product: 'upgrade', email: 'ned@example.com', pi: 'pi_testNedUp' }));
  check(
    '4b. an Upgrade with no Home on file, or only a revoked one, files no Pro and is held',
    lone.json?.held === 'upgrade with no Home key' && keysOf(env2, 'lee@example.com').length === 0 && kv(env2, 'held:key_pi_testLee') &&
      afterRevoke.json?.held === 'upgrade with no Home key' && keysOf(env2, 'ned@example.com').length === 0,
    `none ${lone.json?.held}, revoked ${afterRevoke.json?.held}`,
  );
}

// ── 5. A Lemon Squeezy Home upgraded on Stripe ───────────────────
{
  const env = makeEnv();
  const ls = await postLemon(env, OWNER, '4100001');
  const lsKey = keysOf(env, OWNER)[0];
  const r = await postStripe(env, checkout({ product: 'upgrade', pi: 'pi_testCross5' }));
  const after = keysOf(env, OWNER);
  const order = kv(env, 'stripe-order:pi_testCross5');
  check(
    '5. a Home bought on Lemon Squeezy, upgraded on Stripe: the same key_<order> re-signed as Pro, the Lemon Squeezy order kept in replaces, the payment the Pro key\'s order',
    ls.ok && lsKey?.id === 'key_4100001' && r.json?.filed === true && after.length === 1 && after[0].id === 'key_4100001' &&
      (await tokenSays(after[0])) === `pro/-/${OWNER}/key_4100001` && after[0].orderId === 'pi_testCross5' && after[0].replaces?.orderId === '4100001' &&
      order?.keyId === 'key_4100001' && kv(env, 'key:key_4100001')?.tier === 'pro',
    `${JSON.stringify(r.json)}, token ${await tokenSays(after[0])}, orders ${after[0]?.orderId} over ${after[0]?.replaces?.orderId}`,
  );
}

// ── 6. The moiré pack ────────────────────────────────────────────
{
  const env = makeEnv({ TEST_MODE_EMAILS: `${OWNER},vic@example.com,wes@example.com,ls@example.com` });
  await postStripe(env, checkout({ product: 'home', pi: 'pi_testHome6' }));
  const r = await postStripe(env, checkout({ product: 'moire', pi: 'pi_testMoire6' }));
  const k = keysOf(env, OWNER);
  check(
    '6a. a pack on a Stripe Home signs the pack into the same key; its order is kept as the pack\'s',
    r.json?.filed === true && r.json?.kind === 'pack' && k.length === 1 && (await tokenSays(k[0])) === `home/moire/${OWNER}/key_pi_testHome6` &&
      k[0].packOrders?.moire === 'pi_testMoire6' && kv(env, 'stripe-order:pi_testMoire6')?.keyId === 'key_pi_testHome6',
    `${JSON.stringify(r.json)}, token ${await tokenSays(k[0])}`,
  );
  await postLemon(env, 'ls@example.com', '4100006');
  const rLs = await postStripe(env, checkout({ product: 'moire', email: 'ls@example.com', pi: 'pi_testMoireLs' }));
  const lone = await postStripe(env, checkout({ product: 'moire', email: 'vic@example.com', pi: 'pi_testVic' }));
  await postStripe(env, checkout({ product: 'pro', email: 'wes@example.com', pi: 'pi_testWes' }));
  const onPro = await postStripe(env, checkout({ product: 'moire', email: 'wes@example.com', pi: 'pi_testWesM' }));
  const wes = keysOf(env, 'wes@example.com');
  check(
    '6b. a pack on a Lemon Squeezy Home files onto it; with no Home it is held; on a Pro it is held and the Pro untouched',
    (await tokenSays(keysOf(env, 'ls@example.com')[0])) === 'home/moire/ls@example.com/key_4100006' && rLs.json?.filed === true &&
      lone.json?.held === 'pack with no Home key' && keysOf(env, 'vic@example.com').length === 0 &&
      onPro.json?.held === 'pack already in Pro' && wes.length === 1 && (await tokenSays(wes[0])) === 'pro/-/wes@example.com/key_pi_testWes',
    `ls ${rLs.json?.filed}, none ${lone.json?.held}, pro ${onPro.json?.held}`,
  );
  const rUp = await postStripe(env, checkout({ product: 'upgrade', pi: 'pi_testUp6' }));
  const up = keysOf(env, OWNER);
  check(
    '6c. an Upgrade after the pack carries it into Pro and keeps it on the Home in replaces',
    rUp.json?.filed === true && up.length === 1 && (await tokenSays(up[0])) === `pro/moire/${OWNER}/key_pi_testHome6` && up[0].replaces?.packs?.join() === 'moire',
    `token ${await tokenSays(up[0])}`,
  );
}

// ── 7. Twice ─────────────────────────────────────────────────────
{
  const env = makeEnv();
  const first = checkout({ product: 'home', pi: 'pi_testTwice7' });
  await postStripe(env, first);
  const second = { ...first, id: `${first.id}dup` };
  const r2 = await postStripe(env, second);
  const asSucceeded = { ...first, id: `${first.id}async`, type: 'checkout.session.async_payment_succeeded' };
  const r3 = await postStripe(env, asSucceeded);
  const keys = kv(env, `keys:${OWNER}`) || [];
  check(
    '7a. the same paid session under two more event ids leaves one key, key_<pi>',
    r2.json?.filed === true && r3.json?.filed === true && keys.length === 1 && keys[0].id === 'key_pi_testTwice7',
    `keys ${keys.map((k) => k.id).join(',')}`,
  );
  const up = checkout({ product: 'upgrade', pi: 'pi_testTwiceUp' });
  await postStripe(env, up);
  const afterOne = JSON.stringify(kv(env, `keys:${OWNER}`));
  const rAgain = await postStripe(env, { ...up, id: `${up.id}dup` });
  const after = kv(env, `keys:${OWNER}`) || [];
  check(
    '7b. an Upgrade delivered twice changes nothing the second time: one Pro, replaces still the Home\'s order (not the upgrade\'s)',
    rAgain.json?.filed === true && JSON.stringify(after) === afterOne && after.length === 1 && after[0].tier === 'pro' &&
      after[0].replaces?.orderId === 'pi_testTwice7',
    `replaces ${after[0]?.replaces?.orderId}, unchanged ${JSON.stringify(after) === afterOne}`,
  );
  const pk = makeEnv();
  await postStripe(pk, checkout({ product: 'home', pi: 'pi_testPk7' }));
  const m = checkout({ product: 'moire', pi: 'pi_testPkM' });
  await postStripe(pk, m);
  const tok = keysOf(pk, OWNER)[0]?.token;
  const rM = await postStripe(pk, { ...m, id: `${m.id}dup` });
  check(
    '7c. a pack delivered twice files once (same token, not held as bought twice)',
    rM.json?.filed === true && keysOf(pk, OWNER)[0]?.token === tok,
    JSON.stringify(rM.json),
  );
}

{
  // The Home's paid event arriving again after the buyer bought the pack and the Upgrade (a
  // retry out of order, or the dedupe race): the Pro key with its pack must stand.
  const env = makeEnv();
  const home = checkout({ product: 'home', pi: 'pi_testLate7' });
  await postStripe(env, home);
  await postStripe(env, checkout({ product: 'moire', pi: 'pi_testLate7m' }));
  await postStripe(env, checkout({ product: 'upgrade', pi: 'pi_testLate7u' }));
  const before = JSON.stringify(kv(env, `keys:${OWNER}`));
  const late = await postStripe(env, { ...home, id: `${home.id}late` });
  const k = keysOf(env, OWNER);
  check(
    '7d. the Home\'s paid event again after a pack and an Upgrade leaves the Pro key with its pack (nothing written)',
    late.json?.tier === 'pro' && JSON.stringify(kv(env, `keys:${OWNER}`)) === before && (await tokenSays(k[0])) === `pro/moire/${OWNER}/key_pi_testLate7`,
    `${JSON.stringify(late.json)}, token ${await tokenSays(k[0])}`,
  );
}

// ── 8. Refunded first ────────────────────────────────────────────
{
  const env = makeEnv();
  await env.LICENSE_KV.put('refunded:pi_testRef8', JSON.stringify({ at: Date.now() }));
  const r = await postStripe(env, checkout({ product: 'home', pi: 'pi_testRef8' }));
  await env.LICENSE_KV.put('key:key_pi_testRev8', JSON.stringify({ id: 'key_pi_testRev8', revoked: true }));
  const r2 = await postStripe(env, checkout({ product: 'pro', pi: 'pi_testRev8' }));
  check(
    '8. a paid event for a payment already refunded, or whose key is revoked, is held and files nothing',
    r.json?.held === 'order already refunded' && r2.json?.held === 'order already refunded' && keysOf(env, OWNER).length === 0,
    `${r.json?.held}, ${r2.json?.held}`,
  );
}

// ── 9. A stranger's sandbox checkout ─────────────────────────────
{
  const env = makeEnv();
  const r = await postStripe(env, checkout({ product: 'pro', email: 'stranger@example.com', livemode: false }));
  check(
    '9. a sandbox Pro checkout from an email not on TEST_MODE_EMAILS files nothing (paid with the test card)',
    r.json?.ignored === 'test mode' && keysOf(env, 'stranger@example.com').length === 0 && heldKeys(env).length === 0,
    JSON.stringify(r.json),
  );
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
