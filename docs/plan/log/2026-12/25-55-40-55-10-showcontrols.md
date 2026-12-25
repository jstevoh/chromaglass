# 55-40, 55-10: show group on the plate bar, default Save apart, Preview wall thumbnail and Send to wall button

Ships: 55-40, 55-10

55-40 and 55-10 both landed in the desk without touching PR #2128 (Show mode) or PR #2117
(Projector menu).

- **55-40** (`src/components/desk/Desk.tsx`, `src/components/desk/DeskHeader.tsx`,
  `src/components/desk/TabStrip.tsx`):
  - One bordered show group (`data-testid="plate-show-group"`) sits at the right of the plate
    bar on every tab, in the order `Wall | Preview` (or Load-in's `WallTestBar`: `Live | Test pattern`
    + `Identify`, PLAN 8e-2), `Record`, and `Blackout` (`variant="danger"` red edge when armed,
    solid red when active). Tighter horizontal padding on `Record` and `Blackout` keeps the three
    show actions inside one 400 px span at 1280×800.
  - Below 1600 px the plate bar uses two consistent rows so `Perform`, `Sequence`, and `Setup`
    all keep the same `desk-preview`, `save-look`, and `blackout-button` boxes (55-36).
  - `Save` moved to the left immediately beside the look's name in the default quieter style
    (`variant="secondary"`, keeping its zero-width `save-dirty` dot from 19v-3).
  - `+ Panel` (`panel-browser-button`) moved beside the tab pencil (`tabs-edit`) in a shared
    `data-testid="desk-edit-group"` sibling outside `data-testid="desk-tabs"` (so tab-iteration
    checks still see only tabs inside `desk-tabs`, and `PhoneTabsBody.tsx` keeps its existing
    `TabStrip` output untouched).
  - Phone version: none owed (`docs/plan/55-ui-red-team.md`: the phone has its own layout and no
    deck or plate bar).
- **55-10** (`src/components/desk/WallPreviewStrip.tsx`, `src/components/desk/Desk.tsx`,
  `src/components/desk/DeskHeader.tsx`):
  - Added `WallPreviewStrip`, mounted immediately above `desk-preview` only in Preview while a
    wall is up (`!live && !!p.dots.wall`). It draws `#liquid-canvas` into a 160×90 aspect-fitted
    `<canvas data-testid="wall-preview-thumb">` at ~15 fps (`setInterval`, skipping hidden tabs
    and catching lost-context errors) beside the wall's look name and a labelled
    `Send to wall ⌘⏎` primary button (`data-testid="send-to-wall"`). Neither renders in Live or
    in Preview without a wall up; `⌘⏎` still sends through `sendToWallRef`.
  - `DeskHeader`'s `Wall` pill (`dot-wall`) is now status only (no `onClick`, renders a `<span>`).
  - Phone version: the phone has no Preview mode (`plateMode` is desk-only; `PhoneStage.tsx` and
    `PhonePlay.tsx` pass `wallPreviewHeld: false`), so no phone Preview button applies.

Measured against `origin/main` (`b577a741c`) with Playwright at 1280×800 and 1440×900:
- 1280×800 Perform/Sequence show-action span: `583.7×164.5 (rec>mode>blk)` → `371.5×34 (mode>rec>blk)` (`plate-show-group` `377.5×40`).
- 1280×800 `+ Panel` to pencil gap: `161.7 px` → `1 px` (`desk-edit-group`).
- 1280×800 `Save`: `841.7,139` `rgb(250, 250, 250)` → `448.5,97` `rgba(0, 0, 0, 0)` beside `plate-name` (`372..440.5`).
- 1280×800 `Blackout`: `1151.8,7.5` `rgba(255, 255, 255, 0.14)` → `802.8,142` `rgba(248, 113, 113, 0.4)` on Perform, Sequence, and Setup.
- 1440×900 Perform/Sequence show-action span: `857.9×122.5 (rec>mode>blk)` → `371.5×34 (mode>rec>blk)`; `previewTop=186 previewH=370`, `save=448.5,97`, `blk=917.8,142` identical across all three tabs.
- Header dot fold improved: `fold=2 → 1` at 1280×800, `fold=1 → 0` at 1440×900.
- 55-10 at 1440×900: Live (no wall / with wall) and Preview (no wall) show `thumb=false send=false wallDot=span`; Preview with wall up shows `thumb=true (78x44@193) send=true text="Send to wall⌘⏎" wallDot=span`; `Control+Enter` still shows `Sent to the wall`.
- Checks: `lint` exit 0, `sizes` all passed, `readmes` 0 mismatches, `desk` 65/65, `panelkinds` 21/21, `panel` 283/284 (only `scripts/panel.mjs:1695`), `layout` 105/108 (two pre-existing 55-44c reds + `scripts/layout.mjs:1252`).

## Notes
- **55-40**: Check moves and new checks owed are recorded in `docs/plan/needs/55-40-55-10-checks.md`: `scripts/panel.mjs:1695` still asserts `header?.includes('blackout-button')`, `scripts/layout.mjs:1252` measures `[data-testid="desk-tabs"]` without sibling `[data-testid="desk-edit-group"]`, and the 400 px show-group span check at 1280×800 is owed.
- **55-10**: Check move and new check owed are recorded in `docs/plan/needs/55-40-55-10-checks.md`: `scripts/panel.mjs:1695` still asserts `onWall={p.onSendToWall}` and `!/send-to-wall/`, and the Preview-with-wall thumbnail + `Send to wall ⌘⏎` / status-only `dot-wall` check is owed. `WallPreviewStrip` mirrors `#liquid-canvas` via 2D `drawImage`; verify live thumbnail frames on a real GPU (and alongside the native Mac Metal-backed wall) on the Mac.
