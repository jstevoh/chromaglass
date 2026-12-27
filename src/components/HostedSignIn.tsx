/**
 * The page the Mac app's sign-in passes through on its way to Google or Apple
 * and back (PLAN.md 23.17f-4, lib/oneTabSignIn.ts). There is nothing to press on
 * it: the button was pressed in the app. It is seen for a second, so it looks
 * like the tab before and after it, and says where it is going.
 */
import React, { useEffect, useRef } from 'react';
import SignInPassing from './SignInPassing';
import { hostedAsk } from '../lib/oneTabSignIn';

const HostedSignIn: React.FC = () => {
  const ask = hostedAsk();
  const began = useRef(false);
  useEffect(() => {
    // Once, whatever React does with the effect: a second run would read the
    // first's "already sent" mark and call the sign-in cancelled.
    if (!ask || began.current) return;
    began.current = true;
    void import('../lib/hostedSignIn').then((m) => m.runHostedSignIn(ask));
  }, [ask]);

  return (
    <div
      data-cg-hosted-sign-in={ask ? ask.provider : 'none'}
      className="fixed inset-0 flex items-center justify-center p-3"
      style={{ background: '#050508' }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-neutral-950/85 px-5 py-4 text-neutral-100 shadow-2xl">
        <div className="mb-3 text-center">
          <h1 className="text-lg font-medium tracking-wide text-neutral-100">ChromaGlass</h1>
          <p className="mt-0.5 text-xs text-neutral-400">Sign in to the ChromaGlass app on this Mac</p>
        </div>
        {ask ? (
          <SignInPassing provider={ask.provider} />
        ) : (
          <p className="py-4 text-center text-sm leading-snug text-neutral-200">
            This page finishes a sign-in started in the ChromaGlass app. Open the app and press Sign in there. You can close this tab.
          </p>
        )}
      </div>
    </div>
  );
};

export default HostedSignIn;
