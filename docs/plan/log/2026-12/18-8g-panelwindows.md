# 8g-1, 8g-2, 8g-3: a panel's own window hears keys, reopens after reload, and docks when its place goes

Ships: 8g-1, 8g-2, 8g-3

**8g-1 (`src/components/desk/PanelWindow.tsx`).** `PanelWindow` listens for `keydown` on the
popup window and forwards show and desk keys onto the main window's `document.body` so `⌘1–9`,
`⌘P`, `⌘K`, `⌘S`, `⌘⏎`, `⌘,`, `Tab`, `Esc` (closing the Mixer sheet inside the panel window,
the Panel browser, or clean screen), `⌥D`, and the show keys (`Space`, `B`, `R`, `F`, `T`, `1–9`,
`Backspace`, `[`, `]`, `?`, tool keys) work while focus is in a panel's own window. Cross-realm
text-field detection (`TEXTAREA`, `SELECT`, `isContentEditable`, and text-entry `INPUT` types,
using `tagName` rather than `instanceof HTMLElement` across windows) keeps typing, `Space`,
`Backspace`, `Tab`, `Esc`, and edit shortcuts inside text fields while still passing through
`⌘1–9`, `⌘P`, `⌘K`, `⌘S`, `⌘⏎`, and `⌘,`. Range inputs keep arrow/Home/End/Page keys while
letting `B`/`R`/`Space` reach the show; `Tab` toggles floating panels only when the panel
window body has focus, matching `Desk.tsx`.

**8g-2 (`src/components/desk/PanelWindow.tsx`, `src/components/desk/Desk.tsx`, `src/lib/showKit.ts`).** Open panel
window IDs are stored under `chromaglass-panel-windows` in `localStorage` (`loadReopenPanels`,
`saveReopenPanels`) whenever panels pop out or come back, carried in `BACKUP_KEYS`, and kept intact when `closeAll()` closes
windows during `pagehide` or desk unmount. After a reload with saved IDs, `Desk` renders a
"Reopen the windows" button in the header (`data-testid="reopen-windows"`) that reopens every
saved panel window in one click (falling back to floating any blocked by the browser).

**8g-3 (`src/components/desk/Desk.tsx`).** When a panel is brought back (`popIn`) or its window
is closed while its place in the active layout is gone (`!whereIs(layout, id)`, e.g. after
switching to a tab without the panel), `popIn` docks it in the deck (`dockPanel(x, id, 'deck')`).
`PanelGuard` inside a popped panel now passes `onClosePopped`, so closing an errored panel from
its guard closes its own window alongside removing it from the layout without docking. Unmounting
`Desk` (e.g. phone layout) still closes every panel window, while clean screen (`bare`) keeps them.

## Found
(none)

## Notes
- **8g-1**: No `scripts/layout.mjs` check line covers forwarded panel-window keys yet; owed in `docs/plan/needs/8g-panelwindows-checks.md`.
- **8g-2**: No `scripts/layout.mjs` check line covers the post-reload Reopen button yet; owed in `docs/plan/needs/8g-panelwindows-checks.md`.
- **8g-3**: No `scripts/layout.mjs` check line covers layout-switch Bring-it-back docking or `PanelGuard` Close on a popped window yet; owed in `docs/plan/needs/8g-panelwindows-checks.md`.
