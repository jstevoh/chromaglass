#!/usr/bin/env node
/**
 * The licence Worker's Stripe door (server/stripe-webhook.js, PLAN 54p-1b), run in Node
 * through the Worker's own `fetch` against an in-memory KV, with Stripe's signature made here
 * the way Stripe makes it (HMAC-SHA256 of `<t>.<body>` under the `whsec_` secret, hex).
 *
 *   npm run stripe-webhook
 *
 * What 54p-1b asks of the door, each read from what the Worker answers and what it left in KV:
 *   1. good: a signed event now is answered 200, says it filed nothing, and its id is
 *      remembered for 30 days; a sandbox event from a listed email goes through the same way.
 *   2. bad: no header, a wrong secret, a body changed after signing, a header without `t`, a
 *      header with only `v0`, and the unsigned debug entries Stripe adds are each refused (401)
 *      and leave KV as it was.
 *   3. stale: signed 310 s ago or 310 s ahead is refused (401, `stale`); 290 s ago passes.
 *   4. rolled: two `v1`s while a secret rolls, the Worker's in either place, pass; two wrong ones
 *      are refused.
 *   5. replayed: the same event again, and again re-signed with a fresh `t` (a Stripe retry),
 *      is answered 200 as a duplicate and writes nothing more.
 *   6. oversize: one byte past 64 KB is refused (413) before any KV; a signed body of exactly
 *      64 KB passes.
 *   7. test mode: a sandbox event (or one with no `livemode`) from an email not on
 *      `TEST_MODE_EMAILS` is answered 200, ignored, and not remembered; a sandbox refund with no
 *      email of its own goes through when the order its payment filed names a listed email.
 *   8. idle and shape: no `STRIPE_WEBHOOK_SECRET` answers 503 and touches nothing; a GET is
 *      405; signed bytes that are not JSON, or JSON that is not an event, are 400.
 *   9. nothing filed: after every case above, KV holds no `key:`, `keys:` or `held:` record.
 *
 * The events here are `checkout.session.async_payment_failed` unless a case says otherwise: an
 * event the Worker acts on that files nothing, so every line reads the door alone. A paid
 * checkout files a key since 54p-1c, and that filing has its own check, `npm run stripe-checkout`.
 *  10. the door is one module: Lemon Squeezy's `/webhook` refuses a Stripe-signed request (its
 *      own `npm run license-worker` covers the rest of that door, unchanged).
 */

import worker, { MAX_BYTES } from '../server/license-worker.js';
import { STRIPE_EVENT_TTL_S, STRIPE_TOLERANCE_S, parseStripeSignature } from '../server/stripe-webhook.js';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

class FakeKV {
  constructor() {
    this.values = new Map();
    this.gets = 0;
    this.puts = 0;
  }
  async get(key) {
    this.gets++;
    return this.values.has(key) ? this.values.get(key).value : null;
  }
  async put(key, value, opts) {
    this.puts++;
    this.values.set(key, { value: String(value), ttl: opts?.expirationTtl });
  }
  async delete(key) {
    this.values.delete(key);
  }
}

const SECRET = 'not-a-real-secret-current';
const OLD_SECRET = 'not-a-real-secret-previous';
const OWNER = 'owner@example.com';
const PATH = 'https://licence.example/stripe/webhook';

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const nowS = () => Math.floor(Date.now() / 1000);

/** A `Stripe-Signature` the way Stripe writes one: `t`, a `v1` per secret, then whatever else. */
async function sign(body, { secrets = [SECRET], t = nowS(), extra = '' } = {}) {
  const v1s = [];
  for (const s of secrets) v1s.push(`v1=${await hmacHex(s, `${t}.${body}`)}`);
  return [`t=${t}`, ...v1s, extra].filter(Boolean).join(',');
}

function makeEnv(over = {}) {
  return {
    LICENSE_KV: new FakeKV(),
    LICENSE_PRIVATE_KEY: '{"kty":"OKP"}', // the router asks for one before routing; the door never signs
    STRIPE_WEBHOOK_SECRET: SECRET,
    TEST_MODE_EMAILS: ` ${OWNER.toUpperCase()} ,someone@example.com`,
    ...over,
  };
}

