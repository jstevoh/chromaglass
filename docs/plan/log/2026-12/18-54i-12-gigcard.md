# 54i-12: performer's guide apart from the developer's, offline gig card and symptom page, and Track panel labels at 12 px

Ships: 54i-12

Added a dedicated performer's guide module (`src/components/PerformerGuide.tsx`) backed by offline markdown text files (`src/components/performer-gig-card.md`, `src/components/performer-symptoms.md`) and wired into `src/components/GuidePanel.tsx` as standalone **Gig card** (two pages: before doors and on stage) and **Symptom to fix** tabs alongside the **Full guide** sections, reachable on desktop (`⌘K` → Guide) and phone (`More › Guide`), with no `npm run` commands or AI mentions and with the developer-harness section removed from the in-app guide. Raised all sub-12 px (`8`–`10 px`) and sub-60% effective opacity labels in `src/components/TrackPanel.tsx` (and `GuidePanel.tsx`) to the 49i floor (`>= 12 px`, `>= 60%` effective opacity).

## Notes

- **49i-guard-3**: `src/components/TrackPanel.tsx` smallest label measured `8 px` / `0.30` effective opacity before (`27` text elements, `14` under `12 px`, `13` under `0.60`), and `12 px` / `0.60` after (`0` under `12 px`, `0` under `0.60`). `scripts/readable.mjs` does not yet open `The track` or `Guide` (check line owed recorded in `docs/plan/needs/54i-12-gigcard-check.md`).
