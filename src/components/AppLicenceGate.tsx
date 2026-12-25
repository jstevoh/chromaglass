/**
 * The Mac app's door: it opens on a Home or Pro licence, and not on an account
 * alone (PLAN.md 23.17d).
 *
 * The owner, 2026-10-25: "The Mac app should check the license. The app won't
 * work for free." Before this the app was built with no sign-in at all, gated
 * nothing, and so read Pro for anyone who downloaded it. Under 23.11 a launch
 * that asked for a sign-in let any signed-in account through, which on the
 * website is right (a free account is the free tier) and in the app is not:
 * the app is what Home and Pro are sold for. So this screen stays up until a
 * verified key is on the machine, and says which of four things is missing:
 *
 *   signin        nobody is signed in. The sign-in (or, in a build with no
 *                 accounts, the key box alone, as 23.11's LicenseGate had)
 *   buy           signed in, and the account holds no key: Home and Pro, the
 *                 store's own links, and "check again" for the minute after
 *                 paying, when the store's webhook has filed the key
 *   confirm       signed in with a password whose email is not confirmed yet:
 *                 the licence Worker gives keys only to a confirmed address
 *   offline       signed in, no key here, and the licence Worker cannot be
 *                 reached: the one time the app needs the internet is to
 *                 bring the key to this Mac the first time
 *   unverifiable  the account's key does not verify here (a retired signing key)
 *
 * and, in the browser a Mac-app sign-in finishes in, `done`: that tab has handed
 * the key to the app's server and says to go back, rather than start a second
 * show beside the app's.
 *
 * The key arrives one of three ways, and the screen watches for all of them: a
 * sign-in in this window (the account's key is fetched and activated,
 * accountLicense.ts), a key typed into the box, or a sign-in finished in the
 * browser on the app's own server, which files the key with that server; this
 * window asks the server every few seconds (`/license-info.json`). Offline,
 * once the key is here, nothing on this screen is ever seen again: the key is
 * verified against its signature on the machine, with no time limit (the
 * gig rule, PLAN.md 14h; see 23.17d for why there is no grace period).
 */

import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  getCachedEmail,
  hasStoredLicenseCandidateSync,
  isSignedInCached,
  onAuthFlagChange,
  verifyStoredLicenseOnLoad,
} from '../lib/authFlag';
import { activateLocalLicenseKey, syncServerLicense } from '../lib/licenseKey';
import { syncAccountLicense } from '../lib/accountLicense';
import {
  CHECKOUT_HOME_URL,
  CHECKOUT_PRO_URL,
  buildCheckoutUrl,
  SALES_OPEN,
  getActiveLicenseInfo,
} from '../lib/tierGates';
import { isDesktopApp } from '../lib/platform';
import { MAC_SIGN_IN_PARAM, macAppLicensed, waitForAppToTake } from '../lib/macApp';
import { goToProvider, tabAnswer, tabHandoff } from '../lib/oneTabSignIn';
import SignInPassing from './SignInPassing';
import { BuyLink } from './BuyLink';

const ACCOUNTS = Boolean(import.meta.env.VITE_FIREBASE_API_KEY);
// The variable itself, not ACCOUNTS: only that is folded at build time, so a
// build with no accounts carries no sign-in chunk (`npm run signin` 1a).
const LazySignInForm = import.meta.env.VITE_FIREBASE_API_KEY
  ? lazy(() => import('./SignInScreen').then((m) => ({ default: m.SignInForm })))
  : null;

/**
 * Firebase, on demand, and folded out of a build with no accounts (a fork, the
 * checks' plain builds: `npm run signin` 1a holds a build with no config to no
 * Firebase at all), which a bare dynamic import would not be.
 */
const firebase = () =>
  import.meta.env.VITE_FIREBASE_API_KEY ? import('../lib/firebaseAuth').catch(() => null) : Promise.resolve(null);

const TIER_LABEL: Record<string, string> = { home: 'Home', pro: 'Pro' };

/** How often the screen asks the app's server whether a key has arrived from the browser. */
const WATCH_MS = 2_500;

type Step = 'checking' | 'signin' | 'confirm' | 'buy' | 'offline' | 'unverifiable' | 'done';

/** A browser tab a sign-in from the app was sent to, on the app's own server. */
const handedOff = () => {
  try {
    return !isDesktopApp() && new URLSearchParams(window.location.search).get(MAC_SIGN_IN_PARAM) === '1';
  } catch {
    return false;
  }
};

