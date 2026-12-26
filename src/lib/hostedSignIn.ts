/**
 * The hosted half of the Mac app's one-tab sign-in (PLAN.md 23.17f-4; the whole
 * path, and why there is a hosted half at all, is at the top of
 * lib/oneTabSignIn.ts). It runs on the project's auth domain, twice in the same
 * tab: once to send the tab on to Google or Apple, and once to take what they
 * answered back to the app.
 *
 * It keeps nobody signed in here. The person asked to sign in to the app, not
 * to a website, so its Firebase is one of its own, under its own name, that
 * holds the session in memory only: when the tab moves on, it is gone, and an
 * account already signed in on this site is neither read nor replaced.
 */
import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  OAuthProvider,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  getRedirectResult,
  inMemoryPersistence,
  initializeAuth,
  signInWithRedirect,
  type Auth,
} from 'firebase/auth';
import { appleProvider, firebaseConfig } from './firebaseAuth';
import { answerAddress, sealFor, type HostedAsk } from './oneTabSignIn';

/** Which ask this tab has already been to the provider for: its key, so a second ask in the same tab starts afresh. */
const SENT = 'chromaglass-hosted-sign-in-sent';

function hostedAuth(): Auth {
  const auth = initializeAuth(initializeApp(firebaseConfig(), 'hosted-sign-in'), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const emu = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR as string | undefined;
  if (emu) connectAuthEmulator(auth, emu, { disableWarnings: true });
  return auth;
}

/** The credential the provider gave, or null when the person came back without one. Throws what Firebase threw. */
async function providerAnswer(auth: Auth, ask: HostedAsk): Promise<object | null> {
  const kind = ask.provider === 'google.com' ? GoogleAuthProvider : OAuthProvider;
  try {
    const result = await getRedirectResult(auth);
    return result ? kind.credentialFromResult(result)?.toJSON() ?? null : null;
  } catch (err) {
    // The email already has an account made another way. The credential is good
    // all the same, and the app's own window is where that is sorted out: it
    // meets the same refusal, says so, and adds this way in once the person has
    // signed in the old way.
    if ((err as { code?: string })?.code === 'auth/account-exists-with-different-credential') {
      const credential = kind.credentialFromError(err as never)?.toJSON();
      if (credential) return credential;
    }
    throw err;
  }
}

/** One visit of the tab: on to the provider, or back to the app with its answer. Leaves the page either way. */
export async function runHostedSignIn(ask: HostedAsk): Promise<void> {
  const leave = (answer: string) => window.location.replace(answerAddress(ask, answer));
  // Back from Google's page can bring this one back out of the browser's memory
  // exactly as it was left, with nothing running: it would say "Taking you to
  // Google…" for good. Started again, it finds its own mark and goes back to
  // the app's tab, which offers another try.
  window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.reload(); });
  try {
    const auth = hostedAuth();
    if (sessionStorage.getItem(SENT) !== ask.key) {
      sessionStorage.setItem(SENT, ask.key);
      const provider = ask.provider === 'google.com' ? new GoogleAuthProvider() : appleProvider();
      // Which account is a choice each time: a browser signed in to one Google
      // account would otherwise send it straight through, unseen.
      if (provider instanceof GoogleAuthProvider) provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithRedirect(auth, provider);
      return;
    }
    const credential = await providerAnswer(auth, ask);
    leave(credential ? await sealFor(ask.key, credential) : 'no.cancelled');
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    leave(/cancel|closed|denied/.test(code) ? 'no.cancelled' : 'no.failed');
  }
}
