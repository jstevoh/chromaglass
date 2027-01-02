# 34a-16c: Tighter Desk Canvas Chrome, Single-Row 1440px Plate Bar & Compact Panel Copy

Ships: 34a-16c

Reclaims vertical and horizontal space around the live plate canvas on 1440×900 / 1512×982 laptops and trims verbose panel prose without disturbing cross-tab plate/Save/Blackout lock or 24 px target floors:

- **Single-row plate bar at ≥ 1400 px (`src/components/desk/Desk.tsx`, `src/components/desk/WallTestBar.tsx`):**
  - Lowers the single-row plate bar breakpoint from `1600px` to `1400px` and keeps `WallTestBar` compact up to `1600px`, eliminating the staggered two-row plate header on 1440 px / 1512 px laptops while preserving identical `desk-preview`, `save-look`, and `blackout-button` boxes across Perform, Sequence, and Setup.
  - Tightens plate section padding (`px-2.5 py-1.5`), `StageStatusStrip` gap (`mb-1.5`), `DECK_NAMES_H` (`36` → `28` px with `h-6` chips), `DECK_H` (`268` → `232` px), and deck inner padding (`gap-1.5 p-1.5`).
- **Tighter side-column asks (`src/lib/deskLayout.ts`):**
  - Lowers side-column `columnWidth` asks (`songs` 420 → 320, `sequences` 360 → 320, `audio-input`/`live`/`ready`/`addons` 340 → 320) so the center plate grows to 780×472 at 1440×900 (+115 px width, +100 px height) and 620×332 at 1280×800 (+70 px width) across all tabs.
- **Compact panel chrome & copy (`src/components/ui/index.tsx`, `src/components/desk/DeskPanels.tsx`, `src/components/settings/HandControls.tsx`, `src/components/Info.tsx`):**
  - Slims `PanelFrame` header (`h-8` → `h-7`) and body padding (`px-2.5 pb-2`).
  - Compacts `DyesBody` (`Natural`, 3-action media/image/video row `h-7`), `ToolsBody` (`h-10` keycaps + `size={38}` `TipPad`), `CuesBody` (numeric count badge, removes redundant footer hint prose), `MusicHandsFold` (`Music hands · N` + single-line truncated role list), and `Info` (`Info` toggle, 24 px minimum target).

- **One-click Full screen & Open Wall window (`src/components/desk/Desk.tsx`, `src/components/LiquidVisualizer.tsx`, `src/app/projectorNow.ts`, `src/components/settings/StageSections.tsx`, `src/components/desk/DeskHeader.tsx`):**
  - Adds compact 28×28 **Full screen** (`plate-fullscreen`, toggling browser fullscreen on the active plate frame cleanly without fixed-box clipping) and **Open Wall window** (`open-wall-window`, synchronously opening/focusing the projector/wall window via `openWallWindow()` while preserving user gesture) buttons beside `Layers` on every tab, plus an explicit **Open wall window** / **Close** button inside `Settings → Stage → Wall` (`wall-open-window`). Keeps the header `dot-wall` status pill non-clickable per `55-10` / `draftwall.mjs` with updated tooltip guidance.

## Found
- **34a-16c** (S, open): Reclaim plate canvas area and tighten redundant chrome/copy around the desk while preserving all `layout`, `deskreach`, `tippad`, `stagemode`, and `panel` invariants.

## Notes
- **34a-16c**: Verified across Chromium (`npm run layout`, `npm run tippad`, `node scripts/stagemode.mjs`, `npm run draftwall`) and node checks (`lint`, `sizes`, `readmes`, `planlog`, `checkguard`, `desk`, `deskmemo`, `panelkinds`, `desklayout`, `panel`, `build`).