/**
 * Where the machine stands, in the order that costs least: a key the page has
 * already verified, one in storage, one the app's server holds, then the
 * account's, which is the only step that needs the network.
 */
async function look(): Promise<Step | 'open'> {
  if (macAppLicensed()) return 'open';
  if (hasStoredLicenseCandidateSync()) await verifyStoredLicenseOnLoad().catch(() => false);
  if (macAppLicensed()) return 'open';
  await syncServerLicense().catch(() => null);
  if (macAppLicensed()) return 'open';
  if (!ACCOUNTS || !isSignedInCached()) return 'signin';
  const r = await syncAccountLicense(true);
  if (macAppLicensed()) return 'open';
  if (r.state === 'none' || r.state === 'declined') return 'buy';
  // The Worker refuses an email nobody has confirmed (PLAN.md 23.10e), so a
  // password made in this window is a 401 until its link is opened.
  if (r.state === 'unreachable' && r.status === 401) return 'confirm';
  if (r.state === 'unreachable') return 'offline';
  if (r.state === 'unverifiable') return 'unverifiable';
  if (!navigator.onLine) return 'offline';
  // `skipped`: the cached flag said signed in, but Firebase has no session to
  // give a token for (signed out elsewhere, storage cleared). Sign in again.
  return 'signin';
}

