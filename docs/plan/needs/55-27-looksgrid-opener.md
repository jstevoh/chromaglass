# 55-27: update looksgrid, qaDesk, and readable for looks-grid-open inside doc-menu; add one-look-menu check
Need: check
Item: 55-27
Waits: check move owed (`scripts/looksgrid.mjs:364-386`, `scripts/qaDesk.mjs:50`, `scripts/readable.mjs:372`) and check line owed for the single look menu under `doc-menu-button`
Added: 2026-12-18

`55-27` removes the separate `"Look ▾"` button (`looks-grid-open`) from the desk header and places `Looks grid` (`data-testid="looks-grid-open"`) inside `doc-menu` under `doc-menu-button` (with `Save`, `Save as new`, saved looks, and `New` at the foot under a rule).

1. `scripts/looksgrid.mjs:364-386`: on the Perform desk and narrow window surfaces, open `doc-menu-button` before clicking `looks-grid-open` (and in `--budget` at line 427).
2. `scripts/qaDesk.mjs:50` and `scripts/readable.mjs:372`: click `doc-menu-button` before `looks-grid-open`.
3. `check line owed`: assert in `scripts/layout.mjs` (or `scripts/looksgrid.mjs`) that only `doc-menu-button` sits in the header look breadcrumb (with `▾`, no separate `looks-grid-open` in `header`), and `doc-menu` orders `looks-grid-open`, `doc-save` (after optional `doc-save-over`), and `doc-new` at the foot under a border rule.
