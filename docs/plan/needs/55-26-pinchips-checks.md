# 55-26: update qa.mjs and switches.mjs after Ri/Re chips moved into pin menu
Need: check
Item: 55-26
Waits: check move owed (`scripts/qa.mjs:1409-1439` and `scripts/switches.mjs:112,119`) and `npm run readable` run once Mac deploy queue clears
Added: 2026-12-18

`55-26` replaces the inline `"Ri"` / `"Re"` `aria-pressed` chips in `src/components/settings/controls.tsx` with a 24 px pin icon button (`pin-menu-<settingKey>`, `aria-haspopup="menu"`, `aria-expanded`) that opens a Rides / Recipe menu (`pin-perform-<settingKey>`, `pin-design-<settingKey>`, `role="menuitemcheckbox"`, `aria-checked`).
1. `scripts/qa.mjs:1409-1439`: click `pin-menu-buoyancy` before clicking `pin-perform-buoyancy`, and check `aria-checked` (or `pin-menu-buoyancy` lit state) instead of `aria-pressed` on the inline chip.
2. `scripts/switches.mjs:112,119`: moving ~90 settings' `Ri`/`Re` `aria-pressed` buttons into an on-demand menu removes ~180 binary controls from the Settings sheet's rest state (`minControls.desk` / `minFlipped.desk` of `150` were sized with those ~180 chips counted).
3. Run `npm run readable` on a clear Mac (local run waited >20 min behind Mac deploy `run 50282679655` on `owner-mac`).
