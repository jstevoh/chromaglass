# 61c-2: add addons to layout.mjs OWN_BODY
Need: check
Item: 61c-2
Run: npm run layout
Waits: a thread; no Mac (`scripts/layout.mjs:575`)
Added: 2026-12-27

`scripts/layout.mjs:575` (`OWN_BODY`) lists each desk-own panel's body `data-testid` so the
"every panel there is, docked, draws its own body, readable and big enough to use" line can
find it. Add `addons: 'addons-panel'` so the new Add-ons panel (`src/components/AddonsPanel.tsx`)
matches the desk contract `scripts/addonpanel.mjs` requires.
