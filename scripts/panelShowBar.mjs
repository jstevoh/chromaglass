// Where the desk's show actions sit, for `npm run panel` (scripts/panel.mjs),
// which holds "both desks put actions on the top bar at all" with it.

/**
 * Read Desk.tsx and WallPreviewStrip.tsx as text and say whether Save,
 * Blackout and Send to wall are each drawn once, at the place the plan puts
 * them, on every layout.
 *
 * Until 2026-12-25 this line also pinned where the two show actions sat:
 * Blackout in the header's trailing slot and Send to wall as the header's
 * Wall dot (`onWall={p.onSendToWall}`, with no `send-to-wall` button
 * anywhere in the desk). PLAN 55-40 and 55-10 move both on purpose. The
 * owner's ask behind 55-40 is that the things pressed during a show sit
 * together beside the plate they act on, so Blackout joins Wall | Preview
 * and Record in one group at the bar's right end (`plate-show-group`);
 * 55-10 reverses the 2026-10-29 choice that hid Send to wall inside a status
 * dot, and gives it a labelled button with a thumbnail of the wall, above
 * the plate, only when there is something to send (Preview, with a wall up).
 * The build that did this came back red on the old pins, which is the pins
 * doing their job, and the move is written here rather than the pins
 * dropped: every thing the old line held is still held, at its new place.
 *
 *   - Save is in the plate bar once and nowhere else (unchanged).
 *   - Blackout is drawn once, inside the show group, which is inside the
 *     bar: so it is on every layout for the same reason Save is. A Blackout
 *     left behind in the header's slot as well would be drawn twice and
 *     fail the count.
 *   - Send to wall exists, once, in the strip the desk mounts, and the desk
 *     mounts that strip only in Preview with a wall up. The old line's
 *     `!/send-to-wall/` kept a second way to send out of Desk.tsx; that
 *     still holds, since the button lives in WallPreviewStrip.tsx.
 *   - The header is handed no wall handler, so the dot cannot quietly go
 *     back to being a button that throws the plate at the room.
 *
 * Where the group sits on the screen (one 400 px run, the same box on all
 * three tabs) is not something a read of the source can see; that is the
 * browser's check, `npm run layout`.
 *
 * It lives beside panel.mjs, not in it, because panel.mjs stands at the
 * ceiling `npm run sizes` holds it to.
 *
 * @param {{ desk: string, bar: string, strip: string, header: string[] | null }} read
 *   `desk` and `strip` are the two files' text, `bar` is the slice of `desk`
 *   from "The plate bar." to the plate's hole, and `header` is the testIds in
 *   DeskHeader's trailing slot (null when the desk passes none).
 * @returns {{ ok: boolean, detail: string }}
 */
export function showBarRead({ desk, bar, strip, header }) {
  const count = (text, t) => (text.match(new RegExp(`testId="${t}"`, 'g')) ?? []).length;
  const inBar = ['save-look'].filter(t => count(bar, t) === 1 && count(desk, t) === 1);
  const groupAt = bar.indexOf('data-testid="plate-show-group"');
  const group = groupAt < 0 ? '' : bar.slice(groupAt);
  const blackoutInGroup = count(group, 'blackout-button') === 1 && count(desk, 'blackout-button') === 1
    && !header?.includes('blackout-button');
  const sendOnce = count(strip, 'send-to-wall') === 1 && !/send-to-wall/.test(desk);
  const stripGated = (desk.match(/<WallPreviewStrip\b/g) ?? []).length === 1
    && /\{!live && !!p\.dots\.wall && \(\s*<WallPreviewStrip\b[^>]*onSendToWall=\{p\.onSendToWall\}/.test(bar);
  const headerSends = /onWall=/.test(desk);
  return {
    ok: inBar.length === 1 && blackoutInGroup && sendOnce && stripGated && !headerSends,
    detail: `plate bar: ${inBar.join(', ') || 'none'}; show group: ${blackoutInGroup ? 'blackout-button' : 'no Blackout, or two'}; `
      + `send-to-wall: ${sendOnce ? 'once, in the strip' : 'missing or doubled'}, ${stripGated ? 'Preview with a wall up only' : 'not gated'}; `
      + `header: ${headerSends ? 'still handed a wall handler' : 'no wall handler'}`,
  };
}
