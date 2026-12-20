import { currentChannel, LATEST_URL, STABLE_URL } from '../lib/releaseChannel';

/**
 * The Guide's one line about which build this is and where the other one lives
 * (PLAN.md 13-train-5). On Stable it offers the newest build; on Latest it says
 * so and offers the way back. Both live on chromaglass.art, so the browser
 * keeps one set of looks, settings and sign-in for the two: a look saved on
 * Latest is there on Stable too, and the line on Latest says so, because a
 * newer build may save something an older one reads differently (PLAN.md
 * 13-train-5, Found).
 *
 * It sits under the Guide's version line, which the phone layout shows too, so
 * one component serves the desk and the phone. Outside the two sites (the Mac
 * app, the phone apps, localhost) it draws nothing.
 */
export function ReleaseChannelLink() {
  const channel = currentChannel();
  if (!channel) return null;
  const link = 'underline underline-offset-2 hover:opacity-100';
  if (channel === 'stable') {
    return (
      <p className="text-[11px] opacity-60 mt-0.5" data-testid="release-channel">
        Stable build ·{' '}
        <a className={link} href={LATEST_URL}>Try the latest build</a>
      </p>
    );
  }
  return (
    <p className="text-[11px] opacity-60 mt-0.5" data-testid="release-channel">
      Latest build, newest changes, shares your looks with stable ·{' '}
      <a className={link} href={STABLE_URL}>Back to stable</a>
    </p>
  );
}
