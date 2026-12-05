// Filing a paid order as a licence key, shared by both stores' doors (PLAN 54p-1c).
//
// Until 2026-12 the licence Worker had one door, Lemon Squeezy's `/webhook`, and the filing
// lived inside its handler: sign the key, put it under `keys:<email>` and `key:<id>`, or sign
// the buyer's Home key again as Pro for an Upgrade. Stripe's door (`server/stripe-webhook.js`)
// now files the same products, and for a month both stores sell at once (PLAN 54p-1), so a
// buyer can hold a Home bought on one store and pay for the Upgrade on the other. Two copies
// of the filing would drift apart in exactly the places the security audits of 2026-10-28 and
// the reviews of #428 and #560 fixed one at a time (an Upgrade with no Home, a refunded order
// filed again, a pack bought on Pro), so both doors call these functions and each keeps only
// what is its store's own: how it proves the request is real, how it names the product, and
// what it calls an order.
//
// The functions answer plain values, never a Response, so each door decides its own answer:
// Lemon Squeezy's has always answered 200 with `ignored` for a held order, and Stripe's answers
// 200 for every event it read, held or filed.
//
// Kept beside license-worker.js rather than in it, as the packs and the Stripe door are: that
// file sits at the 40 KB the size check warns at (`npm run sizes`).

import { MAX_MACHINES_PER_KEY, ONE_YEAR_MS, signLicenseKey } from './license-key.js';
import { packFields } from './license-packs.js';