let evtSeq = 0;
function makeEvent(over = {}) {
  evtSeq++;
  return {
    id: `evt_test${String(evtSeq).padStart(4, '0')}`,
    object: 'event',
    type: 'checkout.session.async_payment_failed',
    livemode: true,
    created: nowS(),
    data: {
      object: {
        id: `cs_test_${evtSeq}`,
        object: 'checkout.session',
        payment_status: 'unpaid',
        payment_intent: `pi_test_${evtSeq}`,
        payment_link: 'plink_test_home',
        customer_details: { email: 'buyer@example.com' },
      },
    },
    ...over,
  };
}

async function post(env, body, header, { method = 'POST', url = PATH } = {}) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (header != null) headers.set('Stripe-Signature', header);
  const res = await worker.fetch(new Request(url, { method, headers, body: method === 'GET' ? undefined : body }), env);
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

const snapshot = (env) => JSON.stringify([...env.LICENSE_KV.values.entries()].sort());
const filedKeys = (env) => [...env.LICENSE_KV.values.keys()].filter((k) => /^(keys?|held):/.test(k));
const allEnvs = [];
const envFor = (over) => {
  const e = makeEnv(over);
  allEnvs.push(e);
  return e;
};

// ── 0. The header reader, on Stripe's own example shape ──────────
{
  const sig = 'a'.repeat(64);
  const p = parseStripeSignature(`v0=${'b'.repeat(64)},secret=masked,t=1492774577,v1=${sig},destination=we_xyz,payload=a25aefc6`);
  check(
    '0. the header reader takes t and v1 in any order and leaves v0 and the debug entries out',
    p.t === 1492774577 && p.v1.length === 1 && p.v1[0] === sig,
    JSON.stringify(p),
  );
}

// ── 1. good ──────────────────────────────────────────────────────
{
  const env = envFor();
  const ev = makeEvent();
  const body = JSON.stringify(ev);
  const r = await post(env, body, await sign(body));
  const seen = env.LICENSE_KV.values.get(`stripe-event:${ev.id}`);
  check(
    '1a. a signed checkout event is answered 200, filed nothing, and its id is remembered 30 days',
    r.status === 200 && r.json?.ok === true && r.json?.filed === false && r.json?.event === ev.type && seen && seen.ttl === STRIPE_EVENT_TTL_S && STRIPE_EVENT_TTL_S === 2592000,
    `${r.status} ${JSON.stringify(r.json)}, remembered ${seen ? `ttl ${seen.ttl}` : 'no'}`,
  );

  const other = makeEvent({ type: 'customer.updated' });
  const otherBody = JSON.stringify(other);
  const r2 = await post(env, otherBody, await sign(otherBody));
  check(
    '1b. an event type the Worker does not act on is answered 200 and ignored (so Stripe never retries it)',
    r2.status === 200 && r2.json?.ignored === 'event type',
    `${r2.status} ${JSON.stringify(r2.json)}`,
  );

  const sandbox = makeEvent({ livemode: false });
  sandbox.data.object.customer_details.email = 'Owner@Example.com ';
  const sbBody = JSON.stringify(sandbox);
  const r3 = await post(env, sbBody, await sign(sbBody));
  check(
    '1c. a sandbox event from an email on TEST_MODE_EMAILS (any case, spaces) goes through like a live one',
    r3.status === 200 && r3.json?.filed === false && env.LICENSE_KV.values.has(`stripe-event:${sandbox.id}`),
    `${r3.status} ${JSON.stringify(r3.json)}`,
  );
}

