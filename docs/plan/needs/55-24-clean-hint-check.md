# 55-24: move phone.mjs clean-screen check to two-finger tap and verify hint layout
Need: check
Item: 55-24
Waits: `scripts/phone.mjs:1074-1080` move from 1-finger center hold to 2-finger tap, plus 390×844 check on `clean-hint`
Added: 2026-12-17

`55-24` replaces the 700 ms single-finger clean-screen hold with a two-finger tap and updates `clean-hint` to wrapped 12 px 80% sentence-case `"Two-finger tap brings the controls back"`. Update `scripts/phone.mjs:1074-1080` to verify that a 1-finger hold leaves clean screen up, a 2-finger tap brings `phone-dock` back, and `[data-testid="clean-hint"]` fits inside 390×844 at >= 12 px and >= 80% opacity.