/** Every key filed under an email (`keys:<email>`), or [] when none or unreadable. */
export async function readEmailKeys(env, email) {
  const raw = await env.LICENSE_KV.get(`keys:${email}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** One key's record by id (`key:<id>`), or null. */
export async function readKeyById(env, id) {
  const raw = await env.LICENSE_KV.get(`key:${id}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * An order we will not file a key for, kept where the owner can find it (`held:<id>`, and the
 * Worker's log). The Worker never reads `held:` back; the owner refunds the order or files the
 * key by hand. Answers the reason, for the door's reply.
 */
export async function holdRecord(env, id, why) {
  console.log(`licence worker: held ${id}: ${JSON.stringify(why)}`);
  await env.LICENSE_KV.put(`held:${id}`, JSON.stringify({ ...why, id, at: Date.now() }));
  return why.reason;
}

/**
 * Whether a paid order was already refunded, so a delivery of its paid event that comes again
 * (a store's retry, a resend from its dashboard, or, on Stripe, a paid event that arrives after
 * the refund because retries run out of order) must not file the key the refund took away (the
 * review of #560). A refund leaves `refunded:<order>`; for an order that files a new key, its
 * key id already revoked is the same order.
 */
export async function orderRefunded(env, orderId, newKeyId = '') {
  if (orderId && (await env.LICENSE_KV.get(`refunded:${orderId}`))) return true;
  if (newKeyId && (await readKeyById(env, newKeyId))?.revoked) return true;
  return false;
}

/**
 * A new Home or Pro key: signed, filed under the email and by id, and any key already filed for
 * the same order goes, so an order never holds two.
 *
 * `once` is a store's order (either store): when its key id is already filed, live, for the same
 * email, that key is the answer and nothing is written. The same order delivered again (a retry,
 * a resend, two deliveries in one second past Stripe's dedupe) used to sign the key afresh as
 * the tier the order bought, so a Home order's paid event arriving after the buyer's Upgrade or
 * pack wrote the Home back over the Pro key, packs gone, under the same id. Found while making
 * Stripe's filing idempotent (54p-1c); Lemon Squeezy's resend could do it too. The owner's own
 * direct JSON leaves `once` off and still re-files a key by naming it.
 */
export async function fileNewKey({ env, privateJwk, email, keyId, orderId, tier, issuedAt, updatesUntil, maxMachines, once = false }) {
  if (once) {
    const prior = await readKeyById(env, keyId);
    if (prior && !prior.revoked && prior.email === email && typeof prior.token === 'string') return prior;
  }
  const now = typeof issuedAt === 'number' ? issuedAt : Date.now();
  const until = typeof updatesUntil === 'number' ? updatesUntil : now + ONE_YEAR_MS;
  const seats = typeof maxMachines === 'number' ? maxMachines : MAX_MACHINES_PER_KEY;
  const t = tier === 'pro' ? 'pro' : 'home';
  const token = await signLicenseKey({ id: keyId, tier: t, email, issuedAt: now, updatesUntil: until, maxMachines: seats }, privateJwk);
  const record = {
    id: keyId,
    orderId: orderId || keyId,
    tier: t,
    email,
    token,
    issuedAt: now,
    updatesUntil: until,
    maxMachines: seats,
    revoked: false,
  };
  const existing = await readEmailKeys(env, email);
  const filtered = existing.filter((k) => k.id !== keyId && k.orderId !== record.orderId);
  filtered.push(record);
  await env.LICENSE_KV.put(`keys:${email}`, JSON.stringify(filtered));
  await env.LICENSE_KV.put(`key:${keyId}`, JSON.stringify(record));
  return record;
}

/**
 * An Upgrade: the buyer's Home key signed again as Pro under the same id, remembering the Home
 * it replaced (`replaces`) so a refund of the upgrade alone can give it back (PLAN 23.17i), and
 * keeping the packs the Home carried (PLAN 45a-2). Answers `{ record }`, or `{ held }` with the
 * reason it filed nothing.
 *
 * - No unrevoked Home on file for the email: held. An Upgrade is priced as Pro less the Home the
 *   buyer holds, so filing Pro without one undercut Pro (the security audit, finding 5).
 * - The same upgrade order already on a Pro key: answered with that key and nothing written.
 *   Without this, a second delivery found the Pro key by its order and upgraded it over itself,
 *   and its `replaces` became a copy of the Pro key, so a later refund of the upgrade would file
 *   a "Home" carrying the upgrade's order. Stripe can deliver one payment twice past the door's
 *   dedupe (two deliveries in the same second, KV has no compare-and-set: 54p-1b), which is
 *   where this was found; Lemon Squeezy's resend could do the same.
 *
 * `keyId` is the key a direct JSON upgrade names (the owner's own, signed with the store's
 * secret); a store order finds the Home by its email.
 */
export async function fileUpgrade({ env, privateJwk, email, orderId, keyId = '', issuedAt, updatesUntil }) {
  const existing = await readEmailKeys(env, email);
  const done = orderId && existing.find((k) => !k.revoked && k.tier === 'pro' && k.upgradeFrom && k.orderId === orderId);
  if (done) return { record: done, again: true };
  const target = existing.find(
    (k) => !k.revoked && ((keyId && k.id === keyId) || (orderId && k.orderId === orderId) || k.tier === 'home'),
  );
  if (!target) return { held: 'upgrade with no Home key' };
  const now = typeof issuedAt === 'number' ? issuedAt : Date.now();
  const until = typeof updatesUntil === 'number' ? updatesUntil : now + ONE_YEAR_MS;
  const maxMachines = target.maxMachines ?? MAX_MACHINES_PER_KEY;
  const packs = packFields(target);
  const token = await signLicenseKey(
    {
      id: target.id,
      tier: 'pro',
      email,
      issuedAt: now,
      updatesUntil: until,
      maxMachines,
      upgradeFrom: target.id,
      // The packs bought on the Home go on with it (Pro includes them anyway, but a refund of
      // the upgrade alone gives the Home back, packs and all: `replaces` below).
      ...(packs.packs ? { packs: packs.packs } : {}),
    },
    privateJwk,
  );
  const record = {
    id: target.id,
    orderId: orderId || target.orderId || target.id,
    tier: 'pro',
    email,
    token,
    issuedAt: now,
    updatesUntil: until,
    maxMachines,
    upgradeFrom: target.id,
    ...packs,
    // What the upgrade overwrote, for a refund of just the upgrade to put back (PLAN 23.17i).
    // The Home record shares the Pro key's id, so nothing else in KV remembers it. Its order
    // may be the other store's: a Lemon Squeezy Home upgraded on Stripe keeps its numeric order
    // here and takes the Stripe payment as the Pro key's order.
    replaces: {
      id: target.id,
      orderId: target.orderId ?? null,
      issuedAt: target.issuedAt,
      updatesUntil: target.updatesUntil,
      maxMachines: target.maxMachines,
      ...packs,
    },
    revoked: false,
  };
  const updated = existing.filter((k) => k.id !== target.id);
  updated.push(record);
  await env.LICENSE_KV.put(`keys:${email}`, JSON.stringify(updated));
  await env.LICENSE_KV.put(`key:${target.id}`, JSON.stringify(record));
  return { record };
}
