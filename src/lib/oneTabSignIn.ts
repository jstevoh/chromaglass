/**
 * The Mac app's sign-in in one browser tab (PLAN.md 23.17f-4).
 *
 * Reported by the owner, 2026-12-25: the sign-in "opens up multiple login
 * pages one after another", and "feels cheap and insecure". Counted, it was
 * three: the app's own form; a browser tab at the app's local address showing
 * the same form again, asking for the button just pressed; and the popup that
 * second press opened. The second form was there only because a browser opens a
 * popup from a press and from nothing else.
 *
 * So the tab no longer uses a popup. It goes to Google, or Apple, itself, and
 * comes back. Firebase's redirect sign-in works only from a page on the
 * project's own auth domain: browsers keep a frame's storage apart from the
 * same site's storage in a tab, so a page at 127.0.0.1 can never read the
 * result back. The tab therefore passes through our page at the auth domain
 * (lib/hostedSignIn.ts), which has nothing to press either:
 *
 *   the app's button -> tab at the app's server -> our hosted page ->
 *   Google's own page -> our hosted page -> tab at the app's server: done.
 *
 * What crosses is a provider credential, so it is never put in an address in
 * the clear. The local tab makes a key pair and keeps the private half in this
 * tab's sessionStorage; the hosted page is given the public half, and answers
 * with the credential encrypted to it, in the fragment, which no server is
 * sent. An answer this tab did not ask for does not decrypt, so another site
 * cannot sign the app in to an account of its choosing. The one-time hand-off
 * code (lib/macSignInHandoff.ts) stays on this Mac and is never sent out.
 *
 * No Firebase here: the gate reads this before it has loaded any.
 */
import { SHOW_PATH } from './showPath';
import { MAC_SIGN_IN_PARAM, handoffFromUrl, isHandoffProvider, type HandoffProvider } from './macApp';

/** The hosted page's query: which app is asking. Its presence is what makes `main.tsx` open that page. */
export const HOSTED_SIGN_IN_PARAM = 'signInFor';
const ANSWER = 'signin';
const KEPT = 'chromaglass-one-tab-sign-in';

/**
 * Where the hosted page is: Latest, on the auth domain. `/latest/` because
 * Stable has the page only once it is promoted, and an address there without it
 * would open the webpage instead. Null in a build with no real auth domain, and
 * the tab then shows the form it always did.
 */
export function hostedSignInPage(): string | null {
  const named = import.meta.env.VITE_SIGN_IN_PAGE as string | undefined;
  if (named) return named;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  return authDomain && authDomain.includes('.') ? `https://${authDomain}/latest/` : null;
}

// ── bytes and keys ──────────────────────────────────────────────────────────
const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const;

function toB64(bytes: ArrayBuffer | Uint8Array): string {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const publicKey = (raw: string) => crypto.subtle.importKey('raw', fromB64(raw), CURVE, false, []);

/** Both ends come to the same AES key: ours and theirs, through HKDF as the shared point is not itself a key. */
async function sharedKey(mine: CryptoKey, theirs: CryptoKey): Promise<CryptoKey> {
  const point = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256);
  const seed = await crypto.subtle.importKey('raw', point, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('chromaglass one-tab sign-in') },
    seed,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** The hosted page's end: the credential, readable only by the tab that holds the private half of `key`. */
export async function sealFor(key: string, credential: object): Promise<string> {
  const once = await crypto.subtle.generateKey(CURVE, false, ['deriveBits']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await sharedKey(once.privateKey, await publicKey(key)),
    new TextEncoder().encode(JSON.stringify(credential)),
  );
  return [await crypto.subtle.exportKey('raw', once.publicKey), iv, sealed].map(toB64).join('.');
}

async function unseal(privateKey: JsonWebKey, text: string): Promise<object> {
  const [theirs, iv, sealed] = text.split('.');
  const mine = await crypto.subtle.importKey('jwk', privateKey, CURVE, false, ['deriveBits']);
  const open = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(iv) },
    await sharedKey(mine, await publicKey(theirs)),
    fromB64(sealed),
  );
  return JSON.parse(new TextDecoder().decode(open)) as object;
}

