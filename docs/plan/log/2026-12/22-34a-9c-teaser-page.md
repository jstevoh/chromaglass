# 34a-9c: the teaser's own page (audit, no code changed)

Ships: none

**34a-9c audit (2026-12-22, no code changed)**: blocked on an owner decision (`docs/plan/needs/34a-9c-teaser-page.md`); the item is conditional ("If the owner wants the site to be more teaser than product page (a launch date, a sign-up for 'tell me when it opens', the films first)") and specifies no launch date, email sign-up backend, layout order, or check on `origin/main` (`a7cf2dd8f`). An owner decision on those choices — plus keeping any sign-up endpoint in the `server/` / Claude Code lane, and any new check from Claude Code — clears `34a-9c`.

## Found
(none)

## Notes
- **34a-9c**: No source, public, or check files changed. `34a-9` (`#1384`) already shipped the `SALES_OPEN = false` coming-soon switch across `src/components/Landing.tsx`, `src/components/BuyLink.tsx`, and `public/pro.html`; `#1383` and `#1400` already refreshed the landing films and music clip. Tracked in `docs/plan/needs/34a-9c-teaser-page.md`.
- **34a-9c**: Duplicate ID in `docs/plan/34-photism.md`: line 142 is a different open item (`"Ways the music moves the liquid"`), while line 296 is `"The teaser's own page"`. Consider renumbering one of them during the next plan fold.
