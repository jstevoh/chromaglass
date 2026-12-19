# 55-13b: add clipped-label check to readable.mjs at 1440x900, 1280x800, and 390x844
Need: check
Item: 55-13b
Waits: check line owed: clipped-label test (scrollWidth > clientWidth, mid-word breaks, or foot/line-clamp clipping on bottle names, Recipe/Macro/desk knobs, and panel titles) in npm run readable across desk 1440x900, desk 1280x800, and phone 390x844
Added: 2026-12-18

`55-13` fixed the cut bottle names, mid-word knob breaks, foot-clipped knob values, and narrow panel header titles (`DeskPanels.tsx`, `deskLayout.ts`, `ui/index.tsx`), leaving `55-13b` for Claude:
1. Add the clipped-label test (`scrollWidth > clientWidth`, mid-word line breaks, and foot/ellipsis clipping on bottle names, Recipe/deck knob labels and values, and panel headers) in `scripts/readable.mjs` across desk `1440x900`, desk `1280x800`, and phone `390x844`.
2. Verify the new check fails on `7c3aa19e` (before `55-13`, where 7 bottle names clip at `1440x900`, 7 knob labels break mid-word or line-clamp, and Recipe's `lampWarmth` / `hueJourney` and Macro's bottom row clip at the foot) and passes on `55-13`.
