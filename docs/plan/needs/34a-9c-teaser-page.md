# 34a-9c: owner decision on turning the landing page into a dedicated teaser

Need: owner
Item: 34a-9c
Run: none
Waits: owner decision on whether to keep `34a-9`'s coming-soon mode on the current product page or build a teaser-first page (launch date, "tell me when it opens" email sign-up and its backend/privacy handling, and films-first layout), plus any check written by Claude Code
Added: 2026-12-22

`docs/plan/34-photism.md:296` (`34a-9c`, "The teaser's own page") is conditional on an owner decision and has no check or spec on `origin/main` (`a7cf2dd8f`):

1. **Already shipped (`34a-9`, `#1384`, `#1383`, `#1400`):** `SALES_OPEN = false` in `src/lib/checkoutLinks.ts` already shows "Coming soon" on the first screen, disables every Buy button while keeping prices visible, drops the Mac download and refund line, updates `/pro.html`, and refreshes the films and music clip.
2. **Decisions needed before code changes:** (a) keep the current `34a-9` coming-soon product page or replace its layout with a dedicated teaser page; (b) if changing it, whether to show a launch date (and what date); (c) whether to add a "tell me when it opens" sign-up form (which would need a backend/service and privacy choice in the Claude Code / `server/` lane); and (d) whether to reorder sections to put the films first.
3. **Check gap:** No check on `main` specifies a teaser-only layout.
4. **Duplicate ID:** `docs/plan/34-photism.md` uses `34a-9c` twice — line 142 (`"Ways the music moves the liquid"`) and line 296 (`"The teaser's own page"`).