// ── 2. bad ───────────────────────────────────────────────────────
{
  const env = envFor();
  const ev = makeEvent();
  const body = JSON.stringify(ev);
  const before = snapshot(env);
  const cases = [];
  cases.push(['no header', await post(env, body, null)]);
  cases.push(['wrong secret', await post(env, body, await sign(body, { secrets: ['not-a-real-secret-attacker'] }))]);
  const tampered = body.replace('buyer@example.com', 'thief@example.com');
  cases.push(['body changed after signing', await post(env, tampered, await sign(body))]);
  const good = await sign(body);
  cases.push(['no t', await post(env, body, good.replace(/^t=\d+,/, ''))]);
  cases.push(['v0 only', await post(env, body, good.replace(/v1=/, 'v0='))]);
  cases.push(['a debug payload= entry but a wrong v1', await post(env, body, `t=${nowS()},v1=${'0'.repeat(64)},payload=${'f'.repeat(8)}`)]);
  cases.push(['v1 not hex', await post(env, body, `t=${nowS()},v1=${'z'.repeat(64)}`)]);
  const allRefused = cases.every(([, r]) => r.status === 401);
  check(
    '2a. no header, a wrong secret, a changed body, no t, v0 only, a bad v1 beside debug entries, non-hex v1: each refused 401',
    allRefused,
    cases.map(([n, r]) => `${n} ${r.status}`).join('; '),
  );
  check(
    '2b. the refused requests read and wrote nothing in KV',
    snapshot(env) === before && env.LICENSE_KV.gets === 0 && env.LICENSE_KV.puts === 0,
    `gets ${env.LICENSE_KV.gets}, puts ${env.LICENSE_KV.puts}`,
  );
  const withDebug = await post(env, body, await sign(body, { extra: 'secret=masked,destination=we_xyz,payload=a25aefc6' }));
  check(
    '2c. a good signature followed by Stripe\'s unsigned debug entries passes (unknown entries are not refused)',
    withDebug.status === 200,
    `${withDebug.status} ${JSON.stringify(withDebug.json)}`,
  );
}

// ── 3. stale ─────────────────────────────────────────────────────
{
  const env = envFor();
  const old = makeEvent();
  const oldBody = JSON.stringify(old);
  const rOld = await post(env, oldBody, await sign(oldBody, { t: nowS() - STRIPE_TOLERANCE_S - 10 }));
  const ahead = makeEvent();
  const aheadBody = JSON.stringify(ahead);
  const rAhead = await post(env, aheadBody, await sign(aheadBody, { t: nowS() + STRIPE_TOLERANCE_S + 10 }));
  const inside = makeEvent();
  const insideBody = JSON.stringify(inside);
  const rInside = await post(env, insideBody, await sign(insideBody, { t: nowS() - STRIPE_TOLERANCE_S + 10 }));
  check(
    '3a. signed 310 s ago or 310 s ahead: refused 401 "stale", and not remembered',
    STRIPE_TOLERANCE_S === 300 && rOld.status === 401 && rOld.json?.error === 'stale' && rAhead.status === 401 && rAhead.json?.error === 'stale' &&
      !env.LICENSE_KV.values.has(`stripe-event:${old.id}`) && !env.LICENSE_KV.values.has(`stripe-event:${ahead.id}`),
    `old ${rOld.status} ${rOld.json?.error}, ahead ${rAhead.status} ${rAhead.json?.error}`,
  );
  check('3b. signed 290 s ago: passes', rInside.status === 200, `${rInside.status} ${JSON.stringify(rInside.json)}`);
  const forgedOld = await post(env, oldBody, `t=${nowS() - 1000},v1=${'1'.repeat(64)}`);
  check(
    '3c. an old t with a wrong signature says "unauthorised", not "stale" (stale is told only of a real signature)',
    forgedOld.status === 401 && forgedOld.json?.error === 'unauthorised',
    `${forgedOld.status} ${forgedOld.json?.error}`,
  );
}