export const AppLicenceGate: React.FC<{ onUnlocked: () => void }> = ({ onUnlocked }) => {
  const [step, setStep] = useState<Step>('checking');
  const [keyOpen, setKeyOpen] = useState(!ACCOUNTS);
  const [keyInput, setKeyInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opened = useRef(false);
  // The browser tab the app's window sent a Google or Apple sign-in to, with
  // the window's one-time code (PLAN.md 23.17f). The person pressed a sign-in
  // button, so the tab asks for that sign-in even when the Mac already holds a
  // key: before, it saw the key, said "Your licence is on this Mac now" and
  // never signed anyone in, while the window waited for good. It does say the
  // key was found (the owner, 2026-11-10: "perhaps we acknowledge that a
  // license key was detected?").
  const [handoff] = useState(() => tabHandoff());
  // Where this tab is in that (PLAN.md 23.17f-4). 'going': on its way to the
  // provider's page, or just back from it. The button was pressed in the app,
  // so the tab does not ask for it again: until 2026-12-25 it showed the whole
  // form a second time, and that press opened a popup, which the owner called
  // "multiple login pages one after another". 'stopped': came back without a
  // sign-in. 'form': the old way, for a link that names no provider and for a
  // Mac that cannot reach our hosted page.
  const [tab, setTab] = useState<'going' | 'stopped' | 'form'>(handoff?.provider ? 'going' : 'form');
  const [refusal, setRefusal] = useState<string | null>(null);
  // Whether the tab got its sign-in that way: it then holds no account of its
  // own, so its last line cannot say "you're signed in here".
  const [byTab, setByTab] = useState(false);
  const handedOver = useRef(false);
  // Whether the sign-in made here reached the app's window (null until one is made).
  const [handedToApp, setHandedToApp] = useState<boolean | null>(null);
  const [keyFound, setKeyFound] = useState<string | null>(null);
  // Whether the app's window took that sign-in from its server: 'waiting' while
  // the tab asks, then 'yes' (the tab says "Done") or 'no' (the window was not
  // watching). The owner, 2026-11-11: after the web sign-in "it should just
  // close the login window and go back to the app" (PLAN.md 23.17f-3); on
  // 2026-12-25 the owner settled that a finished tab may stay open on "Done".
  const [appTook, setAppTook] = useState<'waiting' | 'yes' | 'no' | null>(null);

  const open = useCallback(() => {
    if (opened.current) return;
    if (handoff && !handedOver.current) {
      setKeyFound(TIER_LABEL[getActiveLicenseInfo().tier] ?? 'ChromaGlass');
      setStep('signin');
      return;
    }
    opened.current = true;
    if (handedOff()) setStep('done');
    else onUnlocked();
  }, [onUnlocked, handoff]);

  // The screen stays as it is while it asks again (the buy screen asks every
  // twenty seconds), and its buttons say they are asking.
  const [asking, setAsking] = useState(false);
  const tabDone = useRef(false);

  const goOn = useCallback(async () => {
    if (!handoff?.provider) return;
    setTab('going');
    if (!(await goToProvider(handoff.code, handoff.provider))) setTab('form');
  }, [handoff]);

  const looked = useRef(false);
  useEffect(() => {
    // Written out rather than as ACCOUNTS: the builder drops what follows only
    // for the name itself, and with it the import that would otherwise put
    // Firebase in a build that has no accounts (`npm run signin`, 1a).
    if (!import.meta.env.VITE_FIREBASE_API_KEY) return;
    if (!handoff?.provider || looked.current) return;
    looked.current = true;
    void (async () => {
      const answer = await tabAnswer();
      if (!answer) { await goOn(); return; }
      if (answer.kind === 'refused') { setRefusal(answer.why); setTab('stopped'); return; }
      const { sendHandoff } = await import('../lib/macSignInHandoff');
      const handed = await sendHandoff(handoff.code, answer.credential).catch(() => false);
      // The credential went to the app's window and nowhere else: this tab signs
      // no one in, so there is no account here for `check` to ask about.
      handedOver.current = true;
      opened.current = true;
      tabDone.current = true;
      setByTab(true);
      setHandedToApp(handed);
      setStep('done');
    })();
  }, [handoff, goOn]);

  const check = useCallback(async () => {
    setAsking(true);
    const next = await look().catch((): Step => 'offline');
    setAsking(false);
    if (tabDone.current) return;
    if (next === 'open') open();
    // The browser tab a sign-in was sent to signs in first, whatever it finds.
    else setStep(handoff && !handedOver.current ? 'signin' : next);
  }, [open, handoff]);

  useEffect(() => {
    void check();
    // A sign-in from the profile's form, the emailed link finishing, or a
    // sign-out from the buy screen: each is a new answer.
    return onAuthFlagChange(() => { void check(); });
  }, [check]);

  const asked = useRef(false);
  useEffect(() => {
    if (step !== 'done' || !handoff || !handedToApp || asked.current) return;
    asked.current = true;
    setAppTook('waiting');
    void waitForAppToTake(handoff.code).then((took) => {
      setAppTook(took ? 'yes' : 'no');
      // A browser lets a tab the system opened close itself while its history
      // holds one page. This one has been to the provider's page and back, so
      // most browsers refuse, and the tab stays on "Done" behind the app, which
      // the owner chose over a second window (2026-12-25, 23.17f-4).
      if (took) setTimeout(() => { try { window.close(); } catch { /* the line stays */ } }, 1500);
    });
  }, [step, handoff, handedToApp]);

  // A sign-in finished in the browser files its key with the app's server,
  // not with this window: ask the server until it has one.
  useEffect(() => {
    if (step === 'checking' || step === 'done') return;
    const t = setInterval(() => {
      void syncServerLicense().then(() => { if (macAppLicensed()) open(); }).catch(() => {});
    }, WATCH_MS);
    return () => clearInterval(t);
  }, [step, open]);

  // On the buy screen the purchase happens in the browser, and the store's
  // webhook files the key a few seconds later: ask the account now and then,
  // so coming back to the window is enough, with "check again" for the impatient.
  useEffect(() => {
    if (step !== 'buy') return;
    const t = setInterval(() => { void check(); }, 20_000);
    return () => clearInterval(t);
  }, [step, check]);

  const activate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await activateLocalLicenseKey(trimmed);
      if (res.valid && macAppLicensed()) { open(); return; }
      setError(
        res.detail ?? (res.error === 'expired'
          ? 'This licence key has expired.'
          : res.error === 'machine-limit'
            ? 'This licence key is already active on 2 machines.'
            : 'That is not a ChromaGlass licence key.'),
      );
    } catch {
      setError('Could not check the licence key.');
    } finally {
      setBusy(false);
    }
  };

  // Stable, so the form's redirect check does not re-run under it.
  const onFormSignedIn = useCallback((handed?: boolean) => {
    handedOver.current = true;
    setHandedToApp(handed ?? null);
    void check();
  }, [check]);

  const confirmed = async () => {
    const m = await firebase();
    await m?.refreshAccountVerification().catch(() => false);
    await check();
  };
  const resend = async () => {
    const m = await firebase();
    await m?.resendVerificationEmail().catch(() => {});
  };

  const signOut = async () => {
    const m = await firebase();
    await m?.signOutCurrentAccount();
    setStep('signin');
  };

  const email = getCachedEmail();
  const providerName = handoff?.provider === 'apple.com' ? 'Apple' : 'Google';
  const passing = tab !== 'form' && step !== 'done';
  const button = 'min-h-[44px] w-full rounded-xl px-4 py-2 text-sm font-medium transition disabled:opacity-50';

  return (
    <div
      data-cg-signin=""
      data-cg-app-licence={step}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3"
      style={{ background: 'rgba(5, 5, 8, 0.55)', backdropFilter: 'blur(12px)' }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-neutral-950/85 px-5 py-4 text-neutral-100 shadow-2xl">
        <div className="mb-3 text-center">
          <h1 className="text-lg font-medium tracking-wide text-neutral-100">ChromaGlass</h1>
          <p className="mt-0.5 text-xs text-neutral-400">
            {handoff && (step === 'signin' || passing)
              ? 'Sign in to the ChromaGlass app on this Mac'
              : step === 'done'
              ? 'Signed in'
              : step === 'buy'
                ? 'The app comes with ChromaGlass Home or Pro'
                : 'Sign in with the account you bought ChromaGlass with'}
          </p>
        </div>

        {step === 'checking' && !passing && <p className="py-4 text-center text-xs text-neutral-400">Checking your licence…</p>}

        {step === 'done' && (
          <p
            data-cg-app-licence-done={!handoff ? 'licence' : handedToApp ? 'signed-in' : 'browser-only'}
            data-cg-app-took={handoff && handedToApp ? appTook ?? 'waiting' : undefined}
            className="text-center text-sm leading-snug text-neutral-200"
          >
            {!handoff
              ? 'Your licence is on this Mac now. Go back to the ChromaGlass app: it opens the show by itself. You can close this tab.'
              : byTab && !handedToApp
                ? `The ChromaGlass app stopped waiting for this sign-in, so it is not signed in yet. Go back to the app and press Continue with ${providerName} again. You can close this tab.`
              : !handedToApp
                ? "You're signed in here, and your licence is on this Mac. To sign the app's window in too, use your email and password there, or Continue with Google or Apple again. You can close this tab."
                : appTook === 'yes'
                  ? 'Done. The ChromaGlass app is signed in and back in front. You can close this tab.'
                  : byTab && appTook === 'no'
                    ? `The ChromaGlass app didn't pick up this sign-in. Is it still open? Press Continue with ${providerName} in the app again.`
                  : appTook === 'no'
                    ? "You're signed in here, but the ChromaGlass app didn't pick it up. Is it still open? Press Continue with Google or Apple in the app again."
                    : "You're signed in. Handing it to the ChromaGlass app…"}
          </p>
        )}

        {(step === 'signin' || passing) && keyFound && (
          <p data-cg-app-licence-found={keyFound} className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3 py-2 text-center text-xs leading-snug text-emerald-100">
            Your {keyFound} licence is already on this Mac. Sign in to bring your account to the app too: your saved looks and running shows.
          </p>
        )}

        {passing && tab === 'going' && handoff?.provider && <SignInPassing provider={handoff.provider} />}

        {passing && tab === 'stopped' && (
          <div data-cg-one-tab-stopped={refusal ?? ''} className="flex flex-col gap-2">
            <p className="text-center text-sm leading-snug text-neutral-200">
              {refusal === 'cancelled'
                ? `You came back without signing in with ${providerName}. Nothing was changed.`
                : `Signing in with ${providerName} did not finish. Try once more.`}
            </p>
            <button type="button" data-cg-one-tab-again="" onClick={() => { void goOn(); }} className={`${button} border border-white/15 bg-white/10 text-neutral-100 hover:bg-white/15`}>
              Try {providerName} again
            </button>
            <p className="text-center text-[11px] leading-snug text-neutral-400">
              To sign in another way, go back to the ChromaGlass app. You can close this tab.
            </p>
          </div>
        )}

        {step === 'signin' && !passing && LazySignInForm && (
          <Suspense fallback={<p className="py-4 text-center text-xs text-neutral-400">Loading…</p>}>
            <LazySignInForm onSignedIn={onFormSignedIn} />
          </Suspense>
        )}

        {step === 'buy' && !passing && (
          <div data-cg-app-licence-buy="" className="flex flex-col gap-2">
            <p className="text-center text-xs leading-snug text-neutral-400">
              {email ? <>Signed in as <span className="text-neutral-200">{email}</span>. </> : null}
              This account has no Home or Pro licence yet. The website stays free; the app is what they add.
              {SALES_OPEN ? null : ' Home and Pro are coming soon.'}
            </p>
            {/* While the store is closed (SALES_OPEN, the owner's 2026-12-09 teaser) the two
                stay, priced, as "coming soon" with no checkout behind them; "check again" stays
                too, for a key given by hand, so a keyholder is never shut out of the app. */}
            <BuyLink
              href={buildCheckoutUrl(CHECKOUT_HOME_URL, email)}
              data-cg-app-licence-checkout="home"
              className={`${button} flex items-center justify-center border border-white/15 bg-white/10 text-neutral-100 hover:bg-white/15`}
              closed="Home · $29 once · coming soon"
            >
              Buy Home · $29 once
            </BuyLink>
            <BuyLink
              href={buildCheckoutUrl(CHECKOUT_PRO_URL, email)}
              data-cg-app-licence-checkout="pro"
              className={`${button} flex items-center justify-center border border-lit bg-lit text-on-lit`}
              closed="Pro · $199 once · coming soon"
            >
              Buy Pro · $199 once
            </BuyLink>
            <button type="button" data-cg-app-licence-recheck="" onClick={() => { void check(); }} className={`${button} border border-white/15 bg-white/5 text-neutral-200 hover:bg-white/10`}>
              {asking ? 'Checking…' : SALES_OPEN ? 'I have bought it: check again' : 'I have a key: check again'}
            </button>
            <button type="button" onClick={() => { void signOut(); }} className="mt-1 text-center text-[11px] text-neutral-400 underline-offset-2 hover:underline">
              Use another account
            </button>
          </div>
        )}

        {step === 'confirm' && !passing && (
          <div data-cg-app-licence-confirm="" className="flex flex-col gap-2">
            <p className="text-center text-xs leading-snug text-neutral-300">
              Confirm your email first: the link is in the mail sent to {email ?? 'your address'}. It opens in your browser; come back here once it says the email is confirmed.
            </p>
            <button type="button" onClick={() => { void confirmed(); }} className={`${button} border border-white/15 bg-white/10 text-neutral-100 hover:bg-white/15`}>
              {asking ? 'Checking…' : 'I have confirmed it'}
            </button>
            <button type="button" onClick={() => { void resend(); }} className="text-center text-[11px] text-neutral-400 underline-offset-2 hover:underline">
              Send the link again
            </button>
            <button type="button" onClick={() => { void signOut(); }} className="text-center text-[11px] text-neutral-400 underline-offset-2 hover:underline">
              Use another account
            </button>
          </div>
        )}

        {step === 'offline' && !passing && (
          <div data-cg-app-licence-offline="" className="flex flex-col gap-2">
            <p className="text-center text-xs leading-snug text-neutral-300">
              The licence server cannot be reached. The app needs the internet once, to bring your licence to this Mac; after that it opens with no connection at all.
            </p>
            <button type="button" onClick={() => { void check(); }} className={`${button} border border-white/15 bg-white/10 text-neutral-100 hover:bg-white/15`}>
              {asking ? 'Checking…' : 'Try again'}
            </button>
          </div>
        )}

        {step === 'unverifiable' && !passing && (
          <p className="text-center text-xs leading-snug text-neutral-300">
            This account's licence could not be checked on this Mac. Update the app, or write to us from the address you bought it with.
          </p>
        )}

        {step !== 'done' && step !== 'checking' && !passing && !keyFound && (
          <div className="mt-3">
            {!keyOpen ? (
              <button type="button" onClick={() => setKeyOpen(true)} className="w-full text-center text-[11px] text-neutral-400 underline-offset-2 hover:underline">
                Have a licence key?
              </button>
            ) : (
              <form onSubmit={activate} className="flex flex-col gap-2.5">
                <input
                  type="text"
                  required
                  data-cg-license-input=""
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="cg1.eyJ0aWVyIjoiaG9tZSI..."
                  aria-label="Licence key"
                  className="min-h-[42px] w-full rounded-xl border border-white/20 bg-black/50 px-3.5 py-2 font-mono text-xs text-neutral-100 placeholder-neutral-500 focus:border-white/40 focus:outline-none"
                />
                <button
                  type="submit"
                  data-cg-license-activate=""
                  disabled={busy}
                  className={`${button} border border-white/15 bg-white/10 text-neutral-100 hover:bg-white/15`}
                >
                  {busy ? 'Checking…' : 'Use this key'}
                </button>
              </form>
            )}
            {error && (
              <p data-cg-license-error="" className="mt-2.5 rounded-lg border border-red-500/30 bg-red-950/50 px-3 py-1.5 text-center text-xs text-red-200">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AppLicenceGate;
