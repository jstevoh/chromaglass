# 55-41: move layout.mjs panel header clicks behind hover/edit and add 1440x900 control-count check
Need: check
Item: 55-41
Waits: check move owed (`scripts/layout.mjs:331,348,1233,1299,1303`) and check line owed for 1440x900 first-visit control count dropping >= 40 and panel chrome revealing on hover/edit
Added: 2026-12-18

`PanelFrame` in `src/components/ui/index.tsx` keeps grip and fold visible at rest and hides `panel-*-menu`, `panel-*-popout`, `panel-*-float`/`dock`, and `panel-*-close` (`display: none`) until panel hover, keyboard focus, or pencil edit mode (`tabs-edit`).
1. `scripts/layout.mjs:331,348,1233,1299,1303`: hover `[data-panel="mixer"]` / `[data-panel="${id}"]` (or open `tabs-edit`) before clicking `panel-*-close`, `panel-*-popout`, and `panel-*-dock`.
2. Add a `1440x900` check line verifying first-visit visible controls fall by at least 40 (48 across Perform's 12 panels) and hovering a panel or clicking `tabs-edit` reveals the four extra header buttons.
