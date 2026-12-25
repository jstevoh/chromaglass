/*
  Which wall Send to wall opens in the Mac app, from what the app says about
  its projector drawn by Metal (PLAN 13-native-1h). Its own file, with nothing
  imported, so the rule is checked by hand-written answers in plain node
  (`npm run macshell -- --core`, scripts/macshell-platewall.mjs `pageCore`).

  There are three walls. `web` is a second web view on the projector, painted
  by the page's present step (`__chromaglassMirror`). `page` is the window the
  app draws by Metal from bytes the page reads back off its own canvas (View →
  Projector Drawn by Metal, 13-native-1b). `plate` is that same window fed by
  the Metal plate's own frames, with nothing passing through the page.

  What was wrong. Under the plate drawn by Metal (View → Plate Drawn by Metal,
  the default wherever the app carries its helper) the page makes no GPU ask
  and its present step never runs, so both of the first two walls stayed black
  to the end of the show: the dry run on the show Mac, 2026-12-24. The helper's
  frames are the only picture there is, so while the helper plays the plate the
  wall has to be the third kind whatever the menu's Projector tick says, and
  that tick goes back to choosing between the first two the moment the page has
  the plate again (a helper that ended, 13-native-6b-14e).

  `byPlate` is the app's word for both halves of that: with no projector open,
  that its plate can feed one; with one open, that it does. An app that could
  not turn the open wall over to the plate's format says false with the window
  up, and the wall is then the kind the menu chose, as before.
*/
export type WallKind = 'web' | 'page' | 'plate';

export function wallWanted(s: { available: boolean; chosen: boolean; byPlate?: boolean }): WallKind {
  if (!s.available) return 'web';
  if (s.byPlate) return 'plate';
  return s.chosen ? 'page' : 'web';
}

/**
 * Whether the page should be told a new size to draw at: only a wall drawn by
 * Metal has one from the app (the web view's wall says its own, in a `stage`
 * message), only once the app names both sides, and only when it differs from
 * the size last told. A projector that changes its resolution in the middle of
 * a show changes the app's answer, and without this the page went on drawing
 * at the old one.
 *
 * The plate's wall has a size too (PLAN 13-native-1h-2). It was left out at
 * first, on the reasoning that such a wall "shows the plate's own pixels":
 * true, and the plate's own pixels were then the size of its box in the
 * laptop's window, 1326 by 684 on the show Mac, enlarged 2.9 times on a 4K
 * projector and soft (read there 2026-12-24). The app now names the wall's
 * whole size for that kind, the page passes it to the plate as it does for
 * the other (`setStage`), and the Metal plate is drawn at it.
 */
export function stageMoved(
  kind: WallKind,
  s: { open: boolean; width?: number; height?: number },
  told: { width: number; height: number } | null,
): { width: number; height: number } | null {
  if (kind === 'web' || !s.open || !s.width || !s.height) return null;
  if (told && told.width === s.width && told.height === s.height) return null;
  return { width: s.width, height: s.height };
}