// ── the hosted page's half of the addresses ─────────────────────────────────
export interface HostedAsk { provider: HandoffProvider; key: string; back: string }

/**
 * What the hosted page was asked, or null when the address is not one the app
 * makes. `back` is this computer and nothing else: a page that would carry a
 * sign-in to any address it is given is a gift to a phishing mail.
 */
export function hostedAsk(search = window.location.search): HostedAsk | null {
  const q = new URLSearchParams(search);
  const provider = q.get('p');
  const key = q.get('k') ?? '';
  if (q.get(HOSTED_SIGN_IN_PARAM) !== 'mac' || !isHandoffProvider(provider) || !/^[A-Za-z0-9_-]{87}$/.test(key)) return null;
  try {
    const back = new URL(q.get('r') ?? '');
    if (back.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(back.hostname)) return null;
    return { provider, key, back: back.origin };
  } catch {
    return null;
  }
}

/** Back to the app's own server with an answer: a sealed credential, or `no.<why>`. */
export function answerAddress(ask: HostedAsk, answer: string): string {
  return `${ask.back}${SHOW_PATH}?${MAC_SIGN_IN_PARAM}=1#${ANSWER}=${answer}`;
}

// ── the local tab's half ────────────────────────────────────────────────────
interface Kept { h: string; p: HandoffProvider; key: JsonWebKey }

function kept(): Kept | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as Kept | null;
  } catch {
    return null;
  }
}

/**
 * The hand-off this tab is for: named in the address when the app opened it,
 * kept by the tab when it is back from the provider. The code is not in the
 * address it comes back to, because the hosted page was never told it.
 */
export function tabHandoff(): { code: string; provider: HandoffProvider | null } | null {
  const named = handoffFromUrl();
  if (named) return named;
  if (!new URLSearchParams(window.location.search).has(MAC_SIGN_IN_PARAM)) return null;
  const k = kept();
  return k ? { code: k.h, provider: k.p } : null;
}

export type TabAnswer =
  | { kind: 'credential'; credential: object }
  | { kind: 'refused'; why: string };

let read: Promise<TabAnswer | null> | null = null;

/** What the provider's page answered, once: null when this tab has not been there yet. */
export function tabAnswer(): Promise<TabAnswer | null> {
  return (read ??= readAnswer());
}

async function readAnswer(): Promise<TabAnswer | null> {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith(`#${ANSWER}=`)) return null;
  const answer = hash.slice(ANSWER.length + 2);
  // Out of the address, and so out of the history, before anything can fail.
  window.history.replaceState(window.history.state, '', `${pathname}${search}`);
  if (answer.startsWith('no.')) return { kind: 'refused', why: answer.slice(3) };
  const k = kept();
  if (!k) return { kind: 'refused', why: 'lost' };
  try {
    const credential = await unseal(k.key, answer);
    // Spent: a second answer to the same question is somebody else's.
    sessionStorage.setItem(KEPT, JSON.stringify({ ...k, key: {} }));
    return { kind: 'credential', credential };
  } catch {
    return { kind: 'refused', why: 'unreadable' };
  }
}

/**
 * Leave for the provider's page, by way of ours. False when there is no hosted
 * page or it cannot be reached (no internet), and the tab then shows the form,
 * which can say so: a browser's own "this site can't be reached" page has no
 * way back to the app.
 */
export async function goToProvider(code: string, provider: HandoffProvider): Promise<boolean> {
  const page = hostedSignInPage();
  if (!page) return false;
  try {
    // Opaque on purpose: all that is asked is whether something answers.
    await fetch(page, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(6_000) });
    const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
    sessionStorage.setItem(KEPT, JSON.stringify({
      h: code, p: provider, key: await crypto.subtle.exportKey('jwk', pair.privateKey),
    } satisfies Kept));
    const url = new URL(page);
    url.searchParams.set(HOSTED_SIGN_IN_PARAM, 'mac');
    url.searchParams.set('p', provider);
    url.searchParams.set('k', toB64(await crypto.subtle.exportKey('raw', pair.publicKey)));
    url.searchParams.set('r', window.location.origin);
    window.location.replace(url.href);
    return true;
  } catch {
    return false;
  }
}
