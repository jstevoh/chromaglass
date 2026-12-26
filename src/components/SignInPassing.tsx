/**
 * "Taking you to Google…": what a sign-in tab shows while it is on its way
 * (PLAN.md 23.17f-4). One piece for both pages it passes through, the app's own
 * server and ours, so the tab does not seem to change hands between them.
 */
import React from 'react';
import type { HandoffProvider } from '../lib/macApp';

const SignInPassing: React.FC<{ provider: HandoffProvider }> = ({ provider }) => (
  <p data-cg-signin-passing={provider} role="status" className="flex items-center justify-center gap-2.5 py-4 text-sm text-neutral-200">
    <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white/80 motion-reduce:animate-none" />
    Taking you to {provider === 'google.com' ? 'Google' : 'Apple'}…
  </p>
);

export default SignInPassing;
