# 54i-12: check line owed for offline performer gig card, symptom-to-fix page, and Track panel labels
Need: check
Item: 54i-12
Waits: check line owed for offline Gig card and Symptom-to-fix pages (no `npm run` commands, reachable from phone More sheet and desk Guide) and `49i-guard-3` Track panel and Guide readability in `scripts/readable.mjs`, `scripts/offline.mjs`, and `scripts/guidenames.mjs`
Added: 2026-12-18

`54i-12` adds `src/components/PerformerGuide.tsx` (`performer-gig-card.md`, `performer-symptoms.md`) inside `src/components/GuidePanel.tsx` and raises `src/components/TrackPanel.tsx` labels to the `49i` floor (`>= 12 px`, `>= 60%` effective opacity). Scratch Playwright verification measured offline loading on desktop and phone and `TrackPanel` computed sizes (`8 px` / `0.30` before → `12 px` / `0.60` after), but no repo script asserts these lines yet:
1. Offline check (`scripts/offline.mjs` or `scripts/qa.mjs`): after initial load and `setOffline(true)` + reload, verify `guide-tab-gig-card` (`gig-card-page-1` and `gig-card-page-2`) and `guide-tab-symptoms` (`symptom-to-fix`) open from both desk (`⌘K → Guide`) and phone (`More › Guide`), and contain no `npm run` command.
2. Guide names (`scripts/guidenames.mjs`): optionally extend Settings/More path checks to `src/components/performer-gig-card.md` and `src/components/performer-symptoms.md`.
3. Readability (`scripts/readable.mjs`, `49i-guard-3`): open `The track` (with a tagged track) and `Guide` (`Gig card`, `Symptom to fix`, `Full guide`) so `TrackPanel` and `GuidePanel` remain held at `>= 12 px` and `>= 60%` effective opacity.
