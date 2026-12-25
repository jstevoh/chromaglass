/**
 * Whether the show's own window fills its screen, held where the "ready for
 * the show" list can read it (PLAN.md 54r-6).
 *
 * The one who knows is `useCastSender` (hooks/useCastSession.ts): it opened
 * the window, it asks `windowFills` every time the window moves or resizes,
 * and it keeps the answer as `windowFullscreen`. The ones who say it were,
 * until now, only the projector chips, which App() hands the whole cast
 * object and which are taken down with the rest of the overlays. The Ready
 * panel and the phone's Ready card are drawn far from App(), with no props,
 * and App() is over its size ceiling and may not grow a prop to carry it
 * (`npm run sizes`).
 *
 * Why here and not beside the other holders in `src/app/`: a hook may not
 * import from the app's domain (docs/architecture.md), so the holder sits in
 * the lib both can reach, as lib/screenRange.ts does for `holdSdr`.
 *
 * Three answers, kept apart on purpose. `true`: a window of ours, full
 * screen. `false`: a window of ours with its title bar showing, which is what
 * a projector looks like when the browser refused fullscreen. `null`: not
 * known, or not a window at all (nothing is cast, or the wall is the Mac
 * app's own Metal window, which has no title bar to show). The list says
 * "full screen" only on `true` and warns only on `false`.
 */
let now: boolean | null = null;
const listeners = new Set<() => void>();

export function publishWallFill(next: boolean | null): void {
  if (next === now) return;
  now = next;
  for (const fn of listeners) fn();
}

export function readWallFill(): boolean | null {
  return now;
}

export function subscribeWallFill(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
