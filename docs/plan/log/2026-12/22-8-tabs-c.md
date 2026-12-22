# 8-tabs-c: drag a tab chip along the strip to reorder

Ships: 8-tabs-c

Tab chips in `TabStrip.tsx` (shared by the desk header and the phone's More › Tabs sheet) can now be dragged along the strip to reorder, beside the editor's left/right arrows. Dragging uses pointer events with rects snapshotted at press time, clamps the dragged chip to the strip bounds, slides neighbouring chips into their preview slots via CSS transform, cancels cleanly on Escape / `pointercancel` / window blur / external tab-list change, suppresses the trailing click after a real drag (without suppressing keyboard activation), and commits via the existing `onEdit({ op: 'move', id, by })` callback. On an overflowing touch strip (`scrollWidth > clientWidth`), drag waits for a 250 ms hold so horizontal scroll keeps working; when the strip fits, vertical drags defer to sheet scroll (`touch-pan-y`).

## Notes
- **8-tabs-c**: `TabStrip` renders its `role="tablist"` with the exact same classes, heights, `data-testid="mode-segmented"`, and `data-testid="mode-segmented-<id>"` attributes as `ui/Segmented`, leaving `ui/Segmented` untouched and keeping resting geometry identical.
- **8-tabs-c**: Check owed: desktop mouse drag reorder + click suppression + Escape cancel, and phone touch drag reorder + overflowing hold-to-drag. The throwaway Playwright probe (`scratch/probe-8-tabs-c.mjs`) waited 15 minutes on `maclock` behind deploy shards (`#4 of 4`) and was stopped per the queue rule; pure-node checks (`lint`, `sizes`, `planlog`, `desklayout`, `states`, `panelkinds`, `deskmemo`, `desk`, `panel`, `readmes`, `build`, and a node math probe of `tabDropIndex`/`tabChipShift`) all ran and passed.