// ── 4. rolled ────────────────────────────────────────────────────
{
  const env = envFor();
  const a = makeEvent();
  const aBody = JSON.stringify(a);
  const rA = await post(env, aBody, await sign(aBody, { secrets: [OLD_SECRET, SECRET] }));
  const b = makeEvent();
  const bBody = JSON.stringify(b);
  const rB = await post(env, bBody, await sign(bBody, { secrets: [SECRET, OLD_SECRET] }));
  const envOld = envFor({ STRIPE_WEBHOOK_SECRET: OLD_SECRET });
  const c = makeEvent();
  const cBody = JSON.stringify(c);
  const rC = await post(envOld, cBody, await sign(cBody, { secrets: [OLD_SECRET, SECRET] }));
  const d = makeEvent();
  const dBody = JSON.stringify(d);
  const rD = await post(env, dBody, await sign(dBody, { secrets: [OLD_SECRET, 'not-a-real-secret-other'] }));
  check(
    '4a. while a secret rolls, two v1s pass with the Worker\'s secret second, first, or the old one still set',
    rA.status === 200 && rB.status === 200 && rC.status === 200,
    `new second ${rA.status}, new first ${rB.status}, worker on old ${rC.status}`,
  );
  check('4b. two v1s, neither the Worker\'s: refused 401', rD.status === 401, `${rD.status}`);
}

// ── 5. replayed ──────────────────────────────────────────────────
{
  const env = envFor();
  const ev = makeEvent();
  const body = JSON.stringify(ev);
  const header = await sign(body);
  const first = await post(env, body, header);
  const putsAfterFirst = env.LICENSE_KV.puts;
  const again = await post(env, body, header);
  const retry = await post(env, body, await sign(body, { t: nowS() + 1 }));
  check(
    '5a. the same delivery again, and Stripe\'s retry signed with a new t, are answered 200 as duplicates',
    first.status === 200 && first.json?.filed === false && again.status === 200 && again.json?.duplicate === ev.id && retry.status === 200 && retry.json?.duplicate === ev.id,
    `first ${JSON.stringify(first.json)}, again ${JSON.stringify(again.json)}, retry ${JSON.stringify(retry.json)}`,
  );
  check('5b. the duplicates wrote nothing more to KV', env.LICENSE_KV.puts === putsAfterFirst && putsAfterFirst === 1, `puts ${putsAfterFirst} then ${env.LICENSE_KV.puts}`);
}

// ── 6. oversize ──────────────────────────────────────────────────
{
  const env = envFor();
  const ev = makeEvent();
  const base = JSON.stringify({ ...ev, pad: '' });
  const exact = JSON.stringify({ ...ev, pad: 'x'.repeat(MAX_BYTES - base.length) });
  const over = JSON.stringify({ ...ev, pad: 'x'.repeat(MAX_BYTES - base.length + 1) });
  const rOver = await post(env, over, await sign(over));
  const gets = env.LICENSE_KV.gets;
  const rExact = await post(env, exact, await sign(exact));
  check(
    '6a. one byte past 64 KB is refused 413 before any KV',
    MAX_BYTES === 65536 && Buffer.byteLength(over) === MAX_BYTES + 1 && rOver.status === 413 && gets === 0,
    `${Buffer.byteLength(over)} bytes → ${rOver.status}, KV gets ${gets}`,
  );
  check('6b. a signed body of exactly 64 KB passes', Buffer.byteLength(exact) === MAX_BYTES && rExact.status === 200, `${Buffer.byteLength(exact)} bytes → ${rExact.status}`);
}

