import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useEscape } from '../hooks/useEscape';
import {
  getFirebaseAuth,
  signInWithProvider,
  sendMagicLink,
  completeEmailLinkSignIn,
  checkPendingRedirect,
  signUpWithPassword,
  signInWithPassword,
  sendPasswordReset,
  signInWithGoogleAddPassword,
  authErrorMessage,
  takeProviderCredential,
  MIN_PASSWORD_LENGTH,
} from '../lib/firebaseAuth';
import { hasEmailSignInLink } from '../lib/authFlag';
import { getMarketingOptIn, setMarketingOptIn } from '../lib/tierGates';
import { isDesktopApp } from '../lib/platform';
import { openSignInInBrowser, newHandoffCode, type HandoffProvider } from '../lib/macApp';
import { tabHandoff } from '../lib/oneTabSignIn';
import { sendHandoff, startHandoffWatch, stopHandoffWatch, onHandoff, currentHandoffCode } from '../lib/macSignInHandoff';

interface SignInScreenProps {
  /**
   * `handed`: in the browser tab the Mac app sent a sign-in to, whether the
   * app's server took the credential for the window (true), or this sign-in
   * had none to give (a password, an emailed link) or the post failed (false).
   * Undefined everywhere else.
   */
  onSignedIn: (handed?: boolean) => void;
  /**
   * The Account sheet's form: no newsletter tick. The sheet has its own switch
   * once signed in, and a consent box between the sign-in and the licence was
   * one more block in a sheet the owner called "really cluttered" (2026-11-10).
   */
  compact?: boolean;
  /** Back out to the landing page (Escape, backdrop tap, or × button). */
  onClose?: () => void;
}

// Initialize Firebase Auth as soon as this lazy chunk loads so popup handlers fire synchronously.
getFirebaseAuth();

/**
 * Sign in with Apple, beside Google's (PLAN 23.15; the owner, 2026-11-08:
 * "should we add the apple login option as well, now that we have a developer
 * ID?"). It was held off on 2026-10-24 ("maybe later - but not now") because
 * Apple's half needs a Services ID and a key from a paid Apple Developer
 * account, which the project did not have then, so the button offered a
 * sign-in that could not complete. The account exists now (the Mac app is
 * signed with it), and the iPhone app needs this button anyway: App Store
 * guideline 4.8 asks for Sign in with Apple in any app that offers Google's.
 * The switch stays, so the button can be taken off again in one line, and
 * `npm run signin` line 4 holds it on: it fails if Apple is not offered or does
 * not reach Apple's provider.
 */
const APPLE_SIGN_IN = true;

/**
 * The sign-in's buttons and the emailed-link form, without the screen around
 * them, so the profile sheet can offer the same sign-in to someone already in
 * the app (the owner, 2026-10-24: signed out while using the app, "there is no
 * way to re-sign in"). The first-visit screen below wraps the same form.
 */
export const SignInForm: React.FC<SignInScreenProps> = ({ onSignedIn, compact = false }) => {
  const isCompletingLink = hasEmailSignInLink();
  const [emailOpen, setEmailOpen] = useState(isCompletingLink);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [marketingOptIn, setMarketingOptInState] = useState(() => getMarketingOptIn());
  // The email panel has two ways in: the emailed link (what it was, and still
  // the one a returning link lands on) and a password (PLAN 23.10e).
  //
  // In the Mac app (PLAN.md 23.17d) the password comes first, because it is
  // the one way that finishes in the app's own window. Google refuses to sign
  // in inside an embedded browser, and the app opens any outside address in
  // the real browser (desktop/main.js), so its popup never comes back; the
  // emailed link opens in the browser too. Both still work: they finish in the
  // browser, on the app's own server, which hands the licence to the app (the
  // gate, AppLicenceGate.tsx, sees it arrive).
  const inApp = isDesktopApp();
  // Which provider the Mac app sent to the browser, while the window waits for it.
  const [inBrowser, setInBrowser] = useState<HandoffProvider | null>(null);
  const [handoffFailed, setHandoffFailed] = useState(false);
  // In the browser tab the app sent a sign-in to: the window's code, and the provider pressed there.
  const [handoff] = useState(() => (inApp ? null : tabHandoff()));
  const [showAll, setShowAll] = useState(false);
  const [method, setMethod] = useState<'link' | 'password'>(inApp ? 'password' : 'link');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  // Sign-up hit an address that already has an account: the Google way to add the password.
  const [exists, setExists] = useState(false);

  useEffect(() => {
    let cancelled = false;
    checkPendingRedirect()
      .then(async (user) => {
        if (!user) return;
        const handed = handoff ? await sendHandoff(handoff.code, takeProviderCredential()) : undefined;
        // Not held back by `cancelled`: signing in fires the auth flag, whose
        // listeners re-render the parent and can re-run this effect while the
        // post is in flight, and Firebase hands a redirect's result out once,
        // so the re-run gets nothing. Skipping here left the Mac app's browser
        // tab on its sign-in for good after a redirect (the review of this PR).
        onSignedIn(handed);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(authErrorMessage(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [onSignedIn, handoff]);

  // The Mac app's window: the browser's sign-in has come back (or could not be used).
  useEffect(() => {
    if (!inApp) return;
    return onHandoff((state, detail) => {
      if (state === 'signed-in') {
        setInBrowser(null);
        onSignedIn();
      } else if (state === 'failed') {
        // An email that already has an account made another way is not a fault
        // of the browser's sign-in, and the way in it needs is this form: say so
        // here, where the browser tab used to (PLAN.md 23.17f-4). The credential
        // is kept, and joins the account when the person gets in.
        if (detail === 'auth/account-exists-with-different-credential') {
          setInBrowser(null);
          setEmailOpen(true);
          setError(authErrorMessage({ code: detail }));
          return;
        }
        setHandoffFailed(true);
        setEmailOpen(true);
      } else if (state === 'expired') {
        setInBrowser(null);
        setError('The browser sign-in took too long, so this window stopped waiting. Press the button again to start over.');
      }
    });
  }, [inApp, onSignedIn]);

  // A sign-in made in this form itself (a password, an emailed link). In the
  // Mac app's window it ends any wait for the browser, so a sign-in finished
  // there later cannot switch the window to another account unasked; in the
  // browser tab the app sent here it hands the window nothing (the review of
  // this PR).
  const signedInHere = () => {
    if (inApp) {
      stopHandoffWatch();
      setInBrowser(null);
    }
    onSignedIn(handoff ? false : undefined);
  };

  const handleProvider = async (providerId: HandoffProvider) => {
    setError(null);
    try {
      const user = await signInWithProvider(providerId);
      if (user) {
        // The browser tab the Mac app sent here: give the app's window this
        // sign-in before anything else, since the licence arriving next closes
        // the window's sign-in (PLAN.md 23.17f).
        const handed = handoff ? await sendHandoff(handoff.code, takeProviderCredential()) : undefined;
        onSignedIn(handed);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setError(authErrorMessage(err));
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !password) return;
    setError(null);
    setExists(false);
    setResetSent(false);
    if (mode === 'signup' && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`);
      return;
    }
    setSending(true);
    try {
      if (mode === 'signup') await signUpWithPassword(trimmed, password);
      else await signInWithPassword(trimmed, password);
      signedInHere();
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'auth/email-already-in-use') setExists(true);
      else setError(authErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleGoogleAddPassword = async () => {
    setError(null);
    try {
      await signInWithGoogleAddPassword(email, password);
      signedInHere();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      setError(authErrorMessage(err));
    }
  };

  const handleReset = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Type your email above, then ask for the reset link.');
      return;
    }
    setError(null);
    setExists(false);
    try {
      await sendPasswordReset(trimmed);
      setResetSent(true);
    } catch (err: unknown) {
      setError(authErrorMessage(err));
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setError(null);
    setSending(true);
    try {
      if (isCompletingLink) {
        const res = await completeEmailLinkSignIn(trimmed);
        if (!res.needsEmail) {
          signedInHere();
          return;
        }
      } else {
        await sendMagicLink(trimmed);
        setSent(true);
      }
    } catch (err: unknown) {
      setError((err as { message?: string })?.message || 'Could not send sign-in link.');
    } finally {
      setSending(false);
    }
  };

  // In the Mac app: send this provider to the browser, with a one-time code
  // the browser files its sign-in under, and watch the app's server for it
  // (PLAN.md 23.17f, lib/macSignInHandoff.ts).
  const sendToBrowser = (providerId: HandoffProvider) => {
    const code = currentHandoffCode() ?? newHandoffCode();
    startHandoffWatch(code);
    openSignInInBrowser(code, providerId);
    setInBrowser(providerId);
    setHandoffFailed(false);
    setError(null);
  };
  const providerClick = (providerId: HandoffProvider) => {
    if (inApp) sendToBrowser(providerId);
    else void handleProvider(providerId);
  };
  const providerName = (p: HandoffProvider) => (p === 'google.com' ? 'Google' : 'Apple');
  const providerButton = 'flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-medium text-neutral-100 transition hover:bg-white/15 active:bg-white/20';
  // The browser tab the app sent a sign-in to leads with the button the person
  // pressed in the app; the others stay one tap away.
  const showProvider = (p: HandoffProvider | 'email') => !handoff?.provider || showAll || p === handoff.provider;

  return (
    <>
        <div className="flex flex-col gap-2">
          {showProvider('google.com') && (
            <button
              type="button"
              data-cg-signin-provider="google.com"
              onClick={() => providerClick('google.com')}
              className={providerButton}
            >
              {/* Google's own four-colour G. The mark here before 2026-11-11
                  had two of its four strokes, one drawn off the edge of its
                  box, which left a grey smile beside the words (the owner's
                  screenshot: "google is no longer there?"). */}
              <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              {/* The label never changes: it said "Finish in your browser…" once
                  pressed, and with the broken mark beside it Google looked gone. */}
              <span>Continue with Google</span>
            </button>
          )}

          {APPLE_SIGN_IN && showProvider('apple.com') && (
            <button
              type="button"
              data-cg-signin-provider="apple.com"
              onClick={() => providerClick('apple.com')}
              className={providerButton}
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
              </svg>
              <span>Continue with Apple</span>
            </button>
          )}

          {/* In the Mac app, one quiet line before a press, then where things
              stand: the window signs itself in once the browser is done. */}
          {inApp && (
            inBrowser ? (
              <div
                data-cg-signin-in-browser={handoffFailed ? 'failed' : 'waiting'}
                className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-center text-xs leading-snug text-neutral-300"
              >
                {handoffFailed ? (
                  <p>
                    Your browser signed in, but this window could not follow. Your licence still comes across. To sign
                    this window in too, use your email below.
                  </p>
                ) : (
                  <p>
                    Finish signing in with {providerName(inBrowser)} in your browser. This window signs in by itself
                    when you're done.
                  </p>
                )}
                <div className="mt-1 flex justify-center gap-4">
                  <button type="button" onClick={() => sendToBrowser(inBrowser)} className="min-h-[32px] underline decoration-neutral-600 underline-offset-2 hover:text-neutral-100">
                    Open the browser again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopHandoffWatch();
                      setInBrowser(null);
                      setHandoffFailed(false);
                    }}
                    className="min-h-[32px] underline decoration-neutral-600 underline-offset-2 hover:text-neutral-100"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p data-cg-signin-in-browser="" className="text-center text-[11px] leading-snug text-neutral-400">
                Google and Apple open your browser to sign in, then this window follows by itself.
              </p>
            )
          )}

          {showProvider('email') && (
            <button
              type="button"
              data-cg-signin-provider="email"
              onClick={() => {
                setEmailOpen(true);
                setError(null);
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-neutral-200 transition hover:bg-white/10 active:bg-white/15"
            >
              <span>Continue with email</span>
            </button>
          )}

          {handoff?.provider && !showAll && (
            <button
              type="button"
              data-cg-signin-show-all=""
              onClick={() => setShowAll(true)}
              className="min-h-[36px] text-xs text-neutral-400 underline decoration-neutral-600 underline-offset-2 hover:text-neutral-100"
            >
              Sign in another way
            </button>
          )}
        </div>
        {emailOpen && (
          <div className="mt-2.5 flex flex-col gap-2">
            {/* Not shown while a link is being completed: that page is the link's. */}
            {!isCompletingLink && (
              <div role="tablist" aria-label="Email sign-in" className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                {(['link', 'password'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={method === m}
                    data-cg-signin-method={m}
                    onClick={() => {
                      setMethod(m);
                      setError(null);
                      setExists(false);
                    }}
                    className={`min-h-[44px] rounded-lg px-3 text-sm font-medium transition ${
                      method === m ? 'border border-lit bg-lit text-on-lit' : 'border border-transparent text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {m === 'link' ? 'Emailed link' : 'Password'}
                  </button>
                ))}
              </div>
            )}
            <form
              onSubmit={method === 'password' && !isCompletingLink ? handlePasswordSubmit : handleEmailSubmit}
              className="flex flex-col gap-2"
            >
              <input
                type="email"
                required
                data-cg-signin-email=""
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address"
                autoComplete="email"
                className="min-h-[40px] w-full rounded-xl border border-white/20 bg-black/50 px-3.5 py-2 text-sm text-neutral-100 placeholder-neutral-500 focus:border-accent focus:outline-none"
              />
              {method === 'password' && !isCompletingLink ? (
                <>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      data-cg-signin-password=""
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? `New password, ${MIN_PASSWORD_LENGTH}+ characters` : 'Password'}
                      aria-label="Password"
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      className="min-h-[44px] w-full rounded-xl border border-white/20 bg-black/50 py-2 pl-3.5 pr-16 text-sm text-neutral-100 placeholder-neutral-500 focus:border-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      data-cg-signin-show-password=""
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-1 flex min-w-[52px] items-center justify-center rounded-lg px-2 text-xs text-neutral-400 hover:text-neutral-100"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <button
                    type="submit"
                    data-cg-signin-password-submit=""
                    disabled={sending}
                    className="min-h-[44px] w-full rounded-xl bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 disabled:opacity-50"
                  >
                    {sending ? 'One moment…' : mode === 'signup' ? 'Create account' : 'Sign in'}
                  </button>
                  <div className="flex items-center justify-between text-xs text-neutral-400">
                    <button
                      type="button"
                      data-cg-signin-mode={mode === 'signup' ? 'signin' : 'signup'}
                      onClick={() => {
                        setMode(mode === 'signup' ? 'signin' : 'signup');
                        setError(null);
                        setExists(false);
                        setResetSent(false);
                      }}
                      className="min-h-[44px] underline decoration-neutral-600 underline-offset-2 hover:text-neutral-100"
                    >
                      {mode === 'signup' ? 'Have an account? Sign in' : 'New here? Create an account'}
                    </button>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        data-cg-signin-reset=""
                        onClick={handleReset}
                        className="min-h-[44px] underline decoration-neutral-600 underline-offset-2 hover:text-neutral-100"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  {resetSent && (
                    <p
                      data-cg-signin-reset-sent=""
                      className="rounded-lg border border-emerald-500/30 bg-emerald-950/50 px-3 py-1.5 text-center text-xs text-emerald-200"
                    >
                      If {email.trim()} has an account, a link to choose a new password is on its way.
                    </p>
                  )}
                  {exists && (
                    <div
                      data-cg-signin-exists=""
                      className="flex flex-col gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-center text-xs text-neutral-200"
                    >
                      <p>
                        {email.trim()} already has an account. Sign in below. Made it with Google? Continue with Google
                        and this password is added to the same account.
                      </p>
                      <button
                        type="button"
                        data-cg-signin-google-add=""
                        onClick={handleGoogleAddPassword}
                        className="min-h-[44px] rounded-lg border border-white/15 bg-white/10 px-3 text-sm font-medium text-neutral-100 hover:bg-white/15"
                      >
                        Continue with Google and add this password
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setExists(false);
                        }}
                        className="min-h-[44px] underline decoration-neutral-600 underline-offset-2 hover:text-neutral-50"
                      >
                        Sign in with a password instead
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="submit"
                    data-cg-signin-send=""
                    disabled={sending}
                    className="min-h-[40px] w-full rounded-xl bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 disabled:opacity-50"
                  >
                    {isCompletingLink
                      ? 'Complete sign-in'
                      : sending
                        ? 'Sending link…'
                        : 'Send sign-in link'}
                  </button>
                  {sent && (
                    <p
                      data-cg-signin-sent=""
                      className="rounded-lg border border-emerald-500/30 bg-emerald-950/50 px-3 py-1.5 text-center text-xs text-emerald-200"
                    >
                      Sign-in link sent to {email}. Open the link in your email to continue.
                    </p>
                  )}
                </>
              )}
            </form>
          </div>
        )}

        {error && (
          <p
            data-cg-signin-error=""
            className="mt-2 rounded-lg border border-red-500/30 bg-red-950/50 px-3 py-1.5 text-center text-xs text-red-200"
          >
            {error}
          </p>
        )}

        {!compact && (
        <label className="mt-2.5 flex cursor-pointer items-start gap-2 px-0.5 text-[11px] leading-snug text-neutral-400">
          <input
            type="checkbox"
            data-cg-marketing-optin=""
            checked={marketingOptIn}
            onChange={(e) => {
              const next = e.target.checked;
              setMarketingOptInState(next);
              setMarketingOptIn(next);
            }}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-white/30 bg-black accent-accent"
          />
          <span>
            Email me occasional ChromaGlass updates, new looks &amp; release notes (optional).
          </span>
        </label>
        )}

        <div className="mt-2 text-center text-[11px] leading-tight text-neutral-400">
          <span>By continuing, you agree to our </span>
          <a
            href="/terms.html"
            target="_blank"
            rel="noopener"
            className="underline decoration-neutral-500 underline-offset-2 hover:text-neutral-200"
          >
            Terms
          </a>
          <span> &amp; </span>
          <a
            href="/privacy.html"
            target="_blank"
            rel="noopener"
            className="underline decoration-neutral-500 underline-offset-2 hover:text-neutral-200"
          >
            Privacy Policy
          </a>
          <span>.</span>
        </div>
    </>
  );
};

const NOOP = () => {};

export const SignInScreen: React.FC<SignInScreenProps> = ({ onSignedIn, onClose }) => {
  useEscape(onClose ?? NOOP);
  return (
    <div
      data-cg-signin=""
      onClick={(e) => { if (onClose && e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 overflow-y-auto"
      style={{ background: 'rgba(5, 5, 8, 0.55)', backdropFilter: 'blur(12px)' }}
    >
      <div className="relative w-full max-w-sm rounded-2xl border border-white/15 bg-neutral-950/85 px-5 py-3.5 text-neutral-100 shadow-2xl">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            title="Back to ChromaGlass (Esc)"
            data-cg-signin-close=""
            className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-neutral-100"
          >
            <X size={18} />
          </button>
        )}
        <div className="mb-2.5 text-center">
          <h1 className="text-lg font-medium tracking-wide text-neutral-100">ChromaGlass</h1>
          <p className="mt-0.5 text-xs text-neutral-400">
            Sign in to enter the studio
          </p>
        </div>
        <SignInForm onSignedIn={onSignedIn} />
      </div>
    </div>
  );
};
export default SignInScreen;