// ── 7. test mode ─────────────────────────────────────────────────
{
  const env = envFor();
  const stranger = makeEvent({ livemode: false });
  const sBody = JSON.stringify(stranger);
  const rS = await post(env, sBody, await sign(sBody));
  const noFlag = makeEvent();
  delete noFlag.livemode;
  noFlag.data.object.customer_details.email = OWNER;
  const envNoList = envFor({ TEST_MODE_EMAILS: '' });
  const nBody = JSON.stringify(noFlag);
  const rN = await post(envNoList, nBody, await sign(nBody));
  check(
    '7a. a sandbox event from an unlisted email, and one with no livemode while the list is empty, are 200, ignored, not remembered',
    rS.status === 200 && rS.json?.ignored === 'test mode' && !env.LICENSE_KV.values.has(`stripe-event:${stranger.id}`) &&
      rN.status === 200 && rN.json?.ignored === 'test mode' && !envNoList.LICENSE_KV.values.has(`stripe-event:${noFlag.id}`),
    `unlisted ${JSON.stringify(rS.json)}, no flag ${JSON.stringify(rN.json)}`,
  );

  // A partial refund, so the refund module (54p-1d) reads it and changes nothing: these lines are
  // the door's rule, and the refunds that act are `npm run stripe-refund`'s.
  const refund = makeEvent({
    type: 'charge.refunded',
    livemode: false,
    data: { object: { id: 'ch_test_1', object: 'charge', refunded: false, amount_refunded: 500, amount_captured: 2900, payment_intent: 'pi_testOwner1' } },
  });
  const rBody = JSON.stringify(refund);
  const rBefore = await post(env, rBody, await sign(rBody));
  // What 54p-1c's paid checkout will file for a sandbox order the owner made.
  await env.LICENSE_KV.put('stripe-order:pi_testOwner1', JSON.stringify({ email: OWNER, keyId: 'key_pi_testOwner1' }));
  const refund2 = { ...refund, id: `${refund.id}b` };
  const r2Body = JSON.stringify(refund2);
  const rAfter = await post(env, r2Body, await sign(r2Body));
  check(
    '7b. a sandbox refund with no email of its own: ignored while no order names it, through once the order its payment filed names a listed email',
    rBefore.json?.ignored === 'test mode' && rAfter.status === 200 && rAfter.json?.event === 'charge.refunded' && rAfter.json?.ignored === 'not a full refund',
    `before ${JSON.stringify(rBefore.json)}, after ${JSON.stringify(rAfter.json)}`,
  );
}

// ── 8. idle and shape ────────────────────────────────────────────
{
  const idle = envFor({ STRIPE_WEBHOOK_SECRET: '' });
  const ev = makeEvent();
  const body = JSON.stringify(ev);
  const rIdle = await post(idle, body, await sign(body));
  check('8a. no STRIPE_WEBHOOK_SECRET: 503, KV untouched', rIdle.status === 503 && idle.LICENSE_KV.gets + idle.LICENSE_KV.puts === 0, `${rIdle.status}`);

  const env = envFor();
  const rGet = await post(env, null, null, { method: 'GET' });
  const notJson = 'this is not json';
  const rNotJson = await post(env, notJson, await sign(notJson));
  const noId = JSON.stringify({ type: 'checkout.session.completed', livemode: true });
  const rNoId = await post(env, noId, await sign(noId));
  const badId = JSON.stringify({ id: `evt_${'a'.repeat(300)}`, type: 'checkout.session.completed', livemode: true });
  const rBadId = await post(env, badId, await sign(badId));
  const arr = '[1,2]';
  const rArr = await post(env, arr, await sign(arr));
  check(
    '8b. a GET is 405; signed bytes that are not JSON, an array, no evt_ id, or an id past 200 characters are 400',
    rGet.status === 405 && rNotJson.status === 400 && rArr.status === 400 && rNoId.status === 400 && rBadId.status === 400,
    `GET ${rGet.status}, not JSON ${rNotJson.status}, array ${rArr.status}, no id ${rNoId.status}, long id ${rBadId.status}`,
  );
}

// ── 9. nothing filed ─────────────────────────────────────────────
{
  const filed = allEnvs.flatMap(filedKeys);
  check('9. across every case, KV holds no key:, keys: or held: record (the door itself files nothing)', filed.length === 0 && allEnvs.length > 5, filed.join(', ') || `${allEnvs.length} Workers, none filed`);
}

// ── 10. the Lemon Squeezy door does not take Stripe's signature ──
{
  const env = envFor({ WEBHOOK_SECRET: SECRET });
  const ev = makeEvent();
  const body = JSON.stringify(ev);
  const r = await post(env, body, await sign(body), { url: 'https://licence.example/webhook' });
  check(
    '10. Lemon Squeezy\'s /webhook refuses a Stripe-signed request (401) and files nothing',
    r.status === 401 && filedKeys(env).length === 0,
    `${r.status}`,
  );
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
